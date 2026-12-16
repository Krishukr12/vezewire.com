import { readdirSync, readFileSync } from "node:fs";
import brochureDocument from "@/knowledge/vezewire/documents/clients-brochure.json";
import syncedPages from "@/knowledge/vezewire/synced-pages.json";
import { join } from "node:path";
import { blogPosts } from "@/lib/blogs";
import {
  aboutPage,
  clientsPage,
  contactPage,
  home,
  homepageIndustries,
  industriesOverview,
  whyPage,
} from "@/lib/content";
import { crimpingPage, industryPages, productsPage } from "@/lib/pages";
import { addresses, emails, hours, phones, site } from "@/lib/site";
import type { KnowledgeRecord, KnowledgeSourceType } from "@/lib/chatbot/types";

const SITE = "https://vezewire.com";

type Draft = {
  id: string;
  category: string;
  title: string;
  content: string;
  sourceUrl: string;
  sourceType?: KnowledgeSourceType;
  keywords: string[];
  level?: 1 | 2 | 3;
  confirmRequired?: boolean;
  approvalStatus?: "approved" | null;
  lastVerified?: string | null;
};

function clip(value: string, max = 1100) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
}

function record(draft: Draft): KnowledgeRecord {
  const approved = draft.approvalStatus === "approved";
  return {
    id: draft.id,
    category: draft.category,
    title: draft.title,
    content: clip(draft.content),
    sourceUrl: draft.sourceUrl,
    sourceType: draft.sourceType ?? "website",
    keywords: draft.keywords.map((keyword) => keyword.toLowerCase()),
    visibility: "public",
    approvalStatus: approved ? "approved" : null,
    lastVerified: draft.lastVerified ?? null,
    level: approved ? 1 : (draft.level ?? 2),
    confirmRequired: Boolean(draft.confirmRequired),
    region: "IN",
  };
}

function pageUrl(path: string) {
  if (path.startsWith("http")) return path;
  return `${SITE}${path.startsWith("/") ? path : `/${path}`}`;
}

function loadSupplements(): KnowledgeRecord[] {
  try {
    const raw = JSON.parse(readFileSync(join(process.cwd(), "knowledge/vezewire/supplements.json"), "utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    const loaded: KnowledgeRecord[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const row = item as Partial<Draft>;
      if (!row.id || !row.title || !row.content || !row.sourceUrl || !row.category) continue;
      if (!row.sourceUrl.startsWith("https://vezewire.com") && !row.sourceUrl.startsWith("https://vezewire.us")) continue;
      loaded.push(
        record({
          id: row.id,
          category: row.category,
          title: row.title,
          content: row.content,
          sourceUrl: row.sourceUrl,
          sourceType: "supplement",
          keywords: row.keywords ?? [row.title],
          approvalStatus: row.approvalStatus === "approved" ? "approved" : null,
          lastVerified: typeof row.lastVerified === "string" ? row.lastVerified : null,
          confirmRequired: row.confirmRequired,
          level: row.approvalStatus === "approved" ? 1 : 2,
        }),
      );
    }
    return loaded;
  } catch {
    return [];
  }
}

function buildWebsiteRecords() {
  const records: KnowledgeRecord[] = [];

  records.push(
    record({
      id: "company-identity",
      category: "company",
      title: "Company identity",
      content: `${site.legalName} publishes the website ${site.url} under the name ${site.name}. Tagline: ${site.tagline}. ${site.description}`,
      sourceUrl: pageUrl("/about-us"),
      keywords: ["company", "vezewire", "legal name", "about", "who"],
    }),
    record({
      id: "company-story",
      category: "company",
      title: aboutPage.sections[0]?.title ?? "Our Story",
      content: aboutPage.sections.map((section) => `${section.title}: ${section.body}`).join(" "),
      sourceUrl: pageUrl("/about-us"),
      keywords: ["history", "story", "about", "founded", "expertise", "bangalore"],
      confirmRequired: true,
    }),
    record({
      id: "company-vision-mission",
      category: "company",
      title: "Vision and mission",
      content: `${home.vision.paragraphs.join(" ")} ${home.mission.paragraphs.join(" ")}`,
      sourceUrl: pageUrl("/"),
      keywords: ["vision", "mission", "values"],
    }),
    record({
      id: "company-why",
      category: "company",
      title: "Why VezeWire",
      content: [...home.whyUs.items, ...whyPage.items].map((item) => `${item.title}: ${item.body}`).join(" "),
      sourceUrl: pageUrl("/why-vezewire"),
      keywords: ["why", "advantage", "engineering", "flexibility", "standards"],
    }),
    record({
      id: "contacts-public",
      category: "contact",
      title: "Published contact channels",
      content: [
        `Email addresses published on the website: ${emails.map((email) => email.label).join(", ")}.`,
        `Phones published on the website: ${phones.map((phone) => phone.display).join(", ")}.`,
        `Headquarters: ${addresses.headquarters.lines.join(" ")}`,
        `Development center: ${addresses.development.lines.join(" ")}`,
        `WhatsApp: ${site.social.whatsapp}.`,
        `Hours: ${hours.weekly}. ${hours.note}. The site also shows an open-today window of ${hours.openToday}.`,
        contactPage.intro,
        "The website does not publish employee home addresses, personal mobile numbers, salaries, or private schedules.",
      ].join(" "),
      sourceUrl: pageUrl("/contact-us"),
      keywords: ["contact", "phone", "email", "address", "hours", "whatsapp", "sales", "location", "located", "headquarters", "headquartered", "office", "bengaluru", "bangalore"],
    }),
    record({
      id: "quality-certifications",
      category: "quality",
      title: "Published certifications and quality practice",
      content: [
        "The website header describes VezeWire as an ISO 13485:2016 certified company.",
        "The homepage shows an ISO 9001:2015 badge.",
        "The wire harness page says every unit is 100% tested for continuity, integrity, and functionality.",
        clientsPage.about.join(" "),
        "These are published website statements. Certificate copies, scope, and project-specific compliance have to be confirmed by the VezeWire team.",
      ].join(" "),
      sourceUrl: pageUrl("/"),
      keywords: ["iso", "13485", "9001", "ipc", "620", "certification", "quality", "continuity", "cit"],
      confirmRequired: true,
    }),
    record({
      id: "products-range",
      category: "product",
      title: "Published wire harness and cable products",
      content: [
        `Assembly types listed on the products page: ${productsPage.types.join(", ")}.`,
        `Named products: ${productsPage.products.map((item) => item.title).join(", ")}.`,
        productsPage.specialized.map((item) => `${item.title}: ${item.body}`).join(" "),
        productsPage.seoLead,
      ].join(" "),
      sourceUrl: pageUrl("/wire-harness-assembly"),
      keywords: ["product", "harness", "cable", "assembly", "m250", "frc", "rmc", "minifit", "phoenix", "coaxial", "rf"],
    }),
    record({
      id: "crimping",
      category: "product",
      title: crimpingPage.heading,
      content:
        "The crimping assembly page shows custom assemblies with crimped pin terminals, ring terminal lugs, spade terminals, and other crimped connectors. Image descriptions on that page name ring lugs, fork lugs, pin lugs, flat lugs, and compression lugs. The page does not publish crimp-force specifications.",
      sourceUrl: pageUrl("/crimping-assembly"),
      keywords: ["crimp", "crimping", "terminal", "lug", "spade", "ring", "fork"],
    }),
    record({
      id: "capabilities-manufacturing",
      category: "capability",
      title: "Published manufacturing capabilities",
      content: [
        home.hero.heading,
        home.hero.supporting,
        aboutPage.sections[2]?.body ?? "",
        productsPage.whyItems.map((item) => `${item.title}: ${item.body}`).join(" "),
        "The website describes custom design, prototype and production work, in-house engineering, testing, and quality control. It does not publish a confirmed monthly capacity, minimum order quantity, or standard lead time for vezewire.com.",
      ].join(" "),
      sourceUrl: pageUrl("/wire-harness-assembly"),
      keywords: ["manufacturing", "capability", "prototype", "production", "capacity", "factory", "engineering"],
      confirmRequired: true,
    }),
    record({
      id: "clients-published",
      category: "company",
      title: "Published client marks",
      content: `The clients page shows logos for ${clientsPage.logos.map((logo) => logo.alt).join(" and ")}. ${clientsPage.about[0]} The page does not publish a complete customer list, contract terms, or revenue.`,
      sourceUrl: pageUrl("/clients"),
      keywords: ["client", "customer", "health cube", "techser"],
    }),
    record({
      id: "careers-channel",
      category: "careers",
      title: "Careers",
      content:
        "vezewire.com does not publish a careers page or a list of open positions. A careers enquiry can be sent through the contact page or to the published sales email, sales@vezewire.com.",
      sourceUrl: pageUrl("/contact-us"),
      keywords: ["career", "job", "vacancy", "hiring", "recruitment"],
    }),
    record({
      id: "quote-process",
      category: "sales",
      title: "How to request a quotation",
      content: `${contactPage.intro} ${contactPage.partnerBody} The products page invites visitors to contact the engineering team to discuss requirements. A quotation needs the application, drawings or specifications, estimated quantity, and how sales should reply. The website does not publish prices, discounts, payment terms, or guaranteed delivery dates.`,
      sourceUrl: pageUrl("/contact-us"),
      keywords: ["quote", "quotation", "rfq", "price", "sales", "order", "moq", "lead time", "delivery"],
    }),
    record({
      id: "document-brochure",
      category: "document",
      title: "Public brochure",
      content: `${clientsPage.pdfLabel} is linked from the clients page at ${pageUrl(clientsPage.pdfHref)}. The chatbot index does not include the PDF text, so specifications inside that file must not be quoted from memory.`,
      sourceUrl: pageUrl(clientsPage.pdfHref),
      sourceType: "document",
      level: 3,
      keywords: ["brochure", "catalogue", "catalog", "pdf", "datasheet"],
    }),
  );

  records.push(
    record({
      id: "industries-overview",
      category: "industry",
      title: industriesOverview.heading,
      content: [
        industriesOverview.intro.join(" "),
        industriesOverview.items
          .map(
            (item) =>
              `${item.title}: ${item.intro} Applications: ${item.applications.join(", ")}. Capabilities: ${item.capabilities.join(", ")}.`,
          )
          .join(" "),
        `Homepage industry links: ${homepageIndustries.map((item) => item.title).join(", ")}.`,
      ].join(" "),
      sourceUrl: pageUrl("/industries-we-serve"),
      keywords: ["industry", "aerospace", "medical", "ev", "automotive", "defence", "defense", "rail", "industrial", "drone", "solar", "agriculture"],
    }),
  );

  for (const page of Object.values(industryPages)) {
    const body = page.sections
      .map((section) => {
        const heading = "heading" in section && section.heading ? section.heading : page.heading;
        const bullets = "bullets" in section && section.bullets ? section.bullets.join("; ") : "";
        return `${heading}. ${section.paragraphs.join(" ")} ${bullets}`;
      })
      .join(" ");
    records.push(
      record({
        id: `industry-${page.slug.replace(/\//g, "")}`,
        category: "industry",
        title: page.heading,
        content: `${page.description} ${body}`,
        sourceUrl: pageUrl(page.slug),
        keywords: [page.heading, page.slug, "industry", "harness"],
        confirmRequired: page.slug === "/aerospace-industry" || page.slug === "/medical-wiring-harness",
      }),
    );
  }

  for (const post of blogPosts) {
    records.push(
      record({
        id: `blog-${post.slug.slice(0, 48)}`,
        category: "article",
        title: post.title,
        content: post.summary,
        sourceUrl: pageUrl(`/blogs-1/f/${post.slug}`),
        keywords: [post.category, "blog", "article"],
      }),
    );
  }

  return records;
}

function tidyIndexedText(text: string) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!/^[a-z]/.test(compact)) return compact;
  const office = compact.search(/\bUSA Office\b/);
  if (office > 0 && office < 120) return compact.slice(office);
  const sentence = compact.search(/\b[A-Z][a-z]/);
  if (sentence > 0 && sentence < 48) return compact.slice(sentence);
  return compact;
}

function loadDocumentRecords() {
  try {
    return readdirSync(join(process.cwd(), "knowledge/vezewire/documents"))
      .filter((name) => name.endsWith(".json"))
      .flatMap((name) => loadJsonRecords(`knowledge/vezewire/documents/${name}`, "document"));
  } catch {
    return [];
  }
}

function loadJsonRecords(relativePath: string, sourceType: KnowledgeRecord["sourceType"]) {
  try {
    return loadParsedRecords(JSON.parse(readFileSync(join(process.cwd(), relativePath), "utf8")) as { records?: unknown }, sourceType);
  } catch {
    return [];
  }
}

function loadParsedRecords(raw: { records?: unknown }, sourceType: KnowledgeRecord["sourceType"]) {
  try {
    if (!raw || !Array.isArray(raw.records)) return [];
    const loaded: KnowledgeRecord[] = [];
    for (const item of raw.records) {
      if (!item || typeof item !== "object") continue;
      const row = item as Partial<KnowledgeRecord>;
      if (!row.id || !row.title || !row.content || !row.sourceUrl || !row.category) continue;
      if (!row.sourceUrl.startsWith("https://vezewire.com") && !row.sourceUrl.startsWith("https://vezewire.us")) continue;
      loaded.push(
        record({
          id: row.id,
          category: row.category,
          title: row.title,
          content: sourceType === "website" ? tidyIndexedText(row.content) : row.content,
          sourceUrl: row.sourceUrl,
          sourceType,
          keywords: row.keywords ?? [row.title],
          approvalStatus: row.approvalStatus === "approved" ? "approved" : null,
          lastVerified: typeof row.lastVerified === "string" ? row.lastVerified : null,
          confirmRequired: row.confirmRequired,
          level: row.level === 3 ? 3 : row.approvalStatus === "approved" ? 1 : 2,
        }),
      );
      if (row.region === "US" || row.region === "IN") loaded[loaded.length - 1].region = row.region;
      if (typeof row.page === "number") loaded[loaded.length - 1].page = row.page;
    }
    return loaded;
  } catch {
    return [];
  }
}

export function repoSourceUrls() {
  return new Set(
    buildWebsiteRecords().map((item) => {
      try {
        const url = new URL(item.sourceUrl);
        url.hostname = url.hostname.replace(/^www\./, "");
        url.hash = "";
        url.search = "";
        if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/$/, "");
        return url.toString();
      } catch {
        return item.sourceUrl;
      }
    }),
  );
}

let cached: KnowledgeRecord[] | null = null;

export function listKnowledgeRecords() {
  if (cached) return cached;
  const byId = new Map<string, KnowledgeRecord>();
  for (const item of [
    ...loadSupplements(),
    ...buildWebsiteRecords(),
    ...loadParsedRecords(syncedPages, "website"),
    ...loadParsedRecords(brochureDocument, "document"),
    ...loadDocumentRecords(),
  ]) {
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  cached = [...byId.values()];
  return cached;
}

export function resetKnowledgeCacheForTests() {
  cached = null;
}
