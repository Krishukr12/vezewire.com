import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export type LeadEmailStatus = "pending" | "sent" | "failed";

export type StoredLead = {
  id: string;
  idempotencyKey: string;
  name: string;
  company: string;
  email: string;
  country: string;
  phone: string;
  message: string;
  submittedAt: string;
  emailStatus: LeadEmailStatus;
  emailAttempts: number;
  lastEmailError?: string;
};

type LeadFile = {
  leads: StoredLead[];
};

const file = process.env.VERCEL
  ? join("/tmp", "vezewire-leads.json")
  : join(process.cwd(), "data", "leads.json");

let chain: Promise<void> = Promise.resolve();

async function readStore(): Promise<LeadFile> {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<LeadFile>;
    return { leads: Array.isArray(parsed.leads) ? parsed.leads : [] };
  } catch {
    return { leads: [] };
  }
}

function withStore<T>(work: (store: LeadFile) => Promise<{ store: LeadFile; result: T }> | { store: LeadFile; result: T }) {
  const run = chain.then(async () => {
    const current = await readStore();
    const outcome = await work(current);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(outcome.store, null, 2));
    return outcome.result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function findLeadByIdempotencyKey(idempotencyKey: string) {
  return withStore((store) => ({
    store,
    result: store.leads.find((lead) => lead.idempotencyKey === idempotencyKey) ?? null,
  }));
}

export function saveLead(lead: StoredLead) {
  return withStore((store) => {
    const index = store.leads.findIndex((item) => item.id === lead.id || item.idempotencyKey === lead.idempotencyKey);
    const leads = [...store.leads];
    if (index >= 0) leads[index] = lead;
    else leads.push(lead);
    return { store: { leads }, result: lead };
  });
}

export function listPendingLeads() {
  return withStore((store) => ({
    store,
    result: store.leads.filter((lead) => lead.emailStatus !== "sent"),
  }));
}
