import type { Status } from "./types";

export type Tally = Record<Status, number>;

export const emptyTally = (): Tally => ({ uncalled: 0, haunting: 0, alive: 0, ghost: 0, phantom: 0, imposter: 0 });

export function tally(statuses: readonly Status[]): Tally {
  const t = emptyTally();
  for (const s of statuses) t[s] += 1;
  return t;
}

/** Number of listings with a final verdict (Alive or ghost-type). */
export const resolvedCount = (t: Tally): number => t.alive + t.ghost + t.phantom + t.imposter;

export const ghostCount = (t: Tally): number => t.ghost + t.phantom + t.imposter;

/** ρ = (ghost + phantom + imposter) / (resolved). Null when nothing has been resolved yet. */
export function ghostRate(t: Tally): number | null {
  const n = resolvedCount(t);
  return n === 0 ? null : ghostCount(t) / n;
}

export const formatPercent = (rate: number): string => `${Math.round(rate * 100)}%`;

export function summaryLine(t: Tally): string {
  const rate = ghostRate(t);
  if (rate === null) return "Not enough calls yet. Log some calls to see your ghost rate.";
  const n = resolvedCount(t);
  return `${ghostCount(t)} of ${n} listing${n === 1 ? "" : "s"} ${n === 1 ? "was a ghost" : "were ghosts"} (${formatPercent(rate)}).`;
}

export type HouseWindow = { lit: boolean; status: Status };

/** Window layout for the haunted-house facade: one window per resolved listing, lit only for Alive ones. */
export function windowsFor(t: Tally): HouseWindow[] {
  const out: HouseWindow[] = [];
  for (let i = 0; i < t.alive; i++) out.push({ lit: true, status: "alive" });
  for (const s of ["phantom", "imposter", "ghost"] as const) {
    for (let i = 0; i < t[s]; i++) out.push({ lit: false, status: s });
  }
  return out;
}

/** US Senate Finance Committee secret-shopper finding (Medicare Advantage directories, 120 listings). */
export const SENATE_STUDY = {
  rate: 0.8,
  listings: 120,
  usable: 22,
  label: "US Senate Finance Committee secret-shopper study of Medicare Advantage directories",
  url: "https://www.managedhealthcareexecutive.com/view/ghost-network-busters",
} as const;
