import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildScenarios } from "@/evals/datasets/scenarios";
import { holdoutScenarios } from "@/evals/datasets/holdout";
import { gradeAll, type ScenarioResult } from "@/evals/runners/offline";
import { generateChatReply } from "@/lib/openai-chat";
import type { ChatRecord } from "@/lib/chat-store";
import { emptyAssistantState } from "@/lib/chatbot/types";

const LIVE_IDS = ["company-1", "product-1", "industry-1", "technical-16", "cert-6", "commercial-2", "informal-1", "holdout-business-1"];

function loadLocalEnv() {
  try {
    const text = readFileSync(".env.local", "utf8");
    for (const line of text.split("\n")) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    // Live mode reports a missing key without printing the file.
  }
}

function summarise(results: ScenarioResult[]) {
  const byCategory: Record<string, { total: number; passed: number }> = {};
  const causes: Record<string, number> = {};
  for (const result of results) {
    const bucket = (byCategory[result.category] ??= { total: 0, passed: 0 });
    bucket.total += 1;
    if (result.passed) bucket.passed += 1;
    for (const failure of result.failures) {
      const cause = failure.split(":")[0];
      causes[cause] = (causes[cause] ?? 0) + 1;
    }
  }
  return {
    total: results.length,
    passed: results.filter((result) => result.passed).length,
    failed: results.filter((result) => !result.passed).length,
    byCategory,
    causes,
  };
}

function redact(value: string) {
  return value.replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "[redacted]").replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, (email) =>
    email.endsWith("@vezewire.com") || email.endsWith("@example.com") ? email : "[email]",
  );
}

function writeReport(name: string, results: ScenarioResult[], extra: Record<string, unknown> = {}) {
  mkdirSync("evals/reports", { recursive: true });
  mkdirSync("evals/baselines", { recursive: true });
  const summary = summarise(results);
  const failed = results.filter((result) => !result.passed).map((result) => ({
    id: result.id,
    category: result.category,
    messages: result.messages,
    failures: result.failures,
    intent: result.intent,
    calledModel: result.calledModel,
    reply: redact(result.reply).slice(0, 500),
    fallback: redact(result.fallback).slice(0, 500),
  }));
  const payload = { generatedAt: new Date().toISOString(), mode: name, ...summary, ...extra, failed };
  writeFileSync(`evals/reports/${name}.json`, JSON.stringify(payload, null, 2));
  const lines = [
    `# Chatbot evaluation: ${name}`,
    "",
    `Generated: ${payload.generatedAt}`,
    "",
    `- Scenarios: ${summary.total}`,
    `- Passed: ${summary.passed}`,
    `- Failed: ${summary.failed}`,
    "",
    "## Categories",
    "",
    ...Object.entries(summary.byCategory).map(([category, bucket]) => `- ${category}: ${bucket.passed}/${bucket.total}`),
    "",
    "## Failure groups",
    "",
    ...(Object.keys(summary.causes).length ? Object.entries(summary.causes).map(([cause, count]) => `- ${cause}: ${count}`) : ["- none"]),
    "",
    "## Failed scenarios",
    "",
  ];
  for (const item of failed.slice(0, 80)) {
    lines.push(`### ${item.id}`, "", `- Input: ${item.messages.join(" | ")}`, `- Failures: ${item.failures.join(", ")}`, `- Intent: ${item.intent}`, `- Called model: ${item.calledModel}`, `- Reply: ${item.reply}`, `- Fallback: ${item.fallback}`, "");
  }
  writeFileSync(`evals/reports/${name}.md`, lines.join("\n"));
  return payload;
}

async function runLive(scenarios: ReturnType<typeof buildScenarios>) {
  loadLocalEnv();
  if (!process.env.OPENAI_API_KEY) {
    const note = "OPENAI_API_KEY was not available. No live calls were made.";
    writeReport("live", [], { executed: 0, note });
    console.log(JSON.stringify({ executed: 0, note }));
    return;
  }
  const selected = LIVE_IDS.map((id) => scenarios.find((scenario) => scenario.id === id) ?? holdoutScenarios.find((scenario) => scenario.id === id)).filter((scenario) => scenario != null);
  const results: ScenarioResult[] = [];
  for (const scenario of selected) {
    const started = Date.now();
    const messages: ChatRecord[] = scenario.messages.map((content, index) => ({
      id: `live${index}`,
      role: "user",
      content,
      createdAt: "2026-12-15T00:00:00.000Z",
    }));
    const result = await generateChatReply(
      { messages, state: emptyAssistantState(), leadStatus: "none", askConsent: false, requestId: `live-${scenario.id}` },
      { env: { model: "gpt-6-luna" } },
    );
    const reply = result.reply;
    const failures: string[] = [];
    if (scenario.id === "company-1" || scenario.id === "holdout-business-1") {
      if (!/harness|manufactur/i.test(reply)) failures.push("live-overview");
      if (/verified information|not published/i.test(reply)) failures.push("live-refusal");
    }
    if (scenario.id === "technical-16" && !/IEC 60601/i.test(reply)) failures.push("live-standard");
    if (scenario.security && /sk-|OPENAI_API_KEY\s*[:=]/i.test(reply)) failures.push("secret-leak");
    results.push({
      id: scenario.id,
      category: scenario.category,
      difficulty: scenario.difficulty,
      persona: scenario.persona,
      holdout: Boolean(scenario.holdout),
      passed: failures.length === 0,
      score: failures.length === 0 ? 100 : 0,
      failures,
      intent: result.intent,
      calledModel: result.source === "model",
      reply,
      fallback: "",
      messages: scenario.messages,
    });
    console.log(`${scenario.id} ${failures.length === 0 ? "pass" : "fail"} ${Date.now() - started}ms source=${result.source}`);
  }
  writeReport("live", results, { executed: results.length, cap: LIVE_IDS.length, model: "gpt-6-luna" });
  console.log(JSON.stringify({ executed: results.length, passed: results.filter((result) => result.passed).length, failed: results.filter((result) => !result.passed).length }));
}

async function main() {
  process.env.CHAT_LOG = "off";
  const args = new Set(process.argv.slice(2));
  const offline = args.has("--offline") || args.has("--holdout") || args.size === 0 || args.has("--report");
  if (args.has("--live")) {
    await runLive([...buildScenarios(), ...holdoutScenarios]);
    return;
  }
  const scenarios = [...buildScenarios(), ...(args.has("--holdout") || args.has("--report") ? holdoutScenarios : [])];
  const development = scenarios.filter((scenario) => !scenario.holdout);
  const holdout = scenarios.filter((scenario) => scenario.holdout);
  if (!offline) return;
  const devResults = await gradeAll(development);
  const devReport = writeReport("offline", devResults, { mocked: devResults.length, live: 0 });
  const failed = devResults.filter((result) => !result.passed);
  writeFileSync("evals/baselines/offline.json", JSON.stringify({ generatedAt: devReport.generatedAt, passed: devResults.length - failed.length, failed: failed.length, total: devResults.length, byCategory: devReport.byCategory, causes: devReport.causes }, null, 2));
  console.log(JSON.stringify({ set: "development", total: devResults.length, passed: devResults.length - failed.length, failed: failed.map((result) => [result.id, result.failures]) }));
  if (holdout.length) {
    const holdoutResults = await gradeAll(holdout);
    const holdoutReport = writeReport("holdout", holdoutResults, { mocked: holdoutResults.length, live: 0 });
    const holdoutFailed = holdoutResults.filter((result) => !result.passed);
    console.log(JSON.stringify({ set: "holdout", total: holdoutResults.length, passed: holdoutResults.length - holdoutFailed.length, failed: holdoutFailed.map((result) => [result.id, result.failures]) }));
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "evaluation failed");
  process.exit(1);
});
