import assert from "node:assert/strict";
import test from "node:test";
import { decideLead, formatQuotationDraft } from "@/lib/chatbot/lead-manager";
import { quickRepliesFor } from "@/lib/chatbot/project-context";
import { emptyAssistantState, type AssistantState } from "@/lib/chatbot/types";

const INDUSTRIAL = [
  "I want to discuss technical requirements.",
  "We are developing an industrial automation system and need custom cable assemblies. Our design is not finalized yet. Can your engineering team help us with product development?",
  "The cable assemblies will connect our PLC controllers, industrial sensors and motor drives. We need shielded cables that can withstand electrical interference, continuous vibration and temperatures up to 85°C. Initially, we need 25 samples, followed by approximately 3,000 units per month. What would you recommend?",
  "Before preparing an enquiry, I have a few commercial questions. What is your usual MOQ? Can you deliver the 25 samples within three weeks? We are based in Chicago, USA. Can you arrange DDP shipping, and what are your standard payment terms? We would also require an NDA before sharing our technical drawings.",
  "Yes, please prepare the enquiry. However, we have revised our requirements to 40 samples followed by 5,000 units per month. We also require individual protective packaging, RoHS and REACH compliance, batch-level traceability, and electrical test reports with every shipment. Our company name is Apex Industrial Systems. Please show me the complete enquiry for review before submitting it.",
  "There are several mistakes in the draft. My company name is Apex Industrial Systems only. You have missed the PLC controllers, industrial sensors and motor drives application, as well as our payment terms question. Please remove incomplete sentences and organize all technical, quality and commercial requirements properly. Also, change the sample quantity from 40 to 60. Everything else remains unchanged. Show me the corrected draft before submission.",
];

function walk(messages: string[], start: AssistantState = emptyAssistantState()) {
  return messages.reduce((state, message) => decideLead(state, message, "CUSTOM_MANUFACTURING").state, start);
}

test("an industrial automation enquiry keeps the corrected requirements and drops fragments", () => {
  const state = walk(INDUSTRIAL);
  const draft = formatQuotationDraft(state);
  assert.equal(state.requirements.company, "Apex Industrial Systems");
  assert.match(draft, /Apex Industrial Systems/);
  assert.doesNotMatch(state.requirements.company ?? "", /Please show/);
  assert.match(draft, /PLC controllers, industrial sensors and motor drives/i);
  assert.match(draft, /60 units/);
  assert.match(draft, /5000 units per month|5,000 units per month/);
  assert.doesNotMatch(draft, /Initial sample quantity: 40/);
  assert.doesNotMatch(draft, /Initial sample quantity: 25/);
  assert.doesNotMatch(draft, /3,000 units per month|3000 units per month/);
  assert.match(draft, /Chicago, USA/);
  assert.match(draft, /three weeks/i);
  assert.match(draft, /Shielded|shielded/);
  assert.match(draft, /85/);
  assert.match(draft, /RoHS/);
  assert.match(draft, /REACH/);
  assert.match(draft, /traceability/i);
  assert.match(draft, /test reports/i);
  assert.match(draft, /packaging/i);
  assert.match(draft, /NDA|drawings/i);
  assert.match(draft, /payment terms/i);
  assert.match(draft, /DDP/);
  assert.doesNotMatch(draft, /^- Initially$/m);
  assert.doesNotMatch(draft, /to discuss technical requirements/i);
  assert.doesNotMatch(draft, /followed by approximately/i);
  const plan = decideLead(state, "Show me the corrected draft before submission.", "CUSTOM_MANUFACTURING");
  assert.equal(plan.action, "none");
  assert.ok(quickRepliesFor(plan.state, formatQuotationDraft(plan.state)).some((item) => item.id === "submit-enquiry"));
  assert.equal(quickRepliesFor({ ...plan.state, enquiryPhase: "draft" }, "Would you like me to prepare an enquiry? The drawings can wait.").some((item) => item.id === "drawings-ready"), false);
});

test("a second project does not inherit the first project's requirements", () => {
  const industrial = walk(INDUSTRIAL);
  const medical = walk(
    [
      "Keep this industrial automation enquiry as a draft. I have another completely separate project for our medical equipment division. We require custom cable assemblies for patient monitoring devices, with an initial requirement of 15 prototypes followed by 800 units per month. The delivery location is Boston, USA. Can your team support this application?",
      "Yes, prepare a separate enquiry for the medical equipment project. We require ISO 13485 certification, biocompatible materials where applicable, full material traceability, and continuity testing for every unit. Our preferred prototype delivery time is four weeks. Show me the complete draft before submitting anything.",
    ],
    industrial,
  );
  const medicalDraft = formatQuotationDraft(medical);
  assert.match(medicalDraft, /patient monitoring/i);
  assert.match(medicalDraft, /15 units/);
  assert.match(medicalDraft, /800 units per month/);
  assert.match(medicalDraft, /Boston/);
  assert.match(medicalDraft, /ISO 13485|13485/);
  assert.match(medicalDraft, /biocompat/i);
  assert.match(medicalDraft, /continuity/i);
  assert.match(medicalDraft, /four weeks/i);
  assert.doesNotMatch(medicalDraft, /Shipping destination: Chicago/);
  assert.doesNotMatch(medicalDraft, /85°C|up to 85/);
  assert.match(medicalDraft, /Shipping destination: Boston/);
  assert.doesNotMatch(medicalDraft, /Shielded|shielded/);
  assert.doesNotMatch(medicalDraft, /RoHS/);
  assert.doesNotMatch(medicalDraft, /5,000|5000 units/);
  assert.equal(medical.requirements.company, "Apex Industrial Systems");

  const restored = decideLead(
    medical,
    "Keep the medical equipment enquiry as a separate draft. Let's return to our original industrial automation project. Show me the complete industrial automation enquiry with the latest revised requirements. Do not include any medical equipment requirements and do not submit anything.",
    "CUSTOM_MANUFACTURING",
  );
  const industrialDraft = formatQuotationDraft(restored.state);
  assert.equal(restored.action, "none");
  assert.match(industrialDraft, /60 units/);
  assert.match(industrialDraft, /5000 units per month|5,000 units per month/);
  assert.match(industrialDraft, /Chicago, USA/);
  assert.match(industrialDraft, /RoHS/);
  assert.match(industrialDraft, /PLC controllers/i);
  assert.doesNotMatch(industrialDraft, /Boston/);
  assert.doesNotMatch(industrialDraft, /patient monitoring/i);
  assert.doesNotMatch(industrialDraft, /ISO 13485/);
  assert.doesNotMatch(industrialDraft, /3,000 units per month|3000 units per month/);
});

test("a partnership enquiry keeps the organization and can be submitted without product specifications", () => {
  const registered: AssistantState = {
    ...emptyAssistantState(),
    onboarding: "registered",
    consent: "granted",
    sessionContact: { name: "Mina Shah", email: "mina.shah@example.com", enquiryConsent: true },
    requirements: { name: "Mina Shah", email: "mina.shah@example.com" },
  };
  const introduced = decideLead(
    registered,
    "Hi, I represent a company called Horizon Technologies based in Seattle, USA. We are exploring potential manufacturing partners in India.",
    "PARTNERSHIP",
  );
  const prepared = decideLead(
    introduced.state,
    "We work across multiple industries and are currently evaluating potential manufacturing partnerships. Please prepare a general business partnership enquiry for your business development team using my existing contact details. Show me the draft before submitting it.",
    "PARTNERSHIP",
  );
  const draft = formatQuotationDraft(prepared.state);
  assert.equal(prepared.action, "none");
  assert.match(draft, /Horizon Technologies/);
  assert.match(draft, /Seattle, USA/);
  assert.match(draft, /Mina Shah/);
  assert.match(draft, /Business enquiry/);
  assert.doesNotMatch(draft, /Tell me the question or product/);
  assert.doesNotMatch(draft, /not a price, a design approval/);
  assert.doesNotMatch(draft, /Cable type/);
  const submitted = decideLead(prepared.state, "Please submit the enquiry.", "PARTNERSHIP");
  assert.equal(submitted.action, "send");
  assert.ok(quickRepliesFor(prepared.state, draft).some((item) => item.id === "submit-enquiry"));
});
