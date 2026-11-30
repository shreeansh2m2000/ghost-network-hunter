// Builds a Provider from a hand-typed (or screenshot-read) entry, validated by the region's rules. Pure.
import type { Provider } from "../types";
import { ID_PREFIX, type RegionId } from "./ids";
import { divisionName } from "./divisions";
import type { RegionConfig } from "./types";

export type ManualFields = {
  name: string;
  typeId: string;
  phone: string;
  line1: string;
  city: string;
  /** Division code (state, province), or "" where the region has none. */
  division: string;
  postal: string;
};

export type ManualErrors = Partial<Record<keyof ManualFields, string>>;

export const emptyManualFields = (division = ""): ManualFields => ({ name: "", typeId: "", phone: "", line1: "", city: "", division, postal: "" });

/** A manual provider id: region prefix plus a token (normally a UUID). Never all digits, so never an NPI. */
export function manualId(region: Exclude<RegionId, "US">, token: string): string {
  const t = token.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) || "0";
  return `${ID_PREFIX[region]}-${t}`;
}

/** Best-guess provider type from a free-text specialty read off a screenshot. Falls back to the last type ("Other"). */
export function guessProviderType(cfg: RegionConfig, specialty: string): string {
  const s = specialty.toLowerCase();
  const has = (id: string) => cfg.providerTypes.some((t) => t.id === id);
  const pick = (...ids: string[]) => ids.find(has);
  const fallback = cfg.providerTypes[cfg.providerTypes.length - 1]?.id ?? "";
  if (/psychiatr/.test(s)) return pick("psychiatrist") ?? fallback;
  if (/psycholog/.test(s)) return pick("clinical_psychologist", "psychologist") ?? fallback;
  if (/hospital|clinic|cent(re|er)|nursing home/.test(s)) return pick("hospital", "clinic") ?? fallback;
  if (/social work/.test(s)) return pick("social_worker", "counsellor", "therapist", "psychotherapist") ?? fallback;
  if (/counsel|therap/.test(s)) return pick("counsellor", "therapist", "psychotherapist") ?? fallback;
  return fallback;
}

/** Checks the fields and returns a Provider, or the errors to show next to each field. Never throws. */
export function buildManualProvider(
  fields: ManualFields,
  cfg: RegionConfig,
  id: string,
): { ok: true; provider: Provider } | { ok: false; errors: ManualErrors } {
  const errors: ManualErrors = {};
  const name = fields.name.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!/\p{L}/u.test(name)) errors.name = "Add the doctor's, clinic's or hospital's name.";
  const type = cfg.providerTypes.find((t) => t.id === fields.typeId) ?? cfg.providerTypes[cfg.providerTypes.length - 1];
  const phoneRaw = fields.phone.trim();
  const phone = phoneRaw ? cfg.phone.format(phoneRaw) : null;
  if (!phoneRaw) errors.phone = "Add the phone number listed, so you can log calls to it.";
  else if (!phone) errors.phone = `That doesn't look like a valid number. ${cfg.phone.hint}`;
  const postalRaw = fields.postal.trim();
  const postal = postalRaw ? cfg.postal.normalise(postalRaw) : "";
  if (postalRaw && postal === null) errors.postal = cfg.postal.error;
  else if (!postalRaw && cfg.postal.required) errors.postal = cfg.postal.error;
  const city = fields.city.replace(/\s+/g, " ").trim().slice(0, 60);
  if (!city) errors.city = "Add the city or town.";
  const line1 = fields.line1.replace(/\s+/g, " ").trim().slice(0, 160);
  let state = "";
  if (cfg.divisions) {
    if (!cfg.divisions.list.some((d) => d.code === fields.division)) errors.division = `Choose the ${cfg.divisions.label.toLowerCase()}.`;
    else state = divisionName(cfg.divisions.list, fields.division);
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    provider: {
      npi: id,
      kind: type?.kind ?? "individual",
      name,
      credential: null,
      specialty: type?.label ?? "Other",
      address: { line1, line2: null, city, state, zip: postal ?? "" },
      phone,
      fax: null,
    },
  };
}
