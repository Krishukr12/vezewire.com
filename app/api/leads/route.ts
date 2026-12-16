import { countryByIso } from "@/lib/countries";
import { findLeadByIdempotencyKey, saveLead, type StoredLead } from "@/lib/lead-store";
import { parseLeadRequest } from "@/lib/lead-form";
import { sendLeadEmail } from "@/lib/mail";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isSameOriginRequest, jsonResponse, readIdempotencyKey, readJsonBody } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function formattedLead(values: {
  name: string;
  company: string;
  email: string;
  country: string;
  phone: string;
  message: string;
}) {
  const country = countryByIso(values.country);
  return {
    name: values.name,
    company: values.company,
    email: values.email,
    country: country?.name ?? values.country,
    phone: `+${country?.dial ?? ""} ${values.phone}`.trim(),
    message: values.message,
  };
}

async function deliver(lead: StoredLead) {
  const result = await sendLeadEmail(lead);
  const next: StoredLead = {
    ...lead,
    emailAttempts: lead.emailAttempts + result.attempts,
    emailStatus: result.ok ? "sent" : "failed",
    lastEmailError: result.ok ? undefined : result.error,
  };
  await saveLead(next);

  if (!result.ok) {
    console.error("Lead email failed", { id: next.id, error: result.error, lead: next });
  }

  return next;
}

export async function GET() {
  return jsonResponse({ ok: false, error: "Method not allowed." }, 405);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ ok: false, error: "Request blocked." }, 403);
  }

  const ip = clientIp(request);
  const limited = rateLimit(`leads:${ip}`, 24, 15 * 60 * 1000);
  if (!limited.ok) {
    return jsonResponse({ ok: false, error: "Too many requests. Please wait and try again.", retryable: true }, 429, {
      "Retry-After": String(limited.retryAfterSec),
    });
  }

  const idempotencyKey = readIdempotencyKey(request);
  if (!idempotencyKey) {
    return jsonResponse({ ok: false, error: "Missing request key." }, 400);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return jsonResponse({ ok: false, error: body.error }, body.status);
  }

  const parsed = parseLeadRequest(body.value);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: "Please complete the highlighted fields.", errors: parsed.errors }, 400);
  }

  if (parsed.honeypot) {
    return jsonResponse({ ok: true });
  }

  const existing = await findLeadByIdempotencyKey(idempotencyKey);
  if (existing?.emailStatus === "sent") {
    return jsonResponse({ ok: true, id: existing.id });
  }

  const lead: StoredLead =
    existing ??
    ({
      id: crypto.randomUUID(),
      idempotencyKey,
      ...formattedLead(parsed.values),
      submittedAt: new Date().toISOString(),
      emailStatus: "pending",
      emailAttempts: 0,
    } satisfies StoredLead);

  try {
    await saveLead(lead);
  } catch (error) {
    console.error("Lead persist failed", { idempotencyKey, error, lead });
  }

  const delivered = await deliver(lead);
  if (delivered.emailStatus !== "sent") {
    return jsonResponse(
      {
        ok: false,
        error: "We could not deliver this enquiry yet. Please try again.",
        retryable: true,
        id: delivered.id,
      },
      503,
    );
  }

  return jsonResponse({ ok: true, id: delivered.id });
}
