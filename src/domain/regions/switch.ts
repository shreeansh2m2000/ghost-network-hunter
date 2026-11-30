// Pure region switching: park the current hunt in a stash under its region, and bring back the target region's
// hunt (or a fresh, empty one). Nothing is ever deleted or merged, so switching A -> B -> A restores A exactly.
import { emptyHunt } from "../hunt-io";
import type { HuntState } from "../types";
import type { RegionId } from "./ids";

export type Stashed = HuntState & { isSample: boolean };

/** "US", "IN", "CA", "SG", or "OTHER:DE" (each country under Other has its own hunt). */
export const stashKey = (region: RegionId, country?: string): string => (region === "OTHER" ? `OTHER:${country ?? ""}` : region);

export const regionOf = (s: Pick<HuntState, "region">): RegionId => s.region ?? "US";

/** Only the hunt fields, with absent optional fields left out (a US hunt carries no region fields at all). */
export function huntOnly(s: HuntState & { isSample?: boolean }): Stashed {
  const out: Stashed = {
    version: 1,
    planName: s.planName,
    planType: s.planType,
    stateCode: s.stateCode,
    entries: s.entries,
    order: s.order,
    isSample: s.isSample ?? false,
  };
  if (s.region !== undefined && s.region !== "US") out.region = s.region;
  if (s.country !== undefined) out.country = s.country;
  if (s.intlPlanType !== undefined) out.intlPlanType = s.intlPlanType;
  if (s.tpaName !== undefined) out.tpaName = s.tpaName;
  return out;
}

/** A fresh hunt for a region. The US one is exactly emptyHunt(), so US mode is unchanged. */
export function freshHunt(region: RegionId, country?: string): Stashed {
  if (region === "US") return { ...emptyHunt(), isSample: false };
  return { ...emptyHunt(), region, ...(region === "OTHER" ? { country: country ?? "" } : {}), intlPlanType: "unknown", tpaName: "", isSample: false };
}

export const isSameSlot = (s: Pick<HuntState, "region" | "country">, region: RegionId, country?: string) =>
  stashKey(regionOf(s), s.country) === stashKey(region, country);

/**
 * Plans a switch. Returns the new stash and the hunt to show. If the target is the current slot, nothing changes.
 * The current hunt is always stashed, even when empty, so its plan details come back too.
 */
export function planSwitch(
  current: HuntState & { isSample?: boolean },
  stash: Readonly<Record<string, Stashed>>,
  region: RegionId,
  country?: string,
): { stash: Record<string, Stashed>; next: Stashed } {
  if (isSameSlot(current, region, country)) return { stash: { ...stash }, next: huntOnly(current) };
  const curKey = stashKey(regionOf(current), current.country);
  const nextKey = stashKey(region, country);
  const out: Record<string, Stashed> = { ...stash };
  out[curKey] = huntOnly(current);
  const next = out[nextKey] ?? freshHunt(region, country);
  delete out[nextKey];
  return { stash: out, next };
}
