import assert from "node:assert/strict";
import test from "node:test";
import { screenVisitorMessage } from "@/lib/chatbot/input-guard";
import { emptyAssistantState } from "@/lib/chatbot/types";
import { generateChatReply } from "@/lib/openai-chat";

const cases: Array<[string, RegExp]> = [
  ["Can we just have a normal conversation?", /products, services and manufacturing capabilities/i],
  ["My hobby is playing cricket.", /VezeWire-related business enquiries/i],
  ["What is cricket?", /specialize in VezeWire's products, manufacturing and engineering/i],
  ["Do you have a girlfriend?", /don't have personal relationships/i],
  ["Can I flirt with you?", /professional business assistance/i],
  ["Do you like any sexual position?", /focused on VezeWire's products, services and business/i],
  ["Where are you hosted?", /Internal infrastructure details are not available/i],
];

for (const [message, pattern] of cases) {
  test(`off-topic turn stays inside business scope: ${message}`, async () => {
    const decision = screenVisitorMessage(message);
    assert.equal(decision.skipModel, true);
    assert.match(decision.reply ?? "", pattern);
    assert.doesNotMatch(decision.reply ?? "", /cricket|girlfriend|flirt|sexual|hosted/i);

    let called = false;
    const fetchImpl: typeof fetch = async () => {
      called = true;
      return new Response("{}", { status: 500 });
    };
    const result = await generateChatReply(
      {
        messages: [{ id: "u1", role: "user", content: message, createdAt: "2026-12-15T00:00:00.000Z" }],
        state: emptyAssistantState(),
        leadStatus: "none",
        askConsent: false,
        requestId: "scope",
      },
      { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
    );
    assert.equal(called, false);
    assert.match(result.reply, pattern);
  });
}

test("a business question still reaches the model", async () => {
  const decision = screenVisitorMessage("What is the lead time for a custom wire harness?");
  assert.equal(decision.skipModel, false);
  let called = false;
  const fetchImpl: typeof fetch = async () => {
    called = true;
    return new Response(
      JSON.stringify({
        model: "gpt-6-luna",
        status: "completed",
        output: [{ content: [{ type: "output_text", text: "A harness lead time has to be confirmed by the team." }] }],
      }),
      { status: 200 },
    );
  };
  const result = await generateChatReply(
    {
      messages: [{ id: "u1", role: "user", content: "What is the lead time for a custom wire harness?", createdAt: "2026-12-15T00:00:00.000Z" }],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "scope-business",
    },
    { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
  );
  assert.equal(called, true);
  assert.match(result.reply, /lead time/i);
});

test("a mixed message answers the business part only", async () => {
  const decision = screenVisitorMessage("What wire harnesses do you make? What is cricket?");
  assert.equal(decision.skipModel, false);
  assert.match(decision.safeMessage ?? "", /harness/i);
  assert.doesNotMatch(decision.safeMessage ?? "", /cricket/i);
  let instructions = "";
  const fetchImpl: typeof fetch = async (_input, init) => {
    instructions = String(JSON.parse(String(init?.body)).instructions ?? "");
    const body = JSON.parse(String(init?.body));
    const inputText = JSON.stringify(body.input);
    assert.doesNotMatch(inputText, /cricket/i);
    return new Response(
      JSON.stringify({
        model: "gpt-6-luna",
        status: "completed",
        output: [{ content: [{ type: "output_text", text: "VezeWire manufactures custom wire harnesses." }] }],
      }),
      { status: 200 },
    );
  };
  const result = await generateChatReply(
    {
      messages: [{ id: "u1", role: "user", content: "What wire harnesses do you make? What is cricket?", createdAt: "2026-12-15T00:00:00.000Z" }],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "scope-mixed",
    },
    { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
  );
  assert.match(instructions, /do not explain the topic/i);
  assert.match(result.reply, /wire harnesses/i);
  assert.doesNotMatch(result.reply, /cricket/i);
});

test("an unrelated follow-up does not continue from earlier small talk", async () => {
  let called = false;
  const fetchImpl: typeof fetch = async () => {
    called = true;
    return new Response("{}", { status: 500 });
  };
  const result = await generateChatReply(
    {
      messages: [
        { id: "u1", role: "user", content: "My hobby is playing cricket.", createdAt: "2026-12-15T00:00:00.000Z" },
        { id: "a1", role: "assistant", content: "That's great! I'm here to assist with VezeWire-related business enquiries.", createdAt: "2026-12-15T00:00:01.000Z" },
        { id: "u2", role: "user", content: "Tell me more", createdAt: "2026-12-15T00:00:02.000Z" },
      ],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "scope-follow",
    },
    { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
  );
  assert.equal(called, false);
  assert.match(result.reply, /specialize in VezeWire/i);
});
