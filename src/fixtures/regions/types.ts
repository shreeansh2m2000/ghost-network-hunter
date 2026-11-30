import type { LatLng } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";

/** A fictional sample hunt for one region: six providers, bundled coordinates and the plan details. */
export type RegionSample = {
  providers: Provider[];
  coords: Record<string, LatLng>;
  planName: string;
  intlPlanType: string;
  tpaName: string;
  stateCode: string;
  /** ISO country code, for the "Other country" sample only. */
  country?: string;
  notes: { ghost: string; phantom: string; imposter: string; alive: string };
};
