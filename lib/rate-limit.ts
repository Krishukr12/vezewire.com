type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  if (current.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    ok: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

const sharedReady = new Map<string, Promise<void>>();

export function clientIp(request: Request) {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel && /^[0-9a-f:.]+$/i.test(vercel)) return vercel.slice(0, 64);
  return "unverified-client";
}

function databaseUrl() {
  return process.env.DATABASE_URL?.trim() || process.env.NEON_DATABASE_URL?.trim() || "";
}

export async function sharedRateLimit(key: string, limit: number, windowMs: number) {
  const url = databaseUrl();
  if (!url) return { ...rateLimit(key, limit, windowMs), shared: false as const };
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    if (!sharedReady.has(url)) {
      sharedReady.set(
        url,
        sql`CREATE TABLE IF NOT EXISTS chat_rate_limits (
          bucket TEXT PRIMARY KEY,
          count INTEGER NOT NULL,
          reset_at TIMESTAMPTZ NOT NULL
        )`.then(() => undefined),
      );
    }
    await sharedReady.get(url);
    const resetAt = new Date(Date.now() + windowMs).toISOString();
    const rows = await sql`
      INSERT INTO chat_rate_limits (bucket, count, reset_at)
      VALUES (${key}, 1, ${resetAt})
      ON CONFLICT (bucket) DO UPDATE SET
        count = CASE WHEN chat_rate_limits.reset_at <= NOW() THEN 1 ELSE chat_rate_limits.count + 1 END,
        reset_at = CASE WHEN chat_rate_limits.reset_at <= NOW() THEN ${resetAt} ELSE chat_rate_limits.reset_at END
      RETURNING count
    `;
    const count = Number((rows[0] as { count: number } | undefined)?.count ?? 1);
    const ok = count <= limit;
    return {
      ok,
      remaining: Math.max(0, limit - count),
      retryAfterSec: Math.ceil(windowMs / 1000),
      shared: true as const,
    };
  } catch {
    return { ...rateLimit(`fallback:${key}`, limit, windowMs), shared: false as const };
  }
}
