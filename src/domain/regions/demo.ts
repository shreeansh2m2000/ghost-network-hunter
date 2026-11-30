// Pure demo-session logic. Entering demo saves a deep copy of everything real (the hunt, its plan fields, the
// demo-mode flag and the other regions' stashed hunts) and shows a fictional sample instead. Exiting gives back
// exactly what was saved. Nothing done during the demo can reach the saved copy.
import type { Stashed } from "./switch";
import { huntOnly } from "./switch";

export type RealSnapshot = {
  hunt: Stashed;
  demo: boolean;
  regionStash: Record<string, Stashed>;
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Starts a demo: returns the snapshot to keep and the sample to show. The snapshot shares nothing with the input. */
export function beginDemo(real: RealSnapshot, sample: Stashed): { saved: RealSnapshot; show: Stashed } {
  return {
    saved: clone({ hunt: huntOnly(real.hunt), demo: real.demo, regionStash: real.regionStash }),
    show: clone({ ...huntOnly(sample), isSample: true }),
  };
}

/** Ends a demo: what to restore. */
export function endDemo(saved: RealSnapshot): RealSnapshot {
  return clone(saved);
}

/** Parses a `?demo=1&region=IN&country=DE` query from a location hash. Unknown params are ignored. */
export function parseDemoLink(hash: string): { demo: boolean; region: string | null; country: string | null; rest: string } {
  const [path = "", query = ""] = hash.split("?");
  const params = new URLSearchParams(query);
  const demo = params.get("demo") === "1";
  const region = params.get("region")?.toUpperCase() ?? null;
  const country = params.get("country")?.toUpperCase() ?? null;
  for (const k of ["demo", "region", "country"]) params.delete(k);
  const left = params.toString();
  return { demo, region, country, rest: left ? `${path}?${left}` : path };
}
