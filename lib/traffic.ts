import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export interface TrafficCounts {
  sessions: number;
  pageViews: number;
}

const empty: TrafficCounts = { sessions: 0, pageViews: 0 };
const file = process.env.VERCEL
  ? join("/tmp", "vezewire-traffic.json")
  : join(process.cwd(), "data", "traffic.json");

let chain: Promise<void> = Promise.resolve();

async function readCounts() {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<TrafficCounts>;
    return {
      sessions: Number(parsed.sessions) || 0,
      pageViews: Number(parsed.pageViews) || 0,
    };
  } catch {
    return { ...empty };
  }
}

function withFile<T>(work: (current: TrafficCounts) => Promise<{ counts: TrafficCounts; result: T }> | { counts: TrafficCounts; result: T }) {
  const run = chain.then(async () => {
    const current = await readCounts();
    const outcome = await work(current);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(outcome.counts));
    return outcome.result;
  });
  chain = run.then(() => undefined, () => undefined);
  return run;
}

export function readTraffic() {
  return withFile((current) => ({ counts: current, result: current }));
}

export function recordTraffic(isNewSession: boolean) {
  return withFile((current) => {
    const counts = {
      sessions: current.sessions + (isNewSession ? 1 : 0),
      pageViews: current.pageViews + 1,
    };
    return { counts, result: counts };
  });
}
