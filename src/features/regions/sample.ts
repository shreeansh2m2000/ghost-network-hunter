import type { RegionId } from "../../domain/regions/ids";
import type { Attempt, HuntState, Outcome } from "../../domain/types";
import { REGION_SAMPLES } from "../../fixtures/regions";

/**
 * A fictional sample hunt for IN, CA, SG or Other (Germany) across the past week, or null for the US (which has its own).
 * The first listing is left uncalled, so you can log a call and watch it change costume.
 */
export function buildRegionSampleHunt(region: RegionId, now: Date): HuntState | null {
  const sample = REGION_SAMPLES[region];
  if (!sample) return null;
  const day = 86_400_000;
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const d = new Date(now.getTime() - daysAgo * day);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  let n = 0;
  const a = (daysAgo: number, hour: number, outcome: Outcome, note = "", minute = 0): Attempt => ({
    id: `sample-${region.toLowerCase()}-${++n}`,
    at: at(daysAgo, hour, minute),
    outcome,
    note,
  });
  const { notes } = sample;
  const script: Attempt[][] = [
    [],
    [a(6, 10, "disconnected", notes.ghost, 5)],
    [a(6, 11, "not_accepting", notes.phantom, 20)],
    [a(5, 12, "out_of_network", notes.imposter)],
    [a(5, 15, "no_answer", "", 30), a(4, 10, "in_network_accepting", notes.alive)],
    [a(6, 9, "no_answer"), a(5, 13, "voicemail_left", "Mailbox full", 10), a(3, 11, "no_answer", "", 45)],
  ];
  const entries: HuntState["entries"] = {};
  sample.providers.forEach((p, i) => {
    entries[p.npi] = { provider: p, addedAt: at(7, 9, i), attempts: script[i] ?? [] };
  });
  return {
    version: 1,
    planName: sample.planName,
    planType: "unknown",
    stateCode: sample.stateCode,
    entries,
    order: sample.providers.map((p) => p.npi),
    region,
    ...(sample.country ? { country: sample.country } : {}),
    intlPlanType: sample.intlPlanType,
    tpaName: sample.tpaName,
  };
}
