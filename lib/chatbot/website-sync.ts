const ALLOWED_HOSTS = new Set(["vezewire.com", "www.vezewire.com", "vezewire.us", "www.vezewire.us"]);

export class UnsafeSourceError extends Error {}

function isIpLiteral(hostname: string) {
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(":");
}

export function assertApprovedPageUrl(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeSourceError("Invalid URL.");
  }
  if (url.protocol !== "https:") throw new UnsafeSourceError("Only HTTPS is allowed.");
  if (url.username || url.password) throw new UnsafeSourceError("Credentials in URLs are not allowed.");
  if (url.port && url.port !== "443") throw new UnsafeSourceError("Unexpected port.");
  const host = url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host) || isIpLiteral(host)) throw new UnsafeSourceError("Domain is not approved.");
  return url;
}

export function canonicalPageUrl(raw: string) {
  const url = new URL(raw);
  url.hostname = url.hostname.replace(/^www\./, "");
  url.hash = "";
  url.search = "";
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/$/, "");
  return url.toString();
}

export function sitemapUrls(xml: string) {
  const found: string[] = [];
  for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    try {
      found.push(canonicalPageUrl(assertApprovedPageUrl(match[1]).toString()));
    } catch {
      continue;
    }
  }
  return [...new Set(found)];
}

export type SyncedHostStatus = { ok: boolean; error?: string; keptPrevious: boolean };

export function mergeHostPages<T>(previous: T[], incoming: T[] | null, failed: boolean) {
  if (failed || !incoming) return { pages: previous, keptPrevious: previous.length > 0 };
  return { pages: incoming, keptPrevious: false };
}

export function cleanSyncedText(text: string, url: string) {
  let value = text.replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const contact = /\/contact(?:\/|$)|\/rfq(?:\/|$)/.test(url);
  if (!contact) {
    value = value.replace(/\+1 \(279\) 278-4126/g, "").replace(/\+91 9\d{9}/g, "").replace(/\bRequest a Quote\b/g, "");
  }
  value = value
    .replace(/First Name \* Last Name \*[\s\S]{0,500}?Send Message/g, " ")
    .replace(/Full name \* Company \*[\s\S]{0,700}?Send RFQ/g, " ");
  return value.replace(/\s+,/g, ",").replace(/\s+/g, " ").trim();
}

export function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 8000);
}

export async function fetchApprovedSource(raw: string, fetchImpl: typeof fetch = fetch) {
  let current = assertApprovedPageUrl(raw);
  for (let hop = 0; hop < 3; hop += 1) {
    const response = await fetchImpl(current.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "text/html,application/xhtml+xml,application/xml,text/xml" },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new UnsafeSourceError("Redirect was missing a location.");
      current = assertApprovedPageUrl(new URL(location, current).toString());
      continue;
    }
    if (!response.ok) throw new Error(`Source returned ${response.status}.`);
    const bytes = Number(response.headers.get("content-length") ?? "0");
    if (bytes > 500_000) throw new Error("Source is too large.");
    const body = await response.text();
    if (body.length > 500_000) throw new Error("Source is too large.");
    return { url: current.toString(), body };
  }
  throw new UnsafeSourceError("Too many redirects.");
}

export async function fetchApprovedPage(raw: string, fetchImpl: typeof fetch = fetch) {
  const source = await fetchApprovedSource(raw, fetchImpl);
  return { url: source.url, text: htmlToText(source.body) };
}
