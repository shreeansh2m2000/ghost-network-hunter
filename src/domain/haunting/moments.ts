// Pure helpers behind the "haunting moments": which transformation plays, when, and what it says.
// No React, no browser APIs, no clocks. Every value here is a function of its arguments.
import { STATUS_LABEL, STATUS_MEANING } from "../status";
import type { Status } from "../types";

/** The transformation a HuntCard plays when its status changes. */
export type TransitionKind = "ghost" | "phantom" | "imposter" | "alive" | "none";

export const TRANSITION_KINDS: readonly TransitionKind[] = ["ghost", "phantom", "imposter", "alive", "none"];

/** Length of a card transformation, in ms. Requirement 1 asks for 600–900 ms. */
export const MOMENT_MS = 800;

const ARRIVAL: Record<Status, TransitionKind> = {
  alive: "alive",
  ghost: "ghost",
  phantom: "phantom",
  imposter: "imposter",
  // Not verdicts: an undo back to "still haunting" or "not called yet" plays nothing.
  haunting: "none",
  uncalled: "none",
};

/** Which transformation to play when a card goes from `prev` to `next`. Total and deterministic. */
export function transitionFor(prev: Status, next: Status): TransitionKind {
  if (prev === next) return "none";
  return ARRIVAL[next] ?? "none";
}

const ARTICLE: Record<Status, string> = {
  alive: "is now Alive",
  ghost: "is now a Ghost",
  phantom: "is now a Phantom",
  imposter: "is now an Imposter",
  haunting: "is still haunting",
  uncalled: "is back to not called yet",
};

/** Plain-language screen-reader announcement, e.g. "Amelia Thornfield is now a Ghost: dead or wrong number, …". */
export function verdictAnnouncement(name: string, status: Status): string {
  const meaning = STATUS_MEANING[status];
  const lowered = meaning.charAt(0).toLowerCase() + meaning.slice(1);
  const who = name.trim() || "This listing";
  return `${who} ${ARTICLE[status]}: ${lowered}`;
}

/** The visible label is reused so the announcement and the badge never disagree. */
export const verdictLabel = (status: Status): string => STATUS_LABEL[status];

/** Return `instant` when motion is reduced, otherwise `animated`. */
export function reducedMotionGate<T>(reduced: boolean, animated: T, instant: T): T {
  return reduced ? instant : animated;
}

// ---------- Summon: photographs developing ----------

export const DEVELOP_MS = 600;
export const DEVELOP_STEP_MS = 70;
export const DEVELOP_MAX_INDEX = 8;

/** Stagger for the n-th search result. Index is capped at 8 so long lists never keep you waiting. */
export function developDelay(index: number): number {
  const i = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  return Math.min(i, DEVELOP_MAX_INDEX) * DEVELOP_STEP_MS;
}

// ---------- Scorecard: windows flicker on one by one ----------

/** How long one window takes to catch light. */
export const WINDOW_FLICKER_MS = 600;
/** The last window starts by this time, so the whole house is lit well before 2.5 s. */
export const WINDOW_SPAN_MS = 1700;
const WINDOW_STEP_MAX_MS = 150;
export const WINDOW_TOTAL_BUDGET_MS = 2500;
/** A hunt never has this many listings; the cap only keeps absurd input from hanging the UI. */
export const MAX_WINDOWS = 10_000;

/** Deterministic pseudo-random jitter in [0, 1) for window i (a cheap integer hash, no Math.random). */
function jitter(i: number): number {
  let h = (i + 1) * 2654435761;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return (h % 1000) / 1000;
}

/**
 * Start delay (ms) for each of n windows. Non-decreasing, bounded in [0, 2000],
 * and the last flicker ends before 2.5 s however many windows there are.
 */
export function windowFlickerDelays(n: number): readonly number[] {
  const count = Number.isFinite(n) ? Math.min(MAX_WINDOWS, Math.max(0, Math.floor(n))) : 0;
  if (count === 0) return [];
  const step = count <= 1 ? 0 : Math.min(WINDOW_STEP_MAX_MS, WINDOW_SPAN_MS / (count - 1));
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(Math.round(i * step + jitter(i) * step * 0.45));
  return out;
}

// ---------- Letters: the wax seal ----------

export type SealAnimationPhases = { show: boolean; duration: number };

export const SEAL_MS = 400;
export const SEAL_HOLD_MS = 2000;

export function sealAnimationPhases(copySucceeded: boolean): SealAnimationPhases {
  return copySucceeded ? { show: true, duration: SEAL_MS } : { show: false, duration: 0 };
}
