"use client";

import { FormEvent, useId, useRef, useState } from "react";
import { contactPage } from "@/lib/content";
import { CountrySelect } from "@/components/CountrySelect";
import {
  MESSAGE_MAX,
  buildLeadPayload,
  emptyLeadForm,
  firstErrorField,
  validateField,
  validateLeadForm,
  type LeadErrors,
  type LeadField,
  type LeadFormValues,
} from "@/lib/lead-form";
import { site } from "@/lib/site";

type Status = "idle" | "submitting" | "sent";

const fieldClass =
  "w-full border bg-white px-4 py-3 text-[15px] text-vw-ink outline-none transition placeholder:text-vw-muted/70 focus:border-vw-red";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const CLIENT_RETRY_DELAYS_MS = [0, 700, 1800, 3500];

async function postLead(values: LeadFormValues, idempotencyKey: string) {
  let lastError = "We could not deliver this enquiry. Please try again, or message us on WhatsApp so we do not miss it.";

  for (let attempt = 0; attempt < CLIENT_RETRY_DELAYS_MS.length; attempt += 1) {
    if (CLIENT_RETRY_DELAYS_MS[attempt]) await delay(CLIENT_RETRY_DELAYS_MS[attempt]);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          name: values.name,
          company: values.company,
          email: values.email,
          country: values.country,
          phone: values.phone,
          message: values.message,
          website: values.website,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; retryable?: boolean }
        | null;

      if (response.ok && payload?.ok) return;

      if (payload?.error) lastError = payload.error;
      const retryable = Boolean(payload?.retryable) || response.status === 429 || response.status >= 500;
      if (!retryable) {
        const fatal = new Error(lastError) as Error & { retryable?: boolean };
        fatal.retryable = false;
        throw fatal;
      }
    } catch (error) {
      if (error instanceof Error && (error as Error & { retryable?: boolean }).retryable === false) {
        throw error;
      }
      if (attempt === CLIENT_RETRY_DELAYS_MS.length - 1) {
        throw new Error(lastError);
      }
    }
  }

  throw new Error(lastError);
}

export function ContactForm() {
  const formId = useId();
  const [values, setValues] = useState<LeadFormValues>(emptyLeadForm);
  const [errors, setErrors] = useState<LeadErrors>({});
  const [touched, setTouched] = useState<Partial<Record<LeadField, boolean>>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState("");
  const idempotencyKey = useRef<string | null>(null);

  function fieldId(name: LeadField) {
    return `${formId}-${name}`;
  }

  function errorId(name: LeadField) {
    return `${formId}-${name}-error`;
  }

  function setField<K extends keyof LeadFormValues>(key: K, value: LeadFormValues[K]) {
    const next = { ...values, [key]: value };
    setValues(next);
    if (key !== "website" && (touched[key as LeadField] || errors[key as LeadField])) {
      setErrors((current) => ({ ...current, [key]: validateField(key as LeadField, next) }));
    }
    setFormError("");
  }

  function markTouched(field: LeadField) {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({ ...current, [field]: validateField(field, values) }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;

    if (values.website.trim()) {
      setStatus("sent");
      return;
    }

    const nextErrors = validateLeadForm(values);
    setErrors(nextErrors);
    setTouched({ name: true, company: true, email: true, country: true, phone: true, message: true });

    const first = firstErrorField(nextErrors);
    if (first) {
      setFormError("Please complete the highlighted fields.");
      document.getElementById(fieldId(first))?.focus();
      return;
    }

    setFormError("");
    setStatus("submitting");
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();

    try {
      await postLead(values, idempotencyKey.current);
      setStatus("sent");
    } catch (error) {
      setStatus("idle");
      setFormError(
        error instanceof Error
          ? error.message
          : "We could not deliver this enquiry. Please try again, or message us on WhatsApp so we do not miss it.",
      );
    }
  }

  function resetForm() {
    setValues(emptyLeadForm);
    setErrors({});
    setTouched({});
    setStatus("idle");
    setFormError("");
    idempotencyKey.current = null;
  }

  if (status === "sent") {
    const payload = buildLeadPayload(values);
    return (
      <div className="border border-vw-line bg-white p-6 shadow-card sm:p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">Received</p>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight">Thank you, {payload.name.split(" ")[0]}.</h2>
        <p className="mt-3 max-w-md leading-7 text-vw-muted">
          We have your details and will reach you at <span className="font-semibold text-vw-ink">{payload.email}</span>.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center justify-center bg-vw-red px-6 py-3 font-display text-[15px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-vw-red-dark"
          >
            Send another
          </button>
          <a
            href={site.social.whatsapp}
            className="inline-flex items-center justify-center border border-vw-ink px-6 py-3 font-display text-[15px] font-semibold uppercase tracking-[0.16em] text-vw-ink transition hover:bg-vw-ink hover:text-white"
          >
            WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="border border-vw-line bg-white p-6 shadow-card sm:p-8">
      <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">{contactPage.formEyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight">{contactPage.formHeading}</h2>
      <p className="mt-2 text-sm leading-6 text-vw-muted">{contactPage.formIntro}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field id={fieldId("name")} label="Name" required error={errors.name} errorId={errorId("name")}>
          <input
            id={fieldId("name")}
            name="name"
            autoComplete="name"
            value={values.name}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? errorId("name") : undefined}
            className={`${fieldClass} ${errors.name ? "border-vw-red" : "border-vw-line"}`}
            onChange={(event) => setField("name", event.target.value)}
            onBlur={() => markTouched("name")}
          />
        </Field>
        <Field id={fieldId("company")} label="Company" required error={errors.company} errorId={errorId("company")}>
          <input
            id={fieldId("company")}
            name="company"
            autoComplete="organization"
            value={values.company}
            aria-invalid={Boolean(errors.company)}
            aria-describedby={errors.company ? errorId("company") : undefined}
            className={`${fieldClass} ${errors.company ? "border-vw-red" : "border-vw-line"}`}
            onChange={(event) => setField("company", event.target.value)}
            onBlur={() => markTouched("company")}
          />
        </Field>
        <Field id={fieldId("email")} label="Email" required error={errors.email} errorId={errorId("email")}>
          <input
            id={fieldId("email")}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? errorId("email") : undefined}
            className={`${fieldClass} ${errors.email ? "border-vw-red" : "border-vw-line"}`}
            onChange={(event) => setField("email", event.target.value)}
            onBlur={() => markTouched("email")}
          />
        </Field>
        <Field
          id={fieldId("phone")}
          label="Phone"
          required
          error={errors.phone || errors.country}
          errorId={errorId("phone")}
        >
          <div className="flex">
            <CountrySelect
              id={fieldId("country")}
              value={values.country}
              invalid={Boolean(errors.phone || errors.country)}
              onChange={(iso) => setField("country", iso)}
              onBlur={() => markTouched("country")}
            />
            <input
              id={fieldId("phone")}
              name="phone"
              type="tel"
              autoComplete="tel-national"
              inputMode="tel"
              value={values.phone}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone || errors.country ? errorId("phone") : undefined}
              className={`${fieldClass} ${errors.phone || errors.country ? "border-vw-red" : "border-vw-line"}`}
              onChange={(event) => setField("phone", event.target.value)}
              onBlur={() => markTouched("phone")}
            />
          </div>
        </Field>
      </div>

      <div className="mt-4">
        <Field id={fieldId("message")} label="What do you need?" required error={errors.message} errorId={errorId("message")}>
          <textarea
            id={fieldId("message")}
            name="message"
            rows={4}
            maxLength={MESSAGE_MAX}
            value={values.message}
            placeholder="A short note is enough. We will follow up."
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? errorId("message") : undefined}
            className={`${fieldClass} resize-y ${errors.message ? "border-vw-red" : "border-vw-line"}`}
            onChange={(event) => setField("message", event.target.value)}
            onBlur={() => markTouched("message")}
          />
        </Field>
      </div>

      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`${formId}-website`}>Website</label>
        <input
          id={`${formId}-website`}
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(event) => setField("website", event.target.value)}
        />
      </div>

      {formError ? (
        <p role="alert" className="mt-4 text-sm text-vw-red">
          {formError}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex items-center justify-center bg-vw-red px-8 py-3.5 font-display text-[15px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-vw-red-dark disabled:cursor-wait disabled:opacity-70"
        >
          {status === "submitting" ? "Sending…" : "Send"}
        </button>
        <a href={site.social.whatsapp} className="text-sm font-semibold text-vw-red hover:text-vw-red-dark">
          {contactPage.whatsapp}
        </a>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  required,
  error,
  errorId,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  errorId: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-vw-ink">
        {label}
        {required ? <span className="text-vw-red"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-vw-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}
