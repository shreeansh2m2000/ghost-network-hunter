import { useEffect, useMemo, useState } from "react";
import type { GeocodeAddress } from "../../domain/map/census";
import { addressKey, type LatLng } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";
import { FIXTURE_COORDS } from "../../fixtures/map/coords";
import { useCoordsStore, type CachedCoord } from "./coords-store";
import { GeocodeError, geocodeAddresses } from "./geocode-client";

export type Placement =
  | { kind: "placed"; at: LatLng }
  | { kind: "pending" }
  | { kind: "no_address" }
  | { kind: "no_match" }
  | { kind: "demo" }
  | { kind: "error" };

export const PLACEMENT_REASON: Record<Exclude<Placement["kind"], "placed">, string> = {
  pending: "Finding this address…",
  no_address: "Not on the map: the listing has no street address.",
  no_match: "Not on the map: the Census couldn't match this address.",
  demo: "Not on the map: demo mode doesn't look up real addresses.",
  error: "Not on the map yet: the map service couldn't be reached.",
};

const toAddress = (p: Provider): GeocodeAddress | null =>
  p.address && p.address.line1.trim() && p.address.city.trim() && p.address.zip.trim()
    ? { id: p.npi, line1: p.address.line1, city: p.address.city, state: p.address.state, zip: p.address.zip.slice(0, 5) }
    : null;

/**
 * Where each provider goes on the map. Fictional sample clinicians use bundled coordinates and never touch the
 * network; real ones are geocoded once through /api/geocode and cached by NPI (re-geocoded if the address changes).
 */
export function useCoordinates(providers: readonly Provider[], opts: { demo: boolean }) {
  const cache = useCoordsStore((s) => s.coords);
  const put = useCoordsStore((s) => s.put);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const need = useMemo(() => {
    const out: { address: GeocodeAddress; key: string }[] = [];
    for (const p of providers) {
      if (FIXTURE_COORDS[p.npi] || opts.demo) continue;
      const address = toAddress(p);
      if (!address) continue;
      const key = addressKey(address);
      if (cache[p.npi]?.key !== key) out.push({ address, key });
    }
    return out;
  }, [providers, cache, opts.demo]);

  const needKey = need.map((n) => `${n.address.id}:${n.key}`).join(",");

  useEffect(() => {
    if (need.length === 0) return;
    const ctrl = new AbortController();
    geocodeAddresses(
      need.map((n) => n.address),
      ctrl.signal,
    )
      .then((results) => {
        const byId = new Map(results.map((r) => [r.id, r]));
        const batch: Record<string, CachedCoord> = {};
        for (const n of need) {
          const r = byId.get(n.address.id);
          batch[n.address.id] = r?.matched && r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng, key: n.key } : { lat: null, lng: null, key: n.key };
        }
        put(batch);
        setFailed(null);
      })
      .catch((e: unknown) => {
        if ((e as Error).name === "AbortError") return;
        setFailed({ key: needKey, message: e instanceof GeocodeError ? e.message : "Couldn't place these addresses." });
      });
    return () => ctrl.abort();
    // `need` is fully described by needKey; re-run only when that changes or on retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needKey, attempt]);

  const placements = useMemo(() => {
    const out: Record<string, Placement> = {};
    const failedNow = failed !== null && failed.key === needKey;
    for (const p of providers) {
      const fx = FIXTURE_COORDS[p.npi];
      if (fx) {
        out[p.npi] = { kind: "placed", at: fx };
        continue;
      }
      const address = toAddress(p);
      if (!address) {
        out[p.npi] = { kind: "no_address" };
        continue;
      }
      const c = cache[p.npi];
      if (c && c.key === addressKey(address)) {
        out[p.npi] = c.lat !== null && c.lng !== null ? { kind: "placed", at: { lat: c.lat, lng: c.lng } } : { kind: "no_match" };
      } else if (opts.demo) {
        out[p.npi] = { kind: "demo" };
      } else {
        out[p.npi] = failedNow ? { kind: "error" } : { kind: "pending" };
      }
    }
    return out;
  }, [providers, cache, opts.demo, failed, needKey]);

  const pending = Object.values(placements).filter((p) => p.kind === "pending").length;
  return {
    placements,
    pending,
    error: failed !== null && failed.key === needKey ? failed.message : null,
    retry: () => setAttempt((n) => n + 1),
  };
}
