import type { Attempt, HuntState, Outcome } from "../domain/types";
import { SAMPLE_PROVIDERS } from "../fixtures/providers";

/** A realistic sample hunt across the past week, for judges and the demo video. */
export function buildSampleHunt(now: Date): HuntState {
  const day = 86_400_000;
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const d = new Date(now.getTime() - daysAgo * day);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  let n = 0;
  const a = (daysAgo: number, hour: number, outcome: Outcome, note = "", minute = 0): Attempt => ({
    id: `sample-${++n}`,
    at: at(daysAgo, hour, minute),
    outcome,
    note,
  });

  const script: Attempt[][] = [
    [a(6, 9, "no_answer"), a(5, 13, "voicemail_left", "Full mailbox, could not leave a message", 20), a(3, 10, "no_answer", "", 5)],
    [a(6, 9, "disconnected", "Number is not in service", 10)],
    [a(6, 9, "not_accepting", "Front desk said the waitlist is closed until spring", 25)],
    [a(5, 11, "out_of_network", "Office stopped taking this plan in 2024")],
    [a(5, 11, "no_answer", "", 30), a(4, 15, "in_network_accepting", "Intake appointment offered for next Tuesday")],
    [a(5, 14, "disconnected", "Rings to a dental office", 5)],
    [a(4, 9, "not_accepting", "Only seeing existing patients", 40)],
    [a(4, 10, "out_of_network", "Billing said they are out-of-network for all marketplace plans")],
    [a(3, 9, "no_answer"), a(1, 16, "voicemail_left", "", 15)],
  ];

  const providers = SAMPLE_PROVIDERS.slice(0, script.length);
  const entries: HuntState["entries"] = {};
  providers.forEach((p, i) => {
    entries[p.npi] = { provider: p, addedAt: at(7, 8, i), attempts: script[i] ?? [] };
  });
  return {
    version: 1,
    planName: "Evergreen Choice Silver PPO (sample)",
    planType: "marketplace",
    stateCode: "CO",
    entries,
    order: providers.map((p) => p.npi),
  };
}
