import assert from "node:assert/strict";
import test from "node:test";
import { classifyIntent } from "@/lib/chatbot/intent-classifier";
import { submitQuotationEnquiry } from "@/lib/chatbot/enquiry-delivery";
import { decideLead, quotationEnquiryFromState, quotationSubmittedReply } from "@/lib/chatbot/lead-manager";
import { applySubmissionResult, guardAssistantReply, withoutSubmissionClaims } from "@/lib/chatbot/response-guard";
import { emptyAssistantState, type AssistantState, type QuotationEnquiry } from "@/lib/chatbot/types";
import { buildOnboardingNotice } from "@/lib/chatbot/onboarding";
import { classifySmtpDelivery, renderQuotationEnquiry, type MailDeliveryResult } from "@/lib/mail";

const JOURNEY = [
  "Request a quotation.",
  "I want communication cable harness.",
  "What will be your MOQ?",
  "Lead time for this harness if it is 50 Nos.",
  "Is it possible to ship this part to Seattle, USA?",
  "Yes, please prepare a quotation enquiry for 50 communication cable harnesses to be delivered to Seattle. I need them within four weeks. My name is David, and I can provide the drawings later. What else do you need from me?",
  "My email is david.buyer@example.com. The harness is for industrial communication equipment. I need delivery by 12 January 2027. Please submit my quotation enquiry to your sales team. I consent to being contacted regarding this requirement.",
];

function walk(lines: string[]) {
  let state = emptyAssistantState();
  const actions: string[] = [];
  for (const line of lines) {
    const plan = decideLead(state, line, classifyIntent(line));
    state = plan.state;
    actions.push(plan.action);
  }
  return { state, actions };
}

test("the quotation journey collects the project and waits for consent", () => {
  const { state, actions } = walk(JOURNEY);
  assert.equal(actions[5], "none");
  assert.equal(actions[6], "send");
  assert.equal(state.submission, "SUBMITTING");
  assert.equal(state.requirements.name, "David");
  assert.equal(state.requirements.email, "david.buyer@example.com");
  assert.match(state.product ?? "", /communication cable harness/i);
  assert.equal(state.requirements.application, "industrial communication equipment");
  assert.equal(state.requirements.destination, "Seattle");
  assert.match(state.requirements.country ?? "", /usa/i);
  assert.equal(state.requirements.timeline, "12 January 2027");
  assert.equal(state.requirements.drawings, "To be provided later");
  assert.equal(state.consent, "granted");

  const withoutConsent = walk(JOURNEY.slice(0, 6).concat("My email is david.buyer@example.com. The harness is for industrial communication equipment."));
  assert.equal(withoutConsent.actions.at(-1), "ask-consent");
  assert.notEqual(withoutConsent.state.submission, "SUBMITTING");
});

test("the quotation email is separate from onboarding and does not confirm delivery", () => {
  const { state } = walk(JOURNEY);
  const enquiry = quotationEnquiryFromState(state, {
    reference: "VW-TESTREF001",
    submittedAt: "2027-01-02T00:00:00.000Z",
    testLabel: true,
  });
  assert.equal(enquiry.name, "David");
  assert.equal(enquiry.email, "david.buyer@example.com");
  assert.equal(enquiry.product, "Communication cable harness");
  assert.equal(enquiry.quantity, "50 units");
  assert.equal(enquiry.application, "Industrial communication equipment");
  assert.equal(enquiry.destination, "Seattle, USA");
  assert.equal(enquiry.requestedDelivery, "12 January 2027");
  assert.equal(enquiry.drawings, "To be provided later");
  assert.equal(enquiry.consent, "Yes");

  const rendered = renderQuotationEnquiry(enquiry);
  assert.match(rendered.subject, /^\[TEST\] New Manufacturing RFQ VW-TESTREF001$/);
  for (const label of [
    "Customer name: David",
    "Customer email: david.buyer@example.com",
    "Product: Communication cable harness",
    "Quantity: 50 units",
    "Application: Industrial communication equipment",
    "Shipping destination: Seattle, USA",
    "Requested delivery date: 12 January 2027",
    "Drawings: To be provided later",
    "Customer consent: Yes",
    "Unique enquiry reference: VW-TESTREF001",
    "Submission timestamp: 2027-01-02T00:00:00.000Z",
  ]) {
    assert.ok(rendered.text.includes(label), label);
  }
  assert.match(rendered.text, /not a confirmed delivery commitment/i);
  assert.doesNotMatch(rendered.subject, /website chat/i);

  const onboarding = buildOnboardingNotice({
    name: "David",
    email: "david.buyer@example.com",
    domain: "vezewire.com",
    submittedAt: "2027-01-02T00:00:00.000Z",
    reference: "VW-ONBOARD001",
  });
  assert.match(onboarding.subject, /VezeWire website chat from David/);
  assert.doesNotMatch(onboarding.text, /Requested delivery date/);
});

test("a bare yes after a consent request submits the stored enquiry", () => {
  const prepared = walk(JOURNEY.slice(0, 6).concat("My name is Krishan Kumar. My email address is buyer@example.com."));
  assert.equal(prepared.actions.at(-1), "ask-consent");
  assert.equal(prepared.state.submission, "AWAITING_CONSENT");
  assert.equal(prepared.state.requirements.email, "buyer@example.com");
  assert.equal(prepared.state.sessionContact?.enquiryConsent, false);
  assert.equal(prepared.state.sessionContact?.name, "Krishan Kumar");
  const repeated = decideLead(prepared.state, "Please submit the enquiry.", classifyIntent("Please submit the enquiry."));
  assert.equal(repeated.action, "ask-consent");
  const agreed = decideLead(prepared.state, "yes", classifyIntent("yes"));
  assert.equal(agreed.action, "send");
  assert.equal(agreed.state.consent, "granted");
  assert.equal(agreed.state.sessionContact?.enquiryConsent, true);
  assert.equal(agreed.state.requirements.email, "buyer@example.com");
  const ordinary = decideLead(walk(JOURNEY.slice(0, 3)).state, "yes", classifyIntent("yes"));
  assert.equal(ordinary.action, "none");
  assert.notEqual(ordinary.state.consent, "granted");
});

test("a customer request for Net 45 is not rewritten into a broken commitment", () => {
  const reply = guardAssistantReply("You asked for Net 45 payment terms. Payment terms for this project are agreed with the sales team for each project.", { leadStatus: "none" });
  assert.match(reply.text, /Net 45/);
  assert.doesNotMatch(reply.text, /project-specific terms need confirmation payment terms/);
});

test("the quotation email keeps the original conversation", () => {
  const { state } = walk(JOURNEY);
  const enquiry = quotationEnquiryFromState(state, {
    reference: "VW-TESTREF001",
    submittedAt: "2027-01-02T00:00:00.000Z",
    transcript: "Customer: We need 12,000 assemblies per quarter.\n\nVezeWire: I can include that in the enquiry.",
  });
  const rendered = renderQuotationEnquiry(enquiry);
  assert.match(rendered.text, /12,000 assemblies per quarter/);
  assert.match(rendered.text, /initial requirements discussion/i);
  assert.match(rendered.html, /12,000 assemblies per quarter/);
});

test("a repeated consent does not send another quotation", () => {
  const first = walk(JOURNEY);
  const sent: AssistantState = {
    ...first.state,
    submission: "SMTP_ACCEPTED",
    leadStatus: "sent",
    leadKey: first.state.requirements.email ?? null,
    enquiryReference: "VW-TESTREF001",
  };
  const again = decideLead(sent, JOURNEY[6], classifyIntent(JOURNEY[6]));
  assert.equal(again.action, "none");
  assert.equal(again.state.submission, "SMTP_ACCEPTED");
});

test("a formatted reply keeps its line breaks when it does not claim the enquiry was sent", () => {
  const reply = "The connector is locking.\n\n- Shielded cable\n- About 1.5 metres";
  assert.equal(withoutSubmissionClaims(reply), reply);
  const result = applySubmissionResult(reply, { attempted: false, submission: "AWAITING_INFORMATION", confirmation: null });
  assert.equal(result, reply);
  assert.doesNotMatch(result, /has not been submitted/i);
});

test("the model cannot authorize a submission success message", () => {
  const invented =
    "Your quotation enquiry has been sent to the sales team. It covers 50 communication cable harnesses for industrial communication equipment, delivered to Seattle by 12 January 2027. They have your email and consent to contact you.";
  const guarded = guardAssistantReply(invented, { leadStatus: "none" });
  assert.equal(guarded.reasons.includes("false-submission"), true);
  assert.match(guarded.text, /has not been submitted/i);
  assert.doesNotMatch(guarded.text, /has been sent|delivered to Seattle by/i);
  const afterSend = guardAssistantReply(invented, { leadStatus: "sent" });
  assert.doesNotMatch(afterSend.text, /has been sent to the sales team|delivered to Seattle by|They have your email/i);

  const failed = applySubmissionResult(invented, { attempted: true, submission: "FAILED", confirmation: null });
  assert.match(failed, /has not been submitted/i);
  assert.doesNotMatch(failed, /has been sent/i);

  const unknown = applySubmissionResult(invented, { attempted: true, submission: "DELIVERY_UNKNOWN", confirmation: null });
  assert.match(unknown, /did not accept it/i);

  const enquiry: QuotationEnquiry = quotationEnquiryFromState(walk(JOURNEY).state, {
    reference: "VW-TESTREF001",
    submittedAt: "2027-01-02T00:00:00.000Z",
  });
  const confirmation = quotationSubmittedReply(enquiry);
  const accepted = applySubmissionResult(invented, { attempted: true, submission: "SMTP_ACCEPTED", confirmation });
  assert.equal(accepted, confirmation);
  assert.match(accepted, /Reference VW-TESTREF001/);
  assert.match(accepted, /not a confirmed delivery/);
  assert.doesNotMatch(accepted, /delivered to Seattle by/i);
});

test("SMTP acceptance is the only successful mail state", () => {
  assert.equal(classifySmtpDelivery({ recipients: ["sales@example.com"], accepted: ["sales@example.com"], rejected: [], pending: [] }).state, "SMTP_ACCEPTED");
  assert.equal(classifySmtpDelivery({ recipients: ["sales@example.com"], accepted: [], rejected: ["sales@example.com"], pending: [] }).state, "FAILED");
  assert.equal(classifySmtpDelivery({ recipients: ["sales@example.com"], accepted: [], rejected: [], pending: ["sales@example.com"] }).state, "DELIVERY_UNKNOWN");
});

test("a failed transport does not record the quotation as sent", async () => {
  const { state } = walk(JOURNEY);
  const result: MailDeliveryResult = {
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
  const delivered = await submitQuotationEnquiry(state, { send: async () => result, now: () => new Date("2027-01-02T00:00:00.000Z") });
  assert.equal(delivered.submission, "FAILED");
  assert.equal(delivered.confirmation, null);
  assert.equal(delivered.state.leadStatus, "failed");
  assert.notEqual(delivered.state.leadStatus, "sent");
});
