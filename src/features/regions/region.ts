// Region hooks and actions for the UI. The active region is the hunt's region (missing = US).
import { countryName } from "../../domain/regions/countries";
import { getRegion, type RegionConfig } from "../../domain/regions";
import type { RegionId } from "../../domain/regions/ids";
import { NO_REGION, useStore } from "../../lib/store";
import { planSwitch, type Stashed } from "../../domain/regions/switch";
import { useRegionStore } from "./region-store";

export const useRegionId = (): RegionId => useStore((s) => s.region ?? "US");

export const useRegion = (): RegionConfig => getRegion(useRegionId());

/** ISO country code for geocoding: the region's own, or the chosen one for Other ("" until picked). */
export const useCountryCode = (): string => {
  const region = useRegion();
  const chosen = useStore((s) => s.country ?? "");
  return region.countryCode ?? chosen.toLowerCase();
};

/** "India", or for Other the chosen country's name ("Germany"), or "your country". */
export function usePlaceName(): string {
  const region = useRegion();
  const chosen = useStore((s) => s.country ?? "");
  if (region.id !== "OTHER") return region.label;
  return chosen ? countryName(chosen) : "your country";
}

export const huntFields = (s: ReturnType<typeof useStore.getState>): Stashed => ({
  version: s.version,
  planName: s.planName,
  planType: s.planType,
  stateCode: s.stateCode,
  entries: s.entries,
  order: s.order,
  region: s.region,
  country: s.country,
  intlPlanType: s.intlPlanType,
  tpaName: s.tpaName,
  isSample: s.isSample,
});

/** Switches region. The current hunt is kept in the region stash and comes back when you switch back. */
export function switchRegion(region: RegionId, country?: string) {
  const s = useStore.getState();
  const prefs = useRegionStore.getState();
  if (region === "OTHER" && country) prefs.setLastCountry(country);
  const { stash, next } = planSwitch(huntFields(s), prefs.stash, region, region === "OTHER" ? (country ?? prefs.lastCountry) : undefined);
  useRegionStore.setState({ stash });
  useStore.setState({ ...NO_REGION, ...next });
}

/** How many listings each stashed hunt has, for the switch warning. */
export const stashedCount = (key: string): number => useRegionStore.getState().stash[key]?.order.length ?? 0;
