// India. No free public registry of clinicians, so providers are added by hand or from a screenshot.
import { INDIA_STATES } from "./divisions";
import { IN_LEGAL_FACTS } from "./in/legal-facts";
import type { IntlLetterKind } from "./letters/context";
import { formatPhoneIN } from "./phone";
import { normalisePinIN } from "./postal";
import type { RegionConfig } from "./types";

const FULL: IntlLetterKind[] = ["insurer_complaint", "escalation", "parity_request", "evidence_log"];

const SCHEME_FACTS = new Set(["scheme_grievance_route", "ui_complaint_pmjay_helpline"]);

export const IN_REGION: RegionConfig = {
  id: "IN",
  label: "India",
  flag: "🇮🇳",
  locale: "en-IN",
  currency: "INR",
  countryCode: "in",
  phone: { format: formatPhoneIN, placeholder: "+91 90000 00012", hint: "A 10-digit Indian number, with or without +91." },
  postal: { label: "PIN code", normalise: normalisePinIN, placeholder: "560001", numeric: true, required: true, error: "Enter a 6-digit PIN code." },
  divisions: { label: "State or union territory", list: INDIA_STATES },
  planTypes: [
    { id: "individual", label: "Individual or family health policy" },
    { id: "employer", label: "Employer / group policy" },
    { id: "pmjay", label: "Ayushman Bharat PM-JAY" },
    { id: "govt_scheme", label: "Government scheme (e.g. CGHS / ESIC)" },
    { id: "unknown", label: "Not sure" },
  ],
  insurerLabel: "Insurer name",
  insurerPlaceholder: "e.g. Lanternlight General Insurance",
  askTpa: true,
  directoryTerm: "network hospital list",
  providerSource: "manual+screenshot",
  geocoder: "nominatim",
  providerTypes: [
    { id: "psychiatrist", label: "Psychiatrist", kind: "individual" },
    { id: "clinical_psychologist", label: "Clinical psychologist", kind: "individual" },
    { id: "hospital", label: "Hospital", kind: "organization" },
    { id: "other", label: "Other", kind: "individual" },
  ],
  mapView: { center: [79.0, 22.5], zoom: 3.6 },
  distanceUnit: "km",
  sampleCities: "Bengaluru and Mumbai",
  letters: {
    system: "intl",
    forPlan: (t) => (t === "individual" || t === "employer" ? FULL : t === "pmjay" || t === "govt_scheme" ? ["insurer_complaint", "evidence_log"] : []),
    complaintRecipient: (t) => (t === "pmjay" || t === "govt_scheme" ? "Grievance Redressal" : "Grievance Redressal Officer"),
    schemeFor: (t) => (t === "pmjay" ? "Ayushman Bharat PM-JAY" : null),
    escalationFallback: "your insurer's external complaints body",
    // IRDAI and Ombudsman rules apply to insurers; PM-JAY has its own grievance system; CGHS/ESIC routes aren't verified.
    factFilter: (t, id) =>
      t === "individual" || t === "employer" ? !SCHEME_FACTS.has(id) : t === "pmjay" ? SCHEME_FACTS.has(id) : false,
    note: null,
    notSureHelp: [
      "Look at your policy document or e-card. The insurer's name and the policy type are printed on it.",
      "If your employer arranged the cover, it's usually a group policy. Your HR team can confirm it.",
      "If you have a PM-JAY (Ayushman) card, or a CGHS or ESIC card, choose that scheme.",
      "If your hospital bills go through a third-party administrator (TPA), its name is on the e-card too.",
    ],
    signOff: "Yours faithfully",
  },
  legalFactsPath: "src/domain/regions/in/legal-facts.ts",
  facts: IN_LEGAL_FACTS,
};
