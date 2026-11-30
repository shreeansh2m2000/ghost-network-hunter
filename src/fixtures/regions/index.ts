import type { LatLng } from "../../domain/map/geo";
import type { RegionId } from "../../domain/regions/ids";
import { CA_SAMPLE } from "./ca";
import { IN_SAMPLE } from "./in";
import { SG_SAMPLE } from "./sg";
import { DE_SAMPLE } from "./de";
import type { RegionSample } from "./types";

export const REGION_SAMPLES: Partial<Record<RegionId, RegionSample>> = { IN: IN_SAMPLE, CA: CA_SAMPLE, SG: SG_SAMPLE, OTHER: DE_SAMPLE };

/** Bundled coordinates for every fictional sample provider outside the US, keyed by provider id. */
export const INTL_FIXTURE_COORDS: Record<string, LatLng> = { ...IN_SAMPLE.coords, ...CA_SAMPLE.coords, ...SG_SAMPLE.coords, ...DE_SAMPLE.coords };

export type { RegionSample };
