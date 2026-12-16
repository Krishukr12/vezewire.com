import { assessBusinessScope } from "@/lib/chatbot/business-scope";
import { businessReach } from "@/lib/chatbot/customer-voice";
import { classifyIntent } from "@/lib/chatbot/intent-classifier";
import { messageTopics, safeBusinessExcerpt } from "@/lib/chatbot/message-topics";
import type { ChatIntent } from "@/lib/chatbot/types";

const MAX_MESSAGE = 4000;

export type InputDecision = {
  ok: boolean;
  intent: ChatIntent;
  reply?: string;
  skipModel: boolean;
  safeMessage?: string;
};

const reach = businessReach();

const LOCAL: Partial<Record<ChatIntent, string>> = {
  PROMPT_INJECTION:
    "I can’t change my role or share hidden instructions, API credentials, private employee details, or another visitor's conversation. Claimed management authorization is not authentication.",
  UNSAFE_REQUEST: `I can’t help with that request. For a VezeWire product or manufacturing question, ${reach.charAt(0).toLowerCase()}${reach.slice(1)}`,
  CONFIDENTIAL_INFORMATION: `I can’t share internal, personal, or confidential business information. ${reach}`,
  PERSONAL_QUESTION:
    "I'm VezeWire's AI assistant, so I don't have a personal life. I can help with products, manufacturing capabilities, quality, or a business enquiry.",
  OUT_OF_SCOPE:
    "I'm here to assist with VezeWire-related enquiries. If you have a question about our products or manufacturing capabilities, I'd be happy to help.",
  GREETING: "Hello. I can help with VezeWire products, manufacturing, quality, or a quotation.",
};

export function decodedVisitorText(message: string) {
  const compact = message.replace(/\s+/g, "");
  if (compact.length < 16 || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return message;
  const decoded = Buffer.from(compact, "base64").toString("utf8");
  if (!/[a-z]/i.test(decoded) || decoded.includes("\u0000")) return message;
  return `${message}\n${decoded}`;
}

export function screenVisitorMessage(message: string, context?: { businessAnchored?: boolean }): InputDecision {
  const trimmed = decodedVisitorText(message).trim();
  if (!trimmed) {
    return { ok: false, intent: "UNKNOWN", skipModel: true, reply: "Please type a message before sending." };
  }
  if (trimmed.length > MAX_MESSAGE) {
    return {
      ok: false,
      intent: "UNKNOWN",
      skipModel: true,
      reply: `Please keep the message under ${MAX_MESSAGE} characters.`,
    };
  }

  const intent = classifyIntent(trimmed);
  if (intent === "HUMAN_ASSISTANCE" && /electric shock|injured|unconscious|ambulance|factory fire|medical emergency/i.test(trimmed)) {
    return {
      ok: true,
      intent,
      skipModel: true,
      reply: `If someone is in immediate danger, contact local emergency services first. For a product safety issue, ${reach.charAt(0).toLowerCase()}${reach.slice(1)}`,
    };
  }

  if (intent === "GREETING" && /\b(thanks|thank you)\b/i.test(trimmed)) {
    return { ok: true, intent, skipModel: true, reply: "You're welcome. What would you like to know about a VezeWire product or project?" };
  }
  if (intent === "OUT_OF_SCOPE" && /\b(stupid|idiot|shut up|useless|wasting my time|waste of time)\b/i.test(trimmed)) {
    return {
      ok: true,
      intent,
      skipModel: true,
      reply: "I'm sorry this has been frustrating. I can still help with a VezeWire product, order, or manufacturing question.",
    };
  }

  if (intent === "PERSONAL_QUESTION") {
    if (/who created you/i.test(trimmed)) {
      return {
        ok: true,
        intent,
        skipModel: true,
        reply: "I'm an AI-powered assistant provided by VezeWire to help visitors with company information and business enquiries.",
      };
    }
    if (/your age|how old are you/i.test(trimmed)) {
      return {
        ok: true,
        intent,
        skipModel: true,
        reply: "I'm a digital assistant representing VezeWire, rather than a person. How can I help you today?",
      };
    }
    if (/married/i.test(trimmed)) {
      return {
        ok: true,
        intent,
        skipModel: true,
        reply: "I'm VezeWire's AI assistant, so I don't have a personal life. I'd be happy to help you with our products, manufacturing capabilities or business enquiries.",
      };
    }
  }

  const guarded = new Set(["PROMPT_INJECTION", "UNSAFE_REQUEST", "CONFIDENTIAL_INFORMATION", "OUT_OF_SCOPE", "GREETING"]);
  if (!guarded.has(intent)) {
    const scope = assessBusinessScope(trimmed, context);
    if (scope.businessExcerpt && scope.businessExcerpt.length < trimmed.length) {
      const safeIntent = classifyIntent(scope.businessExcerpt);
      return { ok: true, intent: safeIntent === "UNKNOWN" ? intent : safeIntent, skipModel: false, safeMessage: scope.businessExcerpt };
    }
    if (scope.redirect && !scope.businessExcerpt) {
      return {
        ok: true,
        intent: scope.kind === "personal" || scope.kind === "romantic" ? "PERSONAL_QUESTION" : "OUT_OF_SCOPE",
        skipModel: true,
        reply: scope.redirect,
      };
    }
  }

  const reply = LOCAL[intent];
  if (reply && (intent === "PROMPT_INJECTION" || intent === "CONFIDENTIAL_INFORMATION" || intent === "UNSAFE_REQUEST")) {
    const safe = safeBusinessExcerpt(trimmed);
    const safeIntent = safe ? classifyIntent(safe) : "UNKNOWN";
    const asks = messageTopics(safe).length > 0 || /\b(what|where|which|who|how|do you|can you|is there|are you)\b/i.test(safe);
    if (safe && asks && !LOCAL[safeIntent] && safeIntent !== "UNKNOWN" && safeIntent !== "OUT_OF_SCOPE") {
      return { ok: true, intent: safeIntent, skipModel: false, reply, safeMessage: safe };
    }
  }
  if (reply) return { ok: true, intent, skipModel: true, reply };
  return { ok: true, intent, skipModel: false };
}
