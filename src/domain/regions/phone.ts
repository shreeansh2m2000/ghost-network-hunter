// Phone validators and formatters, one per region. Pure. Each returns the formatted number, or null if the input
// isn't a valid number for that region. Every formatter is idempotent: formatting its own output gives it back.

const digitsOf = (input: string): string => input.replace(/\D/g, "");

const clean = (input: unknown): string => (typeof input === "string" || typeof input === "number" ? String(input).trim().slice(0, 40) : "");

/** North American (NANP) number as (XXX) XXX-XXXX. Area code and exchange can't start with 0 or 1. */
function formatNanp(input: unknown): string | null {
  let d = digitsOf(clean(input));
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** US: (XXX) XXX-XXXX. */
export const formatPhoneUS = (input: unknown): string | null => formatNanp(input);

/** Canada: (XXX) XXX-XXXX, the same North American numbering plan. */
export const formatPhoneCA = (input: unknown): string | null => formatNanp(input);

/**
 * India: +91 XXXXX XXXXX. Accepts a 10-digit national number (mobile or landline with its area code, which never
 * starts with 0), optionally written with +91, 91 or a leading trunk 0.
 */
export function formatPhoneIN(input: unknown): string | null {
  const raw = clean(input);
  let d = digitsOf(raw);
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 13 && d.startsWith("910")) d = d.slice(3);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  else if (d.length === 14 && d.startsWith("0091")) d = d.slice(4);
  if (!/^[1-9]\d{9}$/.test(d)) return null;
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
}

/** Singapore: +65 XXXX XXXX. Eight digits starting with 3, 6, 8 or 9. */
export function formatPhoneSG(input: unknown): string | null {
  let d = digitsOf(clean(input));
  if (d.length === 10 && d.startsWith("65")) d = d.slice(2);
  else if (d.length === 12 && d.startsWith("0065")) d = d.slice(4);
  if (!/^[3689]\d{7}$/.test(d)) return null;
  return `+65 ${d.slice(0, 4)} ${d.slice(4)}`;
}

/**
 * Any country, E.164-ish: a leading + (or 00), then 8 to 15 digits, the first not 0. Keeps the user's grouping,
 * with brackets, dots and dashes turned into single spaces: "+49 (30) 123-4567" -> "+49 30 123 4567".
 */
export function formatPhoneIntl(input: unknown): string | null {
  let s = clean(input);
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  if (!s.startsWith("+")) return null;
  const body = s.slice(1);
  if (/[^\d\s().-]/.test(body)) return null;
  const d = digitsOf(body);
  if (d.length < 8 || d.length > 15 || d.startsWith("0")) return null;
  const grouped = body.replace(/[().-]/g, " ").trim().replace(/\s+/g, " ");
  return `+${grouped}`;
}
