// The region registry. Order matters: US, IN, CA and SG first, then "Other country".
import { CA_REGION } from "./ca";
import { IN_REGION } from "./in";
import { REGION_IDS, type RegionId } from "./ids";
import type { IntlLetterKind, IntlLetterProfile } from "./letters/context";
import { OTHER_REGION } from "./other";
import { SG_REGION } from "./sg";
import type { RegionConfig } from "./types";
import { US_REGION } from "./us";

export const REGIONS: Record<RegionId, RegionConfig> = { US: US_REGION, IN: IN_REGION, CA: CA_REGION, SG: SG_REGION, OTHER: OTHER_REGION };

export const REGION_LIST: readonly RegionConfig[] = REGION_IDS.map((id) => REGIONS[id]);

export const getRegion = (id: RegionId | undefined | null): RegionConfig => REGIONS[id ?? "US"] ?? US_REGION;

export function planTypeLabel(cfg: RegionConfig, id: string): string {
  const p = cfg.planTypes.find((x) => x.id === id);
  if (!p) return "Not sure";
  return p.sub ? `${p.label} (${p.sub.label})` : p.label;
}

/** Letters offered for a region and plan type. US letter kinds never appear here; the US uses its own letters page. */
export function intlLettersFor(cfg: RegionConfig, planType: string): IntlLetterKind[] {
  return cfg.letters.system === "intl" ? cfg.letters.forPlan(planType) : [];
}

/** The profile a generic letter builder needs, or null for the US. */
export function letterProfile(cfg: RegionConfig, planType: string, placeLabel?: string): IntlLetterProfile | null {
  const l = cfg.letters;
  if (l.system !== "intl") return null;
  const scheme = l.schemeFor(planType);
  return {
    regionLabel: placeLabel ?? cfg.label,
    directoryTerm: scheme ? "list of covered hospitals and clinics" : cfg.directoryTerm,
    facts: l.factFilter ? cfg.facts.filter((f) => l.factFilter!(planType, f.id)) : cfg.facts,
    allowed: l.forPlan(planType),
    complaintRecipient: l.complaintRecipient(planType),
    scheme,
    escalationFallback: l.escalationFallbackFor?.(planType) ?? l.escalationFallback,
    signOff: l.signOff,
    outcomeLabels: cfg.outcomeLabels,
  };
}

export type { RegionConfig, LegalFact } from "./types";
export type { RegionId } from "./ids";
