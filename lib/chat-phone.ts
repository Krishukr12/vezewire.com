const PHONE_CANDIDATE = /(?:\+|00)?\d[\d\s().-]{6,20}\d/g;

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function looksLikePhone(raw: string) {
  const digits = digitsOnly(raw);
  if (digits.length < 8 || digits.length > 15) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  if (/^(19|20)\d{2}$/.test(digits)) return false;
  if (digits.length === 10 && !/^[6-9]/.test(digits) && !raw.trim().startsWith("+") && !raw.trim().startsWith("00")) {
    // Allow other 10-digit national numbers, but reject obvious quantities like 1000000000.
    if (/^[01]/.test(digits)) return false;
  }
  return true;
}

export function extractPhoneNumbers(text: string) {
  const matches = text.match(PHONE_CANDIDATE) ?? [];
  const found: string[] = [];

  for (const match of matches) {
    if (!looksLikePhone(match)) continue;
    const digits = digitsOnly(match);
    const normalized = match.trim().startsWith("+") || match.trim().startsWith("00") ? `+${digits.replace(/^00/, "")}` : digits;
    if (!found.includes(normalized)) found.push(normalized);
  }

  return found;
}

export function firstPhoneNumber(text: string) {
  return extractPhoneNumbers(text)[0] ?? null;
}
