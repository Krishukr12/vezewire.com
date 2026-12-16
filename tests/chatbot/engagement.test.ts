import assert from "node:assert/strict";
import test from "node:test";
import { decideLead, formatQuotationDraft, quotationEnquiryFromState } from "@/lib/chatbot/lead-manager";
import { quickRepliesFor, sanitizeQuickReplies, shouldAnnounceSessionEnd } from "@/lib/chatbot/project-context";
import { emptyAssistantState, type AssistantState } from "@/lib/chatbot/types";
import { renderQuotationEnquiry } from "@/lib/mail";

const AUTOMOTIVE = [
  "We need custom EV battery management system wiring harnesses for a 400V EV battery platform.",
  "Start with 200 prototypes, subsequently revised to 100. Then 10,000 units per month, subsequently revised to 6,000. Ship to Stuttgart, Germany within four weeks.",
  "We need IATF 16949, PPAP, APQP, full material traceability, engineering development support, prototype validation, manufacturing capacity confirmation, competitive pricing, a long-term supply agreement, defect handling and corrective actions, DDP shipping, and payment terms. Drawings follow after an NDA.",
];

function walk(lines: string[], start = emptyAssistantState()) {
  let state = start;
  for (const line of lines) state = decideLead(state, line, "REQUEST_FOR_QUOTATION").state;
  return state;
}

test("an automotive RFQ keeps the technical, commercial, and logistics requirements", () => {
  const state = walk(AUTOMOTIVE);
  const draft = formatQuotationDraft(state);
  for (const requirement of [
    "EV battery management system wiring harness",
    "400V EV battery platform",
    "100 units",
    "6000 units per month",
    "Stuttgart, Germany",
    "four weeks",
    "IATF 16949",
    "PPAP",
    "APQP",
    "material traceability",
    "engineering development support",
    "prototype validation",
    "manufacturing capacity confirmation",
    "competitive pricing",
    "long-term supply agreement",
    "defect handling",
    "corrective actions",
    "DDP shipping",
    "payment terms",
    "NDA",
  ]) {
    assert.match(draft, new RegExp(requirement, "i"), requirement);
  }
  assert.doesNotMatch(draft, /200 units/);
  assert.doesNotMatch(draft, /10000 units per month|10,000 units per month/);
  assert.equal(decideLead(state, "Please prepare a quotation enquiry for review.", "REQUEST_FOR_QUOTATION").action, "none");
});

test("a general availability enquiry does not become a technical form and can be submitted", () => {
  let state = decideLead(
    emptyAssistantState(),
    "Can we discuss something, what all the products do you make and can I get the product in USA?",
    "PRODUCT_ENQUIRY",
  ).state;
  state = decideLead(state, "Are you available in Seattle or not?", "PRODUCT_ENQUIRY").state;
  const prepared = decideLead(
    state,
    "Can you prepare an enquiry for your team, my email ID is virtual.edge.buyer@example.com and organization is Virtual Edge?",
    "SALES_ENQUIRY",
  );
  assert.equal(prepared.action, "none");
  assert.equal(prepared.state.enquiryType, "availability");
  assert.match(prepared.state.requirements.company ?? "", /Virtual Edge/);
  assert.match(prepared.state.requirements.market ?? "", /Seattle, USA/i);
  const draft = formatQuotationDraft({ ...prepared.state, consent: "granted" });
  assert.match(draft, /Virtual Edge/);
  assert.match(draft, /Seattle, USA/i);
  assert.doesNotMatch(draft, /Communication protocol/);
  assert.doesNotMatch(draft, /Cable type/);
  const ready: AssistantState = { ...prepared.state, consent: "granted", sessionContact: { email: "virtual.edge.buyer@example.com", enquiryConsent: true } };
  const submitted = decideLead(ready, "Please submit the enquiry.", "SALES_ENQUIRY");
  assert.equal(submitted.action, "send");
  const enquiry = quotationEnquiryFromState(submitted.state, { reference: "VW-GENERAL001", submittedAt: "2026-12-16T00:00:00.000Z", testLabel: true });
  const rendered = renderQuotationEnquiry(enquiry);
  assert.match(rendered.subject, /New Product Availability Enquiry/);
  assert.match(rendered.subject, /Virtual Edge/);
  assert.match(rendered.text, /Seattle, USA/);
  assert.doesNotMatch(rendered.text, /Cable type/);
});

test("quick replies are validated and a draft offers submission without a generic yes", () => {
  const draft = decideLead(emptyAssistantState(), "Please prepare a quotation enquiry for review.", "REQUEST_FOR_QUOTATION").state;
  const replies = quickRepliesFor({ ...draft, enquiryPhase: "draft" }, "Quotation enquiry for your review");
  assert.ok(replies.some((item) => item.id === "submit-enquiry"));
  assert.equal(replies.some((item) => item.label === "Yes"), false);
  const rejected = sanitizeQuickReplies([
    { id: "bad site", label: "Open", message: "https://evil.example" },
    { id: "ok-note", label: "Add a note", message: "I want to add a note." },
  ]);
  assert.deepEqual(rejected.map((item) => item.id), ["ok-note"]);
});

test("start over suppresses the inactivity notice during the reset window", () => {
  assert.equal(shouldAnnounceSessionEnd({ expired: true, suppressUntil: 5_000, now: 4_000 }), false);
  assert.equal(shouldAnnounceSessionEnd({ expired: true, suppressUntil: 5_000, now: 5_000 }), true);
  assert.equal(shouldAnnounceSessionEnd({ expired: false, suppressUntil: 0, now: 5_000 }), false);
});

test("a non-monthly volume and an incoterm stay on the draft", () => {
  const stated = decideLead(
    emptyAssistantState(),
    "We need a custom sensor cable assembly for a submerged pod. We need 8 prototypes, revised to 5, and 250 units per quarter. Ship to Hamburg on EXW terms. Please prepare a quotation enquiry for review.",
    "CUSTOM_MANUFACTURING",
  );
  assert.equal(stated.action, "none");
  const draft = formatQuotationDraft(stated.state);
  assert.match(draft, /5 units/);
  assert.doesNotMatch(draft, /8 units/);
  assert.match(draft, /250 units per quarter/i);
  assert.match(draft, /Hamburg/);
  assert.match(draft, /EXW terms/);
  assert.match(draft, /No email has gone/);
});

test("a revised quantity replaces the active value and a removed requirement stays out", () => {
  const stated = decideLead(emptyAssistantState(), "We need a custom signal cable assembly. We need 40 prototypes and salt spray testing.", "CUSTOM_MANUFACTURING").state;
  const revised = decideLead(stated, "Change the sample quantity to 12.", "CUSTOM_MANUFACTURING").state;
  assert.match(formatQuotationDraft(revised), /12 units/);
  assert.doesNotMatch(formatQuotationDraft(revised), /Initial sample quantity: 40/);
  const removed = decideLead(stated, "Please remove salt spray testing.", "CUSTOM_MANUFACTURING").state;
  assert.doesNotMatch(formatQuotationDraft(removed), /salt spray testing/i);
});
