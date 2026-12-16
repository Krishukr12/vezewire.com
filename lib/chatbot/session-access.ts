import { cookies } from "next/headers";
import { findChatSession, saveChatSession, type ChatSession } from "@/lib/chat-store";
import { CHAT_SESSION_COOKIE, chatSessionCookie, planSessionAccess, type SessionAction } from "@/lib/chatbot/session-lifecycle";

const UUID = /^[0-9a-f-]{36}$/i;

export async function readChatCookieId() {
  const jar = await cookies();
  const value = jar.get(CHAT_SESSION_COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

export async function loadChatAccess(action: SessionAction, now = Date.now()) {
  const cookieId = await readChatCookieId();
  const stored = cookieId ? await findChatSession(cookieId) : null;
  const plan = planSessionAccess({ cookieId, stored, now, action });
  if (plan.retire) await saveChatSession(plan.retire);
  if (plan.persist) await saveChatSession(plan.session);
  return plan;
}

export function applySessionCookie(response: Response, session: ChatSession, now = Date.now()) {
  response.headers.append("Set-Cookie", chatSessionCookie(session, now));
  return response;
}
