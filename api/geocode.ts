// Vercel serverless proxy for the US Census geocoder. It sends no CORS headers.
// Privacy: never logs addresses or ZIP codes, and nothing is cached (Cache-Control: no-store).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  ZIP_RESULT_ID,
  buildCensusCsv,
  parseCensusCsv,
  parseZctaJson,
  resultsForIds,
  validateGeocodeBody,
  type GeocodeResult,
} from "../src/domain/map/census.js";

export const BATCH_URL = "https://geocoding.geo.census.gov/geocoder/locations/addressbatch";
export const ZCTA_URL = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1/query";
export const BENCHMARK = "Public_AR_Current";
export const TIMEOUT_MS = 15_000;

type ProxyResult = { status: number; body: unknown; headers: Record<string, string> };

const json = (status: number, body: unknown): ProxyResult => ({
  status,
  body,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

const error = (status: number, code: string, message: string) => json(status, { error: { code, message } });

class UpstreamError extends Error {}

/** The proxy logic, separated from Vercel's req/res so it can be tested with a fake fetch. */
export async function geocode(body: unknown, fetchImpl: typeof fetch = fetch): Promise<ProxyResult> {
  const req = validateGeocodeBody(body);
  if (!req.ok) return error(400, req.code, req.message);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let results: GeocodeResult[];
    if (req.kind === "addresses") {
      const form = new FormData();
      form.append("addressFile", new Blob([buildCensusCsv(req.addresses)], { type: "text/csv" }), "addresses.csv");
      form.append("benchmark", BENCHMARK);
      const res = await fetchImpl(BATCH_URL, { method: "POST", body: form, signal: controller.signal });
      if (!res.ok) throw new UpstreamError();
      const text = await res.text();
      results = resultsForIds(
        req.addresses.map((a) => a.id),
        parseCensusCsv(text),
      );
    } else {
      const params = new URLSearchParams({
        where: `ZCTA5='${req.zip}'`, // the ZIP is validated as exactly 5 digits
        outFields: "ZCTA5,INTPTLAT,INTPTLON",
        returnGeometry: "false",
        f: "json",
      });
      const res = await fetchImpl(`${ZCTA_URL}?${params}`, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new UpstreamError();
      const data: unknown = await res.json().catch(() => null);
      results = [parseZctaJson(data, ZIP_RESULT_ID)];
    }
    return json(200, { results });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") {
      return error(504, "UPSTREAM_TIMEOUT", "The Census geocoder took too long to answer. Try again.");
    }
    return error(502, "UPSTREAM_ERROR", "Couldn't reach the Census geocoder.");
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).setHeader("Allow", "POST").json({ error: { code: "METHOD", message: "Use POST." } });
    return;
  }
  let body: unknown = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  const out = await geocode(body);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status).send(JSON.stringify(out.body));
}
