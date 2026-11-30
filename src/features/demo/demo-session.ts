// One demo state for the whole app. Entering demo parks the real hunt (with its plan fields, the demo-mode flag and
// the other regions' stashed hunts) in a separate persisted slot, gnh.realHuntStash.v1, and shows the region's
// fictional sample with demo mode on. Exit demo puts everything back exactly. Real data is never overwritten or mixed.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { beginDemo, endDemo, type RealSnapshot } from "../../domain/regions/demo";
import { isCountryCode } from "../../domain/regions/countries";
import { isRegionId, type RegionId } from "../../domain/regions/ids";
import { regionOf, type Stashed } from "../../domain/regions/switch";
import { buildSampleHunt } from "../../lib/sample";
import { NO_REGION, useStore } from "../../lib/store";
import { huntFields } from "../regions/region";
import { useRegionStore } from "../regions/region-store";
import { buildRegionSampleHunt } from "../regions/sample";

type DemoSession = {
  active: boolean;
  saved: RealSnapshot | null;
};

export const useDemoSession = create<DemoSession>()(
  persist((): DemoSession => ({ active: false, saved: null }), {
    name: "gnh.realHuntStash.v1",
    version: 1,
    storage: createJSONStorage(() => localStorage),
  }),
);

export const useDemoActive = (): boolean => useDemoSession((s) => s.active);

/** The fictional sample for a region. The US uses the original sample hunt; Other uses the Germany sample. */
function sampleFor(region: RegionId): Stashed {
  const now = new Date();
  const hunt = region === "US" ? buildSampleHunt(now) : buildRegionSampleHunt(region, now);
  return { ...(hunt ?? buildSampleHunt(now)), isSample: true };
}

/**
 * Enters demo for a region (default: the current one). If a demo is already running, it only swaps the sample, and
 * the saved real data stays as it is.
 */
export function enterDemo(region?: RegionId) {
  const s = useStore.getState();
  const target = region ?? regionOf(s);
  const session = useDemoSession.getState();
  const real: RealSnapshot = { hunt: huntFields(s), demo: s.demo, regionStash: useRegionStore.getState().stash };
  const { saved, show } = beginDemo(real, sampleFor(target));
  if (!session.active || !session.saved) useDemoSession.setState({ active: true, saved });
  useStore.setState({ ...NO_REGION, ...show, demo: true, onboarded: true });
}

/** Leaves demo and restores the real hunt, its plan, demo-mode flag and region stash exactly as they were. */
export function exitDemo() {
  const { active, saved } = useDemoSession.getState();
  if (!active || !saved) return;
  const real = endDemo(saved);
  // Mark the session closed first, so the demo-flag watcher below doesn't run again.
  useDemoSession.setState({ active: false, saved: null });
  useRegionStore.setState({ stash: real.regionStash });
  useStore.setState({ ...NO_REGION, ...real.hunt, demo: real.demo });
}

/** Ends the session without restoring (used by "Delete all data", which deletes the real data too). */
export function discardDemo() {
  useDemoSession.setState({ active: false, saved: null });
}

/** Turning a Demo mode checkbox off during a demo session means "exit demo", so there is one demo state. */
useStore.subscribe((s, prev) => {
  if (prev.demo && !s.demo && useDemoSession.getState().active) exitDemo();
});

/** Handles `#/<route>?demo=1[&region=IN|CA|SG|US|OTHER][&country=DE]`. Unknown params are ignored; never exits. */
export function applyDemoLink(link: { demo: boolean; region: string | null; country: string | null }) {
  if (!link.demo) return false;
  const region = link.region && isRegionId(link.region) ? link.region : undefined;
  enterDemo(region);
  // Other country: the sample is set in Germany; a valid country param is kept as the preferred country.
  if (region === "OTHER" && link.country && isCountryCode(link.country)) useRegionStore.getState().setLastCountry(link.country);
  return true;
}
