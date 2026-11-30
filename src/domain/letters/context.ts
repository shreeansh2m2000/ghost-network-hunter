import type { Attempt, PlanType, Provider, Status } from "../types";
import { isValidIsoDate } from "../business-days";

export type LetterKind = "network_status" | "cost_sharing" | "state_complaint" | "evidence_complaint";

export type EvidenceItem = { provider: Provider; status: Status; attempts: Attempt[] };

export interface LetterContext {
  patientName: string;
  planName: string;
  planAddress?: string;
  planType: PlanType;
  stateCode: string;
  /** ISO yyyy-mm-dd. Supplied by the UI; builders never read the clock. */
  inquiryDate: string;
  /** ISO yyyy-mm-dd. Used by the cost_sharing letter. */
  relianceDate?: string;
  provider?: Provider;
  /** What the directory claimed, e.g. "In-network". Used by cost_sharing. */
  shownStatus?: string;
  evidence: EvidenceItem[];
  ghostRate: number | null;
}

export const LETTER_TITLE: Record<LetterKind, string> = {
  network_status: "Ask the plan to confirm a provider's network status",
  cost_sharing: "Claim in-network pricing after a wrong listing",
  state_complaint: "Complain to your state insurance department",
  evidence_complaint: "File a directory complaint with your evidence",
};

export const LETTER_SHORT: Record<LetterKind, string> = {
  network_status: "Network-status request",
  cost_sharing: "In-network pricing claim",
  state_complaint: "State complaint",
  evidence_complaint: "Evidence complaint",
};

/** Which letters can honestly be offered for a plan type. § 300gg-115 applies only to employer and marketplace coverage. */
export function lettersForPlan(planType: PlanType): LetterKind[] {
  switch (planType) {
    case "employer":
    case "marketplace":
      return ["network_status", "cost_sharing", "state_complaint"];
    case "medicare_advantage":
    case "medicaid":
      return ["evidence_complaint"];
    case "unknown":
      return [];
  }
}

export const citesNoSurprisesAct = (planType: PlanType): boolean => planType === "employer" || planType === "marketplace";

const blank = (s: string | undefined): boolean => s === undefined || s.trim() === "";

/** Returns an "ERROR: …" message naming the first missing field, or null if the context is complete for this letter. */
export function validateContext(kind: LetterKind, ctx: LetterContext): string | null {
  if (!lettersForPlan(ctx.planType).includes(kind)) {
    return "ERROR: This letter doesn't apply to your plan type.";
  }
  if (blank(ctx.planName)) return "ERROR: Add your insurance plan's name.";
  if (!isValidIsoDate(ctx.inquiryDate)) return "ERROR: Add today's date.";

  if (kind === "network_status" || kind === "cost_sharing") {
    if (blank(ctx.patientName)) return "ERROR: Add your name.";
    if (!ctx.provider) return "ERROR: Choose a provider.";
  }
  if (kind === "cost_sharing") {
    if (blank(ctx.relianceDate) || !isValidIsoDate(ctx.relianceDate!)) {
      return "ERROR: Add the date you saw the provider.";
    }
    if (blank(ctx.shownStatus)) return "ERROR: Add what the directory said about this provider.";
  }
  const needsState = kind === "state_complaint" || (kind === "evidence_complaint" && ctx.planType === "medicaid");
  if (needsState && !/^[A-Z]{2}$/.test(ctx.stateCode)) {
    return "ERROR: Add your state.";
  }
  if ((kind === "state_complaint" || kind === "evidence_complaint") && ctx.evidence.length === 0) {
    return "ERROR: Log at least one Ghost, Phantom or Imposter listing first.";
  }
  return null;
}
