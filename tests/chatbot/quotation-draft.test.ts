import assert from "node:assert/strict";
import test from "node:test";
import { classifyIntent } from "@/lib/chatbot/intent-classifier";
import { submitQuotationEnquiry } from "@/lib/chatbot/enquiry-delivery";
import { decideLead, formatQuotationDraft, quotationTurn } from "@/lib/chatbot/lead-manager";
import { emptyAssistantState, type AssistantState } from "@/lib/chatbot/types";
import { renderQuotationEnquiry, type MailDeliveryResult } from "@/lib/mail";

const AGRICULTURE = [
  "Hello, we build agricultural equipment in Spain and need a supplier for cable harnesses.",
  "We need a custom sensor cable assembly for the sprayer controls. We need 20 samples, then 800 units per month. Drawings are not ready.",
  "What is the MOQ, the price per unit, and can you ship to Valencia?",
  "The cable is CAN bus, shielded, about 2 metres, with locking connectors. Do you have certifications, do you test every harness before dispatch, and can you provide test reports and material traceability?",
  "Yes, please prepare a formal quotation enquiry from this discussion. We would like the samples within four weeks, with individual protective packaging. Drawings can follow after an NDA. Please show me the complete enquiry for review before submitting it.",
];

function walk(lines: string[], start = emptyAssistantState()) {
  let state = start;
  const actions: string[] = [];
  for (const line of lines) {
    const plan = decideLead(state, line, classifyIntent(line));
    state = plan.state;
    actions.push(plan.action);
  }
  return { state, actions };
}

test("preparing, reviewing, and revising an enquiry does not send it", () => {
  const prepared = walk(AGRICULTURE);
  assert.equal(quotationTurn(AGRICULTURE[4]), "prepare");
  assert.equal(prepared.actions[4], "none");
  assert.equal(prepared.state.enquiryPhase, "draft");
  assert.notEqual(prepared.state.submission, "SUBMITTING");

  const draft = formatQuotationDraft({
    ...prepared.state,
    onboarding: "registered",
    requirements: { ...prepared.state.requirements, name: "Elena", email: "elena@example.com" },
  });
  for (const line of [
    "Elena",
    "elena@example.com",
    "Agricultural equipment",
    "custom sensor cable assembly",
    "CAN",
    "Shielded",
    "2 metres",
    "Locking connectors",
    "20 units",
    "800 units per month",
    "Valencia",
    "within four weeks, subject to confirmation",
    "Individual protective packaging",
    "NDA",
    "Confirm the minimum order quantity",
    "Confirm sample and production pricing",
    "Confirm shipping arrangements",
    "certifications",
    "every harness is tested",
    "test reports",
    "traceability",
    "not a price",
    "No email has gone",
  ]) {
    assert.match(draft, new RegExp(line, "i"));
  }

  assert.equal(quotationTurn("Show me everything we discussed."), "review");
  assert.equal(quotationTurn("Draft an RFQ for review."), "prepare");
  assert.equal(quotationTurn("Yes, prepare it."), "prepare");
  const reviewed = decideLead(prepared.state, "Show me everything we discussed.", "REQUEST_FOR_QUOTATION");
  assert.equal(reviewed.action, "none");

  const quantity = decideLead(prepared.state, "Change the sample quantity to 12.", "REQUEST_FOR_QUOTATION");
  assert.equal(quantity.action, "none");
  assert.match(formatQuotationDraft(quantity.state), /12 units/);
  assert.doesNotMatch(formatQuotationDraft(quantity.state), /Initial sample quantity: 20/);

  const destination = decideLead(quantity.state, "Change the shipping destination to Lyon.", "SALES_ENQUIRY");
  assert.match(formatQuotationDraft(destination.state), /Lyon/);
  assert.doesNotMatch(formatQuotationDraft(destination.state), /Valencia/);

  const nda = decideLead(destination.state, "Add an NDA requirement.", "REQUEST_FOR_QUOTATION");
  assert.match(nda.state.requirements.drawings ?? "", /NDA/);
  const packaging = decideLead(nda.state, "Add individual protective packaging.", "REQUEST_FOR_QUOTATION");
  assert.match(packaging.state.requirements.packaging ?? "", /individual protective packaging/i);
  const quiet = decideLead(packaging.state, "Please review the enquiry without submitting it.", "REQUEST_FOR_QUOTATION");
  assert.equal(quiet.action, "none");
});

test("confirmation sends once, a refusal does not, and missing facts stay unknown", async () => {
  const { state } = walk(AGRICULTURE);
  const declined = decideLead(state, "Please do not submit this.", "REQUEST_FOR_QUOTATION");
  assert.equal(declined.action, "none");
  assert.equal(declined.state.enquiryPhase, "declined");

  const missing = formatQuotationDraft(emptyAssistantState());
  assert.doesNotMatch(missing, /Communication protocol: Not provided/);
  assert.match(missing, /not a price/i);
  assert.equal(decideLead(emptyAssistantState(), "Yes, please prepare the quotation enquiry for review.", "REQUEST_FOR_QUOTATION").action, "none");

  const ready: AssistantState = {
    ...state,
    consent: "granted",
    requirements: { ...state.requirements, email: "elena@example.com", name: "Elena" },
  };
  const confirmed = decideLead(ready, "Yes, I consent. Please submit the enquiry to your sales team.", "REQUEST_FOR_QUOTATION");
  assert.equal(confirmed.action, "send");
  const sent = {
    ...confirmed.state,
    submission: "SMTP_ACCEPTED" as const,
    leadStatus: "sent" as const,
    leadKey: "elena@example.com",
  };
  const duplicate = decideLead(sent, "Please submit the enquiry again.", "REQUEST_FOR_QUOTATION");
  assert.equal(duplicate.action, "none");
  assert.equal(duplicate.state.submission, "SMTP_ACCEPTED");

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

  const rendered = renderQuotationEnquiry({
    ...{
      reference: "VW-DRAFT0001",
      submittedAt: "2026-12-16T00:00:00.000Z",
      name: "Elena",
      email: "elena@example.com",
      product: "Sensor cable assembly",
      quantity: "20 units; 800 units per month",
      application: "Agricultural sprayers",
      destination: "Lyon",
      requestedDelivery: "within four weeks",
      drawings: "To be provided after an NDA is signed",
      consent: "Yes" as const,
    },
    detailRows: [["Communication protocol", "CAN"], ["Packaging", "Individual protective packaging"]],
  });
  assert.match(rendered.text, /Communication protocol: CAN/);
  assert.match(rendered.text, /Packaging: Individual protective packaging/);
  assert.match(rendered.text, /not a confirmed delivery commitment/);
});
