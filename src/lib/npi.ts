import { normaliseResults } from "../domain/npi/normalise";
import { presetById } from "../domain/npi/presets";
import type { Provider } from "../domain/types";
import { SAMPLE_PROVIDERS } from "../fixtures/providers";

export type SearchQuery = { presetId: string; state: string; city: string; zip: string; lastName: string };

export class SearchError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

function searchDemo(q: SearchQuery): Provider[] {
  const preset = presetById(q.presetId);
  return SAMPLE_PROVIDERS.filter(
    (p) =>
      (!preset || preset.match.test(p.specialty)) &&
      (!q.state || p.address?.state === q.state) &&
      (!q.lastName || p.name.toLowerCase().includes(q.lastName.toLowerCase())),
  );
}

export async function searchProviders(q: SearchQuery, opts: { demo: boolean; signal?: AbortSignal }): Promise<Provider[]> {
  if (opts.demo) {
    await new Promise((r) => setTimeout(r, 450)); // a short "summoning" beat in demo mode too
    return searchDemo(q);
  }
  const preset = presetById(q.presetId);
  const params = new URLSearchParams({ enumeration_type: "NPI-1", limit: "50" });
  if (preset) params.set("taxonomy_description", preset.query);
  if (q.state) params.set("state", q.state);
  if (q.city.trim()) params.set("city", q.city.trim());
  if (q.zip.trim()) params.set("postal_code", q.zip.trim());
  if (q.lastName.trim()) params.set("last_name", q.lastName.trim());

  let res: Response;
  try {
    res = await fetch(`/api/npi?${params}`, { signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new SearchError("Couldn't reach the search service. Check your connection.", "NETWORK");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new SearchError(err?.message ?? "Search failed.", err?.code ?? "UNKNOWN");
  }
  return normaliseResults(body, preset?.match);
}
