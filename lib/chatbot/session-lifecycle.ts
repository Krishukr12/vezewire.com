import { emptyAssistantState } from "@/lib/chatbot/types";
import type { ChatSession } from "@/lib/chat-store";

export const CHAT_SESSION_COOKIE = "vw_cid";
export const SESSION_ENDED_MESSAGE =
  "Your previous chat session has ended due to inactivity. Start a new conversation whenever you're ready.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_IDLE_MINUTES = 30;
const DEFAULT_MAX_HOURS = 24;

export type SessionAction = "read" | "message" | "onboarding" | "reset";
export type SessionEndReason = "legacy" | "idle" | "absolute" | "ended" | "expired";

export type SessionVerdict =
  | { valid: true; idleDeadline: number; absoluteDeadline: number }
  | { valid: false; reason: SessionEndReason };

export type SessionAccessPlan = {
  session: ChatSession;
  retire: ChatSession | null;
  expired: boolean;
  allowTurn: boolean;
  replaced: boolean;
  persist: boolean;
  reason: SessionEndReason | null;
};

type Env = Record<string, string | undefined>;

function integerInRange(value: string | undefined, fallback: number, min: number, max: number) {
  if (value === undefined || value.trim() === "") return fallback;
  if (!/^\d+$/.test(value.trim())) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export function sessionLimits(env: Env = process.env) {
  const idleMinutes = integerInRange(env.CHAT_SESSION_IDLE_TIMEOUT_MINUTES, DEFAULT_IDLE_MINUTES, 1, 24 * 60);
  const maxHours = integerInRange(env.CHAT_SESSION_MAX_LIFETIME_HOURS, DEFAULT_MAX_HOURS, 1, 24 * 14);
  return {
    idleMinutes,
    maxHours,
    idleMs: idleMinutes * 60 * 1000,
    maxMs: maxHours * 60 * 60 * 1000,
  };
}

function parsedTime(value: string | null | undefined) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function assessSession(session: ChatSession, now = Date.now(), env: Env = process.env): SessionVerdict {
  if (session.status === "ended") return { valid: false, reason: "ended" };
  if (session.status === "expired") return { valid: false, reason: "expired" };
  const created = parsedTime(session.createdAt);
  const last = parsedTime(session.lastActivityAt);
  const absolute = parsedTime(session.expiresAt);
  if (created === null || last === null || absolute === null) return { valid: false, reason: "legacy" };
  if (now >= absolute) return { valid: false, reason: "absolute" };
  const idleDeadline = last + sessionLimits(env).idleMs;
  if (now >= idleDeadline) return { valid: false, reason: "idle" };
  return { valid: true, idleDeadline, absoluteDeadline: absolute };
}

export function createChatSession(id: string, now = Date.now(), env: Env = process.env): ChatSession {
  const stamp = new Date(now).toISOString();
  return {
    id,
    phone: null,
    phoneEmailed: false,
    page: null,
    messages: [],
    assistantState: emptyAssistantState(),
    updatedAt: stamp,
    createdAt: stamp,
    lastActivityAt: stamp,
    expiresAt: new Date(now + sessionLimits(env).maxMs).toISOString(),
    status: "active",
    endedAt: null,
  };
}

export function renewChatSession(session: ChatSession, now = Date.now()): ChatSession {
  return {
    ...session,
    lastActivityAt: new Date(now).toISOString(),
    status: "active",
    endedAt: null,
  };
}

export function retireChatSession(session: ChatSession, now = Date.now(), reason: SessionEndReason = "expired"): ChatSession {
  const status = session.status === "ended" || reason === "ended" ? "ended" : "expired";
  return {
    ...session,
    status,
    endedAt: session.endedAt ?? new Date(now).toISOString(),
    assistantState: { ...session.assistantState, sessionContact: undefined },
  };
}

export function visibleTranscript(session: ChatSession, now = Date.now(), env: Env = process.env) {
  return assessSession(session, now, env).valid ? session.messages : [];
}

export function cookieMaxAgeSeconds(session: ChatSession, now = Date.now()) {
  const absolute = parsedTime(session.expiresAt);
  if (absolute === null) return 60;
  return Math.max(60, Math.ceil((absolute - now) / 1000));
}

export function chatSessionCookie(session: ChatSession, now = Date.now(), production = process.env.NODE_ENV === "production") {
  const secure = production ? "; Secure" : "";
  return `${CHAT_SESSION_COOKIE}=${session.id}; Path=/; Max-Age=${cookieMaxAgeSeconds(session, now)}; HttpOnly; SameSite=Lax${secure}`;
}

export function planSessionAccess(input: {
  cookieId: string | null;
  stored: ChatSession | null;
  now?: number;
  action: SessionAction;
  idFactory?: () => string;
  env?: Env;
}): SessionAccessPlan {
  const now = input.now ?? Date.now();
  const env = input.env;
  const nextId = input.idFactory ?? (() => crypto.randomUUID());
  const cookieId = input.cookieId && UUID.test(input.cookieId) ? input.cookieId : null;

  if (input.action === "reset") {
    const retire = input.stored
      ? retireChatSession(input.stored, now, assessSession(input.stored, now, env).valid ? "ended" : input.stored.status === "ended" ? "ended" : "expired")
      : null;
    return {
      session: createChatSession(nextId(), now, env),
      retire,
      expired: false,
      allowTurn: false,
      replaced: true,
      persist: true,
      reason: "ended",
    };
  }

  if (!input.stored) {
    return {
      session: createChatSession(cookieId ?? nextId(), now, env),
      retire: null,
      expired: false,
      allowTurn: true,
      replaced: cookieId === null,
      persist: true,
      reason: null,
    };
  }

  const verdict = assessSession(input.stored, now, env);
  if (!verdict.valid) {
    return {
      session: createChatSession(nextId(), now, env),
      retire: retireChatSession(input.stored, now, verdict.reason),
      expired: true,
      allowTurn: false,
      replaced: true,
      persist: true,
      reason: verdict.reason,
    };
  }

  const renew = input.action === "message" || input.action === "onboarding";
  return {
    session: renew ? renewChatSession(input.stored, now) : input.stored,
    retire: null,
    expired: false,
    allowTurn: true,
    replaced: false,
    persist: renew,
    reason: null,
  };
}
