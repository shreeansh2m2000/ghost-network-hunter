// Any other country. Generic labels, international phone numbers, free-text postal codes, and letters that name no
// law, regulator, ombudsman or phone number.
import type { IntlLetterKind } from "./letters/context";
import { OTHER_LEGAL_FACTS } from "./other/legal-facts";
import { formatPhoneIntl } from "./phone";
import { normalisePostalOther } from "./postal";
import type { RegionConfig } from "./types";

const PRIVATE: IntlLetterKind[] = ["insurer_complaint", "escalation", "evidence_log"];

export const OTHER_NOTE = "Find your national insurance regulator or ombudsman and attach this evidence.";

export const OTHER_REGION: RegionConfig = {
  id: "OTHER",
  label: "Other country",
  flag: "🌐",
  locale: "en",
  currency: null,
  countryCode: null,
  phone: { format: formatPhoneIntl, placeholder: "+49 30 1234567", hint: "Start with + and the country code." },
  postal: { label: "Postal code", normalise: normalisePostalOther, placeholder: "10115", numeric: false, required: false, error: "Use 2 to 12 letters, digits, spaces or hyphens." },
  divisions: null,
  planTypes: [
    { id: "private", label: "Private health insurance" },
    { id: "employer", label: "Employer or group insurance" },
    { id: "public", label: "Public or national health scheme" },
    { id: "unknown", label: "Not sure" },
  ],
  insurerLabel: "Insurer or plan name",
  insurerPlaceholder: "e.g. Nightjar Health Insurance",
  askTpa: false,
  directoryTerm: "insurer's provider list",
  providerSource: "manual+screenshot",
  geocoder: "nominatim",
  providerTypes: [
    { id: "psychiatrist", label: "Psychiatrist", kind: "individual" },
    { id: "psychologist", label: "Psychologist", kind: "individual" },
    { id: "therapist", label: "Therapist or counsellor", kind: "individual" },
    { id: "clinic", label: "Clinic or hospital", kind: "organization" },
    { id: "other", label: "Other", kind: "individual" },
  ],
  mapView: { center: [10, 25], zoom: 1.6 },
  distanceUnit: "km",
  sampleCities: null,
  letters: {
    system: "intl",
    forPlan: (t) => (t === "private" || t === "employer" ? PRIVATE : t === "public" ? ["insurer_complaint", "evidence_log"] : []),
    complaintRecipient: () => "Complaints Department",
    schemeFor: () => null,
    escalationFallback: "your country's insurance regulator or ombudsman",
    note: OTHER_NOTE,
    notSureHelp: [
      "Look at your insurance card or policy document. It names the insurer and the kind of cover.",
      "Cover through a job is usually employer or group insurance.",
      "Cover run by the government for everyone, or for a group of people, is a public or national scheme.",
    ],
    signOff: "Yours faithfully",
  },
  legalFactsPath: "src/domain/regions/other/legal-facts.ts",
  facts: OTHER_LEGAL_FACTS,
};
