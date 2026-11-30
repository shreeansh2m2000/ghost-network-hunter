// Mental-health specialty presets, tested against the live NPPES registry (Denver, CO, 2026-11-30).
// `query` is sent as taxonomy_description. The registry matches *any* taxonomy loosely,
// so `match` re-filters the results to taxonomies that really belong to the specialty.

export type SpecialtyPreset = { id: string; label: string; query: string; match: RegExp };

export const SPECIALTY_PRESETS: readonly SpecialtyPreset[] = [
  { id: "psychiatrist", label: "Psychiatrist", query: "Psychiatry", match: /psychiatry/i },
  { id: "psychologist", label: "Psychologist", query: "Psychologist", match: /psycholog/i },
  { id: "social-worker", label: "Clinical social worker", query: "Social Worker", match: /social worker/i },
  { id: "counselor", label: "Counselor", query: "Counselor", match: /counselor/i },
  { id: "mft", label: "Marriage & family therapist", query: "Marriage & Family Therapist", match: /marriage & family/i },
  {
    id: "psych-np",
    label: "Psychiatric nurse practitioner",
    query: "Psych/Mental Health",
    match: /nurse practitioner, psych/i,
  },
];

export function presetById(id: string): SpecialtyPreset | undefined {
  return SPECIALTY_PRESETS.find((p) => p.id === id);
}
