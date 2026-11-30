// Pure and dependency-free, so the browser and the Vercel function (api/geocode.ts) can share it.
// Talks the US Census batch geocoder's CSV dialect: `id,street,city,state,zip` in, and
// `"id","input","Match","Exact","matched address","lng,lat",…` out.

export type GeocodeAddress = { id: string; line1: string; city: string; state: string; zip: string };
export type GeocodeResult = { id: string; lat: number | null; lng: number | null; matched: boolean };

export const MAX_ADDRESSES = 50;
export const ZIP_RESULT_ID = "zip";

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const STATE_RE = /^[A-Za-z]{2}$/;
const ZIP_RE = /^\d{5}(?:-?\d{4})?$/;
const ZIP5_RE = /^\d{5}$/;
const LIMITS = { line1: 120, city: 60 } as const;

/** Replaces control characters (including line breaks) with spaces and collapses runs of whitespace. */
export function cleanText(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

/** One CSV field, always quoted, with embedded quotes doubled. Line breaks are not allowed in a field. */
export function csvField(s: string): string {
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildCsvLine(fields: readonly string[]): string {
  return fields.map(csvField).join(",");
}

/** Parses one CSV line (RFC 4180 quoting). Total: never throws, for any input. */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let i = 0;
  let quoted = false;
  let fieldStart = true;
  while (i < line.length) {
    const c = line[i]!;
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cur += c;
      i++;
      continue;
    }
    if (c === '"' && fieldStart) {
      quoted = true;
      fieldStart = false;
      i++;
      continue;
    }
    if (c === ",") {
      out.push(cur);
      cur = "";
      fieldStart = true;
      i++;
      continue;
    }
    cur += c;
    fieldStart = false;
    i++;
  }
  out.push(cur);
  return out;
}

/** The `addressFile` body for the batch geocoder: one quoted `id,street,city,state,zip` row per address. */
export function buildCensusCsv(addresses: readonly GeocodeAddress[]): string {
  return addresses
    .map((a) => buildCsvLine([a.id, cleanText(a.line1), cleanText(a.city), cleanText(a.state), cleanText(a.zip)]))
    .join("\n");
}

const inRange = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Parses the batch geocoder's CSV answer. Total: any input gives an array, never an exception. */
export function parseCensusCsv(text: unknown): GeocodeResult[] {
  if (typeof text !== "string") return [];
  const results: GeocodeResult[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const f = parseCsvLine(line);
    const id = (f[0] ?? "").trim();
    if (!id) continue;
    if ((f[2] ?? "").trim() === "Match") {
      const [lngS, latS] = (f[5] ?? "").split(",");
      const lng = Number(lngS);
      const lat = Number(latS);
      if (lngS !== undefined && latS !== undefined && lngS.trim() !== "" && latS.trim() !== "" && inRange(lat, lng)) {
        results.push({ id, lat, lng, matched: true });
        continue;
      }
    }
    results.push({ id, lat: null, lng: null, matched: false });
  }
  return results;
}

/** Reads a TIGERweb ZCTA query answer (`features[0].attributes.INTPTLAT/INTPTLON`). Total. */
export function parseZctaJson(body: unknown, id: string = ZIP_RESULT_ID): GeocodeResult {
  const miss: GeocodeResult = { id, lat: null, lng: null, matched: false };
  try {
    const features = (body as { features?: unknown } | null)?.features;
    if (!Array.isArray(features) || features.length === 0) return miss;
    const attrs = (features[0] as { attributes?: Record<string, unknown> } | null)?.attributes;
    if (!attrs || typeof attrs !== "object") return miss;
    const lat = Number(attrs.INTPTLAT ?? attrs.CENTLAT);
    const lng = Number(attrs.INTPTLON ?? attrs.CENTLON);
    return inRange(lat, lng) ? { id, lat, lng, matched: true } : miss;
  } catch {
    return miss;
  }
}

/** Exactly one result per requested id, in request order; anything the Census did not answer is unmatched. */
export function resultsForIds(ids: readonly string[], results: readonly GeocodeResult[]): GeocodeResult[] {
  const byId = new Map(results.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id) ?? { id, lat: null, lng: null, matched: false });
}

export type GeocodeRequest =
  | { ok: true; kind: "addresses"; addresses: GeocodeAddress[] }
  | { ok: true; kind: "zip"; zip: string }
  | { ok: false; code: "BAD_INPUT"; message: string };

const bad = (message: string): GeocodeRequest => ({ ok: false, code: "BAD_INPUT", message });

function field(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = cleanText(v);
  return s.length >= 1 && s.length <= max ? s : null;
}

/** Validates a POST /api/geocode body. Total: never throws. */
export function validateGeocodeBody(body: unknown): GeocodeRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad("Send a JSON object.");
  const b = body as { addresses?: unknown; zip?: unknown };

  if (b.zip !== undefined) {
    if (b.addresses !== undefined) return bad("Send either addresses or a zip, not both.");
    const zip = typeof b.zip === "string" ? b.zip.trim() : "";
    return ZIP5_RE.test(zip) ? { ok: true, kind: "zip", zip } : bad("A ZIP code has 5 digits.");
  }

  if (!Array.isArray(b.addresses) || b.addresses.length === 0) return bad("Send between 1 and 50 addresses.");
  if (b.addresses.length > MAX_ADDRESSES) return bad(`Send at most ${MAX_ADDRESSES} addresses at a time.`);

  const seen = new Set<string>();
  const out: GeocodeAddress[] = [];
  for (const raw of b.addresses as unknown[]) {
    if (!raw || typeof raw !== "object") return bad("Each address must be an object.");
    const a = raw as Record<string, unknown>;
    const id = typeof a.id === "string" ? a.id : "";
    if (!ID_RE.test(id) || seen.has(id)) return bad("Each address needs a unique id (letters, digits, _ or -).");
    seen.add(id);
    const line1 = field(a.line1, LIMITS.line1);
    const city = field(a.city, LIMITS.city);
    const state = typeof a.state === "string" ? a.state.trim().toUpperCase() : "";
    const zip = typeof a.zip === "string" ? a.zip.trim() : "";
    if (!line1 || !city || !STATE_RE.test(state) || !ZIP_RE.test(zip)) return bad("Each address needs a street, city, 2-letter state and ZIP.");
    out.push({ id, line1, city, state, zip });
  }
  return { ok: true, kind: "addresses", addresses: out };
}
