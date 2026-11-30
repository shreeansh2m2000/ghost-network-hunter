// Singapore. Providers are added by hand or from a screenshot. No states or provinces.
import type { IntlLetterKind } from "./letters/context";
import { formatPhoneSG } from "./phone";
import { normalisePostalSG } from "./postal";
import { SG_LEGAL_FACTS } from "./sg/legal-facts";
import type { RegionConfig } from "./types";

const FULL: IntlLetterKind[] = ["insurer_complaint", "escalation", "parity_request", "evidence_log"];

export const SG_REGION: RegionConfig = {
  id: "SG",
  label: "Singapore",
  flag: "🇸🇬",
  locale: "en-SG",
  currency: "SGD",
  countryCode: "sg",
  phone: { format: formatPhoneSG, placeholder: "+65 6000 0012", hint: "An 8-digit Singapore number, with or without +65." },
  postal: { label: "Postal code", normalise: normalisePostalSG, placeholder: "238859", numeric: true, required: true, error: "Enter a 6-digit postal code." },
  divisions: null,
  planTypes: [
    { id: "medishield_life", label: "MediShield Life" },
    { id: "isp", label: "Integrated Shield Plan" },
    { id: "employer_group", label: "Employer group insurance" },
    { id: "unknown", label: "Not sure" },
  ],
  insurerLabel: "Insurer or plan name",
  insurerPlaceholder: "e.g. Merlion Mutual Shield Plan",
  askTpa: false,
  directoryTerm: "panel clinic list",
  providerSource: "manual+screenshot",
  geocoder: "nominatim",
  providerTypes: [
    { id: "psychiatrist", label: "Psychiatrist", kind: "individual" },
    { id: "psychologist", label: "Psychologist", kind: "individual" },
    { id: "counsellor", label: "Counsellor", kind: "individual" },
    { id: "clinic", label: "Clinic or hospital", kind: "organization" },
    { id: "other", label: "Other", kind: "individual" },
  ],
  mapView: { center: [103.82, 1.35], zoom: 10 },
  distanceUnit: "km",
  sampleCities: "Singapore",
  letters: {
    system: "intl",
    forPlan: (t) => (t === "isp" || t === "employer_group" ? FULL : t === "medishield_life" ? ["insurer_complaint", "evidence_log"] : []),
    complaintRecipient: (t) => (t === "medishield_life" ? "Customer feedback" : "Complaints Officer"),
    schemeFor: (t) => (t === "medishield_life" ? "MediShield Life" : null),
    escalationFallback: "your insurer's external complaints body",
    // The panel benefits MOH describes are for Integrated Shield Plans.
    factFilter: (t, id) => id !== "panel_context" || t === "isp",
    note: null,
    notSureHelp: [
      "Every Singapore Citizen and Permanent Resident has MediShield Life.",
      "If you pay for an upgrade from a private insurer on top of MediShield Life, that's an Integrated Shield Plan. The insurer's name is on your policy.",
      "Cover arranged by your employer, often with a panel of clinics, is employer group insurance. Your HR team can confirm it.",
    ],
    signOff: "Yours faithfully",
  },
  legalFactsPath: "src/domain/regions/sg/legal-facts.ts",
  facts: SG_LEGAL_FACTS,
  statusMeanings: { imposter: "Listed on the insurer's panel, but isn't." },
  outcomeLabels: { out_of_network: "Not on my insurer's panel" },
  outcomeHints: { out_of_network: "They say they aren't on the panel" },
};
