import assert from "node:assert/strict";
import test from "node:test";
import { restrictStoredSession, type ChatSession } from "@/lib/chat-store";
import { buildInstructions } from "@/lib/chatbot/assistant-instructions";
import { submitQuotationEnquiry } from "@/lib/chatbot/enquiry-delivery";
import { localReply } from "@/lib/chatbot/fallback-handler";
import { classifyIntent } from "@/lib/chatbot/intent-classifier";
import { retrieveKnowledge } from "@/lib/chatbot/knowledge-retriever";
import { decideLead, formatQuotationDraft } from "@/lib/chatbot/lead-manager";
import { registerVisitor } from "@/lib/chatbot/onboarding";
import { createChatSession, planSessionAccess } from "@/lib/chatbot/session-lifecycle";
import { emptyAssistantState, type AssistantState } from "@/lib/chatbot/types";
import { generateChatReply, resetChatCircuitForTests } from "@/lib/openai-chat";
import type { MailDeliveryResult } from "@/lib/mail";

const HOUR = 60 * 60 * 1000;

function session(id: string, state: AssistantState): ChatSession {
  return {
    id,
    phone: null,
    phoneEmailed: false,
    page: "/",
    messages: [],
    assistantState: state,
    updatedAt: new Date().toISOString(),
    status: "active",
  };
}

test("several commercial questions keep the project context and do not redirect to sales", () => {
  const message = "What is the MOQ, can the samples leave within six weeks, what is the price per unit, and can you ship this to Rotterdam?";
  const reply = localReply("REQUEST_FOR_QUOTATION", retrieveKnowledge(message, "REQUEST_FOR_QUOTATION"), "none", message, {
    product: "power cable assembly",
    requirements: {
      application: "harbour radar",
      sampleQuantity: "15 units",
      productionQuantity: "400 units per month",
      destination: "Rotterdam",
      timeline: "within six weeks",
    },
  });
  assert.match(reply, /power cable assembly/i);
  assert.match(reply, /minimum|MOQ/i);
  assert.match(reply, /can’t provide a price|can't provide a price/);
  assert.match(reply, /15 units/);
  assert.match(reply, /six weeks/i);
  assert.match(reply, /Rotterdam/);
  assert.match(reply, /freight rate/i);
  assert.match(reply, /400 units per month/);
  assert.doesNotMatch(reply, /sales@vezewire\.com/);
  assert.doesNotMatch(reply, /approve a design/i);
  assert.doesNotMatch(reply, /medical equipment/i);
});

test("a token-limited reply is retried once and the partial text is discarded", async () => {
  resetChatCircuitForTests();
  const budgets: number[] = [];
  let calls = 0;
  const fetchImpl: typeof fetch = async (_input, init) => {
    calls += 1;
    const body = JSON.parse(String(init?.body)) as { max_output_tokens: number; instructions: string };
    budgets.push(body.max_output_tokens);
    assert.equal(body.instructions.includes("radar.buyer@example.com"), false);
    if (calls === 1) {
      return new Response(
        JSON.stringify({
          status: "incomplete",
          incomplete_details: { reason: "max_output_tokens" },
          usage: { output_tokens: body.max_output_tokens, output_tokens_details: { reasoning_tokens: body.max_output_tokens - 20 } },
          output_text: "UNVALIDATED partial $49 per unit",
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        status: "completed",
        output_text: "The power cable assembly for Rotterdam still needs drawings before a price, minimum, or freight rate can be confirmed.",
        usage: { input_tokens: 12, output_tokens: 30, total_tokens: 42 },
      }),
      { status: 200 },
    );
  };
  const result = await generateChatReply(
    {
      messages: [
        {
          id: "u1",
          role: "user",
          content: "What is the MOQ, the price per unit, and can you ship to Rotterdam?",
          createdAt: new Date().toISOString(),
        },
      ],
      state: {
        ...emptyAssistantState(),
        product: "power cable assembly",
        requirements: { destination: "Rotterdam", email: "radar.buyer@example.com" },
        sessionContact: { email: "radar.buyer@example.com", name: "Nia Vos", enquiryConsent: true },
      },
      leadStatus: "none",
      askConsent: false,
      requestId: "recover-commercial",
    },
    { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
  );
  assert.equal(calls, 2);
  assert.ok(budgets[1] > budgets[0]);
  assert.ok(budgets[1] <= 4096);
  assert.equal(result.source, "model");
  assert.equal(result.reply.includes("UNVALIDATED"), false);
  assert.equal(result.reply.includes("$49"), false);
  assert.equal(result.reply.includes("radar.buyer@example.com"), false);
});

test("a second incomplete reply falls back without the partial text", async () => {
  resetChatCircuitForTests();
  let calls = 0;
  const fetchImpl: typeof fetch = async () => {
    calls += 1;
    return new Response(
      JSON.stringify({
        status: "incomplete",
        incomplete_details: { reason: "max_output_tokens" },
        output_text: "UNVALIDATED partial only",
      }),
      { status: 200 },
    );
  };
  const result = await generateChatReply(
    {
      messages: [
        {
          id: "u1",
          role: "user",
          content: "What is the MOQ, the price per unit, and can you ship to Rotterdam?",
          createdAt: new Date().toISOString(),
        },
      ],
      state: {
        ...emptyAssistantState(),
        product: "power cable assembly",
        requirements: { destination: "Rotterdam", sampleQuantity: "15 units" },
      },
      leadStatus: "none",
      askConsent: false,
      requestId: "fallback-commercial",
    },
    { fetchImpl, env: { key: "test-key", model: "gpt-6-luna" } },
  );
  assert.equal(calls, 2);
  assert.equal(result.source, "fallback");
  assert.equal(result.diagnostics?.fallbackReason, "incomplete");
  assert.equal(result.reply.includes("UNVALIDATED"), false);
  assert.match(result.reply, /Rotterdam/);
  assert.match(result.reply, /power cable assembly/i);
  assert.doesNotMatch(result.reply, /sales@vezewire\.com/);
});

test("a content filter and a timeout are not retried", async () => {
  resetChatCircuitForTests();
  let filtered = 0;
  const filteredResult = await generateChatReply(
    {
      messages: [{ id: "u1", role: "user", content: "What is the price per unit?", createdAt: new Date().toISOString() }],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "content-filter",
    },
    {
      env: { key: "test-key", model: "gpt-6-luna" },
      fetchImpl: async () => {
        filtered += 1;
        return new Response(
          JSON.stringify({ status: "incomplete", incomplete_details: { reason: "content_filter" }, output_text: "HIDDEN" }),
          { status: 200 },
        );
      },
    },
  );
  assert.equal(filtered, 1);
  assert.equal(filteredResult.source, "fallback");
  assert.equal(filteredResult.reply.includes("HIDDEN"), false);

  resetChatCircuitForTests();
  let aborted = 0;
  await assert.rejects(() =>
    generateChatReply(
      {
        messages: [{ id: "u1", role: "user", content: "What is the price per unit?", createdAt: new Date().toISOString() }],
        state: emptyAssistantState(),
        leadStatus: "none",
        askConsent: false,
        requestId: "timeout",
      },
      {
        env: { key: "test-key", model: "gpt-6-luna" },
        fetchImpl: async () => {
          aborted += 1;
          const error = new Error("The operation was aborted.");
          error.name = "AbortError";
          throw error;
        },
      },
    ),
  );
  assert.equal(aborted, 1);
});

test("onboarding contact is reused for an explicit quotation and hidden from the model", async () => {
  const send = async () => ({ ok: true as const, attempts: 1 });
  const created = createChatSession("16161616-1616-4161-8161-161616161616", 0);
  const registered = await registerVisitor(created, { name: "Nia Vos", email: "nia.vos@example.com", consent: true }, { send });
  const stored = restrictStoredSession(registered.session);
  assert.equal(stored.assistantState.requirements.email, undefined);
  assert.equal(stored.assistantState.sessionContact?.email, "nia.vos@example.com");
  assert.equal(stored.assistantState.sessionContact?.enquiryConsent, true);

  const introduced = decideLead(
    stored.assistantState,
    "We build marine navigation equipment. We need a custom power cable assembly for harbour radar. 15 samples, then 400 units per month. Ship to Oslo. Drawings can follow after an NDA.",
    classifyIntent("We need a custom power cable assembly for harbour radar."),
  );
  assert.match(introduced.state.requirements.industry ?? "", /marine navigation equipment/i);
  assert.match(introduced.state.requirements.application ?? "", /harbour radar/i);
  assert.match(introduced.state.requirements.sampleQuantity ?? "", /15/);
  assert.match(introduced.state.requirements.productionQuantity ?? "", /400/);
  assert.match(introduced.state.requirements.destination ?? "", /Oslo/);
  const draft = formatQuotationDraft(decideLead(introduced.state, "Please prepare a quotation enquiry for review.", "REQUEST_FOR_QUOTATION").state);
  assert.match(draft, /the email you provided for this session/i);
  assert.equal(draft.includes("nia.vos@example.com"), false);
  assert.match(draft, /harbour radar/i);
  assert.match(draft, /Oslo/);
  assert.match(draft, /No email has gone/);

  const revised = decideLead(introduced.state, "Change the sample quantity to 9.", "REQUEST_FOR_QUOTATION");
  assert.equal(revised.action, "none");
  assert.match(formatQuotationDraft(revised.state), /9 units/);

  const confirmed = decideLead(revised.state, "Please submit the quotation enquiry.", "REQUEST_FOR_QUOTATION");
  assert.equal(confirmed.action, "send");
  assert.equal(confirmed.state.requirements.email, "nia.vos@example.com");
  assert.equal(confirmed.state.consent, "granted");

  const instructions = buildInstructions({
    intent: "REQUEST_FOR_QUOTATION",
    state: confirmed.state,
    retrieval: retrieveKnowledge("quotation", "REQUEST_FOR_QUOTATION"),
    leadStatus: "none",
    askConsent: false,
  });
  assert.equal(instructions.includes("nia.vos@example.com"), false);

  const duplicate = decideLead(
    { ...confirmed.state, submission: "SMTP_ACCEPTED", leadStatus: "sent", leadKey: "nia.vos@example.com" },
    "Please submit the quotation enquiry again.",
    "REQUEST_FOR_QUOTATION",
  );
  assert.equal(duplicate.action, "none");

  const failed: MailDeliveryResult = {
    ok: false,
    state: "FAILED",
    attempts: 1,
    transport: "smtp",
    messageId: null,
    accepted: [],
    rejected: ["sales@example.com"],
    response: "550 rejected",
    error: "rejected",
  };
  const delivery = await submitQuotationEnquiry(confirmed.state, { send: async () => failed });
  assert.equal(delivery.submission, "FAILED");
  assert.equal(delivery.confirmation, null);
  assert.equal(delivery.state.sessionContact?.email, "nia.vos@example.com");
});

test("a guest and a customer without consent cannot submit on the stored address", async () => {
  const guest = await registerVisitor(createChatSession("17171717-1717-4171-8171-171717171717"), { mode: "guest" }, { send: async () => ({ ok: true as const, attempts: 1 }) });
  assert.equal(guest.session.assistantState.sessionContact, undefined);
  const guestPlan = decideLead(guest.session.assistantState, "Please submit the quotation for 10 power cable assemblies to Osaka.", "REQUEST_FOR_QUOTATION");
  assert.notEqual(guestPlan.action, "send");

  const stated = decideLead(emptyAssistantState(), "My email is quay.buyer@example.com.", "CONTACT_INFORMATION");
  const stored = restrictStoredSession(session("18181818-1818-4181-8181-181818181818", stated.state));
  assert.equal(stored.assistantState.requirements.email, undefined);
  assert.equal(stored.assistantState.sessionContact?.enquiryConsent, false);
  const ask = decideLead(stored.assistantState, "Please submit the quotation enquiry.", "REQUEST_FOR_QUOTATION");
  assert.equal(ask.action, "ask-consent");
  assert.notEqual(ask.state.submission, "SMTP_ACCEPTED");
});

test("an updated email replaces the session address and a later session cannot see it", () => {
  const current: AssistantState = {
    ...emptyAssistantState(),
    onboarding: "registered",
    product: "signal cable assembly",
    requirements: { destination: "Busan", quantity: "25 units" },
    sessionContact: { email: "old.buyer@example.com", name: "Jun Park", enquiryConsent: true },
  };
  const updated = decideLead(current, "Please use jun.park@example.com instead.", "CONTACT_INFORMATION");
  assert.equal(updated.action, "none");
  assert.equal(updated.state.sessionContact?.email, "jun.park@example.com");
  assert.equal(updated.state.sessionContact?.enquiryConsent, true);
  const confirmed = decideLead(updated.state, "Please submit the quotation enquiry.", "REQUEST_FOR_QUOTATION");
  assert.equal(confirmed.action, "send");
  assert.equal(confirmed.state.requirements.email, "jun.park@example.com");

  const stored = restrictStoredSession(session("19191919-1919-4191-8191-191919191919", updated.state));
  const expired = planSessionAccess({
    cookieId: stored.id,
    stored: { ...stored, createdAt: new Date(0).toISOString(), lastActivityAt: new Date(0).toISOString(), expiresAt: new Date(24 * HOUR).toISOString(), status: "active" },
    now: 25 * HOUR,
    action: "reset",
    idFactory: () => "20202020-2020-4202-8202-202020202020",
  });
  assert.equal(expired.session.assistantState.sessionContact, undefined);
  assert.equal(expired.retire?.assistantState.sessionContact, undefined);
  const isolated = decideLead(expired.session.assistantState, "Please submit the quotation enquiry.", "REQUEST_FOR_QUOTATION");
  assert.notEqual(isolated.action, "send");
});

test("product application stays distinct from the customer industry", () => {
  const company = decideLead(
    emptyAssistantState(),
    "We are an industrial equipment manufacturing company.",
    "CUSTOM_MANUFACTURING",
  );
  assert.match(company.state.requirements.industry ?? "", /industrial equipment manufacturing/i);
  assert.equal(company.state.requirements.application, undefined);

  const applied = decideLead(company.state, "The cable assembly is for industrial automation equipment.", "CUSTOM_MANUFACTURING");
  assert.match(applied.state.requirements.application ?? "", /industrial automation equipment/i);
  assert.match(applied.state.requirements.industry ?? "", /industrial equipment manufacturing/i);
  assert.equal(applied.state.requirements.application?.toLowerCase() === applied.state.requirements.industry?.toLowerCase(), false);

  const unchanged = decideLead(applied.state, "What is the MOQ?", "MANUFACTURING_CAPABILITY");
  assert.match(unchanged.state.requirements.application ?? "", /industrial automation equipment/i);
  assert.match(unchanged.state.requirements.industry ?? "", /industrial equipment manufacturing/i);

  const direct = decideLead(emptyAssistantState(), "We need a custom communication cable harness for industrial automation equipment.", "CUSTOM_MANUFACTURING");
  assert.match(direct.state.requirements.application ?? "", /industrial automation equipment/i);
  assert.match(direct.state.product ?? "", /communication cable harness/i);
});
