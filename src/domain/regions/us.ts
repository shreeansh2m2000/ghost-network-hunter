// United States: today's behaviour, described as a region. NPI Registry search, the Census geocoder and the
// No Surprises Act letters all stay in their existing modules; this config only points at them.
import { US_STATES } from "../npi/params";
import { STATE_NAME_LIST } from "./us-states";
import { formatPhoneUS } from "./phone";
import { normaliseZipUS } from "./postal";
import type { RegionConfig } from "./types";
import { US_LEGAL_FACTS } from "./us/legal-facts";

export const US_REGION: RegionConfig = {
  id: "US",
  label: "United States",
  flag: "🇺🇸",
  locale: "en-US",
  currency: "USD",
  countryCode: "us",
  phone: { format: formatPhoneUS, placeholder: "(303) 555-0142", hint: "A 10-digit US number." },
  postal: { label: "ZIP code", normalise: normaliseZipUS, placeholder: "80203", numeric: true, required: false, error: "Enter a 5-digit ZIP code." },
  divisions: { label: "State", list: STATE_NAME_LIST.filter((d) => US_STATES.has(d.code)) },
  planTypes: [
    { id: "employer", label: "Through an employer (group plan)" },
    { id: "marketplace", label: "Bought myself (ACA marketplace or direct)" },
    { id: "medicare_advantage", label: "Medicare Advantage" },
    { id: "medicaid", label: "Medicaid" },
    { id: "unknown", label: "Not sure" },
  ],
  insurerLabel: "Plan name",
  insurerPlaceholder: "e.g. Evergreen Choice Silver PPO",
  askTpa: false,
  directoryTerm: "provider directory",
  providerSource: "npi",
  geocoder: "census",
  providerTypes: [],
  mapView: { center: [-98.6, 39.5], zoom: 3.4 },
  distanceUnit: "mi",
  sampleCities: "Denver-area",
  letters: { system: "us" },
  legalFactsPath: "src/domain/regions/us/legal-facts.ts",
  facts: US_LEGAL_FACTS,
};
