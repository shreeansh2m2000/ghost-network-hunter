// Fictional India sample providers for the "Try the India sample hunt" button. Every name is invented; the streets
// are ordinary Bengaluru and Mumbai streets, with made-up door numbers. Phone numbers use the obviously fake
// pattern +91 90000 000xx. Coordinates are approximate locality points, so the map works offline.
import type { LatLng } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";
import type { RegionSample } from "./types";

const p = (id: string, name: string, kind: Provider["kind"], specialty: string, line1: string, city: string, state: string, pin: string, phone: string): Provider => ({
  npi: id,
  kind,
  name,
  credential: null,
  specialty,
  address: { line1, line2: null, city, state, zip: pin },
  phone,
  fax: null,
});

export const IN_SAMPLE_PROVIDERS: Provider[] = [
  p("IN-sample-01", "Dr. Anaya Lanternwala", "individual", "Psychiatrist", "14, 100 Feet Road, Indiranagar", "Bengaluru", "Karnataka", "560038", "+91 90000 00011"),
  p("IN-sample-02", "Dr. Kabir Duskmore", "individual", "Clinical psychologist", "22, 11th Main Road, Jayanagar 4th Block", "Bengaluru", "Karnataka", "560011", "+91 90000 00012"),
  p("IN-sample-03", "Candlewick Mind Hospital", "organization", "Hospital", "7, Hosur Road, Koramangala", "Bengaluru", "Karnataka", "560034", "+91 90000 00013"),
  p("IN-sample-04", "Dr. Meera Hollowell", "individual", "Psychiatrist", "31, Hill Road, Bandra West", "Mumbai", "Maharashtra", "400050", "+91 90000 00014"),
  p("IN-sample-05", "Dr. Rohan Ashgrove", "individual", "Clinical psychologist", "9, Ranade Road, Dadar West", "Mumbai", "Maharashtra", "400028", "+91 90000 00015"),
  p("IN-sample-06", "Mistgate Wellness Hospital", "organization", "Hospital", "40, Andheri-Kurla Road, Andheri East", "Mumbai", "Maharashtra", "400069", "+91 90000 00016"),
];

export const IN_SAMPLE_COORDS: Record<string, LatLng> = {
  "IN-sample-01": { lat: 12.97194, lng: 77.64115 }, // Indiranagar
  "IN-sample-02": { lat: 12.92933, lng: 77.58262 }, // Jayanagar 4th Block
  "IN-sample-03": { lat: 12.93518, lng: 77.62448 }, // Koramangala
  "IN-sample-04": { lat: 19.05444, lng: 72.83398 }, // Bandra West
  "IN-sample-05": { lat: 19.02133, lng: 72.84243 }, // Dadar West
  "IN-sample-06": { lat: 19.11364, lng: 72.86973 }, // Andheri East
};

export const IN_SAMPLE: RegionSample = {
  providers: IN_SAMPLE_PROVIDERS,
  coords: IN_SAMPLE_COORDS,
  planName: "Lanternlight General Insurance (sample)",
  intlPlanType: "individual",
  tpaName: "Fogline Health TPA (sample)",
  stateCode: "KA",
  notes: {
    ghost: "Number rings to a closed office",
    phantom: "Front desk said no new patients until next month",
    imposter: "Billing said this policy isn't accepted for cashless treatment here",
    alive: "Appointment offered for next Tuesday",
  },
};
