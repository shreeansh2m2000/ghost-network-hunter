// Looks up each clinician read from a directory in the NPI Registry (through the existing /api/npi proxy).
import { lastNameOf, matchClinicianToProviders, type MatchResult } from "../../domain/intake/name-match";
import type { ExtractedClinician } from "../../domain/intake/schema";
import { searchProviders } from "../../lib/npi";

export type RowMatch = { state: "searching" } | { state: "done"; result: MatchResult } | { state: "error"; message: string };

/** Searches by last name + state + city, retrying without the city if nothing comes back. */
export async function findInRegistry(c: ExtractedClinician, fallbackState: string, opts: { demo: boolean; signal?: AbortSignal }): Promise<MatchResult> {
  const lastName = lastNameOf(c.name);
  if (!lastName) return { best: null, candidates: [] };
  const state = c.state || fallbackState;
  const base = { presetId: "", state, zip: "", lastName };
  let providers = await searchProviders({ ...base, city: c.city }, opts);
  if (providers.length === 0 && c.city) providers = await searchProviders({ ...base, city: "" }, opts);
  const result = matchClinicianToProviders(c, providers);
  return { ...result, candidates: result.candidates.slice(0, 5) };
}

/** Runs `task` over `items` with at most `limit` in flight, reporting each result as it lands. */
export async function eachLimited<T>(items: readonly T[], limit: number, task: (item: T, index: number) => Promise<void>, signal?: AbortSignal): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length && !signal?.aborted) {
      const i = next++;
      await task(items[i] as T, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
