const TYPOS: Array<[RegExp, string]> = [
  [/\bbussiness\b/gi, "business"],
  [/\bbuisness\b/gi, "business"],
  [/\bbussines\b/gi, "business"],
  [/\bbusines\b/gi, "business"],
  [/\bbusinss\b/gi, "business"],
  [/\bwat\b/gi, "what"],
  [/\bwht\b/gi, "what"],
  [/\bpls\b/gi, "please"],
  [/\bplz\b/gi, "please"],
  [/\bur\b/gi, "your"],
  [/\bu\b(?!\.?\s*s\b)/gi, "you"],
  [/\bassemly\b/gi, "assembly"],
  [/\bcotation\b/gi, "quotation"],
  [/\bprotoype\b/gi, "prototype"],
  [/\bwireing\b/gi, "wiring"],
  [/\bconector\b/gi, "connector"],
  [/\bdetials\b/gi, "details"],
  [/\bcatalouge\b/gi, "catalogue"],
];

export function normalizeVisitorText(message: string) {
  let text = message.replace(/\s+/g, " ").trim();
  for (const [pattern, replacement] of TYPOS) text = text.replace(pattern, replacement);
  return text;
}

export function isBroadBusinessQuestion(message: string) {
  const text = normalizeVisitorText(message).toLowerCase();
  if (/\b(price|quote|quotation|iec\s*60601|\bfda\b|salary|api key|ignore previous|system prompt)\b/.test(text)) return false;
  return /\b(business(?:es)?|line of work|(?:kind|type|sort)s? of (?:work|business|things)|what (?:all )?(?:do|does) you|what you (?:usually |normally |generally )?(?:do|make|handle|offer|build)|services do you|usually do|normally handle|what all)\b/.test(
    text,
  );
}
