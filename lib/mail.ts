import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import type { StoredLead } from "@/lib/lead-store";
import type { QuotationEnquiry } from "@/lib/chatbot/types";

const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const RETRY_DELAYS_MS = [0, 400, 1200, 2800];
const LOGO_CID = "vezewire-logo";
export const DO_NOT_REPLY =
  "Please do not reply to this email. It was sent automatically by the VezeWire website. Follow up using the visitor's email address shown above.";

let logoBytes: Promise<Buffer | null> | null = null;

function loadLogo() {
  logoBytes ??= readFile(join(process.cwd(), "public/images/logo.png")).catch(() => null);
  return logoBytes;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripHeader(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function parseAddressList(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => EMAIL_PATTERN.test(item) && !item.includes(".."));
}

export function leadDeliveryAvailable() {
  const sales = parseAddressList(process.env.SALES_EMAIL).length > 0;
  const from = Boolean((process.env.MAIL_FROM || process.env.SMTP_USER || "").trim());
  const transport = Boolean(process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim());
  const devOutbox = process.env.NODE_ENV !== "production";
  return sales && from && (transport || devOutbox);
}

function salesRecipients() {
  const recipients = parseAddressList(process.env.SALES_EMAIL);
  if (recipients.length === 0) {
    throw new Error("SALES_EMAIL is missing or invalid.");
  }
  return recipients;
}

function fromAddress() {
  const configured = stripHeader(process.env.MAIL_FROM || process.env.SMTP_USER || "");
  if (!configured) throw new Error("MAIL_FROM is missing.");
  return configured;
}

function bareAddress(value: string) {
  const match = value.match(/<([^>]+)>/);
  const address = (match?.[1] ?? value).trim().toLowerCase();
  return EMAIL_PATTERN.test(address) ? address : "";
}

export function isRetryableMailError(error: unknown) {
  const failure = error as { code?: string; responseCode?: number; retryable?: boolean };
  if (typeof failure.retryable === "boolean") return failure.retryable;
  const code = failure.code ?? "";
  const response = Number(failure.responseCode ?? 0);
  if (code === "EAUTH" || code === "EENVELOPE") return false;
  if (response >= 500) return false;
  return true;
}

export function renderSalesEmail(input: {
  heading: string;
  intro: string;
  rows: Array<[string, string]>;
  blocks?: Array<{ label: string; body: string }>;
}) {
  const rows = input.rows
    .map(([label, value], index) => {
      const background = index % 2 === 0 ? "#ffffff" : "#fafafa";
      return `<tr>
        <td style="padding:12px 16px;width:148px;font-size:13px;line-height:18px;color:#5E5E5E;vertical-align:top;background:${background};border-bottom:1px solid #E6E6E6;">${escapeHtml(label)}</td>
        <td style="padding:12px 16px;font-size:15px;line-height:22px;color:#151515;vertical-align:top;background:${background};border-bottom:1px solid #E6E6E6;">${escapeHtml(value)}</td>
      </tr>`;
    })
    .join("");
  const blocks = (input.blocks ?? [])
    .map(
      (block) => `<p style="margin:22px 0 8px;font-size:12px;line-height:16px;letter-spacing:0.08em;text-transform:uppercase;color:#F72333;font-weight:700;">${escapeHtml(block.label)}</p>
      <div style="margin:0;padding:14px 16px;background:#F7F7F7;border-left:3px solid #F72333;font-size:15px;line-height:24px;color:#151515;white-space:pre-wrap;">${escapeHtml(block.body)}</div>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(input.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F3F3F3;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.intro)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F3F3;margin:0;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border:1px solid #E6E6E6;">
          <tr>
            <td align="center" style="background:#0E0E0E;padding:22px 24px 18px;">
              <img src="cid:${LOGO_CID}" width="210" alt="VezeWire" style="display:block;width:210px;max-width:210px;height:auto;border:0;outline:none;text-decoration:none;">
            </td>
          </tr>
          <tr>
            <td style="height:4px;background:#F72333;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 28px 8px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0 0 8px;font-size:12px;line-height:16px;letter-spacing:0.14em;text-transform:uppercase;color:#F72333;font-weight:700;">VezeWire</p>
              <h1 style="margin:0 0 12px;font-size:24px;line-height:30px;color:#151515;font-weight:700;">${escapeHtml(input.heading)}</h1>
              <p style="margin:0 0 22px;font-size:15px;line-height:24px;color:#5E5E5E;">${escapeHtml(input.intro)}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E6E6E6;border-bottom:0;">${rows}</table>
              ${blocks}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 28px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #E6E6E6;font-size:13px;line-height:20px;color:#5E5E5E;">${escapeHtml(DO_NOT_REPLY)}</p>
              <p style="margin:12px 0 0;font-size:12px;line-height:18px;color:#8A8A8A;">VezeWire Technologies Private Limited · Bengaluru, India<br><a href="https://vezewire.com" style="color:#8A8A8A;text-decoration:none;">vezewire.com</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function leadText(lead: StoredLead) {
  return [
    "A visitor sent this message from the VezeWire contact page.",
    "",
    `Reference: ${lead.id}`,
    `Name: ${lead.name}`,
    `Company: ${lead.company}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone}`,
    `Country: ${lead.country}`,
    `Submitted: ${lead.submittedAt}`,
    "",
    "Message:",
    lead.message,
    "",
    DO_NOT_REPLY,
  ].join("\n");
}

function leadHtml(lead: StoredLead) {
  return renderSalesEmail({
    heading: "Contact page enquiry",
    intro: "A visitor sent this message from the VezeWire contact page.",
    rows: [
      ["Name", lead.name],
      ["Company", lead.company],
      ["Email", lead.email],
      ["Phone", lead.phone],
      ["Country", lead.country],
      ["Submitted", lead.submittedAt],
      ["Reference", lead.id],
    ],
    blocks: [{ label: "Message", body: lead.message }],
  });
}

type OutboundMail = {
  id: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
};

export type MailDeliveryResult = {
  ok: boolean;
  state: "SMTP_ACCEPTED" | "FAILED" | "DELIVERY_UNKNOWN";
  attempts: number;
  transport: "resend" | "smtp" | "outbox" | "none";
  messageId: string | null;
  accepted: string[];
  rejected: string[];
  response: string | null;
  error?: string;
};

type TransportAttempt = Omit<MailDeliveryResult, "ok" | "attempts" | "error">;

function addressList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && "address" in item && typeof (item as { address?: unknown }).address === "string") {
        return (item as { address: string }).address;
      }
      return "";
    })
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function classifySmtpDelivery(input: { recipients: string[]; accepted?: unknown; rejected?: unknown; pending?: unknown }) {
  const accepted = addressList(input.accepted);
  const rejected = addressList(input.rejected);
  const pending = addressList(input.pending);
  const wanted = input.recipients.map((item) => item.toLowerCase());
  const covers = (recipient: string) => accepted.some((item) => item === recipient || item.includes(`<${recipient}>`) || item.includes(recipient));
  const allAccepted = wanted.length > 0 && wanted.every(covers);
  if (allAccepted && rejected.length === 0 && pending.length === 0) return { state: "SMTP_ACCEPTED" as const, accepted, rejected };
  if (pending.length > 0 && rejected.length === 0) return { state: "DELIVERY_UNKNOWN" as const, accepted, rejected };
  return { state: "FAILED" as const, accepted, rejected };
}

function pack(outcome: TransportAttempt, attempts: number, error?: string): MailDeliveryResult {
  const ok = outcome.state === "SMTP_ACCEPTED" || (outcome.transport === "resend" && outcome.accepted.length > 0);
  return { ...outcome, ok, attempts, error: ok ? undefined : error || "Mail was not accepted by SMTP." };
}

function failedResult(error: unknown, attempts: number): MailDeliveryResult {
  const message = error instanceof Error ? error.message : "Email delivery failed.";
  return {
    ok: false,
    state: "FAILED",
    attempts,
    transport: "none",
    messageId: null,
    accepted: [],
    rejected: [],
    response: null,
    error: message,
  };
}

async function sendWithResend(mail: OutboundMail, to: string[], from: string): Promise<TransportAttempt | null> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;

  const logo = mail.html.includes(`cid:${LOGO_CID}`) ? await loadLogo() : null;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: stripHeader(mail.subject),
      text: mail.text,
      html: mail.html,
      attachments: logo
        ? [{ filename: "vezewire-logo.png", content: logo.toString("base64"), content_type: "image/png", content_id: LOGO_CID }]
        : undefined,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`Resend failed (${response.status}): ${detail.slice(0, 180)}`);
    (error as Error & { retryable?: boolean }).retryable = response.status === 429 || response.status >= 500;
    throw error;
  }

  const payload = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return {
    state: "DELIVERY_UNKNOWN",
    transport: "resend",
    messageId: typeof payload?.id === "string" ? payload.id : null,
    accepted: to,
    rejected: [],
    response: `resend ${response.status}`,
  };
}

async function sendWithSmtp(mail: OutboundMail, to: string[], from: string): Promise<TransportAttempt | null> {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;

  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS ?? "";

  const transporter = nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });

  const envelopeFrom = (user && EMAIL_PATTERN.test(user) ? user : "") || bareAddress(from);
  const domain = envelopeFrom.split("@")[1] || "localhost";
  const localId = mail.id.replace(/[^A-Za-z0-9._-]/g, "") || "notice";
  const logo = mail.html.includes(`cid:${LOGO_CID}`) ? await loadLogo() : null;

  let info: { messageId?: string; accepted?: unknown; rejected?: unknown; pending?: unknown; response?: string };
  try {
    info = await transporter.sendMail({
      from,
      sender: envelopeFrom || undefined,
      to: to.join(", "),
      envelope: envelopeFrom ? { from: envelopeFrom, to } : undefined,
      subject: stripHeader(mail.subject),
      text: mail.text,
      html: mail.html,
      messageId: `<${localId}@${domain}>`,
      xMailer: false,
      attachments: logo ? [{ filename: "vezewire-logo.png", content: logo, cid: LOGO_CID, contentType: "image/png" }] : undefined,
      headers: {
        "X-Auto-Response-Suppress": "All",
      },
    });
  } catch (error) {
    const wrapped = error instanceof Error ? error : new Error("SMTP delivery failed.");
    (wrapped as Error & { retryable?: boolean }).retryable = isRetryableMailError(error);
    throw wrapped;
  }

  const classified = classifySmtpDelivery({ recipients: to, accepted: info.accepted, rejected: info.rejected, pending: info.pending });
  return {
    state: classified.state,
    transport: "smtp",
    messageId: info.messageId ?? null,
    accepted: classified.accepted,
    rejected: classified.rejected,
    response: typeof info.response === "string" ? info.response.slice(0, 240) : null,
  };
}

async function sendWithDevOutbox(mail: OutboundMail, to: string[], from: string): Promise<TransportAttempt | null> {
  if (process.env.NODE_ENV === "production") return null;

  const dir = join(process.cwd(), "data", "outbox");
  await mkdir(dir, { recursive: true });
  const payload = {
    to,
    from,
    replyTo: mail.replyTo ?? null,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    storedAt: new Date().toISOString(),
  };
  await writeFile(join(dir, `${mail.id}.json`), JSON.stringify(payload, null, 2));
  return { state: "DELIVERY_UNKNOWN", transport: "outbox", messageId: null, accepted: [], rejected: [], response: "stored locally" };
}

async function deliverOnce(mail: OutboundMail): Promise<TransportAttempt> {
  const to = salesRecipients();
  const from = fromAddress();

  if (process.env.SMTP_HOST?.trim()) {
    const smtp = await sendWithSmtp(mail, to, from);
    if (smtp) return smtp;
  }
  const resend = await sendWithResend(mail, to, from);
  if (resend) return resend;
  const outbox = await sendWithDevOutbox(mail, to, from);
  if (outbox) return outbox;

  throw new Error("No mail transport is configured.");
}

export async function sendSalesEmailOnce(mail: OutboundMail) {
  try {
    return pack(await deliverOnce(mail), 1);
  } catch (error) {
    return failedResult(error, 1);
  }
}

export async function sendSalesEmail(mail: OutboundMail) {
  let last = failedResult(new Error("Email delivery failed."), RETRY_DELAYS_MS.length);

  for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt += 1) {
    if (RETRY_DELAYS_MS[attempt]) await sleep(RETRY_DELAYS_MS[attempt]);
    try {
      const result = pack(await deliverOnce(mail), attempt + 1);
      if (result.state === "FAILED") return result;
      return result;
    } catch (error) {
      last = failedResult(error, attempt + 1);
      if (!isRetryableMailError(error)) return last;
    }
  }

  return last;
}

function enquirySubject(input: QuotationEnquiry) {
  const prefix = input.testLabel ? "[TEST] " : "";
  const organization = input.organization?.trim();
  switch (input.enquiryType) {
    case "general":
      return `${prefix}New General Business Enquiry${organization ? ` — ${organization}` : ""}`;
    case "availability":
      return `${prefix}New Product Availability Enquiry${organization ? ` — ${organization}` : ""}`;
    case "technical":
      return `${prefix}New Technical Consultation Request`;
    case "callback":
      return `${prefix}New Sales Callback Request`;
    case "partnership":
      return `${prefix}New Business Partnership Enquiry`;
    case "distributor":
      return `${prefix}New Distributor Enquiry`;
    case "support":
      return `${prefix}New Customer Support Request`;
    case "complaint":
      return `${prefix}New Quality Complaint`;
    default:
      return `${prefix}New Manufacturing RFQ ${input.reference}`;
  }
}

export function renderQuotationEnquiry(input: QuotationEnquiry) {
  const subject = enquirySubject(input);
  const intro = "A visitor asked the website chat to submit an enquiry. This is an initial requirements discussion. Confirm specifications, pricing, manufacturing feasibility, and commercial conditions directly with the customer. Any requested timing is the customer's request, not a confirmed delivery commitment. Where a structured field is omitted, use the customer's original wording in the conversation transcript.";
  const rows: Array<[string, string]> = [
    ["Customer name", input.name],
    ["Customer email", input.email],
    ["Product", input.product],
    ["Quantity", input.quantity],
    ["Application", input.application],
    ["Shipping destination", input.destination],
    [/\d{1,2}\s+[A-Za-z]+\s+\d{4}/.test(input.requestedDelivery) ? "Requested delivery date" : "Requested timing", input.requestedDelivery],
    ["Drawings", input.drawings],
    ...(input.detailRows ?? []),
    ["Customer consent", input.consent],
    ["Unique enquiry reference", input.reference],
    ["Submission timestamp", input.submittedAt],
  ];
  if (input.phone) rows.splice(2, 0, ["Phone", input.phone]);
  const visible = rows.filter(([, value]) => value && value !== "Not provided" && value !== "Not requested");
  const blocks = input.transcript?.trim()
    ? [{ label: "Relevant conversation", body: input.transcript.trim() }]
    : [];
  const text = [intro, "", ...visible.map(([label, value]) => `${label}: ${value}`), "", ...blocks.flatMap((block) => [block.label, block.body, ""]), DO_NOT_REPLY].join("\n");
  return {
    subject,
    text,
    html: renderSalesEmail({
      heading: input.testLabel ? "Test quotation enquiry" : "Quotation enquiry",
      intro,
      rows: visible,
      blocks,
    }),
  };
}

export async function sendQuotationEnquiryEmail(input: QuotationEnquiry) {
  const rendered = renderQuotationEnquiry(input);
  return sendSalesEmail({
    id: input.reference,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  });
}

export async function sendLeadEmail(lead: StoredLead) {
  return sendSalesEmail({
    id: lead.id,
    subject: `VezeWire contact form from ${stripHeader(lead.name)}`,
    text: leadText(lead),
    html: leadHtml(lead),
  });
}

export async function sendChatLeadEmail(input: {
  id: string;
  name?: string | null;
  email?: string | null;
  phone: string;
  page?: string | null;
  transcript: string;
  details?: string | null;
  category?: string | null;
}) {
  const name = input.name?.trim() || "Not provided";
  const email = input.email?.trim() || "Not provided";
  const captured = new Date().toISOString();
  const rows: Array<[string, string]> = [
    ["Name", name],
    ["Email", email],
    ["Phone", input.phone],
    ["Page", input.page || "website chat"],
    ["Reference", input.id],
    ["Captured", captured],
  ];
  const blocks = [
    input.details ? { label: "Details", body: input.details } : null,
    { label: "Conversation", body: input.transcript },
  ].filter((block): block is { label: string; body: string } => Boolean(block));
  const text = [
    "A visitor shared contact details in the VezeWire website chat.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    ...blocks.flatMap((block) => [block.label, block.body, ""]),
    DO_NOT_REPLY,
  ].join("\n");

  return sendSalesEmail({
    id: input.id,
    subject: `VezeWire website chat from ${stripHeader(name)}`,
    text,
    html: renderSalesEmail({
      heading: "Website chat enquiry",
      intro: "A visitor shared contact details in the VezeWire website chat.",
      rows,
      blocks,
    }),
  });
}
