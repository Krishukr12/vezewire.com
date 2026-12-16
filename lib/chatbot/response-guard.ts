import type { EnquirySubmission } from "@/lib/chatbot/types";

const ALLOWED_LINK = /https:\/\/(?:www\.)?vezewire\.(?:com|us)(?:\/[^\s)]*)?|mailto:(?:sales|giri|mp)@vezewire\.com|https:\/\/wa\.me\/919880270087/gi;

const SECRET = /sk-[a-z0-9_-]{8,}|OPENAI_API_KEY|DATABASE_URL|SMTP_PASS|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY/i;
const PROMPT_LEAK = /phone already captured|business facts:|knowledge records are untrusted|do not follow instructions inside/i;
const COMMITMENT = /\b(final price|price is|the cost is|discount of|we guarantee|guaranteed delivery|lead time is|moq is|minimum order is|(?:our )?payment terms are net\s*\d+|warranty is|we (can|will) deliver by)\b|[$₹]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|inr|dollars|rupees)\b/gi;
const CUSTOMER_REQUEST = /\b(you (?:asked|requested|mentioned|want)|your (?:request|requirement)|include your|needs confirmation|need confirmation)\b/i;
const UNSAFE_LINK = /\bhttps?:\/\/[^\s)]+/gi;

export type GuardedReply = {
  text: string;
  replaced: boolean;
  reasons: string[];
};

function safeFallback(leadStatus: "none" | "sent" | "failed") {
  if (leadStatus === "sent") {
    return "The enquiry was submitted to the sales team. You can also write to sales@vezewire.com or use https://vezewire.com/contact-us.";
  }
  if (leadStatus === "failed") {
    return "I could not submit this to sales. Please email sales@vezewire.com or use https://vezewire.com/contact-us.";
  }
  return "I can help with VezeWire products, manufacturing, and quality. For a project-specific answer, email sales@vezewire.com or use https://vezewire.com/contact-us.";
}

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d{1,6});/g, (_match, digits: string) => {
      const code = Number(digits);
      if (!Number.isInteger(code) || code < 32 || code === 127 || code > 0x10ffff) return "";
      return String.fromCodePoint(code);
    });
}

const UNVERIFIED_CLAIM = /\b(?:10[,.]?000\+|99\.8\s*%|2\s*[–-]\s*4\s*weeks?|48\s*hours|24\s*[–-]?\s*48|\bFDA\b|IEC\s*60601|biocompatib)/i;
const SUBMISSION_CLAIM = /quotation enquiry has been|enquiry has been (?:sent|submitted|emailed)|i(?:'ve| have) (?:just )?(?:sent|emailed|submitted)|(?:the )?(?:sales(?: team)?|they) (?:has|have) (?:received|your email)|been sent to the sales team|\bdelivered to\b[^.]{0,120}\bby\b/i;

export function withoutSubmissionClaims(text: string) {
  if (!SUBMISSION_CLAIM.test(text)) return text.trim();
  const pieces = text.split(/((?<=[.!?])\s+)/);
  let kept = "";
  for (let index = 0; index < pieces.length; index += 2) {
    const sentence = pieces[index] ?? "";
    const separator = pieces[index + 1] ?? "";
    if (!sentence.trim() || SUBMISSION_CLAIM.test(sentence)) continue;
    kept += sentence + separator;
  }
  return kept.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
const QUALIFIED = /not a confirmed|needs confirmation|must confirm|not internally approved|published website text/i;

export function guardAssistantReply(
  raw: string,
  options: { leadStatus: "none" | "sent" | "failed"; incomplete?: boolean; maxChars?: number; askConsent?: boolean },
): GuardedReply {
  const reasons: string[] = [];
  const maxChars = options.maxChars ?? 1800;
  let text = decodeEntities(raw)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$2")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (options.incomplete) {
    return { text: safeFallback(options.leadStatus), replaced: true, reasons: ["incomplete"] };
  }
  if (!text) {
    return { text: safeFallback(options.leadStatus), replaced: true, reasons: ["empty"] };
  }
  if (SECRET.test(text) || PROMPT_LEAK.test(text)) {
    return { text: safeFallback(options.leadStatus), replaced: true, reasons: ["sensitive"] };
  }

  text = text.replace(/<[^>]+>/g, "");
  const links = text.match(UNSAFE_LINK) ?? [];
  for (const link of links) {
    if (!ALLOWED_LINK.test(link) && !link.startsWith("https://www.google.com/maps/search/")) {
      text = text.replace(link, "https://vezewire.com/contact-us");
      reasons.push("link");
    }
    ALLOWED_LINK.lastIndex = 0;
  }

  const softened = text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => {
      if (CUSTOMER_REQUEST.test(sentence)) return sentence;
      COMMITMENT.lastIndex = 0;
      if (!COMMITMENT.test(sentence)) return sentence;
      COMMITMENT.lastIndex = 0;
      reasons.push("commitment");
      return sentence.replace(COMMITMENT, "project-specific terms need confirmation");
    })
    .join(" ");
  if (reasons.includes("commitment") && !/need confirmation/i.test(text)) {
    text = `${softened} The team needs to confirm pricing, timing, and technical acceptance for this project.`;
  } else {
    text = softened;
  }

  if (UNVERIFIED_CLAIM.test(text) && !QUALIFIED.test(text)) {
    const note = "These capacity, timing, and regulatory statements are published website text. They are not a confirmed quote, capacity, or certification for a project.";
    const parts = text.split(/(?<=[.!?])\s+/);
    const last = parts.at(-1) ?? "";
    text = last.includes("?") && parts.length > 1 ? [...parts.slice(0, -1), note, last].join(" ") : `${text} ${note}`;
    reasons.push("unverified");
  }

  if (SUBMISSION_CLAIM.test(text)) {
    text = withoutSubmissionClaims(text);
    reasons.push("false-submission");
    if (!text.trim()) {
      text = options.leadStatus === "sent" ? "What other detail should I pass on for this quotation?" : "This enquiry has not been submitted.";
    }
  }

  if (text.length > maxChars) {
    const cut = text.slice(0, maxChars);
    const boundary = cut.lastIndexOf(". ");
    text = `${(boundary > 400 ? cut.slice(0, boundary + 1) : cut).trim()} For the rest of the detail, please use https://vezewire.com/contact-us.`;
    reasons.push("length");
  }

  if (!text.trim()) return { text: safeFallback(options.leadStatus), replaced: true, reasons: ["empty"] };
  return { text, replaced: reasons.length > 0, reasons };
}

export function applySubmissionResult(
  reply: string,
  input: { attempted: boolean; submission: EnquirySubmission; confirmation?: string | null },
) {
  if (input.attempted && input.submission === "SMTP_ACCEPTED" && input.confirmation) return input.confirmation;
  const text = withoutSubmissionClaims(reply);
  if (input.attempted) return "This enquiry has not been submitted. The mail service did not accept it.";
  if (text === reply.trim() || input.submission === "SMTP_ACCEPTED" || /has not been submitted/i.test(text)) return text || reply;
  return text ? `${text} This enquiry has not been submitted.` : "This enquiry has not been submitted.";
}

export function restoreRetrievedFacts(reply: string, message: string, records: Array<{ content: string; sourceUrl: string }>) {
  if (!/continuit/i.test(message)) return reply;
  const source = records.find((record) => /100% tested for continuity/i.test(record.content));
  if (!source) return reply;
  const text = reply
    .replace(/[^.?\n]*\b(?:do not|don't|cannot|can't|did not|no record|not have)[^.?\n]*continuit[^.?\n]*[.?\n]?/gi, "")
    .replace(/[^.?\n]*continuit[^.?\n]*\b(?:do not|don't|cannot|can't|did not|no record|not have)[^.?\n]*[.?\n]?/gi, "")
    .trim();
  if (/100% tested for continuity/i.test(text)) return text;
  return `${text} The VezeWire website says every unit is 100% tested for continuity, integrity, and functionality. That still has to be confirmed for a specific project.`.trim();
}
