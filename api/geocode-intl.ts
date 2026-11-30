// Vercel serverless proxy for OpenStreetMap Nominatim, used for listings outside the US.
// Geocoding data © OpenStreetMap contributors, available under the ODbL (https://www.openstreetmap.org/copyright).
// Usage policy (https://operations.osmfoundation.org/policies/nominatim/): this is for interactive, one-at-a-time
// lookups, never bulk use. It sends an identifying User-Agent and makes at most one upstream request per second.
// Privacy: never logs addresses or postal codes, and nothing is cached (Cache-Control: no-store).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { buildNominatimUrls, parseNominatim, validateIntlGeocodeBody } from "../src/domain/regions/nominatim.js";

export const USER_AGENT = "GhostNetworkHunter/1.0 (+https://github.com/shreeansh2m2000/ghost-network-hunter)";
export const TIMEOUT_MS = 15_000;
export const MIN_INTERVAL_MS = 1100;

type ProxyResult = { status: number; body: unknown; headers: Record<string, string> };

export type GeocodeIntlOptions = {
  minIntervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

const json = (status: number, body: unknown): ProxyResult => ({
  status,
  body,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

const error = (status: number, code: string, message: string) => json(status, { error: { code, message } });

class UpstreamError extends Error {}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Module-level queue: every upstream call in this instance waits its turn, and starts >= minInterval after the last.
let queue: Promise<unknown> = Promise.resolve();
let lastStart = Number.NEGATIVE_INFINITY;

function throttled<T>(task: () => Promise<T>, opts: GeocodeIntlOptions): Promise<T> {
  const min = opts.minIntervalMs ?? MIN_INTERVAL_MS;
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? realSleep;
  const run = async () => {
    const wait = lastStart + min - now();
    if (wait > 0) await sleep(wait);
    lastStart = now();
    return task();
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

/** Test hook: forget the last request time. */
export function resetThrottle() {
  queue = Promise.resolve();
  lastStart = Number.NEGATIVE_INFINITY;
}

/** The proxy logic, separated from Vercel's req/res so it can be tested with a fake fetch. */
export async function geocodeIntl(body: unknown, fetchImpl: typeof fetch = fetch, opts: GeocodeIntlOptions = {}): Promise<ProxyResult> {
  const req = validateIntlGeocodeBody(body);
  if (!req.ok) return error(400, req.code, req.message);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    for (const url of buildNominatimUrls(req.value)) {
      const data = await throttled(async () => {
        if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
        const res = await fetchImpl(url, {
          signal: controller.signal,
          headers: { "User-Agent": USER_AGENT, "Accept-Language": "en", Accept: "application/json" },
        });
        if (!res.ok) throw new UpstreamError();
        return (await res.json().catch(() => null)) as unknown;
      }, opts);
      const point = parseNominatim(data);
      if (point) return json(200, { result: { lat: point.lat, lng: point.lng, matched: true } });
    }
    return json(200, { result: { lat: null, lng: null, matched: false } });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") {
      return error(504, "UPSTREAM_TIMEOUT", "The map service took too long to answer. Try again.");
    }
    return error(502, "UPSTREAM_ERROR", "Couldn't reach the OpenStreetMap geocoder.");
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
  const out = await geocodeIntl(body);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status).send(JSON.stringify(out.body));
}
