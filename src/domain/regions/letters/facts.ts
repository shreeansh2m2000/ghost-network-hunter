import type { LegalFact } from "../types";

/** The text of a fact, only if it is verified. Pending or missing facts give null, so the sentence is left out. */
export function verifiedText(facts: readonly LegalFact[], id: string): string | null {
  const f = facts.find((x) => x.id === id);
  return f && f.status === "verified" && f.text.trim() !== "" ? f.text.trim() : null;
}

/** Verified sentences for the given ids, in order. Missing or pending ids are skipped. */
export function verifiedSentences(facts: readonly LegalFact[], ids: readonly string[]): string[] {
  return ids.map((id) => verifiedText(facts, id)).filter((t): t is string => t !== null);
}

/** Facts shown as notes on the letters screen, never inside a letter: verified ids starting "ui_<kind>_". */
export function uiNotes(facts: readonly LegalFact[], kind: string): LegalFact[] {
  return facts.filter((f) => f.status === "verified" && f.id.startsWith(`ui_${kind}_`));
}

export const pendingFacts = (facts: readonly LegalFact[]): LegalFact[] => facts.filter((f) => f.status === "pending");
export const verifiedFacts = (facts: readonly LegalFact[]): LegalFact[] => facts.filter((f) => f.status === "verified");

/** Fact ids each letter may use. Every fact is an optional, self-contained sentence or value. */
export const FACT_IDS = {
  /** Complaint letter: how long the insurer has to reply, cashless-decision timing, other complaint routes. */
  complaint: ["network_list_display", "complaint_guidance_info", "complaint_guidance_correct", "panel_context", "complaint_response_time", "cashless_timeline", "complaint_final_position", "regulator_portal"],
  /** Scheme complaints (e.g. a government scheme's grievance route). */
  scheme: ["scheme_grievance_route"],
  /** Escalation letter: the body's name and URL (values), then optional sentences. */
  escalationName: "escalation_body_name",
  escalationUrl: "escalation_body_url",
  escalation: ["escalation_prereq", "escalation_time_limit", "escalation_scope", "regulator_portal"],
  /** Mental-health coverage request. */
  parity: ["parity_law", "parity_circular", "parity_master_circular", "access_guidance", "coverage_context", "complaint_response_time"],
} as const;
