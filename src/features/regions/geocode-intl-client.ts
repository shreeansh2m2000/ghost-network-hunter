// Browser client for /api/geocode-intl (OpenStreetMap Nominatim, for listings outside the US).
// Every call goes through one queue: a single request in flight, and request starts at least 1.1 s apart,
// so a hunt's addresses trickle in one by one, in line with the Nominatim usage policy.
import type { LatLng } from "../../domain/map/geo";

export const CLIENT_MIN_INTERVAL_MS = 1100;

export class IntlGeocodeError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

export type IntlAddressInput = { line1: string; city: string; state: string; postal: string };

type QueueOptions = { minIntervalMs?: number; delay?: (ms: number, signal?: AbortSignal) => Promise<void> };

const abortError = () => new DOMException("Aborted", "AbortError");

const realDelay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(abortError());
      },
      { once: true },
    );
  });

let queue: Promise<unknown> = Promise.resolve();
let lastStart = Number.NEGATIVE_INFINITY;
let options: QueueOptions = {};

/** Test hook: reset the queue, and optionally swap the delay and interval. */
export function configureIntlGeocodeQueue(next: QueueOptions = {}) {
  queue = Promise.resolve();
  lastStart = Number.NEGATIVE_INFINITY;
  options = next;
}

function enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const run = async () => {
    if (signal?.aborted) throw abortError();
    const min = options.minIntervalMs ?? CLIENT_MIN_INTERVAL_MS;
    const wait = lastStart + min - Date.now();
    if (wait > 0) await (options.delay ?? realDelay)(wait, signal);
    if (signal?.aborted) throw abortError();
    lastStart = Date.now();
    return task();
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

async function post(body: unknown, signal: AbortSignal | undefined, fetchImpl: typeof fetch): Promise<LatLng | null> {
  return enqueue(async () => {
    let res: Response;
    try {
      res = await fetchImpl("/api/geocode-intl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      throw new IntlGeocodeError("Couldn't reach the map service. Check your connection.", "NETWORK");
    }
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
      throw new IntlGeocodeError(err?.message ?? "Couldn't place this address.", err?.code ?? "UNKNOWN");
    }
    const r = (data as { result?: { lat?: unknown; lng?: unknown; matched?: unknown } } | null)?.result;
    return r && r.matched === true && typeof r.lat === "number" && typeof r.lng === "number" ? { lat: r.lat, lng: r.lng } : null;
  }, signal);
}

/** Places one address in a country (ISO 3166-1 alpha-2, any case). Null when OpenStreetMap has no match. */
export function geocodeIntlAddress(countrycodes: string, address: IntlAddressInput, signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<LatLng | null> {
  return post({ countrycodes: countrycodes.toLowerCase(), address }, signal, fetchImpl);
}

/** The location of a postal code in a country, or null. */
export function geocodeIntlPostal(countrycodes: string, postal: string, signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<LatLng | null> {
  return post({ countrycodes: countrycodes.toLowerCase(), postal }, signal, fetchImpl);
}
