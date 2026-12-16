import type { ChatRecord } from "@/lib/chat-store";
import { buildInstructions, outputTokenBudget } from "@/lib/chatbot/assistant-instructions";
import { assessBusinessScope, hasBusinessAnchor, isBareContinuation } from "@/lib/chatbot/business-scope";
import { personalizeReply, polishCustomerReply, visitorGivenName } from "@/lib/chatbot/customer-voice";
import { localReply } from "@/lib/chatbot/fallback-handler";
import { messageTopics, retrievalCategories } from "@/lib/chatbot/message-topics";
import { screenVisitorMessage } from "@/lib/chatbot/input-guard";
import { logChatEvent } from "@/lib/chatbot/log";
import { retrieveKnowledge } from "@/lib/chatbot/knowledge-retriever";
import { guardAssistantReply, restoreRetrievedFacts } from "@/lib/chatbot/response-guard";
import type { AssistantState, ChatIntent } from "@/lib/chatbot/types";

const BLOCK_MS = 10 * 60 * 1000;
let blockedUntil = 0;
let activeModelCalls = 0;
const MAX_MODEL_CALLS = 3;

type ResponseContent = { type?: string; text?: string; refusal?: string };
type ResponsePayload = {
  model?: string;
  status?: string;
  error?: { message?: string } | null;
  incomplete_details?: { reason?: string } | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    total_tokens?: number;
    output_tokens_details?: { reasoning_tokens?: number };
  };
  output?: Array<{ content?: ResponseContent[] }>;
  output_text?: string;
};

export type ChatDeps = {
  fetchImpl?: typeof fetch;
  env?: { key?: string; model?: string; base?: string };
  stream?: boolean;
  signal?: AbortSignal;
};

export type GeneratedReply = {
  reply: string;
  intent: ChatIntent;
  source: "model" | "fallback" | "guard";
  model: string | null;
  usage?: { input: number | null; output: number | null; total: number | null };
  latencyMs?: number;
  sources?: string[];
  upstreamFirstDeltaMs?: number | null;
  diagnostics?: ChatDiagnostics;
};

export type ChatDiagnostics = {
  intent: string;
  topics: string[];
  sources: string[];
  path: "model" | "fallback" | "guard";
  modelInvoked: boolean;
  modelStatus: string | null;
  guard: string[];
  fallbackReason: string | null;
  contextPresent: boolean;
  latencyMs: number;
  tokens: { input: number | null; output: number | null; total: number | null } | null;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function responseText(payload: ResponsePayload) {
  if (payload.output_text?.trim()) return payload.output_text.trim();
  const texts: string[] = [];
  const refusals: string[] = [];
  for (const item of payload.output ?? []) {
    for (const part of item.content ?? []) {
      if (part.type === "refusal") {
        if (part.refusal?.trim()) refusals.push(part.refusal.trim());
        continue;
      }
      if ((part.type === "output_text" || part.text) && part.text?.trim()) texts.push(part.text.trim());
    }
  }
  return texts.join("\n").trim() || refusals.join("\n").trim();
}

function historyInput(messages: ChatRecord[]) {
  return messages
    .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
    .slice(-8)
    .map((item) => ({ role: item.role, content: item.content.slice(0, 700) }));
}

function takeSseFrames(buffer: string) {
  const parts = buffer.split(/\n\n/);
  const rest = parts.pop() ?? "";
  const frames: Array<{ event?: string; data: string }> = [];
  for (const part of parts) {
    let event: string | undefined;
    const data: string[] = [];
    for (const line of part.split(/\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data.push(line.slice(5).trim());
    }
    if (data.length) frames.push({ event, data: data.join("\n") });
  }
  return { frames, rest };
}

async function readUpstreamStream(response: Response, signal: AbortSignal | undefined, started: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("OpenAI returned an empty stream.");
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let refusal = "";
  let firstDeltaMs: number | null = null;
  let completed = false;
  let incomplete = false;
  let incompleteReason: string | undefined;
  let usage: ResponsePayload["usage"];
  let model: string | undefined;
  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        const error = new Error("The response was cancelled.") as Error & { code?: string };
        error.code = "cancelled";
        throw error;
      }
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const parsed = takeSseFrames(buffer);
      buffer = parsed.rest;
      for (const frame of parsed.frames) {
        if (frame.data === "[DONE]") continue;
        let event: { type?: string; delta?: string; response?: ResponsePayload; incomplete_details?: { reason?: string } | null };
        try {
          event = JSON.parse(frame.data) as { type?: string; delta?: string; response?: ResponsePayload };
        } catch {
          continue;
        }
        const type = event.type || frame.event;
        if (type === "response.output_text.delta" && typeof event.delta === "string") {
          if (firstDeltaMs == null) firstDeltaMs = Date.now() - started;
          text += event.delta;
        } else if (type === "response.refusal.delta" && typeof event.delta === "string") {
          refusal += event.delta;
        } else if (type === "response.completed" || type === "response.incomplete" || type === "response.failed") {
          const payload = event.response;
          model = payload?.model || model;
          usage = payload?.usage || usage;
          const finalText = responseText(payload ?? {});
          if (finalText) text = finalText;
          if (type === "response.completed" && payload?.status !== "incomplete" && !payload?.incomplete_details) completed = true;
          else {
            incomplete = true;
            incompleteReason = payload?.incomplete_details?.reason || event.incomplete_details?.reason || incompleteReason;
          }
        } else if (type === "error") {
          throw new Error("OpenAI response failed.");
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (incomplete || !completed || (!text.trim() && !refusal.trim())) {
    const error = new Error(incomplete ? "OpenAI response was incomplete." : "OpenAI returned an empty reply.") as Error & {
      incomplete?: boolean;
      code?: string;
      reason?: string;
    };
    error.incomplete = true;
    error.code = "incomplete";
    error.reason = incompleteReason;
    throw error;
  }
  return { text: text.trim() || refusal.trim(), model, usage, status: "completed", upstreamFirstDeltaMs: firstDeltaMs };
}

const OUTPUT_DEADLINE_MS = 18_000;
const RECOVERY_BUDGET_CAP = 4096;

type ModelFailure = Error & { incomplete?: boolean; code?: string; reason?: string; retryable?: boolean; block?: boolean };

function recoveredOutputBudget(budget: number) {
  return Math.min(RECOVERY_BUDGET_CAP, Math.max(2048, budget * 3));
}

function incompleteFailure(reason?: string) {
  const error = new Error("OpenAI response was incomplete.") as ModelFailure;
  error.incomplete = true;
  error.code = "incomplete";
  error.reason = reason;
  return error;
}

async function completeOnce(
  messages: ChatRecord[],
  instructions: string,
  maxOutputTokens: number,
  deps: ChatDeps,
  timeoutMs = OUTPUT_DEADLINE_MS,
) {
  const apiKey = deps.env?.key ?? process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error("OpenAI API key is not configured.") as Error & { code?: string };
    error.code = "config";
    throw error;
  }

  const model = deps.env?.model ?? process.env.OPENAI_MODEL?.trim() ?? "gpt-6-luna";
  const base = (deps.env?.base ?? process.env.OPENAI_BASE_URL?.trim() ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const fetchImpl = deps.fetchImpl ?? fetch;
  const response = await fetchImpl(`${base}/responses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      instructions,
      input: historyInput(messages),
      max_output_tokens: maxOutputTokens,
      store: false,
      ...(deps.stream ? { stream: true, stream_options: { include_obfuscation: false } } : {}),
    }),
    signal: deps.signal ? AbortSignal.any([deps.signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`OpenAI failed (${response.status})`) as Error & { retryable?: boolean; block?: boolean; code?: string };
    error.retryable = response.status === 429 || response.status >= 500;
    error.block = response.status === 401 || response.status === 403;
    error.code = error.block ? "auth" : error.retryable ? "provider" : "provider";
    logChatEvent({ event: "openai_http_error", status: response.status, detail: detail.slice(0, 180) });
    throw error;
  }

  if (deps.stream && (response.headers.get("content-type") || "").includes("text/event-stream")) {
    const streamed = await readUpstreamStream(response, deps.signal, Date.now());
    return { ...streamed, model: streamed.model || model };
  }

  const payload = (await response.json()) as ResponsePayload;
  if (payload.error?.message || payload.status === "failed") {
    throw new Error("OpenAI response failed.");
  }
  const incomplete = payload.status === "incomplete" || Boolean(payload.incomplete_details);
  const text = responseText(payload);
  if (incomplete || !text) {
    if (incomplete) throw incompleteFailure(payload.incomplete_details?.reason);
    const error = new Error("OpenAI returned an empty reply.") as ModelFailure;
    error.incomplete = false;
    error.code = "empty";
    throw error;
  }
  return { text, model: payload.model || model, usage: payload.usage, status: payload.status || "completed", upstreamFirstDeltaMs: null };
}

export function resetChatCircuitForTests() {
  blockedUntil = 0;
  activeModelCalls = 0;
}

export async function generateChatReply(
  input: {
    messages: ChatRecord[];
    state: AssistantState;
    leadStatus: "none" | "sent" | "failed";
    askConsent: boolean;
    requestId: string;
  },
  deps: ChatDeps = {},
): Promise<GeneratedReply> {
  const started = Date.now();
  const latest = [...input.messages].reverse().find((item) => item.role === "user")?.content ?? "";
  const givenName = visitorGivenName(input.state.requirements.name);
  const earlierMessages = input.messages.filter((item) => item.role === "user" && item.content !== latest).map((item) => item.content);
  const anchored = hasBusinessAnchor({
    product: input.state.product,
    requirements: input.state.requirements,
    earlierMessages,
  });
  let screened = screenVisitorMessage(latest, { businessAnchored: anchored });
  if (!screened.skipModel && isBareContinuation(latest)) {
    const earlier = input.messages.filter((item) => item.role === "user" && item.content !== latest);
    const anchored = earlier.some((item) => Boolean(assessBusinessScope(item.content).businessExcerpt));
    if (!anchored) {
      screened = {
        ok: true,
        skipModel: true,
        intent: "OUT_OF_SCOPE",
        reply: "I specialize in VezeWire's products, manufacturing and engineering services. I'd be happy to help you with any related questions.",
      };
    }
  }
  if (givenName && /\b(what(?:'| i)?s my name|who am i|do you (?:know|remember) (?:me|my name)|remember my name)\b/i.test(latest)) {
    screened = {
      ...screened,
      ok: true,
      skipModel: true,
      intent: "PERSONAL_QUESTION",
      reply: `You're ${givenName}. How can I help you today?`,
    };
  }
  const intent = screened.intent;
  const question = screened.safeMessage || latest;
  const topics = messageTopics(question);
  const contextPresent = Boolean(input.state.product || input.state.requirements.application || input.state.requirements.quantity || input.messages.filter((item) => item.role === "user").length > 1);
  const retrievalContext = topics.includes("summary")
    ? [input.state.product, input.state.requirements.application].filter(Boolean).join(" ")
    : [input.state.product, input.state.requirements.application, topics.includes("location") ? input.state.requirements.country : ""].filter(Boolean).join(" ");
  const retrieval = retrieveKnowledge(question, intent, 4, undefined, retrievalContext, retrievalCategories(topics, intent));
  const priorVisitorMessages = input.messages
    .filter((item) => item.role === "user" && item.content !== latest)
    .slice(-4)
    .map((item) => item.content.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]").replace(/(?:\+\d{8,15})|\b\d{10,15}\b/g, "[phone]").slice(0, 220))
    .join("\n");
  const visibleRequirements = { ...input.state.requirements };
  delete visibleRequirements.email;
  delete visibleRequirements.phone;
  const replyContext = {
    product: input.state.product,
    requirements: visibleRequirements,
    recentUserMessages: priorVisitorMessages ? priorVisitorMessages.split("\n") : [],
  };
  const modelState = {
    ...input.state,
    sessionContact: undefined,
    requirements: visibleRequirements,
  };

  if (!screened.ok || screened.skipModel) {
    const latencyMs = Date.now() - started;
    logChatEvent({
      event: "chat_turn",
      requestId: input.requestId,
      intent,
      topics,
      source: "guard",
      knowledgeGap: retrieval.gap,
      sources: retrieval.records.map((record) => record.id),
      model: null,
      modelInvoked: false,
      contextPresent,
      latencyMs,
      leadStatus: input.leadStatus,
    });
    return {
      reply: personalizeReply(
        polishCustomerReply(
          restoreRetrievedFacts(screened.reply || localReply(intent, retrieval, "none", question, replyContext), question, retrieval.records),
          question,
        ),
        question,
        givenName,
      ),
      intent,
      source: "guard",
      model: null,
      diagnostics: {
        intent,
        topics,
        sources: retrieval.records.map((record) => record.id),
        path: "guard",
        modelInvoked: false,
        modelStatus: null,
        guard: ["screen"],
        fallbackReason: null,
        contextPresent,
        latencyMs,
        tokens: null,
      },
    };
  }

  const instructions = buildInstructions({
    intent,
    state: modelState,
    retrieval,
    leadStatus: input.leadStatus,
    askConsent: input.askConsent,
    topics,
    visitorBrief: priorVisitorMessages,
  });
  const budget = outputTokenBudget(intent, topics.length);
  const modelInput = screened.safeMessage
    ? input.messages.map((item, index, all) => {
        const lastUser = all.findLastIndex((entry) => entry.role === "user");
        return index === lastUser ? { ...item, content: screened.safeMessage || item.content } : item;
      })
    : input.messages;
  const withHeldRefusal = (text: string) => (screened.safeMessage && screened.reply ? `${screened.reply} ${text}`.trim() : text);
  const fallback = (reason: string) => {
    const latencyMs = Date.now() - started;
    logChatEvent({
      event: "chat_turn",
      requestId: input.requestId,
      intent,
      topics,
      source: "fallback",
      reason,
      knowledgeGap: retrieval.gap,
      sources: retrieval.records.map((record) => record.id),
      model: null,
      modelInvoked: true,
      contextPresent,
      latencyMs,
      leadStatus: input.leadStatus,
    });
    return {
      reply: withHeldRefusal(
        personalizeReply(
          polishCustomerReply(
            restoreRetrievedFacts(
              localReply(intent, retrieval, input.leadStatus === "failed" ? "failed" : input.askConsent ? "ask-consent" : "none", question, replyContext),
              question,
              retrieval.records,
            ),
            question,
          ),
          question,
          givenName,
        ),
      ),
      intent,
      source: "fallback" as const,
      model: null,
      diagnostics: {
        intent,
        topics,
        sources: retrieval.records.map((record) => record.id),
        path: "fallback" as const,
        modelInvoked: true,
        modelStatus: reason,
        guard: [],
        fallbackReason: reason,
        contextPresent,
        latencyMs,
        tokens: null,
      },
    };
  };

  if (Date.now() < blockedUntil) return fallback("circuit_open");
  if (activeModelCalls >= MAX_MODEL_CALLS) return fallback("busy");
  activeModelCalls += 1;

  const run = () => completeOnce(modelInput, instructions, budget, deps);
  try {
    let result: Awaited<ReturnType<typeof completeOnce>>;
    try {
      result = await run();
    } catch (error) {
      const failure = error as ModelFailure;
      if (failure.code === "cancelled" || (error instanceof Error && error.name === "AbortError")) throw error;
      if (failure.block) blockedUntil = Date.now() + BLOCK_MS;
      const elapsed = Date.now() - started;
      const retryBudget = recoveredOutputBudget(budget);
      const tokenLimited = failure.incomplete && failure.reason !== "content_filter" && (failure.reason === "max_output_tokens" || !failure.reason);
      if (tokenLimited && elapsed < 14_000 && retryBudget > budget) {
        const remaining = Math.min(12_000, 24_000 - elapsed);
        logChatEvent({
          event: "openai_output_incomplete",
          requestId: input.requestId,
          reason: failure.reason ?? "unspecified",
          budget,
          retryBudget,
          elapsedMs: elapsed,
          retry: remaining >= 5_000,
        });
        if (remaining >= 5_000) {
          try {
            result = await completeOnce(modelInput, instructions, retryBudget, deps, remaining);
          } catch (retryError) {
            const retry = retryError as ModelFailure;
            if (retry.code === "cancelled" || (retryError instanceof Error && retryError.name === "AbortError")) throw retryError;
            return fallback("incomplete");
          }
        } else {
          return fallback("incomplete");
        }
      } else if (failure.incomplete) return fallback("incomplete");
      else if (failure.retryable) {
        await sleep(800);
        result = await run();
      } else {
        return fallback(typeof failure.code === "string" ? failure.code : "provider");
      }
    }

    const guarded = guardAssistantReply(restoreRetrievedFacts(result.text, question, retrieval.records), {
      leadStatus: input.leadStatus,
      askConsent: input.askConsent,
      maxChars: Math.min(1800, budget * 5),
    });
    const latencyMs = Date.now() - started;
    const tokens = {
      input: result.usage?.input_tokens ?? null,
      output: result.usage?.output_tokens ?? null,
      total: result.usage?.total_tokens ?? null,
    };
    logChatEvent({
      event: "chat_turn",
      requestId: input.requestId,
      intent,
      topics,
      source: "model",
      model: result.model,
      status: result.status,
      modelInvoked: true,
      latencyMs,
      inputTokens: tokens.input,
      outputTokens: tokens.output,
      totalTokens: tokens.total,
      knowledgeGap: retrieval.gap,
      sources: retrieval.records.map((record) => record.id),
      guard: guarded.reasons,
      contextPresent,
      leadStatus: input.leadStatus,
    });
    return {
      reply: withHeldRefusal(personalizeReply(polishCustomerReply(guarded.text, question), question, givenName)),
      intent,
      source: "model",
      model: result.model,
      usage: tokens,
      latencyMs,
      sources: retrieval.records.map((record) => record.id),
      upstreamFirstDeltaMs: result.upstreamFirstDeltaMs ?? null,
      diagnostics: {
        intent,
        topics,
        sources: retrieval.records.map((record) => record.id),
        path: "model",
        modelInvoked: true,
        modelStatus: result.status || "completed",
        guard: guarded.reasons,
        fallbackReason: null,
        contextPresent,
        latencyMs,
        tokens,
      },
    };
  } catch (error) {
    const failure = error as { incomplete?: boolean; code?: string };
    if (failure.code === "cancelled" || (error instanceof Error && error.name === "AbortError")) throw error;
    return fallback(failure.incomplete ? "incomplete" : typeof failure.code === "string" ? failure.code : "provider");
  } finally {
    activeModelCalls = Math.max(0, activeModelCalls - 1);
  }
}
