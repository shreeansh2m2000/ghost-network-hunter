// Region preferences, persisted on this device only (key gnh.region.v1). The active region itself lives on the
// hunt (HuntState.region), so it travels with exports. This store keeps the other regions' hunts while you're away
// from them, so switching never loses or mixes data, plus the "don't suggest again" flag.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { HuntState } from "../../domain/types";

export type StashedHunt = HuntState & { isSample: boolean };

type RegionPrefs = {
  /** Hunts of the regions you're not in, keyed "US", "IN", "CA", "SG" or "OTHER:<country>". */
  stash: Record<string, StashedHunt>;
  suggestionDismissed: boolean;
  /** The last country picked for "Other country". */
  lastCountry: string;
  put: (key: string, hunt: StashedHunt) => void;
  take: (key: string) => StashedHunt | undefined;
  dismissSuggestion: () => void;
  setLastCountry: (cc: string) => void;
  clearStash: () => void;
};

export const useRegionStore = create<RegionPrefs>()(
  persist(
    (set, get) => ({
      stash: {},
      suggestionDismissed: false,
      lastCountry: "",
      put: (key, hunt) => set((s) => ({ stash: { ...s.stash, [key]: hunt } })),
      take: (key) => {
        const h = get().stash[key];
        if (h) {
          const { [key]: _gone, ...rest } = get().stash;
          set({ stash: rest });
        }
        return h;
      },
      dismissSuggestion: () => set({ suggestionDismissed: true }),
      setLastCountry: (lastCountry) => set({ lastCountry }),
      clearStash: () => set({ stash: {} }),
    }),
    {
      name: "gnh.region.v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ stash: s.stash, suggestionDismissed: s.suggestionDismissed, lastCountry: s.lastCountry }),
    },
  ),
);
