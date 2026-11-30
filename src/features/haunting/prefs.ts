import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type HauntingPrefs = {
  /** Synthesised verdict sounds. Off until the user turns them on. */
  soundEnabled: boolean;
  setSoundEnabled: (on: boolean) => void;
};

export const useHauntingPrefs = create<HauntingPrefs>()(
  persist(
    (set) => ({
      soundEnabled: false,
      setSoundEnabled: (on) => set({ soundEnabled: on }),
    }),
    {
      name: "gnh.haunting.v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ soundEnabled: s.soundEnabled }),
    },
  ),
);
