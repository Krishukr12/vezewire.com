import { site } from "@/lib/site";

const MAX_BODY_BYTES = 8_192;
const IDEMPOTENCY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function hostAllowed(host: string, requestHost: string | null) {
  const normalized = host.toLowerCase();
  if (requestHost && normalized === requestHost.toLowerCase()) return true;

  try {
    const siteHost = new URL(site.url).host.toLowerCase();
    if (normalized === siteHost || normalized === `www.${siteHost}`) return true;
  } catch {
    return false;
  }

  if (process.env.NODE_ENV !== "production") {
    return normalized.startsWith("localhost:") || normalized.startsWith("127.0.0.1:");
  }

  return false;
}

export function isSameOriginRequest(request: Request) {
  const requestHost = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return hostAllowed(new URL(origin).host, requestHost);
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return hostAllowed(new URL(referer).host, requestHost);
    } catch {
      return false;
    }
  }

  return false;
}

export function readIdempotencyKey(request: Request) {
  const key = request.headers.get("idempotency-key")?.trim() ?? "";
  return IDEMPOTENCY_PATTERN.test(key) ? key.toLowerCase() : null;
}

export async function readJsonBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { ok: false as const, status: 415, error: "Unsupported content type." };
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return { ok: false as const, status: 413, error: "Request is too large." };
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > MAX_BODY_BYTES) {
    return { ok: false as const, status: 413, error: "Request is too large." };
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return { ok: true as const, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false as const, status: 400, error: "Invalid JSON." };
  }
}

export function jsonResponse(body: unknown, status = 200, extraHeaders?: HeadersInit) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
