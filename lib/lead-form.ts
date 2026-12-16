import { countryByIso } from "@/lib/countries";

export const MESSAGE_MAX = 800;

export type LeadFormValues = {
  name: string;
  company: string;
  email: string;
  country: string;
  phone: string;
  message: string;
  website: string;
};

export type LeadField = Exclude<keyof LeadFormValues, "website">;

export type LeadErrors = Partial<Record<LeadField, string>>;

export const emptyLeadForm: LeadFormValues = {
  name: "",
  company: "",
  email: "",
  country: "IN",
  phone: "",
  message: "",
  website: "",
};

const NAME_PATTERN = /^[\p{L}][\p{L}\s.'’-]*$/u;
const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const PHONE_PATTERN = /^[0-9\s().-]+$/;

const FIELDS: LeadField[] = ["name", "company", "email", "country", "phone", "message"];

export function validateField(field: LeadField, values: LeadFormValues): string | undefined {
  const name = values.name.trim();
  const company = values.company.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const message = values.message.trim();

  switch (field) {
    case "name":
      if (!name) return "Enter your name.";
      if (name.length < 2 || name.length > 80) return "Enter a valid name.";
      if (!NAME_PATTERN.test(name)) return "Use letters only.";
      return undefined;
    case "company":
      if (!company) return "Enter your company.";
      if (company.length < 2 || company.length > 120) return "Enter a valid company name.";
      return undefined;
    case "email":
      if (!email) return "Enter your email.";
      if (email.length > 120 || email.includes("..") || !EMAIL_PATTERN.test(email)) return "Enter a valid email.";
      return undefined;
    case "country":
      return countryByIso(values.country) ? undefined : "Choose a country.";
    case "phone": {
      if (!phone) return "Enter a phone number.";
      if (!PHONE_PATTERN.test(phone)) return "Enter a valid phone number.";
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) return "Enter a valid phone number.";
      return undefined;
    }
    case "message":
      if (!message) return "Tell us what you need.";
      if (message.length > MESSAGE_MAX) return "Keep this shorter.";
      return undefined;
    default:
      return undefined;
  }
}

export function validateLeadForm(values: LeadFormValues): LeadErrors {
  const errors: LeadErrors = {};
  for (const field of FIELDS) {
    const error = validateField(field, values);
    if (error) errors[field] = error;
  }
  return errors;
}

export function firstErrorField(errors: LeadErrors): LeadField | undefined {
  return FIELDS.find((field) => errors[field]);
}

export function buildLeadPayload(values: LeadFormValues) {
  return {
    name: values.name.trim(),
    company: values.company.trim(),
    email: values.email.trim().toLowerCase(),
    country: countryByIso(values.country)?.name ?? values.country,
    phone: `+${countryByIso(values.country)?.dial ?? ""} ${values.phone.trim()}`,
    message: values.message.trim(),
    submittedAt: new Date().toISOString(),
  };
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function sanitizeLine(value: unknown, max: number) {
  return asString(value).replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function sanitizeMessage(value: unknown) {
  return asString(value).replace(CONTROL_CHARS, "").replace(/\r\n/g, "\n").trim().slice(0, MESSAGE_MAX);
}

export type ParsedLeadRequest =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; values: LeadFormValues }
  | { ok: false; errors: LeadErrors };

export function parseLeadRequest(input: unknown): ParsedLeadRequest {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: { name: "Invalid request." } };
  }

  const raw = input as Record<string, unknown>;
  if (sanitizeLine(raw.website, 200)) {
    return { ok: true, honeypot: true };
  }

  const values: LeadFormValues = {
    name: sanitizeLine(raw.name, 80),
    company: sanitizeLine(raw.company, 120),
    email: sanitizeLine(raw.email, 120).toLowerCase(),
    country: sanitizeLine(raw.country, 2).toUpperCase(),
    phone: sanitizeLine(raw.phone, 32),
    message: sanitizeMessage(raw.message),
    website: "",
  };

  const errors = validateLeadForm(values);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, honeypot: false, values };
}
