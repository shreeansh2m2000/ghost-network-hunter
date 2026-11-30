// Pure geometry helpers for the haunted map. No I/O.

export type LatLng = { lat: number; lng: number };

export const EARTH_RADIUS_KM = 6371.0088;
const RAD = Math.PI / 180;

/** Great-circle distance in kilometres (haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  // Clamp: rounding can push s a hair outside [0, 1].
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, Math.max(0, s))));
}

export const kmToMiles = (km: number) => km * 0.621371;

export type WithDistance<T> = { item: T; km: number | null };

/**
 * Sorts by distance from `origin`, nearest first. Items without coordinates go last, in their original order.
 * Ties keep the original order (stable).
 */
export function sortByDistance<T>(items: readonly T[], origin: LatLng, at: (item: T) => LatLng | null): WithDistance<T>[] {
  return items
    .map((item, i) => {
      const p = at(item);
      return { item, km: p ? haversineKm(origin, p) : null, i };
    })
    .sort((a, b) => {
      if (a.km === null && b.km === null) return a.i - b.i;
      if (a.km === null) return 1;
      if (b.km === null) return -1;
      return a.km - b.km || a.i - b.i;
    })
    .map(({ item, km }) => ({ item, km }));
}

/** Splits a list into chunks of at most `size` (size is clamped to at least 1). */
export function chunk<T>(xs: readonly T[], size: number): T[][] {
  const n = Math.max(1, Math.floor(size) || 1);
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

/**
 * A short, stable fingerprint of an address, so cached coordinates are dropped when the address changes.
 * The cache stores this hash, never the address itself.
 */
export function addressKey(a: { line1: string; city: string; state: string; zip: string }): string {
  const s = [a.line1, a.city, a.state, a.zip].map((x) => x.trim().toLowerCase().replace(/\s+/g, " ")).join("|");
  let h = 0x811c9dc5; // FNV-1a, 32-bit
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
