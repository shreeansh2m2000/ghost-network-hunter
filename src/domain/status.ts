import type { Attempt, Outcome, Status } from "./types";

export const DEFAULT_GHOST_THRESHOLD = 3;

const DECISIVE: Record<Outcome, Status | null> = {
  in_network_accepting: "alive",
  disconnected: "ghost",
  not_accepting: "phantom",
  out_of_network: "imposter",
  no_answer: null,
  voicemail_left: null,
};

// Tie-break rank for attempts with the same timestamp, so the result never depends on input order.
const RANK: Record<Outcome, number> = {
  no_answer: 0,
  voicemail_left: 1,
  disconnected: 2,
  not_accepting: 3,
  out_of_network: 4,
  in_network_accepting: 5,
};

export function isDecisive(outcome: Outcome): boolean {
  return DECISIVE[outcome] !== null;
}

export function statusForOutcome(outcome: Outcome): Status | null {
  return DECISIVE[outcome];
}

function compareAttempts(a: Attempt, b: Attempt): number {
  const ta = Date.parse(a.at);
  const tb = Date.parse(b.at);
  if (ta !== tb) return ta - tb;
  if (RANK[a.outcome] !== RANK[b.outcome]) return RANK[a.outcome] - RANK[b.outcome];
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Local calendar day (YYYY-MM-DD) of an ISO timestamp, given the user's offset from UTC in minutes (e.g. -300 for EST). */
export function localDay(iso: string, tzOffsetMinutes: number): string {
  const t = Date.parse(iso) + tzOffsetMinutes * 60_000;
  return new Date(t).toISOString().slice(0, 10);
}

export type DeriveOptions = { k?: number; tzOffsetMinutes?: number };

/**
 * Works out a provider's status from its call attempts. The status is never set by hand.
 * - The latest decisive outcome wins.
 * - With no decisive outcome, it's a Ghost only after k unanswered attempts spread over at least 2 local days.
 */
export function deriveStatus(attempts: readonly Attempt[], opts: DeriveOptions = {}): Status {
  const k = Math.max(1, opts.k ?? DEFAULT_GHOST_THRESHOLD);
  const tz = opts.tzOffsetMinutes ?? 0;
  const valid = attempts.filter((a) => Number.isFinite(Date.parse(a.at)));
  if (valid.length === 0) return "uncalled";

  const sorted = [...valid].sort(compareAttempts);
  for (let i = sorted.length - 1; i >= 0; i--) {
    const s = DECISIVE[sorted[i]!.outcome];
    if (s) return s;
  }

  const days = new Set(sorted.map((a) => localDay(a.at, tz)));
  return sorted.length >= k && days.size >= 2 ? "ghost" : "haunting";
}

export const STATUS_LABEL: Record<Status, string> = {
  uncalled: "Not called yet",
  haunting: "Still haunting",
  alive: "Alive",
  ghost: "Ghost",
  phantom: "Phantom",
  imposter: "Imposter",
};

export const STATUS_MEANING: Record<Status, string> = {
  uncalled: "No calls logged yet.",
  haunting: "No answer so far. Try again on another day.",
  alive: "Answered, in-network and accepting new patients.",
  ghost: "Dead or wrong number, or never answered across several days.",
  phantom: "Real, but not accepting new patients.",
  imposter: "Listed as in-network, but isn't.",
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  no_answer: "No answer",
  voicemail_left: "Left a voicemail",
  disconnected: "Disconnected or wrong number",
  not_accepting: "Not accepting new patients",
  out_of_network: "Not in my network",
  in_network_accepting: "In-network and accepting",
};
