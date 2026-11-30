// Pure helpers for OpenStreetMap Nominatim geocoding (outside the US). No I/O, no browser APIs.
// Shared by api/geocode-intl.ts (server) and its tests. Data © OpenStreetMap contributors (ODbL).

export const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";

export type IntlAddress = { line1: string; city: string; state: string; postal: string };

export type IntlGeocodeRequest =
  | { kind: "address"; countrycodes: string; address: IntlAddress }
  | { kind: "postal"; countrycodes: string; postal: string };

export type IntlValidateResult = { ok: true; value: IntlGeocodeRequest } | { ok: false; code: "BAD_INPUT"; message: string };

const MAX_FIELD = 120;
const POSTAL_RE = /^[A-Za-z0-9 -]{2,12}$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const bad = (message: string): IntlValidateResult => ({ ok: false, code: "BAD_INPUT", message });

/** A trimmed string field, "" when absent, or null when present but not a usable string. */
function field(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") return null;
  const s = v.replace(/\s+/g, " ").trim();
  return s.length > max ? null : s;
}

function postalField(v: unknown): string | null {
  const s = field(v, 12);
  if (s === null) return null;
  if (s === "") return "";
  return POSTAL_RE.test(s) ? s : null;
}

/** Checks one geocode request body. Only one address per request: no bulk lookups. Never throws. */
export function validateIntlGeocodeBody(body: unknown): IntlValidateResult {
  try {
    if (!isObj(body)) return bad("Send a JSON object.");
    const cc = typeof body.countrycodes === "string" ? body.countrycodes.trim().toLowerCase() : "";
    if (!/^[a-z]{2}$/.test(cc)) return bad("Add a two-letter country code.");
    if ("addresses" in body || Array.isArray(body.address)) return bad("Send one address at a time.");

    if (body.address !== undefined) {
      const a = body.address;
      if (!isObj(a)) return bad("The address is in the wrong shape.");
      const line1 = field(a.line1, MAX_FIELD);
      const city = field(a.city, MAX_FIELD);
      const state = field(a.state, MAX_FIELD);
      const postal = postalField(a.postal);
      if (line1 === null || city === null || state === null) return bad("An address field is too long or not text.");
      if (postal === null) return bad("The postal code isn't valid.");
      if (!city && !postal) return bad("Add a city or a postal code.");
      return { ok: true, value: { kind: "address", countrycodes: cc, address: { line1, city, state, postal } } };
    }

    if (body.postal !== undefined) {
      const postal = postalField(body.postal);
      if (!postal) return bad("The postal code isn't valid.");
      return { ok: true, value: { kind: "postal", countrycodes: cc, postal } };
    }
    return bad("Add an address or a postal code.");
  } catch {
    return bad("The request couldn't be read.");
  }
}

function urlFor(countrycodes: string, parts: Partial<Record<"street" | "city" | "state" | "postalcode", string>>): string {
  const params = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes });
  for (const k of ["street", "city", "state", "postalcode"] as const) {
    const v = parts[k];
    if (v) params.set(k, v);
  }
  return `${NOMINATIM_SEARCH_URL}?${params.toString()}`;
}

/** Ordered structured-search attempts (at most 2): the full address, then a looser city + postal code fallback. */
export function buildNominatimUrls(req: IntlGeocodeRequest): string[] {
  if (req.kind === "postal") return [urlFor(req.countrycodes, { postalcode: req.postal })];
  const a = req.address;
  const first = urlFor(req.countrycodes, { street: a.line1, city: a.city, state: a.state, postalcode: a.postal });
  const second = a.postal ? urlFor(req.countrycodes, { city: a.city, postalcode: a.postal }) : urlFor(req.countrycodes, { city: a.city, state: a.state });
  return second === first ? [first] : [first, second];
}

const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);

/** The first usable point in a Nominatim jsonv2 search response, or null. Never throws. */
export function parseNominatim(json: unknown): { lat: number; lng: number } | null {
  try {
    if (!Array.isArray(json)) return null;
    for (const item of json) {
      if (!isObj(item)) continue;
      const lat = num(item.lat);
      const lng = num(item.lon);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
}
