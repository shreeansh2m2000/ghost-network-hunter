// Session-only state for vision intake. Deliberately NOT persisted: images, extracted values and consent
// disappear on reload. Hunt data is written through the main store's own actions (addProvider, setPlan).
import { create } from "zustand";

type IntakeState = {
  /** The user explicitly agreed, this session, to send images to the external AI vision service. */
  consented: boolean;
  setConsented: (v: boolean) => void;
};

export const useIntakeStore = create<IntakeState>()((set) => ({
  consented: false,
  setConsented: (consented) => set({ consented }),
}));
