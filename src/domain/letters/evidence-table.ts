import { OUTCOME_LABEL, STATUS_LABEL } from "../status";
import type { Attempt, Provider } from "../types";
import type { EvidenceItem } from "./context";

/** Deterministic UTC timestamp for evidence: "2026-11-28 14:05 UTC". */
export function formatTimestamp(iso: string): string {
  const d = new Date(Date.parse(iso));
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

export function providerLine(p: Provider): string {
  const name = p.credential ? `${p.name}, ${p.credential}` : p.name;
  const parts = [name, p.specialty, `NPI ${p.npi}`];
  if (p.phone) parts.push(`listed phone ${p.phone}`);
  return parts.join(" | ");
}

function attemptLine(a: Attempt): string {
  const note = a.note.trim() ? ` (${a.note.trim().replace(/\s+/g, " ")})` : "";
  return `     - ${formatTimestamp(a.at)}: ${OUTCOME_LABEL[a.outcome]}${note}`;
}

/** A plain-text list of every listing and every timestamped attempt. */
export function evidenceTable(items: readonly EvidenceItem[]): string {
  return items
    .map((item, i) => {
      const attempts = [...item.attempts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
      return [
        `  ${i + 1}. ${providerLine(item.provider)}`,
        `     Result: ${STATUS_LABEL[item.status]}`,
        ...attempts.map(attemptLine),
      ].join("\n");
    })
    .join("\n\n");
}
