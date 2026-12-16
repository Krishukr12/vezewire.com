import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { inspectPdfFile } from "@/lib/chatbot/pdf-text";

const docsRoot = resolve(process.cwd(), "public/docs");
const file = resolve(process.cwd(), process.argv[2] || "public/docs/wire-harnessing-manufacturer-veze-wire.pdf");
const slug = (process.argv[3] || "clients-brochure").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
const sourceUrl = process.argv[4] || "https://vezewire.com/docs/wire-harnessing-manufacturer-veze-wire.pdf";
const target = join(process.cwd(), "knowledge/vezewire/documents", `${slug || "document"}.json`);

if (relative(docsRoot, file).startsWith("..")) {
  throw new Error("PDF must be inside public/docs.");
}
if (!/^https:\/\/(www\.)?vezewire\.(com|us)\//.test(sourceUrl)) {
  throw new Error("Source URL must be an official VezeWire https address.");
}

async function main() {
  const inspected = inspectPdfFile(file);
  const record = inspected.readable
    ? {
        id: `doc-${slug || "document"}-text`,
        category: "document",
        title: "Public brochure text",
        content: inspected.text.slice(0, 700),
        sourceUrl,
        keywords: ["brochure", "pdf", "catalogue", slug],
        approvalStatus: null,
        lastVerified: null,
        level: 3,
        confirmRequired: true,
        region: sourceUrl.includes("vezewire.us") ? "US" : "IN",
        page: null,
      }
    : {
        id: `doc-${slug || "document"}`,
        category: "document",
        title: "Public brochure has no extractable text",
        content: `A ${inspected.pages || "multi"}-page public PDF at ${sourceUrl} was inspected. Text extraction found no readable company sentences, so specifications, certifications, and contact details inside the file must not be quoted.${slug === "clients-brochure" ? " The file is linked from https://vezewire.com/clients." : ""}`,
        sourceUrl,
        keywords: ["brochure", "pdf", "catalogue", "catalog", slug],
        approvalStatus: null,
        lastVerified: null,
        level: 3,
        confirmRequired: true,
        region: sourceUrl.includes("vezewire.us") ? "US" : "IN",
        page: null,
      };

  await mkdir(join(process.cwd(), "knowledge/vezewire/documents"), { recursive: true });
  await writeFile(
    target,
    JSON.stringify(
      {
        source: sourceUrl,
        pages: inspected.pages,
        readable: inspected.readable,
        approvalStatus: null,
        records: [record],
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ pages: inspected.pages, readable: inspected.readable, records: 1 }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "PDF ingest failed.");
  process.exitCode = 1;
});
