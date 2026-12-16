export type ReplyBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

const BULLET = /^[-*•]\s+(.+)$/;
const ORDERED = /^\d+[.)]\s+(.+)$/;
const HEADING = /^#{1,3}\s+(.+)$/;
const RULE = /^[-*_]{3,}$/;
const TABLE_SEP = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/;

function cleanInline(value: string) {
  return value
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$2")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function splitLongProse(text: string) {
  if (text.length < 420) return [text];
  const sentences = text.split(/(?<=[.?!])\s+(?=[A-Z])/);
  if (sentences.length < 3) return [text];
  const parts: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && current.length + sentence.length > 280) {
      parts.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts.length > 1 ? parts : [text];
}

function tableCells(line: string) {
  return line
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cleanInline(cell))
    .filter(Boolean);
}

export function parseReplyBlocks(raw: string): ReplyBlock[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReplyBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    const text = cleanInline(paragraph.join(" "));
    paragraph = [];
    if (!text) return;
    const markers = text.match(/(?:^|\s)-\s+/g) ?? [];
    if (markers.length >= 2) {
      const parts = text.split(/\s+-\s+/).map((item) => item.trim()).filter(Boolean);
      const items = text.trim().startsWith("-") ? parts : parts.slice(1);
      const intro = text.trim().startsWith("-") ? "" : parts[0] ?? "";
      if (items.length >= 2) {
        if (intro) blocks.push({ type: "paragraph", text: intro });
        blocks.push({ type: "list", ordered: false, items });
        return;
      }
    }
    for (const part of splitLongProse(text)) blocks.push({ type: "paragraph", text: part });
  };
  const flushList = () => {
    if (list?.items.length) blocks.push({ type: "list", ordered: list.ordered, items: [...list.items] });
    list = null;
  };

  for (const rawLine of lines) {
    const line = cleanInline(rawLine);
    if (!line || RULE.test(line) || TABLE_SEP.test(rawLine.trim())) {
      flushParagraph();
      flushList();
      continue;
    }
    if (rawLine.trim().startsWith("|") && rawLine.includes("|")) {
      flushParagraph();
      flushList();
      const cells = tableCells(rawLine.trim());
      if (cells.length) blocks.push({ type: "paragraph", text: cells.join(" — ") });
      continue;
    }
    const heading = line.match(HEADING);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", text: heading[1] });
      continue;
    }
    const inlineItems = line.replace(/^\s*-\s+/, "").split(/\s+-\s+/).map((item) => item.trim()).filter(Boolean);
    if ((line.match(/(?:^|\s)-\s+/g) ?? []).length >= 2 && inlineItems.length >= 2) {
      flushParagraph();
      flushList();
      blocks.push({ type: "list", ordered: false, items: inlineItems });
      continue;
    }
    const ordered = line.match(ORDERED);
    if (ordered) {
      flushParagraph();
      if (!list?.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }
    const bullet = line.match(BULLET);
    if (bullet) {
      flushParagraph();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }
    const previous = paragraph[paragraph.length - 1];
    const continues = Boolean(previous) && !/[.?!:"']$/.test(previous) && /^[a-z(]/.test(line);
    if (previous && !continues) flushParagraph();
    if (continues) paragraph[paragraph.length - 1] = `${previous} ${line}`;
    else paragraph.push(line);
    flushList();
  }
  flushParagraph();
  flushList();
  return blocks;
}
