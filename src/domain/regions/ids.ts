// Region ids. Dependency-free so domain/types.ts can import it without a cycle.

export type RegionId = "US" | "IN" | "CA" | "SG" | "OTHER";

/** Registry order: the four fully configured regions first, then "Other country". */
export const REGION_IDS: readonly RegionId[] = ["US", "IN", "CA", "SG", "OTHER"];

export const isRegionId = (v: unknown): v is RegionId => typeof v === "string" && (REGION_IDS as readonly string[]).includes(v);

/** Prefix for manually added providers, so their ids can never collide with 10-digit NPIs. */
export const ID_PREFIX: Record<Exclude<RegionId, "US">, string> = { IN: "IN", CA: "CA", SG: "SG", OTHER: "XX" };

/** A manual provider id: `<PREFIX>-<token>`, e.g. `IN-3f2a…`. Never all digits, so never an NPI. */
export const MANUAL_ID_RE = /^(IN|CA|SG|XX)-[A-Za-z0-9-]{1,64}$/;

export const isManualId = (id: string): boolean => MANUAL_ID_RE.test(id);

/** A 10-digit NPI (US registry listing). */
export const isNpi = (id: string): boolean => /^\d{10}$/.test(id);
