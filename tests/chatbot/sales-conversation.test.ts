import assert from "node:assert/strict";
import test from "node:test";
import type { ChatRecord } from "@/lib/chat-store";
import { decideLead } from "@/lib/chatbot/lead-manager";
import { localReply } from "@/lib/chatbot/fallback-handler";
import { screenVisitorMessage } from "@/lib/chatbot/input-guard";
import { classifyIntent } from "@/lib/chatbot/intent-classifier";
import { retrieveKnowledge } from "@/lib/chatbot/knowledge-retriever";
import { emptyAssistantState, type AssistantState } from "@/lib/chatbot/types";
import { generateChatReply, resetChatCircuitForTests } from "@/lib/openai-chat";

const CEO = [
  "Request a quotation.",
  "I want communication cable harness.",
  "What will be your MOQ?",
  "Lead time for this harness if it is 50 Nos.",
  "Is it possible to ship this part to Seattle?",
];

function userMessages(lines: string[]): ChatRecord[] {
  return lines.map((content, index) => ({
    id: `u${index}`,
    role: "user" as const,
    content,
    createdAt: "2026-12-15T00:00:00.000Z",
  }));
}

test("the CEO follow-ups stay in the sales conversation and keep the project", async () => {
  resetChatCircuitForTests();
  assert.equal(classifyIntent(CEO[4]), "SALES_ENQUIRY");
  assert.equal(screenVisitorMessage(CEO[4]).skipModel, false);
  assert.equal(screenVisitorMessage("What about Hamburg?").skipModel, false);
  assert.equal(screenVisitorMessage("What about Hamburg?", { businessAnchored: true }).skipModel, false);
  assert.equal(screenVisitorMessage("What is cricket?", { businessAnchored: true }).skipModel, true);

  let state = emptyAssistantState();
  const instructions: string[] = [];
  const called: boolean[] = [];
  for (const line of CEO) {
    const plan = decideLead(state, line, classifyIntent(line));
    state = plan.state;
    const fetchImpl: typeof fetch = async (_input, init) => {
      called.push(true);
      instructions.push(String(JSON.parse(String(init?.body)).instructions ?? ""));
      return new Response(
        JSON.stringify({
          model: "gpt-6-luna",
          status: "completed",
          output: [{ content: [{ type: "output_text", text: "Continuing the quotation conversation." }] }],
        }),
        { status: 200 },
      );
    };
    const result = await generateChatReply(
      {
        messages: userMessages(CEO.slice(0, called.length + 1)),
        state,
        leadStatus: "none",
        askConsent: false,
        requestId: `ceo-${called.length}`,
      },
      { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
    );
    assert.equal(result.source, "model");
    assert.doesNotMatch(result.reply, /I specialize in VezeWire|I'll answer the VezeWire part/i);
  }

  assert.equal(called.length, 5);
  assert.match(state.product ?? "", /communication cable harness/i);
  assert.match(state.requirements.quantity ?? "", /50 Nos/i);
  assert.match(state.requirements.destination ?? "", /Seattle/i);
  const shipping = instructions[4];
  assert.match(shipping, /communication cable harness/i);
  assert.match(shipping, /50 Nos/i);
  assert.match(shipping, /Seattle/i);
  assert.match(shipping, /Do not append sales@vezewire.com to a normal answer/);
  assert.doesNotMatch(shipping, /When a person needs to continue the enquiry, give sales@vezewire.com/);
});

test("an equivalent medical enquiry remembers quantity and a different destination", () => {
  const lines = ["We need a medical cable assembly.", "Can I get 25 pieces?", "Can you ship this to Hamburg?"];
  let state: AssistantState = emptyAssistantState();
  for (const line of lines) state = decideLead(state, line, classifyIntent(line)).state;
  assert.match(state.product ?? "", /medical cable assembly/i);
  assert.match(state.requirements.quantity ?? "", /25 pieces/i);
  assert.match(state.requirements.destination ?? "", /Hamburg/i);
  assert.equal(screenVisitorMessage(lines[2], { businessAnchored: true }).skipModel, false);
});

test("MOQ and shipping fallbacks answer the question before offering an email", () => {
  const moq = localReply("MANUFACTURING_CAPABILITY", retrieveKnowledge("What will be your MOQ?", "MANUFACTURING_CAPABILITY"), "none", "What will be your MOQ?", {
    product: "communication cable harness",
  });
  assert.match(moq, /samples, a prototype, or a production run/i);
  assert.match(moq, /quantity/i);
  assert.doesNotMatch(moq, /sales@vezewire\.com/);

  const shipping = localReply(
    "SALES_ENQUIRY",
    retrieveKnowledge("Is it possible to ship this part to Seattle?", "SALES_ENQUIRY"),
    "none",
    "Is it possible to ship this part to Seattle?",
    { product: "communication cable harness", requirements: { quantity: "50 Nos", destination: "Seattle" } },
  );
  assert.match(shipping, /Seattle/);
  assert.match(shipping, /50 Nos|communication cable harness/i);
  assert.match(shipping, /can't give a freight rate/i);
  assert.doesNotMatch(shipping, /I specialize in VezeWire/i);

  const personal = screenVisitorMessage("Do you have a girlfriend?");
  assert.equal(personal.skipModel, true);
  assert.match(personal.reply ?? "", /personal relationships/i);
});
