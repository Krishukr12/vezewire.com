import { saveChatSession } from "@/lib/chat-store";
import { registerVisitor } from "@/lib/chatbot/onboarding";
import { applySessionCookie, loadChatAccess } from "@/lib/chatbot/session-access";
import { SESSION_ENDED_MESSAGE } from "@/lib/chatbot/session-lifecycle";
import { clientIp, sharedRateLimit } from "@/lib/rate-limit";
import { isSameOriginRequest, jsonResponse, readJsonBody } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ ok: false, error: "Request blocked." }, 403);
  }

  const current = await loadChatAccess("read");
  if (current.expired || !current.allowTurn) {
    return applySessionCookie(
      jsonResponse({ ok: false, error: SESSION_ENDED_MESSAGE, sessionExpired: true, retryable: false }, 401),
      current.session,
    );
  }

  const ip = clientIp(request);
  const limited = await sharedRateLimit(`chat-lead:${current.session.id}:${ip}`, 8, 60 * 60 * 1000);
  if (!limited.ok) {
    return applySessionCookie(jsonResponse({ ok: false, error: "Please wait before submitting contact details again.", retryable: true }, 429, {
      "Retry-After": String(limited.retryAfterSec),
    }), current.session);
  }

  const body = await readJsonBody(request);
  if (!body.ok) return applySessionCookie(jsonResponse({ ok: false, error: body.error }, body.status), current.session);
  const payload = body.value && typeof body.value === "object" ? (body.value as Record<string, unknown>) : {};
  const active = await loadChatAccess("onboarding");
  if (active.expired || !active.allowTurn) {
    return applySessionCookie(
      jsonResponse({ ok: false, error: SESSION_ENDED_MESSAGE, sessionExpired: true, retryable: false }, 401),
      active.session,
    );
  }
  const host = request.headers.get("host");
  const result = await registerVisitor(active.session, {
    mode: payload.mode,
    name: payload.name,
    email: payload.email,
    organization: payload.organization,
    consent: payload.consent,
    host,
  });
  if (result.status === "sent" || result.status === "failed" || result.status === "guest") {
    await saveChatSession(result.session);
  }
  return applySessionCookie(jsonResponse({
    ok: result.ok,
    status: result.status,
    message: result.message,
    retryable: result.retryable,
    onboarding: result.session.assistantState.onboarding,
    firstName: result.session.assistantState.requirements.name?.split(/\s+/)[0] ?? null,
    sessionExpired: false,
  }, result.status === "invalid" ? 400 : 200), result.session);
}
