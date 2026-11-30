import { useEffect, useMemo, useState } from "react";
import { addressKey } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";
import { INTL_FIXTURE_COORDS } from "../../fixtures/regions";
import { useCoordsStore } from "../map/coords-store";
import type { Placement } from "../map/useCoordinates";
import { IntlGeocodeError, geocodeIntlAddress } from "./geocode-intl-client";

export const INTL_PLACEMENT_REASON: Record<Exclude<Placement["kind"], "placed">, string> = {
  pending: "Finding this address…",
  no_address: "Not on the map: the listing has no city or postal code.",
  no_match: "Not on the map: OpenStreetMap couldn't find this address.",
  demo: "Not on the map: demo mode doesn't look up real addresses.",
  error: "Not on the map yet: the map service couldn't be reached.",
};

type Addr = { line1: string; city: string; state: string; postal: string };

const toAddress = (p: Provider): Addr | null =>
  p.address && (p.address.city.trim() || p.address.zip.trim())
    ? { line1: p.address.line1, city: p.address.city, state: p.address.state, postal: p.address.zip }
    : null;

const keyOf = (cc: string, a: Addr) => addressKey({ line1: a.line1, city: a.city, state: `${cc}|${a.state}`, zip: a.postal });

/**
 * Where each provider goes on the map, outside the US. Fictional samples use bundled points. Real ones are looked
 * up one at a time through /api/geocode-intl (OpenStreetMap Nominatim, at most one request a second), and cached by
 * provider id on this device, so each address is looked up once.
 */
export function useIntlCoordinates(providers: readonly Provider[], opts: { demo: boolean; countrycodes: string }) {
  const cache = useCoordsStore((s) => s.coords);
  const put = useCoordsStore((s) => s.put);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cc = opts.countrycodes;

  const need = useMemo(() => {
    const out: { id: string; address: Addr; key: string }[] = [];
    if (opts.demo || !/^[a-z]{2}$/.test(cc)) return out;
    for (const p of providers) {
      if (INTL_FIXTURE_COORDS[p.npi]) continue;
      const address = toAddress(p);
      if (!address) continue;
      const key = keyOf(cc, address);
      if (cache[p.npi]?.key !== key) out.push({ id: p.npi, address, key });
    }
    return out;
  }, [providers, cache, opts.demo, cc]);

  const needKey = need.map((n) => `${n.id}:${n.key}`).join(",");

  useEffect(() => {
    if (need.length === 0) return;
    const ctrl = new AbortController();
    // One address at a time; the client queue spaces requests out. Each result is cached as soon as it lands.
    (async () => {
      for (const n of need) {
        try {
          const at = await geocodeIntlAddress(cc, n.address, ctrl.signal);
          if (ctrl.signal.aborted) return;
          put({ [n.id]: at ? { lat: at.lat, lng: at.lng, key: n.key } : { lat: null, lng: null, key: n.key } });
        } catch (e) {
          if ((e as Error).name === "AbortError" || ctrl.signal.aborted) return;
          setFailed({ key: needKey, message: e instanceof IntlGeocodeError ? e.message : "Couldn't place these addresses." });
          return;
        }
      }
      setFailed(null);
    })();
    return () => ctrl.abort();
    // `need` is fully described by needKey; re-run only when that changes or on retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needKey, attempt]);

  const placements = useMemo(() => {
    const out: Record<string, Placement> = {};
    const failedNow = failed !== null && failed.key === needKey;
    for (const p of providers) {
      const fx = INTL_FIXTURE_COORDS[p.npi];
      if (fx) {
        out[p.npi] = { kind: "placed", at: fx };
        continue;
      }
      const address = toAddress(p);
      if (!address || !/^[a-z]{2}$/.test(cc)) {
        out[p.npi] = { kind: "no_address" };
        continue;
      }
      const c = cache[p.npi];
      if (c && c.key === keyOf(cc, address)) {
        out[p.npi] = c.lat !== null && c.lng !== null ? { kind: "placed", at: { lat: c.lat, lng: c.lng } } : { kind: "no_match" };
      } else if (opts.demo) {
        out[p.npi] = { kind: "demo" };
      } else {
        out[p.npi] = failedNow ? { kind: "error" } : { kind: "pending" };
      }
    }
    return out;
  }, [providers, cache, opts.demo, failed, needKey, cc]);

  const pending = Object.values(placements).filter((p) => p.kind === "pending").length;
  return {
    placements,
    pending,
    error: failed !== null && failed.key === needKey ? failed.message : null,
    retry: () => setAttempt((n) => n + 1),
  };
}
