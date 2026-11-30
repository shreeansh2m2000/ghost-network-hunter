// Generic letters for every region except the US. Pure; no legal facts live here.
import { isValidIsoDate } from "../../business-days";
import type { Attempt, Outcome, Provider, Status } from "../../types";
import type { LegalFact } from "../types";

export type IntlLetterKind = "insurer_complaint" | "escalation" | "parity_request" | "evidence_log";

export const INTL_LETTER_KINDS: readonly IntlLetterKind[] = ["insurer_complaint", "escalation", "parity_request", "evidence_log"];

export type IntlEvidenceItem = { provider: Provider; status: Status; attempts: Attempt[] };

export interface IntlLetterContext {
  patientName: string;
  /** Insurer or plan name. */
  insurerName: string;
  tpaName?: string;
  policyNumber?: string;
  planType: string;
  planTypeLabel: string;
  /** State, province or country name for the header; may be empty. */
  placeName: string;
  /** ISO yyyy-mm-dd, supplied by the UI. */
  inquiryDate: string;
  /** For escalation: when the user complained to the insurer, and its reference. Optional. */
  priorComplaintDate?: string;
  priorComplaintRef?: string;
  /** Ghost, Phantom and Imposter listings. */
  evidence: IntlEvidenceItem[];
  /** Every listing in the hunt, for the neutral evidence log. */
  log: IntlEvidenceItem[];
}

/** Everything region-specific a builder needs. Built from a RegionConfig by the caller. */
export interface IntlLetterProfile {
  regionLabel: string;
  directoryTerm: string;
  facts: readonly LegalFact[];
  allowed: readonly IntlLetterKind[];
  complaintRecipient: string;
  /** A fixed scheme that replaces the insurer (e.g. a government scheme), or null. */
  scheme: string | null;
  escalationFallback: string;
  signOff: string;
  /** Region wording for call outcomes in the evidence table. */
  outcomeLabels?: Partial<Record<Outcome, string>>;
}

export const INTL_LETTER_SHORT: Record<IntlLetterKind, string> = {
  insurer_complaint: "Complaint to the insurer",
  escalation: "Escalation",
  parity_request: "Mental-health coverage request",
  evidence_log: "Evidence log",
};

export const INTL_LETTER_TITLE: Record<IntlLetterKind, string> = {
  insurer_complaint: "Complain to the insurer's grievance or complaints officer",
  escalation: "Escalate an unresolved complaint to an outside body",
  parity_request: "Ask how your policy covers mental-health care",
  evidence_log: "A plain call log you can attach to anything",
};

const blank = (s: string | undefined): boolean => s === undefined || s.trim() === "";

/** Returns an "ERROR: …" message naming the first missing field, or null if the context is complete. */
export function validateIntlContext(kind: IntlLetterKind, ctx: IntlLetterContext, profile: IntlLetterProfile): string | null {
  if (!profile.allowed.includes(kind)) return "ERROR: This letter doesn't apply to your plan type.";
  if (!profile.scheme && blank(ctx.insurerName)) return "ERROR: Add your insurer's name.";
  if (!isValidIsoDate(ctx.inquiryDate)) return "ERROR: Add today's date.";
  if (kind === "evidence_log") {
    return ctx.log.length === 0 ? "ERROR: Add listings to your hunt and log some calls first." : null;
  }
  if (blank(ctx.patientName)) return "ERROR: Add your name.";
  if (kind === "escalation" && !blank(ctx.priorComplaintDate) && !isValidIsoDate(ctx.priorComplaintDate!)) {
    return "ERROR: Check the date of your complaint to the insurer.";
  }
  if ((kind === "insurer_complaint" || kind === "escalation") && ctx.evidence.length === 0) {
    return "ERROR: Log at least one Ghost, Phantom or Imposter listing first.";
  }
  return null;
}
