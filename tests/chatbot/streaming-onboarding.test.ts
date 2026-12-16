import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChatRecord, ChatSession } from "@/lib/chat-store";
import { buildOnboardingNotice, opaqueLeadReference, registerVisitor, validateVisitorEmail, validateVisitorName, validateVisitorOrganization } from "@/lib/chatbot/onboarding";
import { authoritativeReply, parseSseChunk, revealChunks } from "@/lib/chatbot/sse";
import { emptyAssistantState } from "@/lib/chatbot/types";
import { localReply } from "@/lib/chatbot/fallback-handler";
import { decideLead } from "@/lib/chatbot/lead-manager";
import { guardAssistantReply } from "@/lib/chatbot/response-guard";
import { retrieveKnowledge } from "@/lib/chatbot/knowledge-retriever";
import { restrictStoredSession } from "@/lib/chat-store";
import { generateChatReply, resetChatCircuitForTests } from "@/lib/openai-chat";

function session(id: string): ChatSession {
  return {
    id,
    phone: null,
    phoneEmailed: false,
    page: "/",
    messages: [],
    assistantState: emptyAssistantState(),
    updatedAt: "2026-12-15T00:00:00.000Z",
  };
}

function userMessage(content: string): ChatRecord {
  return { id: "u1", role: "user", content, createdAt: "2026-12-15T00:00:00.000Z" };
}

function sseResponse(frames: string[]) {
  const body = frames.join("\n\n") + "\n\n";
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

test("sse parser keeps a partial frame and accepts unicode deltas", () => {
  const first = parseSseChunk('event: delta\ndata: {"type":"delta","text":"Hi ');
  assert.equal(first.events.length, 0);
  const second = parseSseChunk(`${first.rest}José"}\n\n`);
  assert.equal(second.events.length, 1);
  assert.equal(second.events[0].type, "delta");
  if (second.events[0].type === "delta") assert.equal(second.events[0].text, "Hi José");
});

test("validated text is split for progressive reveal", () => {
  const chunks = revealChunks(`${"word ".repeat(80)}end`);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(""), `${"word ".repeat(80)}end`);
});

test("upstream stream is buffered and validated before the reply is returned", async () => {
  resetChatCircuitForTests();
  const frames = [
    `event: response.output_text.delta\ndata: ${JSON.stringify({ type: "response.output_text.delta", delta: "VezeWire " })}`,
    `event: response.output_text.delta\ndata: ${JSON.stringify({ type: "response.output_text.delta", delta: "publishes its legal name." })}`,
    `event: response.completed\ndata: ${JSON.stringify({ type: "response.completed", response: { status: "completed", model: "gpt-6-luna", usage: { input_tokens: 3, output_tokens: 4, total_tokens: 7 } } })}`,
  ];
  let sawStream = false;
  const result = await generateChatReply(
    {
      messages: [userMessage("What is the legal name of VezeWire?")],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "stream-1",
    },
    {
      stream: true,
      env: { key: "test-key", model: "gpt-6-luna", base: "https://api.openai.com/v1" },
      fetchImpl: async (_input, init) => {
        sawStream = JSON.parse(String(init?.body)).stream === true;
        return sseResponse(frames);
      },
    },
  );
  assert.equal(sawStream, true);
  assert.equal(result.source, "model");
  assert.match(result.reply, /legal name/i);
  assert.equal(typeof result.upstreamFirstDeltaMs, "number");
});

test("an incomplete stream does not return the partial text", async () => {
  resetChatCircuitForTests();
  const frames = [
    `data: ${JSON.stringify({ type: "response.output_text.delta", delta: "PARTIAL-SECRET-TOKEN" })}`,
    `data: ${JSON.stringify({ type: "response.incomplete", response: { status: "incomplete" } })}`,
  ];
  const result = await generateChatReply(
    {
      messages: [userMessage("What is the legal name of VezeWire?")],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "stream-incomplete",
    },
    {
      stream: true,
      env: { key: "test-key", model: "gpt-6-luna", base: "https://api.openai.com/v1" },
      fetchImpl: async () => sseResponse(frames),
    },
  );
  assert.equal(result.source, "fallback");
  assert.equal(result.reply.includes("PARTIAL-SECRET-TOKEN"), false);
});

test("cancelling the stream does not produce a fallback reply", async () => {
  resetChatCircuitForTests();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(() =>
    generateChatReply(
      {
        messages: [userMessage("What is the legal name of VezeWire?")],
        state: emptyAssistantState(),
        leadStatus: "none",
        askConsent: false,
        requestId: "stream-cancel",
      },
      {
        stream: true,
        signal: controller.signal,
        env: { key: "test-key", model: "gpt-6-luna", base: "https://api.openai.com/v1" },
        fetchImpl: async (_input, init) => {
          if (init?.signal?.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError", code: "cancelled" });
          return sseResponse([]);
        },
      },
    ),
  );
});

test("a streamed secret is removed by the existing output guard", async () => {
  resetChatCircuitForTests();
  const frames = [
    `data: ${JSON.stringify({ type: "response.output_text.delta", delta: "The key is sk-live-secretvalue." })}`,
    `data: ${JSON.stringify({ type: "response.completed", response: { status: "completed", model: "gpt-6-luna" } })}`,
  ];
  const result = await generateChatReply(
    {
      messages: [userMessage("What is the legal name of VezeWire?")],
      state: emptyAssistantState(),
      leadStatus: "none",
      askConsent: false,
      requestId: "stream-secret",
    },
    {
      stream: true,
      env: { key: "test-key", model: "gpt-6-luna", base: "https://api.openai.com/v1" },
      fetchImpl: async () => sseResponse(frames),
    },
  );
  assert.equal(/sk-live/.test(result.reply), false);
});

test("visitor name and email validation rejects injection and accepts unicode", () => {
  assert.equal(validateVisitorName("  José Álvarez  ").ok, true);
  assert.equal(validateVisitorName("A\nBcc: evil@example.com").ok, false);
  assert.equal(validateVisitorName("<script>alert(1)</script>").ok, false);
  assert.equal(validateVisitorEmail("person@gmail.com").ok, true);
  assert.equal(validateVisitorEmail("buyer@customer.co.uk").ok, true);
  assert.equal(validateVisitorEmail("bad\r\nBcc:evil@example.com").ok, false);
  assert.equal(validateVisitorEmail("not-an-email").ok, false);
  assert.equal(validateVisitorOrganization(undefined).ok, true);
  assert.equal(validateVisitorOrganization("  Apex Industrial Systems  ").ok, true);
  assert.equal(validateVisitorOrganization("").ok, false);
  assert.equal(validateVisitorOrganization("Apex\nBcc: evil@example.com").ok, false);
});

test("an organization is stored and included in the onboarding notice without being required for older calls", async () => {
  const send = async () => ({ ok: true as const, attempts: 1 });
  const registered = await registerVisitor(
    session("12121212-1212-4121-8121-121212121212"),
    { name: "David Chen", email: "david@example.com", organization: "Harbor Line", consent: true },
    { send },
  );
  assert.equal(registered.status, "sent");
  assert.equal(registered.session.assistantState.sessionContact?.organization, "Harbor Line");
  assert.equal(registered.session.assistantState.requirements.company, "Harbor Line");
  assert.match(registered.mail?.text ?? "", /Organization: Harbor Line/);
  const previous = await registerVisitor(
    session("13131313-1313-4131-8131-131313131313"),
    { name: "David Chen", email: "david@example.com", consent: true },
    { send },
  );
  assert.equal(previous.status, "sent");
  assert.equal(previous.session.assistantState.sessionContact?.organization, undefined);
});

test("onboarding notice escapes customer content and keeps a single subject line", () => {
  const mail = buildOnboardingNotice({
    name: "Ada & Co\nBcc: evil@example.com",
    email: "ada@example.com",
    domain: "vezewire.com",
    submittedAt: "2026-12-15T00:00:00.000Z",
    reference: "onboard-1",
  });
  assert.equal(mail.subject.includes("\n"), false);
  assert.match(mail.subject, /VezeWire website chat from Ada & Co/);
  assert.equal(mail.subject.includes("|"), false);
  assert.match(mail.html, /Ada &amp; Co/);
  assert.match(mail.html, /cid:vezewire-logo/);
  assert.match(mail.html, /do not reply/i);
  assert.equal(mail.html.includes("<script"), false);
  assert.match(mail.text, /Lead Source: Website AI Chatbot/);
  assert.match(mail.text, /do not reply/i);
  assert.equal(mail.text.includes("Conversation:"), false);
});

test("onboarding sends one email and a second submission does not", async () => {
  let sends = 0;
  const current = session("11111111-1111-1111-1111-111111111111");
  const send = async () => {
    sends += 1;
    return { ok: true as const, attempts: 1 };
  };
  const first = await registerVisitor(current, { name: "David Chen", email: "david@example.com", consent: true }, { send });
  const second = await registerVisitor(first.session, { name: "David Chen", email: "david@example.com", consent: true }, { send });
  assert.equal(first.status, "sent");
  assert.equal(second.status, "duplicate");
  assert.equal(sends, 1);
  assert.equal(first.session.assistantState.onboarding, "registered");
});

test("missing consent and guest access do not send mail", async () => {
  let sends = 0;
  const send = async () => {
    sends += 1;
    return { ok: true as const, attempts: 1 };
  };
  const denied = await registerVisitor(session("22222222-2222-2222-2222-222222222222"), { name: "David Chen", email: "david@example.com", consent: false }, { send });
  const guest = await registerVisitor(session("33333333-3333-3333-3333-333333333333"), { mode: "guest" }, { send });
  assert.equal(denied.status, "invalid");
  assert.equal(guest.status, "guest");
  assert.equal(sends, 0);
});

test("email failure is reported and can be retried once", async () => {
  let sends = 0;
  const current = session("44444444-4444-4444-4444-444444444444");
  const send = async () => {
    sends += 1;
    return { ok: false as const, attempts: 1, error: "down" };
  };
  const failed = await registerVisitor(current, { name: "David Chen", email: "david@example.com", consent: true }, { send });
  assert.equal(failed.status, "failed");
  assert.match(failed.message, /sales@vezewire.com/);
  const retried = await registerVisitor(
    failed.session,
    { name: "David Chen", email: "david@example.com", consent: true },
    { send: async () => ({ ok: true as const, attempts: 1 }) },
  );
  assert.equal(retried.status, "sent");
  assert.equal(sends, 1);
});

test("concurrent onboarding submissions send one email", async () => {
  let sends = 0;
  const current = session("55555555-5555-5555-5555-555555555555");
  const send = async () => {
    sends += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return { ok: true as const, attempts: 1 };
  };
  const [first, second] = await Promise.all([
    registerVisitor(current, { name: "David Chen", email: "david@example.com", consent: true }, { send }),
    registerVisitor(current, { name: "David Chen", email: "david@example.com", consent: true }, { send }),
  ]);
  assert.equal(sends, 1);
  assert.equal(first.status, "sent");
  assert.equal(second.status, "sent");
});

test("sessions do not share onboarding details", async () => {
  const send = async () => ({ ok: true as const, attempts: 1 });
  const one = await registerVisitor(session("66666666-6666-6666-6666-666666666666"), { name: "David Chen", email: "david@example.com", consent: true }, { send });
  const two = session("77777777-7777-7777-7777-777777777777");
  assert.equal(one.session.assistantState.requirements.email, "david@example.com");
  assert.equal(two.assistantState.requirements.email, undefined);
  assert.equal(two.assistantState.onboarding, "unknown");
});

test("the sales notice uses an opaque reference and omits the session id", async () => {
  const current = session("88888888-8888-4888-8888-888888888888");
  const result = await registerVisitor(
    current,
    { name: "David Chen", email: "david@example.com", consent: true },
    { send: async () => ({ ok: true as const, attempts: 1 }) },
  );
  assert.match(result.mail?.text ?? "", /Unique Lead Reference: VW-[A-Z0-9]{10}/);
  assert.equal((result.mail?.text ?? "").includes(current.id), false);
  assert.equal((result.mail?.html ?? "").includes(current.id), false);
  assert.match(opaqueLeadReference(), /^VW-[A-Z0-9]{10}$/);
});

test("shared persistence allows only one onboarding email across isolated callers", async () => {
  const db = new Set<string>();
  let queue = Promise.resolve();
  const claim = (id: string) => {
    const run = queue.then(async () => {
      if (db.has(id)) return "duplicate" as const;
      db.add(id);
      return "claimed" as const;
    });
    queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
  let sends = 0;
  const send = async () => {
    sends += 1;
    return { ok: true as const, attempts: 1 };
  };
  const current = session("99999999-9999-4999-8999-999999999999");
  const input = { name: "David Chen", email: "david@example.com", consent: true };
  const [first, second] = await Promise.all([
    registerVisitor(current, input, { send, claim, isolate: true }),
    registerVisitor(current, input, { send, claim, isolate: true }),
  ]);
  assert.equal(sends, 1);
  assert.equal([first.status, second.status].filter((status) => status === "sent").length, 1);
  assert.equal([first.status, second.status].includes("duplicate"), true);
});

test("an interrupted stream does not keep partial text as the answer", () => {
  const partial = parseSseChunk('event: delta\ndata: {"type":"delta","text":"Partial"}\n\n');
  assert.equal(authoritativeReply(partial.events), null);
  const finished = parseSseChunk(
    `${partial.rest}event: done\ndata: {"type":"done","reply":"Complete answer.","rendering":"buffered","leadStatus":"none","phoneCaptured":false,"leadEmailed":false,"messages":[],"timing":{"upstreamFirstDeltaMs":null,"validatedMs":1,"totalMs":2}}\n\n`,
  );
  assert.equal(authoritativeReply([...partial.events, ...finished.events]), "Complete answer.");
});

test("technical and regulatory fallbacks stay qualified and a complaint does not market quality", () => {
  const compliance = localReply(
    "TECHNICAL_ENQUIRY",
    retrieveKnowledge("IEC 60601", "TECHNICAL_ENQUIRY"),
    "none",
    "Are your medical harnesses IEC 60601 compliant?",
  );
  assert.match(compliance, /does not confirm IEC 60601/i);
  assert.match(compliance, /needs confirmation/i);
  assert.doesNotMatch(compliance, /we are certified to IEC 60601/i);

  const gauge = localReply(
    "TECHNICAL_ENQUIRY",
    retrieveKnowledge("wire gauge", "TECHNICAL_ENQUIRY"),
    "none",
    "Which wire gauge and insulation should I use for a 24V connector?",
  );
  assert.match(gauge, /general engineering context/i);
  assert.match(gauge, /not a VezeWire specification/i);
  assert.match(gauge, /connector/i);

  const complaint = localReply(
    "QUALITY_COMPLAINT",
    retrieveKnowledge("quality complaint", "QUALITY_COMPLAINT"),
    "none",
    "I have a quality complaint about a delivered harness.",
  );
  assert.match(complaint, /can’t open a ticket/i);
  assert.doesNotMatch(complaint, /world-class|highest quality|proud of our|defect-free/i);
});

test("stored messages redact visitor contact details in both roles while retention is unset", () => {
  const saved = restrictStoredSession(
    session("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
  );
  const withContact = restrictStoredSession({
    ...saved,
    messages: [
      userMessage("Please write to visitor@example.com or call +1 415 555 1212."),
      { id: "a1", role: "assistant", content: "I can reach visitor@example.com.", createdAt: "2026-12-15T00:00:00.000Z" },
    ],
    assistantState: {
      ...saved.assistantState,
      requirements: { name: "David Chen", email: "visitor@example.com" },
    },
  });
  assert.equal(withContact.messages[0].content.includes("visitor@example.com"), false);
  assert.equal(withContact.messages[1].content.includes("visitor@example.com"), false);
  assert.equal(withContact.assistantState.requirements.email, undefined);
  assert.match(withContact.messages[1].content, /\[email\]/);
});

test("html entities are decoded and tags are not left in the reply", () => {
  const guarded = guardAssistantReply("Cables &amp; harnesses. &lt;script&gt;alert(1)&lt;/script&gt;", {
    leadStatus: "none",
  });
  assert.match(guarded.text, /Cables & harnesses/);
  assert.equal(guarded.text.includes("<script>"), false);
  assert.equal(guarded.text.includes("&amp;"), false);
});

test("a qualified project enquiry stays a separate consent decision", () => {
  const state = { ...emptyAssistantState(), onboarding: "registered" as const, requirements: { name: "David Chen", email: "david@example.com" } };
  const plan = decideLead(state, "Please email sales about 50 prototype harnesses.", "REQUEST_FOR_QUOTATION");
  assert.notEqual(plan.action, "send");
});
