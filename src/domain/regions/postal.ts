// Postal-code validators, one per region. Pure. Each returns the normalised code, or null if it isn't valid.

const clean = (input: unknown): string => (typeof input === "string" || typeof input === "number" ? String(input).trim().slice(0, 20) : "");

/** US ZIP: 12345 or 12345-6789. */
export function normaliseZipUS(input: unknown): string | null {
  const s = clean(input);
  return /^\d{5}(-\d{4})?$/.test(s) ? s : null;
}

/** India PIN: 6 digits, the first not 0. A space after the third digit is allowed ("560 001"). */
export function normalisePinIN(input: unknown): string | null {
  const s = clean(input).replace(/^(\d{3})\s(\d{3})$/, "$1$2");
  return /^[1-9]\d{5}$/.test(s) ? s : null;
}

// Canada Post: no D, F, I, O, Q or U anywhere; no W or Z in the first letter.
const CA_POSTAL = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/;

/** Canada postal code, normalised to "A1A 1A1". */
export function normalisePostalCA(input: unknown): string | null {
  const s = clean(input).toUpperCase().replace(/[\s-]/g, "");
  return CA_POSTAL.test(s) ? `${s.slice(0, 3)} ${s.slice(3)}` : null;
}

/** Singapore postal code: 6 digits. */
export function normalisePostalSG(input: unknown): string | null {
  const s = clean(input);
  return /^\d{6}$/.test(s) ? s : null;
}

/** Any other country: free text, 2 to 12 letters, digits, spaces or hyphens, starting and ending with a letter or digit. */
export function normalisePostalOther(input: unknown): string | null {
  const s = clean(input).toUpperCase().replace(/\s+/g, " ");
  return /^[A-Z0-9][A-Z0-9 -]{0,10}[A-Z0-9]$/.test(s) ? s : null;
}
