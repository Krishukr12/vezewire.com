const ready = new Map<string, Promise<void>>();

function databaseUrl() {
  return process.env.DATABASE_URL?.trim() || process.env.NEON_DATABASE_URL?.trim() || "";
}

async function sqlClient() {
  const url = databaseUrl();
  if (!url) return null;
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  if (!ready.has(url)) {
    ready.set(
      url,
      sql`CREATE TABLE IF NOT EXISTS chat_lead_receipts (
        id TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`.then(() => undefined),
    );
  }
  await ready.get(url);
  return sql;
}

export async function claimLeadReceipt(id: string): Promise<"claimed" | "duplicate" | "unchecked"> {
  const sql = await sqlClient().catch(() => null);
  if (!sql) return "unchecked";
  try {
    const rows = await sql`
      INSERT INTO chat_lead_receipts (id)
      VALUES (${id})
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    `;
    return rows.length ? "claimed" : "duplicate";
  } catch {
    return "unchecked";
  }
}

export async function releaseLeadReceipt(id: string) {
  const sql = await sqlClient().catch(() => null);
  if (!sql) return;
  try {
    await sql`DELETE FROM chat_lead_receipts WHERE id = ${id}`;
  } catch {
    /* a failed send can be retried from the session state */
  }
}
