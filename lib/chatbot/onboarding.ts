import type { ChatSession } from "@/lib/chat-store";
import { claimLeadReceipt, releaseLeadReceipt } from "@/lib/chatbot/lead-receipt";
import { DO_NOT_REPLY, renderSalesEmail, sendSalesEmail, type MailDeliveryResult } from "@/lib/mail";

type SalesSend = (mail: { id: string; subject: string; text: string; html: string }) => Promise<Pick<MailDeliveryResult, "ok"> & Partial<MailDeliveryResult>>;
import { site } from "@/lib/site";

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'\u2019-]{0,79}$/u;

const inflight = new Map<string, Promise<OnboardingResult>>();
const memoryReceipts = new Set<string>();

export type OnboardingResult = {
  ok: boolean;
  status: "sent" | "duplicate" | "failed" | "guest" | "invalid";
  message: string;
  retryable: boolean;
  session: ChatSession;
  mail?: { subject: string; text: string; html: string };
};

export function validateVisitorName(value: unknown) {
  if (typeof value !== "string") return { ok: false as const, error: "Enter your full name." };
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length < 2) return { ok: false as const, error: "Enter your full name." };
  if (name.length > 80) return { ok: false as const, error: "Use a name of 80 characters or fewer." };
  if (CONTROL.test(name) || /[<>]|https?:|script/i.test(name)) {
    return { ok: false as const, error: "Enter the name you use with customers." };
  }
  if (!NAME.test(name)) return { ok: false as const, error: "Enter your full name." };
  return { ok: true as const, name, firstName: name.split(" ")[0] };
}

const ORGANIZATION = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .&'’,\u2019/-]{0,79}$/u;

export function validateVisitorOrganization(value: unknown) {
  if (value === undefined) return { ok: true as const, organization: undefined };
  if (typeof value !== "string") return { ok: false as const, error: "Enter your organization." };
  const organization = value.replace(/\s+/g, " ").trim();
  if (!organization) return { ok: false as const, error: "Enter your organization." };
  if (organization.length > 80) return { ok: false as const, error: "Use an organization name of 80 characters or fewer." };
  if (CONTROL.test(organization) || /[\r\n]/.test(organization) || /[<>]|https?:|script/i.test(organization)) {
    return { ok: false as const, error: "Enter the organization name you use with customers." };
  }
  if (!ORGANIZATION.test(organization)) return { ok: false as const, error: "Enter your organization." };
  return { ok: true as const, organization };
}

export function validateVisitorEmail(value: unknown) {
  if (typeof value !== "string") return { ok: false as const, error: "Enter an email address." };
  const email = value.trim().toLowerCase();
  if (!email) return { ok: false as const, error: "Enter an email address." };
  if (email.length > 120 || CONTROL.test(email) || /[\r\n,]/.test(email) || email.includes("..")) {
    return { ok: false as const, error: "Enter a valid email address." };
  }
  if (!EMAIL.test(email)) return { ok: false as const, error: "Enter a valid email address." };
  return { ok: true as const, email };
}

export function buildOnboardingNotice(input: { name: string; email: string; organization?: string; domain: string; submittedAt: string; reference: string }) {
  const subject = `VezeWire website chat from ${input.name.replace(/[\r\n]+/g, " ")}`;
  const rows: Array<[string, string]> = [
    ["Full Name", input.name],
    ["Email Address", input.email],
    ...(input.organization ? [["Organization", input.organization] as [string, string]] : []),
    ["Lead Source", "Website AI Chatbot"],
    ["Website Domain", input.domain],
    ["Submission Date and Time", input.submittedAt],
    ["Enquiry Follow-up Consent", "Yes"],
    ["Unique Lead Reference", input.reference],
  ];
  const text = [
    "A visitor shared their name and email in the VezeWire website chat.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    DO_NOT_REPLY,
  ].join("\n");
  const html = renderSalesEmail({
    heading: "Website chat enquiry",
    intro: "A visitor shared their name and email in the VezeWire website chat.",
    rows,
  });
  return { subject, text, html };
}

function websiteDomain(pageHost: string | null) {
  const host = (pageHost || "").replace(/:\d+$/, "").toLowerCase();
  if (host === "vezewire.com" || host === "www.vezewire.com" || host === "vezewire.us" || host === "www.vezewire.us") return host;
  try {
    return new URL(site.url).host;
  } catch {
    return "vezewire.com";
  }
}

const LEAD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function opaqueLeadReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return `VW-${[...bytes].map((byte) => LEAD_ALPHABET[byte % LEAD_ALPHABET.length]).join("")}`;
}

function storedContact(input: { name: string; email: string; organization?: string }) {
  return {
    name: input.name,
    email: input.email.toLowerCase(),
    ...(input.organization ? { organization: input.organization } : {}),
    enquiryConsent: true as const,
  };
}

function storedRequirements(session: ChatSession, input: { name: string; email: string; organization?: string }) {
  return {
    ...session.assistantState.requirements,
    name: input.name,
    email: input.email,
    ...(input.organization ? { company: input.organization } : {}),
  };
}

export async function registerVisitor(
  session: ChatSession,
  input: { mode?: unknown; name?: unknown; email?: unknown; organization?: unknown; consent?: unknown; host?: string | null },
  deps: {
    send?: SalesSend;
    now?: () => Date;
    claim?: typeof claimLeadReceipt;
    isolate?: boolean;
  } = {},
): Promise<OnboardingResult> {
  if (input.mode === "guest") {
    return {
      ok: true,
      status: "guest",
      message: "You can continue without sharing contact details.",
      retryable: false,
      session: {
        ...session,
        assistantState: { ...session.assistantState, onboarding: "guest", sessionContact: undefined },
      },
    };
  }

  const name = validateVisitorName(input.name);
  if (!name.ok) return { ok: false, status: "invalid", message: name.error, retryable: false, session };
  const email = validateVisitorEmail(input.email);
  if (!email.ok) return { ok: false, status: "invalid", message: email.error, retryable: false, session };
  const organization = validateVisitorOrganization(input.organization);
  if (!organization.ok) return { ok: false, status: "invalid", message: organization.error, retryable: false, session };
  if (input.consent !== true) {
    return {
      ok: false,
      status: "invalid",
      message: "Consent is required before VezeWire can share these details with sales. You can continue as a guest.",
      retryable: false,
      session,
    };
  }

  if (session.assistantState.onboardingLead === "sent" && session.assistantState.onboarding === "registered") {
    return {
      ok: true,
      status: "duplicate",
      message: "Your details were already shared with the sales team.",
      retryable: false,
      session,
    };
  }

  const key = `onboard:${session.id}`;
  if (!deps.isolate) {
    const existing = inflight.get(key);
    if (existing) return existing;
  }

  const work = deliverRegistration(session, { name: name.name, email: email.email, organization: organization.organization, host: input.host ?? null }, deps).finally(() => {
    inflight.delete(key);
  });
  if (!deps.isolate) inflight.set(key, work);
  return work;
}

async function deliverRegistration(
  session: ChatSession,
  input: { name: string; email: string; organization?: string; host: string | null },
  deps: {
    send?: SalesSend;
    now?: () => Date;
    claim?: typeof claimLeadReceipt;
  },
): Promise<OnboardingResult> {
  const receiptKey = `onboard:${session.id}`;
  const reference = session.assistantState.leadReference || opaqueLeadReference();
  const claim = deps.claim ?? claimLeadReceipt;
  const receipt = memoryReceipts.has(receiptKey) ? "duplicate" : await claim(receiptKey);
  if (receipt === "duplicate" || memoryReceipts.has(receiptKey)) {
    memoryReceipts.add(receiptKey);
    return {
      ok: true,
      status: "duplicate",
      message: "Your details were already shared with the sales team.",
      retryable: false,
      session: {
        ...session,
        assistantState: {
          ...session.assistantState,
          onboarding: "registered",
          onboardingLead: "sent",
          sessionContact: storedContact(input),
        },
      },
    };
  }

  const submittedAt = (deps.now ?? (() => new Date()))().toISOString();
  const mail = buildOnboardingNotice({
    name: input.name,
    email: input.email,
    organization: input.organization,
    domain: websiteDomain(input.host),
    submittedAt,
    reference,
  });
  const send = deps.send ?? sendSalesEmail;
  const result = await send({
    id: reference,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });

  if (!result.ok) {
    if (receipt === "claimed") await releaseLeadReceipt(receiptKey);
    memoryReceipts.delete(receiptKey);
    return {
      ok: true,
      status: "failed",
      message: "The sales team did not receive these details. You can retry, or email sales@vezewire.com. You can keep chatting either way.",
      retryable: true,
      mail,
      session: {
        ...session,
        assistantState: {
          ...session.assistantState,
          onboarding: "registered",
          onboardingLead: "failed",
          leadReference: reference,
          requirements: storedRequirements(session, input),
          sessionContact: storedContact(input),
        },
      },
    };
  }

  if (receipt === "unchecked") memoryReceipts.add(receiptKey);
  return {
    ok: true,
    status: "sent",
    message: "Thank you. The sales team has these details for enquiry follow-up.",
    retryable: false,
    mail,
    session: {
      ...session,
      assistantState: {
        ...session.assistantState,
        onboarding: "registered",
        onboardingLead: "sent",
        leadReference: reference,
        requirements: storedRequirements(session, input),
        sessionContact: storedContact(input),
      },
    },
  };
}
