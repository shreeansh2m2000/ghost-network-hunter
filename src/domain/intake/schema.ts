// Pure: the strict shapes we accept from the vision model, with forgiving coercion of harmless variations.
// Shared by api/extract.ts (server validation) and the browser (demo fixtures, review forms).
import { z } from "zod";
import { US_STATES } from "../npi/params.js";
import { PLAN_TYPES, type PlanType } from "../types.js";
import { normalisePlanType } from "./plan-type.js";

export const MAX_CLINICIANS = 60;

const STATE_NAMES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA", colorado: "CO", connecticut: "CT",
  delaware: "DE", "district of columbia": "DC", florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID", illinois: "IL",
  indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS", missouri: "MO", montana: "MT",
  nebraska: "NE", nevada: "NV", "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA",
  "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT",
  vermont: "VT", virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
  "american samoa": "AS", guam: "GU", "northern mariana islands": "MP", "puerto rico": "PR", "virgin islands": "VI",
};

/** A two-letter US state or territory code, or "" if the input isn't one. Accepts codes and full names. */
export function normaliseState(input: unknown): string {
  if (typeof input !== "string") return "";
  const s = input.trim().replace(/\.$/, "");
  const up = s.toUpperCase();
  if (US_STATES.has(up)) return up;
  return STATE_NAMES[s.toLowerCase().replace(/\s+/g, " ")] ?? "";
}

/** Formats a US phone number as (XXX) XXX-XXXX, keeping any extension. Leaves anything else trimmed as-is. */
export function tidyPhone(input: unknown): string {
  if (typeof input !== "string" && typeof input !== "number") return "";
  const raw = String(input).trim().slice(0, 40);
  const [main = "", ext] = raw.split(/\s*(?:ext\.?|x|#)\s*(?=\d)/i);
  let d = main.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length !== 10) return raw;
  const out = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  return ext ? `${out} ext. ${ext.replace(/\D/g, "")}` : out;
}

const text = (max: number) =>
  z.preprocess(
    (v) => (v === null || v === undefined ? "" : typeof v === "number" ? String(v) : v),
    z.string().transform((s) => s.replace(/\s+/g, " ").trim().slice(0, max)),
  );

const confidence = z.preprocess(
  (v) => (typeof v === "string" ? Number.parseFloat(v) : v),
  z
    .number()
    .catch(0)
    .transform((n) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n > 1 && n <= 100 ? n / 100 : n)) : 0)),
);

export const CardSchema = z.object({
  planName: text(120),
  planType: z.preprocess((v) => normalisePlanType(v), z.enum(PLAN_TYPES as [PlanType, ...PlanType[]])),
  planTypeConfidence: confidence.default(0),
  state: z.preprocess((v) => normaliseState(v), z.string()).default(""),
  memberServicesPhone: z.preprocess((v) => tidyPhone(v), z.string()).default(""),
  planAddress: text(200).default(""),
  notes: text(300).default(""),
});
export type ExtractedCard = z.infer<typeof CardSchema>;

export const ClinicianSchema = z.object({
  name: text(120).refine((s) => /\p{L}/u.test(s), "A clinician needs a name."),
  credential: text(40).default(""),
  specialty: text(120).default(""),
  phone: z.preprocess((v) => tidyPhone(v), z.string()).default(""),
  line1: text(120).default(""),
  city: text(60).default(""),
  state: z.preprocess((v) => normaliseState(v), z.string()).default(""),
  zip: z.preprocess((v) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[^\d-]/g, "").slice(0, 10) : ""), z.string()).default(""),
});
export type ExtractedClinician = z.infer<typeof ClinicianSchema>;
export type ExtractedDirectory = { clinicians: ExtractedClinician[] };

export type ValidateResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Validates a card object from the model. Requires an object with a planName and planType key. Never throws. */
export function validateCard(value: unknown): ValidateResult<ExtractedCard> {
  const obj = unwrap(value, "card");
  if (!obj || !("planName" in obj) || !("planType" in obj)) return { ok: false, error: "The reply didn't contain card details." };
  const r = CardSchema.safeParse(obj);
  return r.success ? { ok: true, value: r.data } : { ok: false, error: "The card details were in the wrong shape." };
}

/** Validates a directory object. Drops clinicians that fail validation and keeps at most 60. Never throws. */
export function validateDirectory(value: unknown): ValidateResult<ExtractedDirectory> {
  const obj = Array.isArray(value) ? { clinicians: value } : unwrap(value, "directory");
  const list = obj?.clinicians;
  if (!Array.isArray(list)) return { ok: false, error: "The reply didn't contain a list of clinicians." };
  const clinicians: ExtractedClinician[] = [];
  for (const item of list) {
    if (clinicians.length >= MAX_CLINICIANS) break;
    const r = ClinicianSchema.safeParse(item);
    if (r.success) clinicians.push(r.data);
  }
  return { ok: true, value: { clinicians } };
}

function unwrap(value: unknown, key: string): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  const inner = obj[key] ?? obj.data ?? obj.result;
  if (typeof inner === "object" && inner !== null && !Array.isArray(inner) && !("planName" in obj) && !("clinicians" in obj)) {
    return inner as Record<string, unknown>;
  }
  return obj;
}
