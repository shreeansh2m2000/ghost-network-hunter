// Canada. Providers are added by hand or from a screenshot.
import { CA_LEGAL_FACTS } from "./ca/legal-facts";
import { CANADA_PROVINCES } from "./divisions";
import type { IntlLetterKind } from "./letters/context";
import { formatPhoneCA } from "./phone";
import { normalisePostalCA } from "./postal";
import type { RegionConfig } from "./types";

const FULL: IntlLetterKind[] = ["insurer_complaint", "escalation", "parity_request", "evidence_log"];

const GROUP_QUESTION = "Is your employer plan insured or self-funded (ASO)?";

/** OLHI reviews insured plans only; it excludes ASO (self-funded) plans (Terms of Reference s. 9(f)). */
const OLHI_ELIGIBLE = new Set(["group_insured", "individual"]);
const OLHI_FACTS = new Set([
  "escalation_body_name",
  "escalation_body_url",
  "escalation_prereq",
  "complaint_final_position",
  "ui_escalation_final_position",
  "ui_escalation_free",
  "ui_escalation_nonbinding",
]);

export const CA_REGION: RegionConfig = {
  id: "CA",
  label: "Canada",
  flag: "🇨🇦",
  locale: "en-CA",
  currency: "CAD",
  countryCode: "ca",
  phone: { format: formatPhoneCA, placeholder: "(416) 555-0142", hint: "A 10-digit Canadian number." },
  postal: { label: "Postal code", normalise: normalisePostalCA, placeholder: "M5V 2T6", numeric: false, required: true, error: "Enter a postal code like A1A 1A1." },
  divisions: { label: "Province or territory", list: CANADA_PROVINCES },
  planTypes: [
    { id: "provincial", label: "Provincial public plan (e.g. OHIP / MSP)" },
    { id: "group_insured", label: "Group or employer extended health benefits", sub: { question: GROUP_QUESTION, label: "Insured" } },
    { id: "group_aso", label: "Group or employer extended health benefits", sub: { question: GROUP_QUESTION, label: "Self-funded (ASO)" } },
    { id: "group_unsure", label: "Group or employer extended health benefits", sub: { question: GROUP_QUESTION, label: "Not sure" } },
    { id: "eap", label: "EAP or employer counselling program" },
    { id: "individual", label: "Individual private health insurance" },
    { id: "unknown", label: "Not sure" },
  ],
  insurerLabel: "Insurer or plan name",
  insurerPlaceholder: "e.g. Maplewick Life extended health",
  askTpa: false,
  // Most extended health plans are open-network; the lists that go stale are EAP and insurer counselling rosters.
  directoryTerm: "EAP or insurer counselling list",
  providerSource: "manual+screenshot",
  geocoder: "nominatim",
  providerTypes: [
    { id: "psychiatrist", label: "Psychiatrist", kind: "individual" },
    { id: "psychologist", label: "Psychologist", kind: "individual" },
    { id: "psychotherapist", label: "Psychotherapist or counsellor", kind: "individual" },
    { id: "social_worker", label: "Social worker", kind: "individual" },
    { id: "clinic", label: "Clinic or hospital", kind: "organization" },
    { id: "other", label: "Other", kind: "individual" },
  ],
  mapView: { center: [-96.0, 56.0], zoom: 2.8 },
  distanceUnit: "km",
  sampleCities: "Toronto and Vancouver",
  letters: {
    system: "intl",
    forPlan: (t) =>
      t === "group_insured" || t === "group_aso" || t === "group_unsure" || t === "individual"
        ? FULL
        : t === "eap"
          ? ["insurer_complaint", "escalation", "evidence_log"]
          : t === "provincial"
            ? ["insurer_complaint", "evidence_log"]
            : [],
    complaintRecipient: (t) => (t === "provincial" ? "Patient inquiries and complaints" : t === "eap" ? "Program manager" : "Complaints Officer"),
    schemeFor: () => null,
    escalationFallback: "your insurer's external complaints body",
    factFilter: (t, id) => !OLHI_FACTS.has(id) || OLHI_ELIGIBLE.has(t),
    escalationFallbackFor: (t) => (t === "group_aso" || t === "group_unsure" || t === "eap" ? "your employer or plan administrator" : null),
    note: null,
    notSureHelp: [
      "Your provincial health card covers medically necessary doctor and hospital care. That's the provincial public plan.",
      "Benefits through a job or a union, usually with a benefits card from an insurer, are group or employer extended health benefits.",
      "A policy you bought yourself from an insurer is individual private health insurance.",
      "Your benefits booklet names the insurer and the type of plan. Ask HR whether the plan is insured or self-funded (ASO).",
    ],
    signOff: "Sincerely",
  },
  legalFactsPath: "src/domain/regions/ca/legal-facts.ts",
  facts: CA_LEGAL_FACTS,
  // Imposter keeps its id and costume; in Canada it means the plan won't cover this provider.
  statusMeanings: { imposter: "Not covered / not eligible under my plan." },
  outcomeLabels: { out_of_network: "Not covered / not eligible under my plan" },
  outcomeHints: { out_of_network: "My plan won't pay for this provider" },
};
