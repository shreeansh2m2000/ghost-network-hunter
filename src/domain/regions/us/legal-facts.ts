// US: the facts the existing No Surprises Act letters already use, listed here for the registry.
// The US letter builders (src/domain/letters/builders.ts) are unchanged and keep their own constants; this file only
// re-exports them as facts, verified against .kiro/steering/legal-and-letters.md.
import { MEDICARE_LINE, NSA_HELP_DESK, STATUTE } from "../../letters/builders";
import type { LegalFact } from "../types";

const CORNELL = "https://www.law.cornell.edu/uscode/text/42/300gg-115";
const STEERING = ".kiro/steering/legal-and-letters.md";

export const US_LEGAL_FACTS: readonly LegalFact[] = [
  { id: "statute", text: STATUTE, source: CORNELL, status: "verified" },
  { id: "nsa_help_desk", text: NSA_HELP_DESK, source: STEERING, status: "verified" },
  { id: "medicare_line", text: MEDICARE_LINE, source: STEERING, status: "verified" },
];
