import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { emptyHunt, parseHunt } from "../domain/hunt-io";
import type { Attempt, HuntState, Outcome, PlanType, Provider } from "../domain/types";
import { buildSampleHunt } from "./sample";

export const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

type Prefs = { demo: boolean; onboarded: boolean; isSample: boolean };

type Actions = {
  addProvider: (p: Provider) => void;
  removeProvider: (npi: string) => void;
  logAttempt: (npi: string, outcome: Outcome, note?: string) => Attempt | null;
  deleteAttempt: (npi: string, attemptId: string) => void;
  setPlan: (patch: Partial<Pick<HuntState, "planName" | "planType" | "stateCode" | "intlPlanType" | "tpaName">>) => void;
  importHunt: (json: string) => { ok: true } | { ok: false; error: string };
  reset: () => void;
  loadSample: () => void;
  setDemo: (demo: boolean) => void;
  setOnboarded: () => void;
};

export type Store = HuntState & Prefs & Actions;

/** Clears the optional region fields, so a US hunt (which has none) never inherits them from the previous hunt. */
export const NO_REGION: Pick<HuntState, "region" | "country" | "intlPlanType" | "tpaName"> = {
  region: undefined,
  country: undefined,
  intlPlanType: undefined,
  tpaName: undefined,
};

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...emptyHunt(),
      demo: false,
      onboarded: false,
      isSample: false,

      addProvider: (p) =>
        set((s) =>
          s.entries[p.npi]
            ? s
            : {
                entries: { ...s.entries, [p.npi]: { provider: p, addedAt: new Date().toISOString(), attempts: [] } },
                order: [...s.order, p.npi],
              },
        ),

      removeProvider: (npi) =>
        set((s) => {
          const { [npi]: _gone, ...rest } = s.entries;
          return { entries: rest, order: s.order.filter((n) => n !== npi) };
        }),

      logAttempt: (npi, outcome, note = "") => {
        const entry = get().entries[npi];
        if (!entry) return null;
        const attempt: Attempt = { id: newId(), at: new Date().toISOString(), outcome, note: note.slice(0, 500) };
        set((s) => ({ entries: { ...s.entries, [npi]: { ...entry, attempts: [...entry.attempts, attempt] } } }));
        return attempt;
      },

      deleteAttempt: (npi, attemptId) =>
        set((s) => {
          const e = s.entries[npi];
          if (!e) return s;
          return { entries: { ...s.entries, [npi]: { ...e, attempts: e.attempts.filter((a) => a.id !== attemptId) } } };
        }),

      setPlan: (patch) => set(patch),

      importHunt: (json) => {
        const r = parseHunt(json);
        if (!r.ok) return r;
        set({ ...NO_REGION, ...r.state, isSample: false });
        return { ok: true };
      },

      reset: () => set({ ...emptyHunt(), isSample: false }),

      loadSample: () => set({ ...NO_REGION, ...buildSampleHunt(new Date()), isSample: true, onboarded: true }),

      setDemo: (demo) => set({ demo }),
      setOnboarded: () => set({ onboarded: true }),
    }),
    {
      name: "gnh.hunt.v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        version: s.version,
        planName: s.planName,
        planType: s.planType as PlanType,
        stateCode: s.stateCode,
        entries: s.entries,
        order: s.order,
        region: s.region,
        country: s.country,
        intlPlanType: s.intlPlanType,
        tpaName: s.tpaName,
        demo: s.demo,
        onboarded: s.onboarded,
        isSample: s.isSample,
      }),
    },
  ),
);
