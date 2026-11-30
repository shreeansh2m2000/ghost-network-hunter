import { useId, useState } from "react";
import { REGION_LIST, getRegion } from "../../domain/regions";
import { countryName } from "../../domain/regions/countries";
import type { RegionId } from "../../domain/regions/ids";
import { stashKey } from "../../domain/regions/switch";
import { useStore } from "../../lib/store";
import { useRegionStore } from "./region-store";
import { switchRegion, useRegionId } from "./region";
import { enterDemo, useDemoActive } from "../demo/demo-session";

/**
 * "Region: 🇺🇸 United States / 🇮🇳 India / …" in the footer. Switching keeps the current hunt on this device and
 * brings it back when you switch back; it warns first when the current hunt has listings.
 */
export function RegionSelect() {
  const current = useRegionId();
  const count = useStore((s) => s.order.length);
  const country = useStore((s) => s.country ?? "");
  const lastCountry = useRegionStore((s) => s.lastCountry);
  const [pending, setPending] = useState<RegionId | null>(null);
  const demo = useDemoActive();
  const id = useId();

  const go = (r: RegionId) => {
    switchRegion(r, r === "OTHER" ? lastCountry || undefined : undefined);
    setPending(null);
  };

  const choose = (r: RegionId) => {
    if (r === current) return setPending(null);
    // During a demo, switching region just shows that region's sample; your real hunt stays saved.
    if (demo) return enterDemo(r);
    if (count > 0) return setPending(r);
    go(r);
  };

  const here = current === "OTHER" && country ? countryName(country) : getRegion(current).label;
  const target = pending ? getRegion(pending) : null;
  const comingBack = pending ? (useRegionStore.getState().stash[stashKey(pending, pending === "OTHER" ? lastCountry : undefined)]?.order.length ?? 0) : 0;

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="flex flex-wrap items-center gap-2">
        <span>Region:</span>
        <select
          id={id}
          className="min-h-10 rounded-sm border border-smoke/40 bg-night px-2 text-parchment"
          value={pending ?? current}
          onChange={(e) => choose(e.target.value as RegionId)}
          aria-describedby={pending ? `${id}-warning` : undefined}
        >
          {REGION_LIST.map((r) => (
            <option key={r.id} value={r.id}>
              {r.flag} {r.id === "OTHER" ? "Other country…" : r.label}
            </option>
          ))}
        </select>
      </label>
      {pending && target && (
        <div id={`${id}-warning`} role="alert" className="max-w-sm rounded-sm border border-candle/40 bg-candle/10 p-3 text-parchment">
          <p>
            Your {here} hunt has {count} listing{count === 1 ? "" : "s"}. It stays saved on this device and comes back when you switch back to {here}. Listings are never mixed
            between regions.
            {comingBack > 0 && ` Your saved ${target.label} hunt (${comingBack} listing${comingBack === 1 ? "" : "s"}) will come back.`}
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button type="button" className="min-h-10 rounded-sm bg-candle px-3 font-medium text-night" onClick={() => go(pending)}>
              Switch to {target.id === "OTHER" ? "another country" : target.label}
            </button>
            <button type="button" className="min-h-10 px-2 underline underline-offset-4 hover:text-parchment" onClick={() => setPending(null)}>
              Stay in {here}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
