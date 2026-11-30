// Pure, dependency-free so it can be shared by the browser and the Vercel function.

export const ALLOWED_PARAMS = [
  "taxonomy_description",
  "city",
  "state",
  "postal_code",
  "first_name",
  "last_name",
  "limit",
  "skip",
  "enumeration_type",
] as const;

export const US_STATES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
  "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM",
  "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
  "WV", "WI", "WY", "AS", "GU", "MP", "PR", "VI",
]);

export type SanitiseResult =
  | { ok: true; params: Record<string, string> }
  | { ok: false; code: "BAD_STATE" | "NO_CRITERIA" | "BAD_INPUT"; message: string };

const CRITERIA = ["taxonomy_description", "city", "state", "postal_code", "first_name", "last_name"];

function firstString(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (Array.isArray(v)) return firstString(v[0]);
  return undefined;
}

export function sanitiseParams(input: Record<string, unknown>): SanitiseResult {
  const params: Record<string, string> = { version: "2.1" };

  for (const key of ALLOWED_PARAMS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const raw = firstString(input[key]);
    if (raw === undefined) continue;
    const value = raw.trim().slice(0, 100);
    if (value === "") continue;
    params[key] = value;
  }

  if (params.state !== undefined) {
    const st = params.state.toUpperCase();
    if (!US_STATES.has(st)) {
      return { ok: false, code: "BAD_STATE", message: "Choose a valid two-letter US state." };
    }
    params.state = st;
  }

  if (params.postal_code !== undefined && !/^\d{5}(\d{4})?$/.test(params.postal_code.replace("-", ""))) {
    return { ok: false, code: "BAD_INPUT", message: "ZIP code must be 5 or 9 digits." };
  }
  if (params.postal_code !== undefined) params.postal_code = params.postal_code.replace("-", "");

  const n = Number.parseInt(params.limit ?? "", 10);
  params.limit = String(Number.isFinite(n) ? Math.min(50, Math.max(1, n)) : 20);

  const s = Number.parseInt(params.skip ?? "", 10);
  if (params.skip !== undefined) params.skip = String(Number.isFinite(s) ? Math.min(1000, Math.max(0, s)) : 0);

  if (!CRITERIA.some((k) => params[k] !== undefined)) {
    return { ok: false, code: "NO_CRITERIA", message: "Add at least one search detail, like a city or ZIP code." };
  }

  if (params.enumeration_type !== undefined && !["NPI-1", "NPI-2"].includes(params.enumeration_type)) {
    delete params.enumeration_type;
  }

  return { ok: true, params };
}
