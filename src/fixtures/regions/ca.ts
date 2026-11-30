// Fictional Canada sample providers. Every name is invented; the streets are ordinary Toronto and Vancouver streets.
// Phone numbers use the fictional 555-01xx range. Coordinates are approximate street points, so the map works offline.
import type { LatLng } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";
import type { RegionSample } from "./types";

const p = (id: string, name: string, kind: Provider["kind"], specialty: string, line1: string, city: string, state: string, postal: string, phone: string): Provider => ({
  npi: id,
  kind,
  name,
  credential: null,
  specialty,
  address: { line1, line2: null, city, state, zip: postal },
  phone,
  fax: null,
});

export const CA_SAMPLE_PROVIDERS: Provider[] = [
  p("CA-sample-01", "Dr. Elspeth Lanternby", "individual", "Psychiatrist", "100 Queen St W", "Toronto", "Ontario", "M5H 2N2", "(416) 555-0131"),
  p("CA-sample-02", "Dr. Callum Duskwood", "individual", "Psychologist", "455 Spadina Ave", "Toronto", "Ontario", "M5S 2G8", "(416) 555-0132"),
  p("CA-sample-03", "Fogbridge Counselling Centre", "organization", "Clinic or hospital", "2300 Yonge St", "Toronto", "Ontario", "M4P 1E4", "(416) 555-0133"),
  p("CA-sample-04", "Dr. Priya Hollowmere", "individual", "Psychiatrist", "1081 Burrard St", "Vancouver", "British Columbia", "V6Z 1Y6", "(604) 555-0134"),
  p("CA-sample-05", "Wren Ashby", "individual", "Psychotherapist or counsellor", "2525 Commercial Dr", "Vancouver", "British Columbia", "V5N 4C1", "(604) 555-0135"),
  p("CA-sample-06", "Gaslight Clinic", "organization", "Clinic or hospital", "1200 W 73rd Ave", "Vancouver", "British Columbia", "V6P 6G5", "(604) 555-0136"),
];

export const CA_SAMPLE_COORDS: Record<string, LatLng> = {
  "CA-sample-01": { lat: 43.65253, lng: -79.38392 },
  "CA-sample-02": { lat: 43.65778, lng: -79.39963 },
  "CA-sample-03": { lat: 43.70698, lng: -79.39852 },
  "CA-sample-04": { lat: 49.28042, lng: -123.12861 },
  "CA-sample-05": { lat: 49.26199, lng: -123.06952 },
  "CA-sample-06": { lat: 49.20852, lng: -123.13598 },
};

export const CA_SAMPLE: RegionSample = {
  providers: CA_SAMPLE_PROVIDERS,
  coords: CA_SAMPLE_COORDS,
  planName: "Maplewick Life extended health (sample)",
  intlPlanType: "group_insured",
  tpaName: "",
  stateCode: "ON",
  notes: {
    ghost: "Number is not in service",
    phantom: "Waitlist closed until spring",
    imposter: "Office said my plan does not cover this kind of therapist",
    alive: "Intake call booked for Thursday",
  },
};
