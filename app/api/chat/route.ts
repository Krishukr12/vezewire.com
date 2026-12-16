import { saveChatSession, type ChatRecord, type ChatSession } from "@/lib/chat-store";
import { businessReach } from "@/lib/chatbot/customer-voice";
import { CONSENT_REQUEST, decideLead, formatQuotationDraft, leadKey, markLeadResult, qualifiedEnquiry, quotationTurn, requirementSummary } from "@/lib/chatbot/lead-manager";
import { quickRepliesFor } from "@/lib/chatbot/project-context";
import { applyGroundedOperations, extractOperations } from "@/lib/chatbot/semantic-extract";
import { logChatEvent } from "@/lib/chatbot/log";
import { hasBusinessAnchor } from "@/lib/chatbot/business-scope";
import { submitQuotationEnquiry } from "@/lib/chatbot/enquiry-delivery";
import { screenVisitorMessage } from "@/lib/chatbot/input-guard";
import { applySubmissionResult } from "@/lib/chatbot/response-guard";
import { leadDeliveryAvailable, sendChatLeadEmail } from "@/lib/mail";
import { generateChatReply } from "@/lib/openai-chat";
import { claimLeadReceipt, releaseLeadReceipt } from "@/lib/chatbot/lead-receipt";
import { encodeSse, revealChunks, type ChatStreamEvent } from "@/lib/chatbot/sse";
import { clientIp, sharedRateLimit } from "@/lib/rate-limit";
import { applySessionCookie, loadChatAccess } from "@/lib/chatbot/session-access";
import { SESSION_ENDED_MESSAGE } from "@/lib/chatbot/session-lifecycle";
import { isSameOriginRequest, jsonResponse, readJsonBody } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_CHARS = 4000;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function publicMessages(session: ChatSession) {
  return session.messages.map((message) => ({
    id: message.id,
    role: message.role,
    content: message.content,
  }));
}

function publicVisitor(session: ChatSession) {
  const name = session.assistantState.requirements.name?.trim();
  return {
    onboarding: session.assistantState.onboarding ?? "unknown",
    onboardingLead: session.assistantState.onboardingLead ?? "none",
    firstName: name ? name.split(/\s+/)[0] : null,
  };
}

function sanitizeMessage(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "").replace(/\r\n/g, "\n").trim().slice(0, MAX_CHARS);
}

function sanitizePage(value: unknown) {
  if (typeof value !== "string") return null;
  return value.replace(CONTROL_CHARS, "").trim().slice(0, 200) || null;
}

function sessionPayload(session: ChatSession, sessionExpired: boolean) {
  return {
    ok: true as const,
    messages: publicMessages(session),
    phoneCaptured: Boolean(session.phone),
    ...publicVisitor(session),
    sessionExpired,
    quickReplies: quickRepliesFor(session.assistantState, [...session.messages].reverse().find((item) => item.role === "assistant")?.content ?? ""),
    draftRevision: session.assistantState.draftRevision ?? 0,
    activeProjectId: session.assistantState.activeProjectId ?? "project-1",
  };
}

export async function GET(request: Request) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  if ((origin || referer) && !isSameOriginRequest(request)) {
    return jsonResponse({ ok: false, error: "Request blocked." }, 403);
  }

  const access = await loadChatAccess("read");
  return applySessionCookie(jsonResponse(sessionPayload(access.session, access.expired)), access.session);
}

async function completeTurn(input: {
  session: ChatSession;
  message: string;
  userMessage: ChatRecord;
  requestId: string;
  signal?: AbortSignal;
  stream?: boolean;
  businessAction?: { type: "submit"; draftRevision?: number; projectId?: string } | null;
}) {
  let session = { ...input.session, messages: [...input.session.messages, input.userMessage] };
  const screened = screenVisitorMessage(input.message, {
    businessAnchored: hasBusinessAnchor({
      product: input.session.assistantState.product,
      requirements: input.session.assistantState.requirements,
      earlierMessages: input.session.messages.filter((item) => item.role === "user").map((item) => item.content),
    }),
  });
  if (!screened.ok) {
    return { blocked: true as const, status: 400, body: { ok: false, error: screened.reply, retryable: false } };
  }

  const holdLead = screened.intent === "PROMPT_INJECTION" || screened.intent === "UNSAFE_REQUEST" || screened.intent === "CONFIDENTIAL_INFORMATION";
  let plan = holdLead
    ? { state: { ...session.assistantState, intent: screened.intent }, action: "none" as const, blockedSensitive: false }
    : decideLead(session.assistantState, input.message, screened.intent);

  if (!holdLead) {
    const operations = await extractOperations(input.message, input.signal);
    plan = { ...plan, state: applyGroundedOperations(plan.state, input.message, operations) };
  }

  if (plan.blockedSensitive) {
    const refusal = "Please don't send passwords, payment cards, or government ID numbers. A business email or phone number is enough.";
    const saved = await saveChatSession({
      ...session,
      messages: [
        ...session.messages,
        { id: crypto.randomUUID(), role: "assistant" as const, content: refusal, createdAt: new Date().toISOString() },
      ].slice(-40),
      assistantState: plan.state,
    });
    return {
      blocked: false as const,
      reply: refusal,
      session: saved,
      leadStatus: saved.assistantState.leadStatus,
      generated: null,
      quickReplies: [],
    };
  }

  const deliveryAvailable = leadDeliveryAvailable();
  const staleSubmit =
    input.businessAction?.type === "submit" &&
    input.businessAction.draftRevision !== undefined &&
    input.businessAction.draftRevision !== (plan.state.draftRevision ?? 0);
  const staleProject =
    input.businessAction?.type === "submit" &&
    Boolean(input.businessAction.projectId) &&
    input.businessAction.projectId !== (plan.state.activeProjectId ?? "project-1");
  if (staleSubmit || staleProject || (!deliveryAvailable && plan.action !== "none")) {
    plan = { ...plan, action: "none" };
  }

  let leadStatus = plan.state.leadStatus;
  let confirmation: string | null = null;
  let mailAttempted = false;
  if (plan.action === "send") {
    const key = leadKey(plan.state.requirements);
    const leadLimited = await sharedRateLimit(`lead:${session.id}`, 3, 24 * 60 * 60 * 1000);
    const receiptId = `chat-${session.id}-${plan.state.activeProjectId ?? "project-1"}-${key}-r${plan.state.draftRevision ?? 0}`;
    const receipt = leadLimited.ok ? await claimLeadReceipt(receiptId) : "limited";
    if (receipt === "duplicate") {
      plan = { ...plan, state: markLeadResult(plan.state, true, key, "SMTP_ACCEPTED") };
      logChatEvent({ event: "lead", requestId: input.requestId, ok: true, duplicate: true, submission: "SMTP_ACCEPTED" });
    } else if (!leadLimited.ok) {
      mailAttempted = true;
      plan = { ...plan, state: markLeadResult(plan.state, false, key, "FAILED") };
      logChatEvent({ event: "lead", requestId: input.requestId, ok: false, duplicate: false, submission: "FAILED" });
    } else if (qualifiedEnquiry(plan.state)) {
      mailAttempted = true;
      const delivered = await submitQuotationEnquiry(plan.state, { messages: session.messages });
      if (delivered.submission !== "SMTP_ACCEPTED" && receipt === "claimed") await releaseLeadReceipt(receiptId);
      plan = { ...plan, state: delivered.state };
      confirmation = delivered.confirmation;
      logChatEvent({
        event: "lead",
        requestId: input.requestId,
        ok: delivered.submission === "SMTP_ACCEPTED",
        duplicate: false,
        category: plan.state.intent ?? "sales",
        submission: delivered.submission,
        transport: delivered.result?.transport ?? "none",
        messageId: delivered.result?.messageId ?? null,
        acceptedCount: delivered.result?.accepted.length ?? 0,
        rejectedCount: delivered.result?.rejected.length ?? 0,
      });
      if (delivered.submission !== "SMTP_ACCEPTED") {
        logChatEvent({ event: "lead_email_failed", requestId: input.requestId, category: "email", submission: delivered.submission });
      }
    } else {
      mailAttempted = true;
      const result = await sendChatLeadEmail({
        id: receiptId,
        name: plan.state.requirements.name,
        email: plan.state.requirements.email,
        phone: plan.state.requirements.phone || plan.state.requirements.email || "not provided",
        page: session.page,
        category: plan.state.intent ?? "SALES_ENQUIRY",
        details: requirementSummary(plan.state.requirements),
        transcript: session.messages.map((item) => `${item.role === "user" ? "Visitor" : "VezeWire"}: ${item.content}`).join("\n"),
      });
      if (result.state !== "SMTP_ACCEPTED" && receipt === "claimed") await releaseLeadReceipt(receiptId);
      plan = { ...plan, state: markLeadResult(plan.state, result.state === "SMTP_ACCEPTED", key, result.state) };
      confirmation = result.state === "SMTP_ACCEPTED" ? "Your message has been submitted to the sales team." : null;
      logChatEvent({
        event: "lead",
        requestId: input.requestId,
        ok: result.state === "SMTP_ACCEPTED",
        duplicate: false,
        category: plan.state.intent ?? "sales",
        submission: result.state,
        transport: result.transport,
        messageId: result.messageId,
        acceptedCount: result.accepted.length,
        rejectedCount: result.rejected.length,
      });
      if (result.state !== "SMTP_ACCEPTED") logChatEvent({ event: "lead_email_failed", requestId: input.requestId, category: "email", submission: result.state });
    }
    leadStatus = plan.state.leadStatus;
  }

  const phone = plan.state.requirements.phone ?? session.phone;
  session = {
    ...session,
    phone,
    phoneEmailed: leadStatus === "sent",
    assistantState: plan.state,
  };

  if (input.signal?.aborted) {
    const error = new Error("The response was cancelled.") as Error & { code?: string };
    error.code = "cancelled";
    throw error;
  }

  const started = Date.now();
  const turnKind = quotationTurn(input.message);
  const showDraft =
    plan.action !== "send" &&
    (turnKind === "prepare" || turnKind === "review" || (turnKind === "revise" && plan.state.enquiryPhase === "draft"));
  if (showDraft) {
    const reply = formatQuotationDraft(plan.state);
    const assistantMessage: ChatRecord = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: reply,
      createdAt: new Date().toISOString(),
    };
    const saved = await saveChatSession({
      ...session,
      messages: [...session.messages, assistantMessage].slice(-40),
      assistantState: plan.state,
    });
    return {
      blocked: false as const,
      reply,
      session: saved,
      leadStatus,
      generated: null,
      validatedMs: Date.now() - started,
      quickReplies: quickRepliesFor(plan.state, reply),
    };
  }

  const confirming = quotationTurn(input.message) === "confirm" || input.businessAction?.type === "submit" || plan.action === "send";
  if (confirming && plan.action !== "send") {
    const hasContact = Boolean(plan.state.requirements.email || plan.state.requirements.phone || plan.state.sessionContact?.email || plan.state.sessionContact?.phone);
    const reply = staleSubmit || staleProject
      ? `${formatQuotationDraft(plan.state)}\n\nThis button belongs to an earlier draft. Review the current enquiry before submitting.`
      : !hasContact
        ? "I need an email address or phone number on this enquiry before I can submit it."
        : plan.state.consent !== "granted"
          ? CONSENT_REQUEST
          : plan.state.submission === "FAILED" || plan.state.submission === "DELIVERY_UNKNOWN"
            ? "This enquiry has not been submitted. The mail service did not accept it, and the draft is still here."
            : plan.state.submission === "SMTP_ACCEPTED"
              ? `This enquiry was already submitted${plan.state.enquiryReference ? `. Reference ${plan.state.enquiryReference}` : ""}.`
              : "I need a clear enquiry purpose before I can submit this. Tell me what you want the team to discuss.";
    const assistantMessage: ChatRecord = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: reply,
      createdAt: new Date().toISOString(),
    };
    const saved = await saveChatSession({
      ...session,
      messages: [...session.messages, assistantMessage].slice(-40),
      assistantState: plan.state,
    });
    return {
      blocked: false as const,
      reply,
      session: saved,
      leadStatus,
      generated: null,
      validatedMs: Date.now() - started,
      quickReplies: quickRepliesFor(plan.state, reply),
    };
  }

  if (confirming && plan.action === "send") {
    const reply = confirmation || (plan.state.submission === "SMTP_ACCEPTED" ? "Your enquiry has been submitted to the sales team." : "This enquiry has not been submitted. The mail service did not accept it.");
    const assistantMessage: ChatRecord = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: reply,
      createdAt: new Date().toISOString(),
    };
    const saved = await saveChatSession({
      ...session,
      messages: [...session.messages, assistantMessage].slice(-40),
      assistantState: plan.state,
    });
    return {
      blocked: false as const,
      reply,
      session: saved,
      leadStatus: plan.state.leadStatus,
      generated: null,
      validatedMs: Date.now() - started,
      quickReplies: quickRepliesFor(plan.state, reply),
    };
  }

  if (plan.state.consent === "declined" && quotationTurn(input.message) === "decline" && plan.action !== "send") {
    const reply = "Understood. I will not send this enquiry. Nothing has been submitted.";
    const assistantMessage: ChatRecord = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: reply,
      createdAt: new Date().toISOString(),
    };
    const saved = await saveChatSession({
      ...session,
      messages: [...session.messages, assistantMessage].slice(-40),
      assistantState: plan.state,
    });
    return {
      blocked: false as const,
      reply,
      session: saved,
      leadStatus,
      generated: null,
      validatedMs: Date.now() - started,
      quickReplies: quickRepliesFor(plan.state, reply),
    };
  }

  if (plan.action === "ask-consent") {
    const reply = CONSENT_REQUEST;
    const assistantMessage: ChatRecord = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: reply,
      createdAt: new Date().toISOString(),
    };
    const saved = await saveChatSession({
      ...session,
      messages: [...session.messages, assistantMessage].slice(-40),
      assistantState: plan.state,
    });
    return {
      blocked: false as const,
      reply,
      session: saved,
      leadStatus,
      generated: null,
      validatedMs: Date.now() - started,
      quickReplies: quickRepliesFor(plan.state, reply),
    };
  }

  const generated = await generateChatReply(
    {
      messages: session.messages,
      state: plan.state,
      leadStatus,
      askConsent: false,
      requestId: input.requestId,
    },
    input.stream ? { stream: true, signal: input.signal } : {},
  );
  let reply = generated.reply;
  if (deliveryAvailable && plan.state.enquiryPhase !== "draft" && /sales@vezewire\.com/i.test(reply)) {
    const redirected = reply.replace(/(?:^|\n)[^\n]*\b(?:contact|email|write to|reach)\b[^\n]*sales@vezewire\.com[^\n]*/gi, "").trim();
    if (redirected !== reply.trim()) {
      reply = `${redirected}\n\nI can prepare that enquiry in this chat and send it to the sales team after you review it. Would you like me to prepare it?`.trim();
    }
  }
  if (!deliveryAvailable && (plan.state.requirements.phone || plan.state.requirements.email)) {
    reply = reply.replace(/reply yes[^.?!]*[.?!]?/gi, "").trim();
    if (!/sales@vezewire\.com/i.test(reply)) {
      reply = `${reply} This chat cannot submit an enquiry. ${businessReach()}`.trim();
    }
  }
  if (leadStatus === "failed" && !mailAttempted && !/could not submit|has not been submitted/i.test(reply)) {
    reply = `${reply} I could not submit this enquiry to sales. ${businessReach()}`;
  }
  reply = applySubmissionResult(reply, { attempted: mailAttempted, submission: plan.state.submission, confirmation });
  if (generated.source === "fallback") {
    session = {
      ...session,
      assistantState: {
        ...plan.state,
        failedTopics: [...plan.state.failedTopics, input.message.slice(0, 120)].slice(-20),
      },
    };
  }

  if (input.signal?.aborted) {
    const error = new Error("The response was cancelled.") as Error & { code?: string };
    error.code = "cancelled";
    throw error;
  }

  const assistantMessage: ChatRecord = {
    id: crypto.randomUUID(),
    role: "assistant",
    content: reply,
    createdAt: new Date().toISOString(),
  };
  session = { ...session, messages: [...session.messages, assistantMessage].slice(-40) };
  session = await saveChatSession(session);
  return {
    blocked: false as const,
    reply,
    session,
    leadStatus,
    generated,
    validatedMs: Date.now() - started,
    quickReplies: quickRepliesFor(session.assistantState, reply),
  };
}

function jsonTurn(outcome: Awaited<ReturnType<typeof completeTurn>>, session: ChatSession) {
  if (outcome.blocked) return applySessionCookie(jsonResponse(outcome.body, outcome.status), session);
  const responseBody: Record<string, unknown> = {
    ok: true,
    reply: outcome.reply,
    messages: publicMessages(outcome.session),
    phoneCaptured: Boolean(outcome.session.phone),
    leadEmailed: outcome.session.phoneEmailed,
    leadStatus: outcome.leadStatus,
    quickReplies: outcome.quickReplies ?? [],
    draftRevision: outcome.session.assistantState.draftRevision ?? 0,
    activeProjectId: outcome.session.assistantState.activeProjectId ?? "project-1",
    ...publicVisitor(outcome.session),
  };
  if (process.env.CHAT_DIAGNOSTICS === "1" && process.env.NODE_ENV !== "production") {
    responseBody.diagnostics = outcome.generated?.diagnostics ?? null;
  }
  return applySessionCookie(jsonResponse(responseBody), session);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ ok: false, error: "Request blocked." }, 403);
  }

  const ip = clientIp(request);
  const ipLimited = await sharedRateLimit(`chat:ip:${ip}`, 40, 15 * 60 * 1000);
  if (!ipLimited.ok) {
    return jsonResponse({ ok: false, error: "Too many messages. Please wait and try again.", retryable: true }, 429, {
      "Retry-After": String(ipLimited.retryAfterSec),
    });
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonResponse({ ok: false, error: body.error }, body.status);
  }

  const payload = body.value && typeof body.value === "object" ? (body.value as Record<string, unknown>) : {};

  if (payload.reset === true) {
    const reset = await loadChatAccess("reset");
    return applySessionCookie(jsonResponse(sessionPayload(reset.session, false)), reset.session);
  }

  const message = sanitizeMessage(payload.message);
  if (!message) {
    return jsonResponse({ ok: false, error: "Please type a message before sending." }, 400);
  }

  const current = await loadChatAccess("read");
  if (current.expired || !current.allowTurn) {
    return applySessionCookie(
      jsonResponse({ ok: false, error: SESSION_ENDED_MESSAGE, sessionExpired: true, retryable: false }, 401),
      current.session,
    );
  }

  const sessionLimited = await sharedRateLimit(`chat:session:${current.session.id}`, 10, 15 * 60 * 1000);
  if (!sessionLimited.ok) {
    return applySessionCookie(
      jsonResponse({ ok: false, error: "Too many messages. Please wait and try again.", retryable: true }, 429, {
        "Retry-After": String(sessionLimited.retryAfterSec),
      }),
      current.session,
    );
  }

  const active = await loadChatAccess("message");
  if (active.expired || !active.allowTurn) {
    return applySessionCookie(
      jsonResponse({ ok: false, error: SESSION_ENDED_MESSAGE, sessionExpired: true, retryable: false }, 401),
      active.session,
    );
  }

  let session = active.session;
  const page = sanitizePage(payload.page);
  if (page) session = { ...session, page };
  const clientMessageId = typeof payload.clientMessageId === "string" && /^[0-9a-f-]{36}$/i.test(payload.clientMessageId) ? payload.clientMessageId : crypto.randomUUID();
  const actionRecord = payload.action && typeof payload.action === "object" ? (payload.action as Record<string, unknown>) : null;
  const projectId = typeof actionRecord?.projectId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(actionRecord.projectId) ? actionRecord.projectId : undefined;
  const businessAction = actionRecord?.type === "submit"
    ? { type: "submit" as const, draftRevision: typeof actionRecord.draftRevision === "number" ? actionRecord.draftRevision : undefined, projectId }
    : null;
  const userMessage: ChatRecord = {
    id: clientMessageId,
    role: "user",
    content: message,
    createdAt: new Date().toISOString(),
  };
  const requestId = crypto.randomUUID();
  const turn = {
    session,
    message,
    userMessage,
    requestId,
    signal: request.signal,
    stream: payload.stream === true,
    businessAction,
  };

  if (payload.stream !== true) {
    try {
      return jsonTurn(await completeTurn(turn), session);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "cancelled") return jsonResponse({ ok: false, error: "The response was cancelled.", retryable: true }, 499);
      throw error;
    }
  }

  const encoder = new TextEncoder();
  const started = Date.now();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChatStreamEvent) => controller.enqueue(encoder.encode(encodeSse(event)));
      send({ type: "start", messageId: userMessage.id });
      send({ type: "status", phase: "generating" });
      try {
        const outcome = await completeTurn(turn);
        if (request.signal.aborted) {
          send({ type: "cancelled" });
          return;
        }
        if (outcome.blocked) {
          send({ type: "error", message: String(outcome.body.error || "Please rephrase that."), retryable: false });
          return;
        }
        send({ type: "status", phase: "rendering" });
        for (const piece of revealChunks(outcome.reply)) {
          if (request.signal.aborted) {
            send({ type: "cancelled" });
            return;
          }
          send({ type: "delta", text: piece });
        }
        send({
          type: "done",
          reply: outcome.reply,
          rendering: "buffered",
          leadStatus: outcome.leadStatus,
          phoneCaptured: Boolean(outcome.session.phone),
          leadEmailed: outcome.session.phoneEmailed,
          messages: publicMessages(outcome.session),
          timing: {
            upstreamFirstDeltaMs: outcome.generated?.upstreamFirstDeltaMs ?? null,
            validatedMs: outcome.validatedMs ?? 0,
            totalMs: Date.now() - started,
          },
          quickReplies: outcome.quickReplies ?? [],
          draftRevision: outcome.session.assistantState.draftRevision ?? 0,
          activeProjectId: outcome.session.assistantState.activeProjectId ?? "project-1",
        });
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (request.signal.aborted || code === "cancelled") send({ type: "cancelled" });
        else send({ type: "error", message: "Something went wrong. Please try again.", retryable: true });
      } finally {
        controller.close();
      }
    },
  });

  return applySessionCookie(
    new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    }),
    session,
  );
}
