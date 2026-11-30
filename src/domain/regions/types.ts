import type { Division } from "./divisions";
import type { RegionId } from "./ids";
import type { IntlLetterKind } from "./letters/context";
import type { Outcome, Status } from "../types";

/**
 * One legal fact (a statute, a rule, a time limit, a body's name or URL). Letters render only `verified` facts.
 * A fact becomes `verified` only when a research note quotes it from an official source, and `source` is that URL.
 * `text` is a complete, self-contained sentence (or, for names and URLs, the exact value).
 */
export type LegalFact = {
  id: string;
  text: string;
  source: string;
  status: "verified" | "pending";
};

/**
 * A kind of cover. Options that share a label form one choice with a follow-up question, e.g. Canada's
 * "Group or employer benefits" then "Is your employer plan insured or self-funded (ASO)?".
 */
export type PlanTypeOption = { id: string; label: string; sub?: { question: string; label: string } };

/** Kinds of provider a user can add by hand. `kind` maps to Provider.kind. */
export type ProviderTypeOption = { id: string; label: string; kind: "individual" | "organization" };

/** How a region's letters work. The US keeps its own No Surprises Act letters; everyone else uses the generic set. */
export type RegionLetters =
  | { system: "us" }
  | {
      system: "intl";
      /** Letters that can honestly be offered for a plan type. Empty for "Not sure". */
      forPlan: (planType: string) => IntlLetterKind[];
      /** Who the complaint goes to, e.g. "Grievance Redressal Officer". */
      complaintRecipient: (planType: string) => string;
      /** A fixed organisation that replaces the insurer for some plan types (e.g. a government scheme), or null. */
      schemeFor: (planType: string) => string | null;
      /** Wording used when the escalation body's name isn't verified. */
      escalationFallback: string;
      /** A short note shown above the letters (not inside them), or null. */
      note: string | null;
      /** Hints for "Not sure", shown instead of letters. */
      notSureHelp: readonly string[];
      signOff: string;
      /** Which facts a plan type may use (e.g. an ombudsman that excludes self-funded plans). Default: all. */
      factFilter?: (planType: string, factId: string) => boolean;
      /** Escalation wording per plan type, when it differs from escalationFallback. */
      escalationFallbackFor?: (planType: string) => string | null;
    };

export type RegionConfig = {
  id: RegionId;
  label: string;
  /** Emoji flag; decorative only, always next to the text label. */
  flag: string;
  /** "India", or for Other the chosen country's name is used instead. */
  locale: string;
  currency: string | null;
  /** ISO 3166-1 alpha-2 for geocoding, lowercase. Null for Other (the user picks a country). */
  countryCode: string | null;
  phone: { format: (input: unknown) => string | null; placeholder: string; hint: string };
  postal: { label: string; normalise: (input: unknown) => string | null; placeholder: string; numeric: boolean; required: boolean; error: string };
  divisions: { label: string; list: readonly Division[] } | null;
  planTypes: readonly PlanTypeOption[];
  /** Insurer field label: "Insurer name", "Plan or insurer name". */
  insurerLabel: string;
  insurerPlaceholder: string;
  /** Whether to ask for a third-party administrator (TPA). */
  askTpa: boolean;
  /** Neutral term for the insurer's list of providers. */
  directoryTerm: string;
  providerSource: "npi" | "manual+screenshot";
  geocoder: "census" | "nominatim";
  providerTypes: readonly ProviderTypeOption[];
  /** Default map view when there are no points: [lng, lat] and zoom. */
  mapView: { center: [number, number]; zoom: number };
  distanceUnit: "mi" | "km";
  /** Where the sample hunt is set, for the map note; null if the region has no sample. */
  sampleCities: string | null;
  letters: RegionLetters;
  /** Repo path of the facts file, for maintainers. */
  legalFactsPath: string;
  facts: readonly LegalFact[];
  /** Region wording for a status's meaning and for call outcomes. The status ids never change. */
  statusMeanings?: Partial<Record<Status, string>>;
  outcomeLabels?: Partial<Record<Outcome, string>>;
  outcomeHints?: Partial<Record<Outcome, string>>;
};

export const formatMoney = (cfg: Pick<RegionConfig, "locale" | "currency">, amount: number): string =>
  cfg.currency ? new Intl.NumberFormat(cfg.locale, { style: "currency", currency: cfg.currency }).format(amount) : String(amount);
