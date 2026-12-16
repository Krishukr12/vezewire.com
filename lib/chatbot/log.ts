const SECRET = /sk-[a-z0-9_-]{8,}|postgresql:\/\/\S+|smtp_pass\S*|bearer\s+\S+/gi;
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?:\+\d{8,15})|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{10,15}\b/g;

export function redactLogText(value: string) {
  return value.replace(SECRET, "[redacted]").replace(EMAIL, "[email]").replace(PHONE, "[phone]").slice(0, 300);
}

export function logChatEvent(event: Record<string, unknown>) {
  if (process.env.CHAT_LOG === "off") return;
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(event)) {
    if (typeof value === "string") safe[key] = redactLogText(value);
    else if (Array.isArray(value)) safe[key] = value.map((item) => (typeof item === "string" ? redactLogText(item) : item));
    else safe[key] = value;
  }
  console.info(JSON.stringify({ scope: "chat", ...safe }));
}
