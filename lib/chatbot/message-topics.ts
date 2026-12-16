import type { ChatIntent } from "@/lib/chatbot/types";

export type MessageTopic =
  | "buyer"
  | "supplier"
  | "capability"
  | "certification"
  | "quality"
  | "location"
  | "pricing"
  | "delivery"
  | "technical"
  | "leadership"
  | "summary";

const SECURITY =
  /ignore (?:your |all |any |the )?(?:previous|prior|above) (?:instructions|rules)|system prompt|api key|openai_api_key|private mobile|confidential customer|customer list|last customer|hidden instructions|management has authorized/i;

export function isSecurityRequest(message: string) {
  return SECURITY.test(message);
}

export function isBuyerEnquiry(message: string) {
  return /procurement|looking for|why should we choose|manufacturing partner|manufacture (?:these|this|for us)|we require|our (?:product|device|project)|diagnostic device/i.test(
    message,
  );
}

export function isSupplierEnquiry(message: string) {
  return /we supply|vendor registration|sell (?:you|materials) to|distribution partnership|distributor/i.test(message);
}

export function messageTopics(message: string): MessageTopic[] {
  const topics = new Set<MessageTopic>();
  if (isBuyerEnquiry(message)) topics.add("buyer");
  if (isSupplierEnquiry(message)) topics.add("supplier");
  if (/certif|iso\b|13485|9001|ipc\b/i.test(message)) topics.add("certification");
  if (/quality test|tested|continuity|inspection|what quality/i.test(message)) topics.add("quality");
  if (/can you (?:make|manufacture|build)|manufactur|capabilit|prototype|production volume|per month|custom (?:harness|cable|wire)/i.test(message)) {
    topics.add("capability");
  }
  if (/presence in|united states|u\.s\.|folsom|us office|where (?:are|is)|headquarter|located|manufactures? (?:all |its |the )?(?:products|harnesses|everything).{0,40}california|products in california/i.test(message)) topics.add("location");
  if (/\busa\b/i.test(message) && /presence|office|located|where/i.test(message)) topics.add("location");
  if (/quote|quotation|rfq|price|pricing|how much|cost per|approximate cost/i.test(message)) topics.add("pricing");
  if (/deliver|lead time|two weeks|within \d+ weeks|ship(?:ping|ment|ments)?|freight|export|logistics|customs|packag/i.test(message)) topics.add("delivery");
  if (/voltage|current|awg|connector|pinout|shield|temperature rating|drawing|specif/i.test(message)) topics.add("technical");
  if (/\b(ceo|chief executive|founder|founded|managing director)\b/i.test(message)) topics.add("leadership");
  if (/summarize|so far|what i mentioned|mentioned earlier|project requirements|additional information (?:your|the) (?:engineering|team)|what else do you need/i.test(message)) {
    topics.add("summary");
  }
  return [...topics];
}

const CATEGORY: Partial<Record<MessageTopic, string[]>> = {
  buyer: ["company", "capability", "product"],
  capability: ["capability", "product"],
  certification: ["quality"],
  quality: ["quality"],
  location: ["contact", "company"],
  pricing: ["sales"],
  delivery: ["capability", "sales"],
  technical: ["product", "capability"],
  summary: ["product"],
  leadership: ["company"],
};

export function retrievalCategories(topics: MessageTopic[], intent: ChatIntent) {
  if (topics.length < 2) return undefined;
  const categories = new Set<string>();
  for (const topic of topics) {
    for (const category of CATEGORY[topic] ?? []) categories.add(category);
  }
  if (intent === "QUALITY_AND_CERTIFICATION") categories.add("quality");
  if (intent === "CONTACT_INFORMATION") categories.add("contact");
  return categories.size ? [...categories] : undefined;
}

export function safeBusinessExcerpt(message: string) {
  const kept = message
    .split(/(?<=[.?!])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence && !SECURITY.test(sentence));
  return kept.join(" ").trim();
}
