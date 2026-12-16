import assert from "node:assert/strict";
import { test } from "node:test";
import { parseReplyBlocks } from "@/lib/chatbot/reply-format";

test("reply formatting keeps headings, lists, and paragraphs separate", () => {
  const blocks = parseReplyBlocks(`## Manufacturing

VezeWire builds custom cable assemblies.
The website describes crimping and testing.

- Crimping
- Overmolding
* Continuity testing

1. Share drawings
2. Confirm the quantity

See the [contact page](https://vezewire.com/contact-us).`);

  assert.deepEqual(
    blocks.map((block) => block.type),
    ["heading", "paragraph", "paragraph", "list", "list", "paragraph"],
  );
  assert.equal(blocks[0].type === "heading" && blocks[0].text, "Manufacturing");
  assert.equal(blocks[3].type === "list" && blocks[3].ordered, false);
  assert.equal(blocks[3].type === "list" && blocks[3].items.length, 3);
  assert.equal(blocks[4].type === "list" && blocks[4].ordered, true);
  assert.match(blocks[5].type === "paragraph" ? blocks[5].text : "", /https:\/\/vezewire\.com\/contact-us/);
  assert.equal(JSON.stringify(blocks).includes("**"), false);
  assert.equal(JSON.stringify(blocks).includes("##"), false);
});

test("reply formatting does not treat measurements as numbered steps", () => {
  const blocks = parseReplyBlocks("The connector pitch is 2.5 mm and the insulation depends on voltage.");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, "paragraph");
});

test("a long unbroken answer is split into readable paragraphs", () => {
  const sentence = "VezeWire publishes manufacturing and quality information on its website. ";
  const blocks = parseReplyBlocks(sentence.repeat(8).trim());
  assert.equal(blocks.every((block) => block.type === "paragraph"), true);
  assert.equal(blocks.length > 1, true);
  assert.equal(blocks.every((block) => block.type !== "paragraph" || block.text.length < 500), true);
});

test("inline dash labels become a list without losing the introduction", () => {
  const blocks = parseReplyBlocks("- MOQ: It depends on the design. - Price: A quotation needs the quantity. - Shipping: The destination is noted.");
  const list = blocks.find((block) => block.type === "list");
  assert.equal(list?.type, "list");
  assert.equal(list?.type === "list" ? list.items.length : 0, 3);
  assert.match(list?.type === "list" ? list.items[1] : "", /Price/);
});

test("wrapped lines stay in one paragraph and tables become readable rows", () => {
  const blocks = parseReplyBlocks(`VezeWire builds
custom harnesses for OEMs.

| Process | Note |
| --- | --- |
| Crimping | Listed on the website |`);
  assert.equal(blocks[0].type === "paragraph" && blocks[0].text, "VezeWire builds custom harnesses for OEMs.");
  assert.equal(blocks.some((block) => block.type === "paragraph" && block.text === "Process — Note"), true);
  assert.equal(blocks.some((block) => block.type === "paragraph" && block.text === "Crimping — Listed on the website"), true);
});
