import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { visitorGivenName } from "@/lib/chatbot/customer-voice";
import { emptyAssistantState, type AssistantState } from "@/lib/chatbot/types";

export type ChatRole = "user" | "assistant";

export type ChatRecord = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
};

export type ChatSession = {
  id: string;
  phone: string | null;
  phoneEmailed: boolean;
  page: string | null;
  messages: ChatRecord[];
  assistantState: AssistantState;
  updatedAt: string;
  createdAt?: string;
  lastActivityAt?: string;
  expiresAt?: string;
  status?: "active" | "expired" | "ended";
  endedAt?: string | null;
};

type ChatFile = {
  sessions: Record<string, ChatSession>;
};

const file = process.env.VERCEL ? join("/tmp", "vezewire-chats.json") : join(process.cwd(), "data", "chats.json");

let chain: Promise<void> = Promise.resolve();
let neonReady: Promise<void> | null = null;

function emptySession(id: string): ChatSession {
  return {
    id,
    phone: null,
    phoneEmailed: false,
    page: null,
    messages: [],
    assistantState: emptyAssistantState(),
    updatedAt: new Date().toISOString(),
  };
}

function normalizeSession(session: ChatSession): ChatSession {
  const messages = (session.messages ?? [])
    .filter((message) => message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string")
    .slice(-40);
  return {
    ...emptySession(session.id),
    ...session,
    messages,
    assistantState: { ...emptyAssistantState(), ...(session.assistantState ?? {}) },
  };
}

async function readFileStore(): Promise<ChatFile> {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<ChatFile>;
    return { sessions: parsed.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {} };
  } catch {
    return { sessions: {} };
  }
}

function withFileStore<T>(work: (store: ChatFile) => Promise<{ store: ChatFile; result: T }> | { store: ChatFile; result: T }) {
  const run = chain.then(async () => {
    const current = await readFileStore();
    const outcome = await work(current);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(outcome.store, null, 2));
    return outcome.result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function databaseUrl() {
  return process.env.DATABASE_URL?.trim() || process.env.NEON_DATABASE_URL?.trim() || "";
}

function sql() {
  const url = databaseUrl();
  return url ? neon(url) : null;
}

async function ensureNeon() {
  const db = sql();
  if (!db) return null;
  if (!neonReady) {
    neonReady = (async () => {
      await db`
        CREATE TABLE IF NOT EXISTS chat_sessions (
          id TEXT PRIMARY KEY,
          phone TEXT,
          phone_emailed BOOLEAN NOT NULL DEFAULT FALSE,
          page TEXT,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS chat_messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS assistant_state TEXT`;
      await db`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ`;
      await db`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ`;
      await db`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`;
      await db`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS status TEXT`;
      await db`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ`;
    })().catch((error) => {
      neonReady = null;
      throw error;
    });
  }
  await neonReady;
  return db;
}

async function readNeonSession(id: string): Promise<ChatSession | null> {
  const db = await ensureNeon();
  if (!db) return null;

  const sessions = await db`SELECT id, phone, phone_emailed, page, updated_at, assistant_state, created_at, last_activity_at, expires_at, status, ended_at FROM chat_sessions WHERE id = ${id} LIMIT 1`;
  const row = sessions[0] as
    | {
        id: string;
        phone: string | null;
        phone_emailed: boolean;
        page: string | null;
        updated_at: string;
        assistant_state: string | null;
        created_at: string | null;
        last_activity_at: string | null;
        expires_at: string | null;
        status: string | null;
        ended_at: string | null;
      }
    | undefined;
  if (!row) return null;

  const messages = (await db`
    SELECT id, role, content, created_at
    FROM chat_messages
    WHERE session_id = ${id}
    ORDER BY created_at ASC
  `) as Array<{ id: string; role: ChatRole; content: string; created_at: string }>;

  let assistantState = emptyAssistantState();
  if (row.assistant_state) {
    try {
      assistantState = { ...emptyAssistantState(), ...(JSON.parse(row.assistant_state) as AssistantState) };
    } catch {
      assistantState = emptyAssistantState();
    }
  }

  const status = row.status === "active" || row.status === "expired" || row.status === "ended" ? row.status : undefined;
  return normalizeSession({
    id: row.id,
    phone: row.phone,
    phoneEmailed: Boolean(row.phone_emailed),
    page: row.page,
    updatedAt: new Date(row.updated_at).toISOString(),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
    lastActivityAt: row.last_activity_at ? new Date(row.last_activity_at).toISOString() : undefined,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : undefined,
    status,
    endedAt: row.ended_at ? new Date(row.ended_at).toISOString() : null,
    assistantState,
    messages: messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      createdAt: new Date(message.created_at).toISOString(),
    })),
  });
}

async function writeNeonSession(session: ChatSession) {
  const db = await ensureNeon();
  if (!db) return;

  const stateJson = JSON.stringify(session.assistantState ?? emptyAssistantState());
  await db`
    INSERT INTO chat_sessions (id, phone, phone_emailed, page, updated_at, assistant_state, created_at, last_activity_at, expires_at, status, ended_at)
    VALUES (
      ${session.id},
      ${session.phone},
      ${session.phoneEmailed},
      ${session.page},
      ${session.updatedAt},
      ${stateJson},
      ${session.createdAt ?? null},
      ${session.lastActivityAt ?? null},
      ${session.expiresAt ?? null},
      ${session.status ?? null},
      ${session.endedAt ?? null}
    )
    ON CONFLICT (id) DO UPDATE SET
      phone = EXCLUDED.phone,
      phone_emailed = EXCLUDED.phone_emailed,
      page = EXCLUDED.page,
      updated_at = EXCLUDED.updated_at,
      assistant_state = EXCLUDED.assistant_state,
      created_at = EXCLUDED.created_at,
      last_activity_at = EXCLUDED.last_activity_at,
      expires_at = EXCLUDED.expires_at,
      status = EXCLUDED.status,
      ended_at = EXCLUDED.ended_at
  `;

  await db`DELETE FROM chat_messages WHERE session_id = ${session.id}`;
  for (const message of session.messages) {
    await db`
      INSERT INTO chat_messages (id, session_id, role, content, created_at)
      VALUES (${message.id}, ${session.id}, ${message.role}, ${message.content}, ${message.createdAt})
    `;
  }
}

export async function findChatSession(id: string): Promise<ChatSession | null> {
  try {
    const db = await ensureNeon();
    if (db) return await readNeonSession(id);
  } catch (error) {
    console.error("Neon chat read failed", error);
  }

  const store = await readFileStore();
  const session = store.sessions[id];
  return session ? normalizeSession(session) : null;
}

export async function readChatSession(id: string) {
  return (await findChatSession(id)) ?? emptySession(id);
}

const VISITOR_EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const VISITOR_PHONE = /(?:\+\d{8,15})|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{10,15}\b/g;

export function restrictStoredSession(session: ChatSession): ChatSession {
  if (chatRetentionDays()) return session;
  const requirements = { ...session.assistantState.requirements };
  const givenName = visitorGivenName(requirements.name);
  delete requirements.email;
  delete requirements.phone;
  delete requirements.name;
  if (givenName) requirements.name = givenName;
  const assistantState = { ...session.assistantState, requirements };
  if (session.status === "expired" || session.status === "ended") delete assistantState.sessionContact;
  return {
    ...session,
    phone: null,
    assistantState,
    messages: session.messages.map((message) => ({
      ...message,
      content: message.content
        .replace(VISITOR_EMAIL, (match) => (match.toLowerCase().endsWith("@vezewire.com") ? match : "[email]"))
        .replace(VISITOR_PHONE, "[phone]"),
    })),
  };
}

export async function saveChatSession(session: ChatSession) {
  const next = restrictStoredSession({ ...session, updatedAt: new Date().toISOString() });

  try {
    await writeNeonSession(next);
  } catch (error) {
    console.error("Neon chat write failed", error);
  }

  return withFileStore((store) => ({
    store: { sessions: { ...store.sessions, [next.id]: next } },
    result: next,
  }));
}

export async function resetChatSession(id: string) {
  return saveChatSession(emptySession(id));
}

export function chatRetentionDays() {
  const raw = process.env.CHAT_RETENTION_DAYS?.trim();
  if (!raw) return null;
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > 3650) return null;
  return days;
}

export async function pruneExpiredChats(now = Date.now()) {
  const days = chatRetentionDays();
  if (!days) return { configured: false, removed: 0 };
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  let removed = 0;

  await withFileStore((store) => {
    const sessions = { ...store.sessions };
    for (const [id, session] of Object.entries(sessions)) {
      if (Date.parse(session.updatedAt) < cutoff) {
        delete sessions[id];
        removed += 1;
      }
    }
    return { store: { sessions }, result: undefined };
  });

  try {
    const db = await ensureNeon();
    if (db) {
      const cutoffIso = new Date(cutoff).toISOString();
      await db`DELETE FROM chat_messages WHERE session_id IN (SELECT id FROM chat_sessions WHERE updated_at < ${cutoffIso})`;
      await db`DELETE FROM chat_sessions WHERE updated_at < ${cutoffIso}`;
    }
  } catch (error) {
    console.error("Chat retention cleanup failed", error instanceof Error ? error.name : "error");
  }

  return { configured: true, removed };
}
