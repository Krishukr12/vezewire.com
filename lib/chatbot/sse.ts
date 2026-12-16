export type ChatStreamEvent =
  | { type: "start"; messageId: string }
  | { type: "status"; phase: "generating" | "validating" | "rendering" }
  | { type: "delta"; text: string }
  | {
      type: "done";
      reply: string;
      rendering: "buffered";
      leadStatus: "none" | "sent" | "failed";
      phoneCaptured: boolean;
      leadEmailed: boolean;
      messages: Array<{ id: string; role: "user" | "assistant"; content: string }>;
      timing: { upstreamFirstDeltaMs: number | null; validatedMs: number; totalMs: number };
      quickReplies?: Array<{ id: string; label: string; message: string }>;
      draftRevision?: number;
      activeProjectId?: string;
    }
  | { type: "error"; message: string; retryable: boolean }
  | { type: "cancelled" };

export function encodeSse(event: ChatStreamEvent) {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export function parseSseChunk(buffer: string) {
  const parts = buffer.split(/\n\n/);
  const rest = parts.pop() ?? "";
  const events: ChatStreamEvent[] = [];
  for (const part of parts) {
    const data = part
      .split(/\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!data) continue;
    try {
      const event = JSON.parse(data) as ChatStreamEvent;
      if (event && typeof event.type === "string") events.push(event);
    } catch {
      /* wait for a complete JSON frame */
    }
  }
  return { events, rest };
}

export function authoritativeReply(events: ChatStreamEvent[]) {
  const done = [...events].reverse().find((event) => event.type === "done");
  if (!done || done.type !== "done") return null;
  return done.reply;
}

export function revealChunks(text: string) {
  if (text.length <= 180) return [text];
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > 180) {
    const cut = rest.slice(0, 180).lastIndexOf(" ");
    const at = cut > 40 ? cut : 180;
    pieces.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  if (rest) pieces.push(rest);
  return pieces;
}
