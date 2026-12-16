import { readFileSync } from "node:fs";
import { inflateRawSync, inflateSync } from "node:zlib";

export type PdfInspection = {
  pages: number;
  text: string;
  readable: boolean;
};

function inflate(raw: Buffer) {
  try {
    return inflateSync(raw);
  } catch {
    try {
      return inflateRawSync(raw);
    } catch {
      return raw;
    }
  }
}

export function inspectPdf(bytes: Buffer): PdfInspection {
  const pages = bytes.toString("latin1").match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;
  const pieces: string[] = [];
  const source = bytes.toString("latin1");
  const pattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  for (const match of source.matchAll(pattern)) {
    const inflated = inflate(Buffer.from(match[1], "latin1"));
    const literals = inflated.toString("latin1").match(/\((?:\\.|[^\\)]){3,240}\)/g) ?? [];
    for (const literal of literals) {
      const value = literal
        .slice(1, -1)
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, " ")
        .replace(/\\[()\\]/g, (item) => item.slice(1));
      if (/[A-Za-z]{4,}/.test(value) && /[aeiou]/i.test(value)) pieces.push(value);
    }
  }
  const text = pieces.join(" ").replace(/\s+/g, " ").trim();
  const at = text.toLowerCase().indexOf("vezewire");
  const window = at >= 0 ? text.slice(Math.max(0, at - 500), at + 3500) : "";
  const words = window.match(/\b[A-Za-z]{3,}\b/g) ?? [];
  const vocabulary = new Set(words.map((word) => word.toLowerCase()));
  const letters = (window.match(/[A-Za-z]/g) ?? []).length;
  const common = ["the", "and", "for", "with", "manufacturing"].filter((word) => vocabulary.has(word));
  const readable = letters / Math.max(window.length, 1) > 0.7 && common.length >= 3 && (vocabulary.has("harness") || vocabulary.has("cable"));
  return { pages, text: readable ? window.replace(/\s+/g, " ").trim().slice(0, 4000) : "", readable };
}

export function inspectPdfFile(path: string) {
  return inspectPdf(readFileSync(path));
}
