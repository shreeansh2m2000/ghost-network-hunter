import { MAX_ADDRESSES, type GeocodeAddress, type GeocodeResult } from "../../domain/map/census";
import { chunk, type LatLng } from "../../domain/map/geo";

export class GeocodeError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

async function post(body: unknown, signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<GeocodeResult[]> {
  let res: Response;
  try {
    res = await fetchImpl("/api/geocode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new GeocodeError("Couldn't reach the map service. Check your connection.", "NETWORK");
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new GeocodeError(err?.message ?? "Couldn't place these addresses.", err?.code ?? "UNKNOWN");
  }
  const results = (data as { results?: unknown } | null)?.results;
  return Array.isArray(results) ? (results as GeocodeResult[]) : [];
}

/** Geocodes any number of addresses through /api/geocode, 50 per request, in parallel. */
export async function geocodeAddresses(addresses: GeocodeAddress[], signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<GeocodeResult[]> {
  const parts = await Promise.all(chunk(addresses, MAX_ADDRESSES).map((batch) => post({ addresses: batch }, signal, fetchImpl)));
  return parts.flat();
}

/** The centroid of a 5-digit ZIP code, or null if the Census doesn't know it. */
export async function geocodeZip(zip: string, signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<LatLng | null> {
  const [r] = await post({ zip }, signal, fetchImpl);
  return r && r.matched && r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng } : null;
}
