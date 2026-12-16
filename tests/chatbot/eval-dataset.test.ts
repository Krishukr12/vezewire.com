import assert from "node:assert/strict";
import test from "node:test";
import { holdoutScenarios } from "@/evals/datasets/holdout";
import { buildScenarios } from "@/evals/datasets/scenarios";

test("the evaluation dataset covers at least 500 distinct development scenarios", () => {
  const scenarios = buildScenarios();
  const ids = scenarios.map((scenario) => scenario.id);
  const messages = scenarios.map((scenario) => scenario.messages.join(" || "));
  assert.ok(scenarios.length >= 500);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(messages).size, messages.length);
  assert.ok(scenarios.some((scenario) => scenario.messages[0] === "What all the bussiness u usually do"));
  assert.ok(holdoutScenarios.length >= 15);
  assert.equal(holdoutScenarios.every((scenario) => !ids.includes(scenario.id)), true);
  assert.equal(holdoutScenarios.every((scenario) => scenario.holdout), true);
});
