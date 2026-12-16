import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { repoSourceUrls } from "@/lib/chatbot/knowledge-catalog";
import { cleanSyncedText, fetchApprovedSource, htmlToText, mergeHostPages, sitemapUrls } from "@/lib/chatbot/website-sync";

type SyncRecord = {
  id: string;
  category: string;
  title: string;
  content: string;
  sourceUrl: string;
  sourceType: "website";
  keywords: string[];
  approvalStatus: null;
  lastVerified: null;
  level: 2;
  confirmRequired: boolean;
  region: "IN" | "US";
};

type SyncFile = {
  syncedAt: string | null;
  hosts: Record<string, { ok: boolean; error?: string; keptPrevious: boolean; fetched?: number; indexed?: number }>;
  records: SyncRecord[];
};

const TARGET = join(process.cwd(), "knowledge/vezewire/synced-pages.json");
const SEEDS = [
  { host: "vezewire.com", region: "IN" as const, sitemap: "https://vezewire.com/sitemap.xml" },
  { host: "vezewire.us", region: "US" as const, sitemap: "https://vezewire.us/sitemap.xml" },
];

function confirmRequired(text: string) {
  return /\d+\s*%|per month|lead time|\$\s?\d|₹|FAA|IEC|FDA|biocompatibility|guaranteed|patent|no additional cost|minimum order|48\s*hours|24\s*[–-]?\s*48|units?\s*(?:\/|per)\s*month/i.test(text);
}

function chunksFor(url: string, title: string, text: string, region: "IN" | "US", known: Set<string>): SyncRecord[] {
  if (known.has(url) || /\/blogs-1$/.test(url)) return [];
  const clean = cleanSyncedText(text, url);
  if (clean.length < 180) return [];
  const focus = Math.max(clean.indexOf("Folsom"), clean.indexOf("Creekside"));
  const start = focus > 160 ? focus - 80 : 0;
  const slice = clean.slice(start, start + 900);
  return [
    {
      id: `sync-${region.toLowerCase()}-${Buffer.from(url).toString("base64url").replace(/[^a-z0-9]/gi, "").slice(-16)}`,
      category: "website",
      title,
      content: slice,
      sourceUrl: url,
      sourceType: "website",
      keywords: title.toLowerCase().split(/\W+/).filter((word) => word.length > 3).slice(0, 8),
      approvalStatus: null,
      lastVerified: null,
      level: 2,
      confirmRequired: confirmRequired(slice),
      region,
    },
  ];
}

async function readPrevious(): Promise<SyncFile> {
  try {
    const parsed = JSON.parse(await readFile(TARGET, "utf8")) as Partial<SyncFile>;
    return {
      syncedAt: parsed.syncedAt ?? null,
      hosts: parsed.hosts ?? {},
      records: Array.isArray(parsed.records) ? parsed.records : [],
    };
  } catch {
    return { syncedAt: null, hosts: {}, records: [] };
  }
}

async function main() {
  const previous = await readPrevious();
  const known = repoSourceUrls();
  const hosts: SyncFile["hosts"] = {};
  const records: SyncRecord[] = [];

  for (const seed of SEEDS) {
    const prior = previous.records.filter((record) => record.region === seed.region);
    try {
      const sitemap = await fetchApprovedSource(seed.sitemap);
      const chosen = sitemapUrls(sitemap.body).slice(0, 20);
      const incoming: SyncRecord[] = [];
      let fetched = 0;
      let failed = 0;
      for (const url of chosen) {
        try {
          const page = await fetchApprovedSource(url);
          fetched += 1;
          const title = page.url.replace(/^https?:\/\/[^/]+/, "") || seed.host;
          incoming.push(...chunksFor(page.url, title, htmlToText(page.body), seed.region, known));
        } catch (error) {
          failed += 1;
          console.error(JSON.stringify({ scope: "chat-sync", url, error: error instanceof Error ? error.name : "error" }));
        }
      }
      const hostFailed = fetched === 0 && failed > 0;
      const merged = mergeHostPages(prior, hostFailed ? null : incoming, hostFailed);
      hosts[seed.host] = hostFailed
        ? { ok: false, keptPrevious: merged.keptPrevious, error: "No pages could be read." }
        : { ok: true, keptPrevious: false, fetched, indexed: incoming.length };
      records.push(...merged.pages);
    } catch (error) {
      const merged = mergeHostPages(prior, null, true);
      hosts[seed.host] = {
        ok: false,
        keptPrevious: merged.keptPrevious,
        error: error instanceof Error ? error.name : "error",
      };
      records.push(...merged.pages);
      console.error(JSON.stringify({ scope: "chat-sync", seed: seed.sitemap, error: hosts[seed.host].error }));
    }
  }

  const seen = new Set<string>();
  const unique = records.filter((record) => {
    const key = `${record.sourceUrl}:${record.content.slice(0, 180)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  await mkdir(join(process.cwd(), "knowledge/vezewire"), { recursive: true });
  const next: SyncFile = { syncedAt: new Date().toISOString(), hosts, records: unique };
  await writeFile(TARGET, JSON.stringify(next, null, 2));
  console.log(JSON.stringify({ wrote: unique.length, hosts }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Sync failed.");
  process.exitCode = 1;
});
