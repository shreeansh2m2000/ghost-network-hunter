import { OUTCOME_LABEL, STATUS_MEANING } from "../../domain/status";
import type { Outcome, Status } from "../../domain/types";
import { useRegion } from "./region";

/**
 * Region wording for status meanings and call outcomes. The status ids and costumes never change; only the words do
 * (e.g. in Canada an Imposter means "Not covered / not eligible under my plan"). In the US every value is the
 * original one.
 */
export function useRegionCopy() {
  const r = useRegion();
  return {
    meaning: (s: Status): string => r.statusMeanings?.[s] ?? STATUS_MEANING[s],
    outcome: (o: Outcome): string => r.outcomeLabels?.[o] ?? OUTCOME_LABEL[o],
    hint: (o: Outcome, fallback: string): string => r.outcomeHints?.[o] ?? fallback,
  };
}
