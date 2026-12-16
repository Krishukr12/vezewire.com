import assert from "node:assert/strict";
import test from "node:test";
import { decideLead } from "@/lib/chatbot/lead-manager";
import { applyGroundedOperations, groundedOperations, needsSemanticPass } from "@/lib/chatbot/semantic-extract";
import { emptyAssistantState } from "@/lib/chatbot/types";

const MESSAGE = "My company name is Apex Industrial Systems only. Add PLC controllers, industrial sensors and motor drives as the application. Change samples from 40 to 60. Everything else remains unchanged.";

test("semantic proposals are rejected unless they appear in the customer message", () => {
  assert.equal(needsSemanticPass(MESSAGE), true);
  assert.equal(needsSemanticPass("Change the sample quantity to 60 units"), false);
  const ops = groundedOperations(MESSAGE, {
    organization: "Apex Industrial Systems. Please show me the complete enquiry",
    application: "nuclear cable plant",
    sampleQuantity: "60",
    add: ["Initially", "PLC controllers, industrial sensors and motor drives", "payment terms that were never said"],
    remove: ["shielded cables"],
  });
  assert.equal(ops.organization, undefined);
  assert.equal(ops.application, undefined);
  assert.equal(ops.sampleQuantity, "60");
  assert.deepEqual(ops.add, ["PLC controllers, industrial sensors and motor drives"]);
  assert.deepEqual(ops.remove, []);
});

test("a grounded correction fills a missing application and replaces the sample quantity", () => {
  const captured = decideLead(emptyAssistantState(), "We need 40 samples of custom cable assemblies.", "CUSTOM_MANUFACTURING").state;
  const next = applyGroundedOperations(
    captured,
    MESSAGE,
    groundedOperations(MESSAGE, {
      organization: "Apex Industrial Systems",
      application: "PLC controllers, industrial sensors and motor drives",
      sampleQuantity: "60",
      add: ["PLC controllers, industrial sensors and motor drives"],
    }),
  );
  assert.equal(next.requirements.company, "Apex Industrial Systems");
  assert.equal(next.requirements.application, "PLC controllers, industrial sensors and motor drives");
  assert.equal(next.requirements.sampleQuantity, "60 units");
  assert.equal(next.product, captured.product);
});
