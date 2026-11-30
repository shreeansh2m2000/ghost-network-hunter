// Fictional "Other country" sample (Germany) for demo mode. Every name is invented; the streets are ordinary Berlin
// and Munich streets with made-up house numbers. Phone numbers use the obviously fake pattern +49 30 0000 00xx /
// +49 89 0000 00xx. Coordinates are approximate street points, so the map works offline.
import type { LatLng } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";
import type { RegionSample } from "./types";

const p = (id: string, name: string, kind: Provider["kind"], specialty: string, line1: string, city: string, postal: string, phone: string): Provider => ({
  npi: id,
  kind,
  name,
  credential: null,
  specialty,
  address: { line1, line2: null, city, state: "", zip: postal },
  phone,
  fax: null,
});

export const DE_SAMPLE_PROVIDERS: Provider[] = [
  p("XX-sample-01", "Dr. Mara Duskfield", "individual", "Psychiatrist", "Torstraße 10", "Berlin", "10119", "+49 30 0000 0011"),
  p("XX-sample-02", "Dr. Jonas Nebelhorn", "individual", "Psychologist", "Kastanienallee 20", "Berlin", "10435", "+49 30 0000 0012"),
  p("XX-sample-03", "Fogmoor Clinic", "organization", "Clinic or hospital", "Karl-Marx-Allee 30", "Berlin", "10243", "+49 30 0000 0013"),
  p("XX-sample-04", "Ilse Candlewright", "individual", "Therapist or counsellor", "Leopoldstraße 40", "München", "80802", "+49 89 0000 0014"),
  p("XX-sample-05", "Dr. Felix Schattenberg", "individual", "Psychiatrist", "Sendlinger Straße 50", "München", "80331", "+49 89 0000 0015"),
  p("XX-sample-06", "Lanternhaus Clinic", "organization", "Clinic or hospital", "Rosenheimer Straße 60", "München", "81669", "+49 89 0000 0016"),
];

export const DE_SAMPLE_COORDS: Record<string, LatLng> = {
  "XX-sample-01": { lat: 52.52941, lng: 13.40113 },
  "XX-sample-02": { lat: 52.53803, lng: 13.40919 },
  "XX-sample-03": { lat: 52.51816, lng: 13.43183 },
  "XX-sample-04": { lat: 48.16104, lng: 11.58572 },
  "XX-sample-05": { lat: 48.13509, lng: 11.56856 },
  "XX-sample-06": { lat: 48.12661, lng: 11.59876 },
};

export const DE_SAMPLE: RegionSample = {
  providers: DE_SAMPLE_PROVIDERS,
  coords: DE_SAMPLE_COORDS,
  planName: "Nightjar Health Insurance (sample)",
  intlPlanType: "private",
  tpaName: "",
  stateCode: "",
  country: "DE",
  notes: {
    ghost: "Number is not in service",
    phantom: "No new patients until next quarter",
    imposter: "Practice said it doesn't accept this insurer",
    alive: "Appointment offered for next week",
  },
};
