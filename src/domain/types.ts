import type { RegionId } from "./regions/ids.js";

export type Address = {
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  zip: string;
};

export type Provider = {
  npi: string;
  kind: "individual" | "organization";
  name: string;
  credential: string | null;
  specialty: string;
  address: Address | null;
  phone: string | null;
  fax: string | null;
};

export type Outcome =
  | "no_answer"
  | "voicemail_left"
  | "disconnected"
  | "not_accepting"
  | "out_of_network"
  | "in_network_accepting";

export type Attempt = { id: string; at: string; outcome: Outcome; note: string };

export type HuntEntry = { provider: Provider; addedAt: string; attempts: Attempt[] };

export type Status = "uncalled" | "haunting" | "alive" | "ghost" | "phantom" | "imposter";

export type PlanType = "employer" | "marketplace" | "medicare_advantage" | "medicaid" | "unknown";

export type HuntState = {
  version: 1;
  planName: string;
  planType: PlanType;
  stateCode: string;
  entries: Record<string, HuntEntry>;
  order: string[];
  /** Region of this hunt. Missing means US, so older files and stores load unchanged. */
  region?: RegionId;
  /** ISO 3166-1 alpha-2, only for region OTHER. */
  country?: string;
  /** Plan type outside the US (the region's own ids, e.g. "pmjay"). The US uses planType. */
  intlPlanType?: string;
  /** Third-party administrator, where the region asks for one. */
  tpaName?: string;
};

export const OUTCOMES: readonly Outcome[] = [
  "no_answer",
  "voicemail_left",
  "disconnected",
  "not_accepting",
  "out_of_network",
  "in_network_accepting",
];

export const PLAN_TYPES: readonly PlanType[] = [
  "employer",
  "marketplace",
  "medicare_advantage",
  "medicaid",
  "unknown",
];

export const GHOST_TYPES: readonly Status[] = ["ghost", "phantom", "imposter"];
