import assert from "node:assert/strict";
import test from "node:test";
import type { ChatSession } from "@/lib/chat-store";
import { decideLead } from "@/lib/chatbot/lead-manager";
import {
  assessSession,
  chatSessionCookie,
  createChatSession,
  planSessionAccess,
  renewChatSession,
  retireChatSession,
  sessionLimits,
  visibleTranscript,
} from "@/lib/chatbot/session-lifecycle";
import { emptyAssistantState } from "@/lib/chatbot/types";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

function namedSession(now = 0): ChatSession {
  const session = createChatSession("browser-a", now);
  session.messages = [{ id: "m1", role: "user", content: "50 communication cable harnesses to Seattle", createdAt: new Date(now).toISOString() }];
  session.assistantState = {
    ...emptyAssistantState(),
    onboarding: "registered",
    requirements: { name: "David", email: "david@example.com" },
    product: "communication cable harness",
    leadStatus: "sent",
    submission: "SMTP_ACCEPTED",
    leadKey: "david@example.com",
  };
  return session;
}

test("session limits default to 30 idle minutes and 24 hours", () => {
  assert.equal(sessionLimits({}).idleMinutes, 30);
  assert.equal(sessionLimits({}).maxHours, 24);
  assert.equal(sessionLimits({ CHAT_SESSION_IDLE_TIMEOUT_MINUTES: "15", CHAT_SESSION_MAX_LIFETIME_HOURS: "12" }).idleMinutes, 15);
  assert.equal(sessionLimits({ CHAT_SESSION_IDLE_TIMEOUT_MINUTES: "15", CHAT_SESSION_MAX_LIFETIME_HOURS: "12" }).maxHours, 12);
  assert.equal(sessionLimits({ CHAT_SESSION_IDLE_TIMEOUT_MINUTES: "no", CHAT_SESSION_MAX_LIFETIME_HOURS: "0" }).idleMinutes, 30);
  assert.equal(sessionLimits({ CHAT_SESSION_IDLE_TIMEOUT_MINUTES: "1.5", CHAT_SESSION_MAX_LIFETIME_HOURS: "-4" }).maxHours, 24);
});

test("a session stays valid at 10 and 29 minutes and expires at 30", () => {
  const session = namedSession(0);
  assert.equal(assessSession(session, 10 * MINUTE).valid, true);
  assert.equal(assessSession(session, 29 * MINUTE).valid, true);
  const expired = assessSession(session, 30 * MINUTE);
  assert.equal(expired.valid, false);
  if (!expired.valid) assert.equal(expired.reason, "idle");
});

test("a customer message renews the idle deadline without moving the 24 hour limit", () => {
  const session = namedSession(0);
  const renewed = planSessionAccess({ cookieId: session.id, stored: session, now: 25 * MINUTE, action: "message" });
  assert.equal(renewed.allowTurn, true);
  assert.equal(renewed.session.expiresAt, session.expiresAt);
  assert.equal(assessSession(renewed.session, 25 * MINUTE + 29 * MINUTE).valid, true);
  assert.equal(assessSession(renewed.session, 25 * MINUTE + 30 * MINUTE).valid, false);
  const absolute = assessSession(renewChatSession(session, 24 * HOUR - MINUTE), 24 * HOUR);
  assert.equal(absolute.valid, false);
  if (!absolute.valid) assert.equal(absolute.reason, "absolute");
});

test("reading, navigation, and polling do not renew a session", () => {
  const session = namedSession(0);
  for (const label of ["refresh", "navigation", "poll"]) {
    const read = planSessionAccess({ cookieId: session.id, stored: session, now: 10 * MINUTE, action: "read" });
    assert.equal(read.persist, false, label);
    assert.equal(read.session.lastActivityAt, session.lastActivityAt, label);
    assert.equal(read.session.id, session.id, label);
    assert.equal(visibleTranscript(read.session, 10 * MINUTE)[0]?.content, session.messages[0]?.content, label);
  }
});

test("an expired session starts a new onboarding record and hides the old transcript", () => {
  const session = namedSession(0);
  const nextDay = planSessionAccess({
    cookieId: session.id,
    stored: session,
    now: 25 * HOUR,
    action: "read",
    idFactory: () => "browser-b",
  });
  assert.equal(nextDay.expired, true);
  assert.equal(nextDay.allowTurn, false);
  assert.equal(nextDay.session.id, "browser-b");
  assert.equal(nextDay.session.messages.length, 0);
  assert.equal(nextDay.session.assistantState.onboarding, "unknown");
  assert.equal(nextDay.session.assistantState.requirements.email, undefined);
  assert.equal(nextDay.session.assistantState.requirements.name, undefined);
  assert.equal(visibleTranscript(session, 25 * HOUR).length, 0);
  assert.notEqual(nextDay.retire?.status, "active");
});

test("start over invalidates the previous session id", () => {
  const session = namedSession(0);
  const reset = planSessionAccess({
    cookieId: session.id,
    stored: session,
    now: 5 * MINUTE,
    action: "reset",
    idFactory: () => "fresh-session",
  });
  assert.equal(reset.replaced, true);
  assert.equal(reset.session.id, "fresh-session");
  assert.equal(reset.session.assistantState.onboarding, "unknown");
  assert.equal(reset.session.assistantState.requirements.name, undefined);
  assert.equal(reset.retire?.status, "ended");
  assert.equal(assessSession(reset.retire as ChatSession, 5 * MINUTE).valid, false);
  assert.equal(visibleTranscript(reset.retire as ChatSession, 5 * MINUTE).length, 0);
  const replay = planSessionAccess({ cookieId: session.id, stored: reset.retire, now: 6 * MINUTE, action: "message" });
  assert.equal(replay.allowTurn, false);
  assert.equal(replay.session.assistantState.requirements.email, undefined);
});

test("an expired session cannot continue an old quotation and a new session does not resend it", () => {
  const session = namedSession(0);
  const receipts = new Set(["chat-browser-a-david@example.com"]);
  const attempt = planSessionAccess({
    cookieId: session.id,
    stored: session,
    now: 31 * MINUTE,
    action: "message",
    idFactory: () => "after-idle",
  });
  assert.equal(attempt.allowTurn, false);
  assert.equal(attempt.session.id, "after-idle");
  assert.equal(attempt.session.assistantState.leadStatus, "none");
  assert.equal(receipts.has("chat-browser-a-david@example.com"), true);
  const retired = retireChatSession(session, 31 * MINUTE, "idle");
  assert.equal(receipts.has("chat-browser-a-david@example.com"), true);
  assert.equal(retired.assistantState.leadKey, "david@example.com");
  const again = decideLead(attempt.session.assistantState, "I consent to being contacted. Please submit my quotation enquiry.", "REQUEST_FOR_QUOTATION");
  assert.notEqual(again.action, "send");
});

test("onboarding activity renews the idle deadline", () => {
  const session = namedSession(0);
  const onboard = planSessionAccess({ cookieId: session.id, stored: session, now: 20 * MINUTE, action: "onboarding" });
  assert.equal(onboard.allowTurn, true);
  assert.notEqual(onboard.session.lastActivityAt, session.lastActivityAt);
  assert.equal(assessSession(onboard.session, 20 * MINUTE + 29 * MINUTE).valid, true);
});

test("a long in-flight reply keeps the session that was valid when generation started", () => {
  const session = namedSession(0);
  const started = renewChatSession(session, 29 * MINUTE);
  assert.equal(assessSession(started, 29 * MINUTE + 10 * MINUTE).valid, true);
  assert.equal(assessSession(session, 29 * MINUTE + 10 * MINUTE).valid, false);
});

test("separate browsers do not share conversation state", () => {
  const alpha = namedSession(0);
  const beta = createChatSession("browser-b", 0);
  beta.messages = [{ id: "b1", role: "user", content: "medical cable only", createdAt: new Date(0).toISOString() }];
  const left = planSessionAccess({ cookieId: alpha.id, stored: alpha, now: MINUTE, action: "read" });
  const right = planSessionAccess({ cookieId: beta.id, stored: beta, now: MINUTE, action: "read" });
  assert.equal(left.session.messages[0]?.content.includes("Seattle"), true);
  assert.equal(right.session.messages[0]?.content, "medical cable only");
  assert.notEqual(left.session.id, right.session.id);
});

test("legacy sessions without timestamps do not reveal history", () => {
  const legacy = {
    ...namedSession(0),
    createdAt: undefined,
    lastActivityAt: undefined,
    expiresAt: undefined,
    status: undefined,
  };
  const verdict = assessSession(legacy, 0);
  assert.equal(verdict.valid, false);
  if (!verdict.valid) assert.equal(verdict.reason, "legacy");
  const rotated = planSessionAccess({ cookieId: "browser-a", stored: legacy, now: 0, action: "read", idFactory: () => "safe-new" });
  assert.equal(rotated.expired, true);
  assert.equal(rotated.allowTurn, false);
  assert.equal(rotated.session.messages.length, 0);
  assert.equal(visibleTranscript(legacy, 0).length, 0);
});

test("a restarted process still treats a retired session as unusable", () => {
  const retired = retireChatSession(namedSession(0), 30 * MINUTE, "idle");
  const restored = JSON.parse(JSON.stringify(retired)) as ChatSession;
  const verdict = assessSession(restored, 31 * MINUTE);
  assert.equal(verdict.valid, false);
  assert.equal(visibleTranscript(restored, 31 * MINUTE).length, 0);
  const replay = planSessionAccess({ cookieId: restored.id, stored: restored, now: 31 * MINUTE, action: "message", idFactory: () => "after-restart" });
  assert.equal(replay.allowTurn, false);
  assert.equal(replay.session.id, "after-restart");
});

test("the session cookie is httpOnly, lax, and limited to the remaining lifetime", () => {
  const session = namedSession(0);
  const production = chatSessionCookie(session, 0, true);
  assert.match(production, /HttpOnly/);
  assert.match(production, /SameSite=Lax/);
  assert.match(production, /Secure/);
  assert.match(production, /Max-Age=86400/);
  assert.doesNotMatch(production, /Max-Age=31536000/);
  const development = chatSessionCookie(session, 0, false);
  assert.match(development, /HttpOnly/);
  assert.doesNotMatch(development, /Secure/);
});
