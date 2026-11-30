import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** A cached geocode. `key` is a hash of the address it was made for (never the address itself). */
export type CachedCoord = { lat: number | null; lng: number | null; key: string };

type CoordsState = {
  coords: Record<string, CachedCoord>;
  put: (batch: Record<string, CachedCoord>) => void;
  clear: () => void;
};

/** Coordinates by NPI, persisted on this device only, so each address is geocoded once. */
export const useCoordsStore = create<CoordsState>()(
  persist(
    (set) => ({
      coords: {},
      put: (batch) => set((s) => ({ coords: { ...s.coords, ...batch } })),
      clear: () => set({ coords: {} }),
    }),
    {
      name: "gnh.map.coords.v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ coords: s.coords }),
    },
  ),
);
