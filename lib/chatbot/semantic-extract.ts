import { logChatEvent } from "@/lib/chatbot/log";
import { rememberActiveProject } from "@/lib/chatbot/project-context";
import type { AssistantState, ProjectRequirement, RequirementKind } from "@/lib/chatbot/types";

export type RequirementOperations = {
  organization?: string;
  customerLocation?: string;
  application?: string;
  destination?: string;
  sampleQuantity?: string;
  productionVolume?: string;
  add: string[];
  remove: string[];
};

const STANDARD = /^(?:rohs|reach|ppap|apqp|ddp|exw|fob|cif|nda|ip\d{2})$/i;

export function needsSemanticPass(message: string) {
  const cues = message.match(/\b(change|revise|correct|remove|add|another|separate project|return to|company name|switch)\b/gi) ?? [];
  return message.length > 180 && cues.length >= 2;
}

function contains(message: string, value: string) {
  return message.toLowerCase().includes(value.toLowerCase());
}

function usable(message: string, value: unknown, max = 140) {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/[\u0000-\u001F<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  if (text.length < 2 || !contains(message, text)) return undefined;
  if (/please show|for review|before submit/i.test(text)) return undefined;
  return text;
}

function usableRequirement(message: string, value: unknown) {
  const text = usable(message, value, 160);
  if (!text) return undefined;
  const words = text.split(/\s+/);
  if (words.length < 2 && !STANDARD.test(text)) return undefined;
  if (/^(initially|followed by|approximately|to discuss)$/i.test(text)) return undefined;
  if (/\b(show me|draft|before submission|organize all|remains unchanged|do not submit|do not include|you have missed|what would you recommend|question)\b/i.test(text)) return undefined;
  return text;
}

export function groundedOperations(message: string, raw: unknown): RequirementOperations {
  const record = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const add = Array.isArray(record.add) ? record.add.map((item) => usableRequirement(message, item)).filter((item): item is string => Boolean(item)) : [];
  const remove = Array.isArray(record.remove) ? record.remove.map((item) => usable(message, item, 80)).filter((item): item is string => Boolean(item)) : [];
  const sample = usable(message, record.sampleQuantity, 40);
  const production = usable(message, record.productionVolume, 60);
  return {
    organization: usable(message, record.organization, 80),
    customerLocation: usable(message, record.customerLocation, 80),
    application: usable(message, record.application, 140),
    destination: usable(message, record.destination, 80),
    sampleQuantity: sample && /\d/.test(sample) ? sample : undefined,
    productionVolume: production && /\d/.test(production) ? production : undefined,
    add: [...new Set(add)].slice(0, 12),
    remove: /\b(remove|drop|delete)\b/i.test(message) ? [...new Set(remove)].slice(0, 8) : [],
  };
}

function categoryOf(text: string) {
  if (/\b(payment|price|commercial|moq)\b/i.test(text)) return "commercial";
  if (/\b(rohs|reach|iso|iatf|ppap|apqp|traceab|certif|compliance|quality)\b/i.test(text)) return "quality";
  if (/\b(ddp|exw|shipping|freight|deliver)\b/i.test(text)) return "logistics";
  if (/\b(packag|drawing|nda|report)\b/i.test(text)) return "documentation";
  return "technical";
}

function kindOf(text: string): RequirementKind {
  if (/\?/.test(text) || /^(?:what|which|can you|do you|how)\b/i.test(text)) return "question";
  return "requirement";
}

export function applyGroundedOperations(state: AssistantState, message: string, ops: RequirementOperations) {
  const requirements = { ...state.requirements };
  if (ops.organization && (!requirements.company || (requirements.company.startsWith(ops.organization) && requirements.company.length > ops.organization.length))) {
    requirements.company = ops.organization;
  }
  if (ops.customerLocation && !requirements.customerLocation) requirements.customerLocation = ops.customerLocation;
  if (ops.application && (!requirements.application || requirements.application.length < ops.application.length)) requirements.application = ops.application;
  if (ops.destination && !requirements.destination) requirements.destination = ops.destination;
  const revisedSample = message.match(/\bfrom\s+(\d[\d,]*)\s+to\s+(\d[\d,]*)\b/i);
  if (revisedSample && ops.sampleQuantity?.replace(/,/g, "").includes(revisedSample[2].replace(/,/g, ""))) {
    requirements.sampleQuantity = `${revisedSample[2]} units`;
  }
  const projectId = state.activeProjectId || "project-1";
  const items = [...(state.items ?? [])];
  const seen = new Set(items.filter((item) => item.status === "active").map((item) => item.value.toLowerCase()));
  for (const value of ops.add) {
    if (seen.has(value.toLowerCase())) continue;
    const item: ProjectRequirement = {
      id: `${projectId}-${value.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`,
      projectId,
      category: categoryOf(value),
      label: "Requirement",
      value,
      source: value,
      kind: kindOf(value),
      status: "active",
      updatedAt: new Date().toISOString(),
    };
    items.push(item);
    seen.add(value.toLowerCase());
  }
  if (ops.remove.length) {
    for (const item of items) {
      if (item.projectId === projectId && item.status === "active" && ops.remove.some((target) => item.value.toLowerCase().includes(target.toLowerCase()))) {
        item.status = "removed";
      }
    }
  }
  const next = { ...state, requirements, items };
  return { ...next, projects: rememberActiveProject(next) };
}

function redact(message: string) {
  return message.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\+?\d[\d\s()-]{7,}\d/g, "[phone]");
}

export async function extractOperations(message: string, signal?: AbortSignal): Promise<RequirementOperations> {
  const empty: RequirementOperations = { add: [], remove: [] };
  if (!needsSemanticPass(message)) return empty;
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return empty;
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-6-luna";
  const base = (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
  const started = Date.now();
  try {
    const response = await fetch(`${base}/responses`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 500,
        instructions: "Extract explicit customer operations as one JSON object. Copy phrases from the message. Do not invent companies, quantities, or requirements. Keys: organization, customerLocation, application, destination, sampleQuantity, productionVolume, add (string array), remove (string array). Use null when absent. organization is only the company name.",
        input: [{ role: "user", content: redact(message) }],
      }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
    });
    if (!response.ok) return empty;
    const payload = (await response.json()) as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }>; usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } };
    const text = payload.output_text || payload.output?.flatMap((item) => item.content ?? []).map((item) => item.text ?? "").join("\n") || "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const ops = groundedOperations(message, json ? JSON.parse(json) : {});
    logChatEvent({
      event: "semantic_extract",
      latencyMs: Date.now() - started,
      inputTokens: payload.usage?.input_tokens ?? null,
      outputTokens: payload.usage?.output_tokens ?? null,
      totalTokens: payload.usage?.total_tokens ?? null,
      additions: ops.add.length,
    });
    return ops;
  } catch {
    logChatEvent({ event: "semantic_extract", latencyMs: Date.now() - started, failed: true });
    return empty;
  }
}
