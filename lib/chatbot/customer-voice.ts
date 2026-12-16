import { isSecurityRequest } from "@/lib/chatbot/message-topics";
import { emails, phones } from "@/lib/site";

const LEADERSHIP =
  /\b(ceo|chief executive|founder|co-founder|managing director|chairman|who (?:runs|leads|owns) (?:vezewire|the company|your company)|your (?:ceo|founder|owner|director)|leadership team|board of directors)\b/i;

const LEAK =
  /\b(available records|retrieved context|retrieved records|knowledge base|indexed information|internal approval status)\b/i;

export function publishedPhones() {
  return phones.map((phone) => phone.display).join(", ");
}

export function publishedEmails() {
  return emails.map((email) => email.label).join(", ");
}

export function businessReach() {
  return `You can email ${publishedEmails()}, or call ${publishedPhones()}.`;
}

export function linkLabel(href: string) {
  if (href.startsWith("mailto:")) return href.slice("mailto:".length);
  if (href.includes("wa.me")) return "WhatsApp";
  try {
    const url = new URL(href);
    const slug = url.pathname.split("/").filter(Boolean).pop();
    if (!slug) return url.hostname.endsWith("vezewire.us") ? "VezeWire USA" : "VezeWire";
    const words = decodeURIComponent(slug).replace(/[-_]+/g, " ");
    return url.hostname.endsWith("vezewire.us") ? `${words} on VezeWire USA` : words;
  } catch {
    return "VezeWire";
  }
}

export function visitorGivenName(value: string | null | undefined) {
  const token = value?.replace(/\s+/g, " ").trim().split(" ")[0] ?? "";
  if (token.length < 2 || token.length > 40) return null;
  if (!/^[\p{L}][\p{L}'’.-]*$/u.test(token)) return null;
  return token;
}

export function personalizeReply(reply: string, message: string, name: string | null) {
  if (!name || reply.includes(name)) return reply;
  const trimmed = message.trim();
  if (/^(hi|hello|hey|hola|namaste|good morning|good afternoon|good evening)\b/i.test(trimmed)) {
    return /^Hello\./.test(reply) ? reply.replace(/^Hello\./, `Hello ${name}.`) : `Hello ${name}. ${reply}`;
  }
  if (/\b(thanks|thank you)\b/i.test(trimmed) && /^You're welcome\./.test(reply)) {
    return reply.replace(/^You're welcome\./, `You're welcome, ${name}.`);
  }
  return reply;
}

export function asksAboutLeadership(message: string) {
  return LEADERSHIP.test(message);
}

const SECURITY_REPLY = /can’t change my role|can't change my role|can’t share internal|can't share internal|hidden instructions|not authentication|another visitor/i;

export function polishCustomerReply(text: string, message = "") {
  if (!isSecurityRequest(message) && !SECURITY_REPLY.test(text) && asksAboutLeadership(message) && (LEAK.test(text) || !/@vezewire\.com/i.test(text))) {
    return `VezeWire does not publish executive names on its website, so I can't name a CEO, founder, or director. ${businessReach()} What would you like the team to help with?`;
  }

  return text
    .replace(/\bthe available records (?:do not|don't|did not|didn't) (?:identify|include|contain|list|show|mention|have|name)\b/gi, "The VezeWire website does not publish")
    .replace(/\bI checked the published(?: VezeWire)? records and did not find[^.?\n]*/gi, "That detail is not published on the VezeWire website")
    .replace(/\bthe available records\b/gi, "the VezeWire website")
    .replace(/\b(?:retrieved context|retrieved records|knowledge base|indexed information)\b/gi, "the website")
    .replace(/\binternal approval status\b/gi, "confirmation")
    .replace(/\bnot internally approved\b/gi, "needs confirmation")
    .replace(/\s*Source:\s*https:\/\/\S+/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.?!])/g, "$1")
    .trim();
}
