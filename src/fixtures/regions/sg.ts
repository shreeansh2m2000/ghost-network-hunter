// Fictional Singapore sample providers. Every name is invented; the streets are ordinary Singapore streets, with
// made-up unit numbers. Phone numbers use the obviously fake pattern +65 6000 00xx. Coordinates are approximate.
import type { LatLng } from "../../domain/map/geo";
import type { Provider } from "../../domain/types";
import type { RegionSample } from "./types";

const p = (id: string, name: string, kind: Provider["kind"], specialty: string, line1: string, postal: string, phone: string): Provider => ({
  npi: id,
  kind,
  name,
  credential: null,
  specialty,
  address: { line1, line2: null, city: "Singapore", state: "", zip: postal },
  phone,
  fax: null,
});

export const SG_SAMPLE_PROVIDERS: Provider[] = [
  p("SG-sample-01", "Dr. Serena Nightshade-Tan", "individual", "Psychiatrist", "391 Orchard Road #12-01", "238872", "+65 6000 0011"),
  p("SG-sample-02", "Dr. Darius Fogwell", "individual", "Psychologist", "10 Sinaran Drive #08-20", "307506", "+65 6000 0012"),
  p("SG-sample-03", "Hazel Duskworth", "individual", "Counsellor", "1 Tampines Central 5 #05-01", "529508", "+65 6000 0013"),
  p("SG-sample-04", "Lanternhill Medical Clinic", "organization", "Clinic or hospital", "50 Jurong Gateway Road #04-10", "608549", "+65 6000 0014"),
  p("SG-sample-05", "Dr. Oriel Ashcombe", "individual", "Psychiatrist", "321 Clementi Avenue 3 #02-05", "129905", "+65 6000 0015"),
  p("SG-sample-06", "Gloamwood Clinic", "organization", "Clinic or hospital", "2 Woodlands Square #03-02", "738099", "+65 6000 0016"),
];

export const SG_SAMPLE_COORDS: Record<string, LatLng> = {
  "SG-sample-01": { lat: 1.30393, lng: 103.83224 },
  "SG-sample-02": { lat: 1.32039, lng: 103.84381 },
  "SG-sample-03": { lat: 1.35401, lng: 103.94402 },
  "SG-sample-04": { lat: 1.33307, lng: 103.74301 },
  "SG-sample-05": { lat: 1.31498, lng: 103.76501 },
  "SG-sample-06": { lat: 1.43603, lng: 103.78598 },
};

export const SG_SAMPLE: RegionSample = {
  providers: SG_SAMPLE_PROVIDERS,
  coords: SG_SAMPLE_COORDS,
  planName: "Merlion Mutual Shield Plan (sample)",
  intlPlanType: "isp",
  tpaName: "",
  stateCode: "",
  notes: {
    ghost: "Line goes straight to a fax tone",
    phantom: "Not taking new patients this quarter",
    imposter: "Clinic said it isn't on this insurer's panel",
    alive: "First appointment offered next week",
  },
};
