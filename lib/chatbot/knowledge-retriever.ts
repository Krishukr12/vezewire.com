import { listKnowledgeRecords } from "@/lib/chatbot/knowledge-catalog";
import { isBroadBusinessQuestion, normalizeVisitorText } from "@/lib/chatbot/language";
import type { ChatIntent, KnowledgeRecord } from "@/lib/chatbot/types";

const STOP = new Set(["a", "an", "the", "and", "or", "to", "of", "for", "in", "on", "at", "is", "are", "do", "you", "we", "our", "your", "with", "me", "my", "please", "can", "what", "how", "where", "when", "who", "which", "does", "about"]);

const SYNONYMS: Record<string, string[]> = {
  quote: ["quotation", "rfq", "pricing", "price", "cost", "cotizacion", "cotización"],
  moq: ["minimum"],
  iso: ["certification", "certified", "certificate", "quality"],
  harness: ["wiring", "loom", "harnes", "harness"],
  assembly: ["interconnect", "assemblies"],
  bengaluru: ["bangalore", "bengalore", "banglore", "bangaluru"],
  defence: ["defense", "military"],
  contact: ["phone", "email", "address", "call"],
  capability: ["manufacture", "manufacturing", "capacity", "production"],
  career: ["job", "jobs", "hiring", "vacancy"],
  complaint: ["defect", "failure", "warranty", "quality"],
};

const SPELLING: Record<string, string> = {
  harnes: "harness",
  hareness: "harness",
  harniss: "harness",
  bussiness: "business",
  buisness: "business",
  banglore: "bengaluru",
  bangaluru: "bengaluru",
  bengalore: "bengaluru",
  certifcation: "certification",
  certfication: "certification",
  crimping: "crimping",
  conector: "connector",
};

const PHRASES: Array<[RegExp, string]> = [
  [/हार्नेस|केबल हार्नेस|केबल/, "harness"],
  [/कोटेशन|कीमत/, "quote"],
  [/arn[eé]s|mazo de cables|faisceau|kabelbaum/i, "harness"],
  [/cotizaci[oó]n/i, "quote"],
  [/wiring loom|wire harness|wiring harness|cable harness/i, "harness"],
];

const CANON = ["harness", "bengaluru", "certification", "quotation", "connector", "crimping", "aerospace", "manufacturing"];

const INTENT_CATEGORIES: Partial<Record<ChatIntent, string[]>> = {
  COMPANY_INFORMATION: ["company"],
  PRODUCT_ENQUIRY: ["product", "industry"],
  TECHNICAL_ENQUIRY: ["product", "industry", "capability"],
  MANUFACTURING_CAPABILITY: ["capability", "product"],
  QUALITY_AND_CERTIFICATION: ["quality"],
  REQUEST_FOR_QUOTATION: ["sales", "contact"],
  SALES_ENQUIRY: ["sales", "contact"],
  BULK_ORDER: ["sales", "capability"],
  CUSTOM_MANUFACTURING: ["capability", "product", "sales"],
  CONTACT_INFORMATION: ["contact"],
  CAREERS: ["careers", "contact"],
  QUALITY_COMPLAINT: ["quality", "contact", "sales"],
  CUSTOMER_SUPPORT: ["contact", "sales"],
  HUMAN_ASSISTANCE: ["contact"],
  PARTNERSHIP: ["company", "sales"],
  SUPPLIER_ENQUIRY: ["contact", "sales"],
};

export type RetrievalResult = {
  records: KnowledgeRecord[];
  gap: boolean;
  confirmRequired: boolean;
  conflict: boolean;
};

function editDistance(left: string, right: string) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j];
      row[j] = left[i - 1] === right[j - 1] ? previous : Math.min(previous, row[j], row[j - 1]) + 1;
      previous = current;
    }
  }
  return row[right.length];
}

function canonical(token: string) {
  if (SPELLING[token]) return SPELLING[token];
  if (token.length < 6 || token.length > 18) return token;
  for (const word of CANON) {
    if (Math.abs(word.length - token.length) > 1) continue;
    if (editDistance(token, word) === 1) return word;
  }
  return token;
}

function tokens(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+@.]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP.has(token));
}

function expand(message: string) {
  const queryTokens = tokens(message).map(canonical);
  const expanded = new Set(queryTokens);
  for (const [pattern, token] of PHRASES) {
    if (pattern.test(message)) expanded.add(token);
  }
  for (const token of queryTokens) {
    for (const [key, aliases] of Object.entries(SYNONYMS)) {
      if (token === key || aliases.includes(token)) {
        expanded.add(key);
        for (const alias of aliases) expanded.add(canonical(alias));
      }
    }
  }
  return expanded;
}

function loosely(token: string, words: Set<string>) {
  if (words.has(token)) return true;
  for (const word of words) {
    if (word.length > 4 && token.length > 4 && (word.startsWith(token) || token.startsWith(word))) return true;
  }
  return false;
}

function scoreRecord(record: KnowledgeRecord, query: Set<string>, categories: string[], visitorMessage: string) {
  let score = 0;
  const titleTokens = new Set(tokens(`${record.title} ${record.keywords.join(" ")}`));
  const contentTokens = new Set(tokens(record.content));
  for (const token of query) {
    if (loosely(token, titleTokens)) score += 4;
    else if (record.keywords.some((keyword) => keyword.includes(token) || token.includes(keyword))) score += 3;
    else if (loosely(token, contentTokens)) score += 1;
  }
  if (categories.includes(record.category)) score += 2;
  if (/\b(iso|certif|badge|continuity|100 percent|test(?:ed|ing)?)\b/i.test(visitorMessage) && record.category === "quality") score += 8;
  if (/\b100 percent\b|continuity|iso\s*\d/i.test(visitorMessage) && record.id === "quality-certifications") score += 20;
  if (record.level === 1) score += 3;
  const asksUs =
    /\b(usa|u\.s\.|united states|america|folsom|us office)\b/i.test(visitorMessage) ||
    /manufactures? (?:all |its |the )?(?:products|harnesses|everything).{0,40}california|products in california/i.test(visitorMessage);
  if (asksUs && record.category === "article") return 0;
  if (asksUs && record.region === "US") score += 8;
  if (asksUs && /\/contact(?:\/|$)/.test(record.sourceUrl)) score += 12;
  if (asksUs && /folsom|creekside/i.test(record.content)) score += 6;
  if (record.region === "IN" && /\b(india|bengaluru|bangalore|banglore)\b/i.test(visitorMessage)) score += 2;
  if (record.category === "article") score = score >= 6 ? score : 0;
  return score;
}

function selectRecords(ranked: Array<{ record: KnowledgeRecord; score: number }>, limit: number, diverse: boolean) {
  if (!diverse) return ranked.slice(0, limit);
  const picked: Array<{ record: KnowledgeRecord; score: number }> = [];
  const seen = new Set<string>();
  for (const item of ranked) {
    if (picked.length >= limit) break;
    if (seen.has(item.record.category)) continue;
    seen.add(item.record.category);
    picked.push(item);
  }
  for (const item of ranked) {
    if (picked.length >= limit) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked;
}

export function retrieveKnowledge(
  message: string,
  intent: ChatIntent,
  limit = 4,
  records = listKnowledgeRecords(),
  context = "",
  extraCategories?: string[],
): RetrievalResult {
  const combined = normalizeVisitorText(`${context} ${message}`.trim());
  const query = expand(combined);
  const categories = [...new Set([...(INTENT_CATEGORIES[intent] ?? []), ...(extraCategories ?? [])])];
  const ranked = records
    .map((record) => ({ record, score: scoreRecord(record, query, categories, message) }))
    .filter((item) => item.score >= 4)
    .sort((a, b) => b.score - a.score || a.record.level - b.record.level);

  const selected = selectRecords(ranked, limit, Boolean(extraCategories?.length)).map((item) => item.record);
  const statements = new Map<string, string>();
  let conflict = false;
  for (const record of selected) {
    const previous = statements.get(record.title.toLowerCase());
    if (previous && previous !== record.content) conflict = true;
    statements.set(record.title.toLowerCase(), record.content);
  }

  const leadership = /\b(ceo|founder|co-founder|managing director|chairman|who (?:runs|leads|owns))\b/i.test(message);
  const overview = !leadership && (isBroadBusinessQuestion(message) || (intent === "COMPANY_INFORMATION" && selected.length === 0)) ? overviewRecords(records) : [];
  const withOverview = overview.length
    ? [...overview, ...selected.filter((item) => !overview.some((record) => record.id === item.id))].slice(0, 6)
    : selected;

  return {
    records: withOverview,
    gap: withOverview.length === 0,
    confirmRequired: withOverview.some((record) => record.confirmRequired),
    conflict,
  };
}

const OVERVIEW_IDS = ["company-identity", "capabilities-manufacturing", "products-range", "industries-overview"];

function overviewRecords(records: KnowledgeRecord[]) {
  return OVERVIEW_IDS.map((id) => records.find((record) => record.id === id)).filter((record): record is KnowledgeRecord => Boolean(record));
}

export function knowledgeContext(records: KnowledgeRecord[]) {
  if (!records.length) return "No matching VezeWire record was retrieved for this question.";
  return records
    .map(
      (record) =>
        `[${record.id}] ${record.title}${record.page ? ` page ${record.page}` : ""} | ${record.region ?? "unspecified"} | source ${record.sourceUrl} | level ${record.level} | approval ${record.approvalStatus ?? "not internally approved"}\n${record.content.slice(0, 480)}`,
    )
    .join("\n\n");
}
