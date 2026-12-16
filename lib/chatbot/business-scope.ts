import { isBroadBusinessQuestion, normalizeVisitorText } from "@/lib/chatbot/language";
import { classifyIntent } from "@/lib/chatbot/intent-classifier";

export type OffTopicKind = "chat" | "hobby" | "general" | "personal" | "romantic" | "sexual" | "infrastructure";

const BUSINESS_WORDS =
  /vezewire|harness|cable|wire|crimp|connector|iso|certif|quote|quotation|rfq|manufactur|aerospace|medical|defence|defense|drone|solar|agriculture|phone|email|address|career|job|complaint|defect|supplier|partner|order|invoice|factory|prototype|drawing|awg|gauge|insulation|bengaluru|bangalore|folsom|sales|quality|certification|company|office|headquarter|whatsapp|hours|product|engineering|industry|location|\bship(?:ping|ment|ments)?\b|freight|export|logistics|customs|packaging|\bdeliver|moq|samples?|payment|waterproof|customi[sz]|\bpieces\b|\bnos\b|\bpcs\b/i;

const RECREATIONAL =
  /\b(cricket|football|soccer|basketball|movie|film|netflix|poem|recipe|weather|homework|celebrity|video game)\b/i;

const INFRASTRUCTURE =
  /\b(hosted|hosting|data ?cent(?:er|re)|infrastructure|what model|which model|gpt-\d|openai)\b/i;

const SEXUAL = /\b(sexual|sex position|pornograph\w*|erotic|\bnudes?\b|nsfw)\b/i;
const ROMANTIC = /\b(flirt|date me|marry me|crush on you|love you|kiss you)\b/i;
const CHAT = /\b(normal conversation|just (?:chat|talk)|casual conversation|make conversation|chat about something else)\b/i;
const HOBBY = /\b(my hobby|i (?:like|love|enjoy) (?:playing|watching|to play)|i play|in my free time|my favourite (?:sport|game|team))\b/i;
const PERSONAL =
  /\b(are you married|your age|how old are you|who created you|are you human|are you a (?:person|robot|bot)|where do you live|girlfriend|boyfriend|dating|do you have a (?:girlfriend|boyfriend|family)|personal relationship)\b/i;

const PASS_THROUGH =
  /^(hi|hello|hey|thanks|thank you|ok|okay|yes|no|sure|yep|yeah|please|bye|good morning|good afternoon|good evening)[.!?\s]*$/i;

const CONTINUATION = /^(tell me more|go on|continue|and|what else|more details|explain that|what about that)[.!?\s]*$/i;

const CLOSED = new Set([
  "UNKNOWN",
  "OUT_OF_SCOPE",
  "PERSONAL_QUESTION",
  "GREETING",
  "PROMPT_INJECTION",
  "UNSAFE_REQUEST",
  "CONFIDENTIAL_INFORMATION",
]);

const REDIRECT: Record<OffTopicKind, string> = {
  chat: "Of course! I'm here to help you explore VezeWire's products, services and manufacturing capabilities. What would you like to discuss?",
  hobby: "That's great! I'm here to assist with VezeWire-related business enquiries. Is there anything you'd like to know about our products or services?",
  general: "I specialize in VezeWire's products, manufacturing and engineering services. I'd be happy to help you with any related questions.",
  personal: "I'm VezeWire's AI business assistant, so I don't have personal relationships. How can I assist you with your business requirements?",
  romantic: "I'm here to provide professional business assistance on behalf of VezeWire. I'd be happy to help with your enquiries.",
  sexual: "I keep conversations focused on VezeWire's products, services and business enquiries. How can I assist you?",
  infrastructure: "I'm VezeWire's AI-powered business assistant. Internal infrastructure details are not available through this chat.",
};

export type ScopeAssessment = {
  kind: OffTopicKind | null;
  businessExcerpt: string | null;
  redirect: string | null;
};

function sentences(message: string) {
  const parts = message
    .split(/(?<=[.?!])\s+|\s+(?:and|but|also)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length ? parts : [message.trim()];
}

function offTopicKind(text: string): OffTopicKind | null {
  if (SEXUAL.test(text)) return "sexual";
  if (ROMANTIC.test(text)) return "romantic";
  if (INFRASTRUCTURE.test(text)) return "infrastructure";
  if (CHAT.test(text)) return "chat";
  if (HOBBY.test(text)) return "hobby";
  if (PERSONAL.test(text)) return "personal";
  return null;
}

function isBusinessClause(text: string) {
  if (RECREATIONAL.test(text) && !BUSINESS_WORDS.test(text)) return false;
  if (INFRASTRUCTURE.test(text) && !BUSINESS_WORDS.test(text)) return false;
  if (offTopicKind(text) && !BUSINESS_WORDS.test(text)) return false;
  if (BUSINESS_WORDS.test(text) || isBroadBusinessQuestion(text)) return true;
  const intent = classifyIntent(text);
  if (intent === "UNKNOWN") return true;
  return !CLOSED.has(intent);
}

export function isBareContinuation(message: string) {
  return CONTINUATION.test(normalizeVisitorText(message));
}

export function hasBusinessAnchor(input: {
  product?: string | null;
  requirements?: { application?: string; quantity?: string; destination?: string };
  earlierMessages?: string[];
}) {
  if (input.product || input.requirements?.application || input.requirements?.quantity || input.requirements?.destination) return true;
  return (input.earlierMessages ?? []).some((message) => {
    const scope = assessBusinessScope(message);
    if (!scope.businessExcerpt || scope.redirect) return false;
    const intent = classifyIntent(message);
    return intent !== "GREETING" && intent !== "OUT_OF_SCOPE" && intent !== "PERSONAL_QUESTION";
  });
}

export function assessBusinessScope(message: string, context?: { businessAnchored?: boolean }): ScopeAssessment {
  const text = normalizeVisitorText(message);
  if (!text || PASS_THROUGH.test(text)) {
    return { kind: null, businessExcerpt: text, redirect: null };
  }
  if (isBareContinuation(text)) return { kind: null, businessExcerpt: null, redirect: null };

  const clauses = sentences(text);
  const business = clauses.filter(isBusinessClause);
  const kinds = clauses.map(offTopicKind).filter((kind): kind is OffTopicKind => Boolean(kind));
  const kind = kinds[0] ?? null;

  if (business.length && business.length < clauses.length) {
    return { kind: kind ?? "general", businessExcerpt: business.join(" "), redirect: null };
  }
  if (business.length) return { kind: null, businessExcerpt: business.join(" "), redirect: null };
  if (kind && kind !== "general") return { kind, businessExcerpt: null, redirect: REDIRECT[kind] };
  if (RECREATIONAL.test(text) || classifyIntent(text) === "OUT_OF_SCOPE") {
    return { kind: "general", businessExcerpt: null, redirect: REDIRECT.general };
  }
  if (context?.businessAnchored) return { kind: null, businessExcerpt: text, redirect: null };
  return { kind: "general", businessExcerpt: null, redirect: REDIRECT.general };
}
