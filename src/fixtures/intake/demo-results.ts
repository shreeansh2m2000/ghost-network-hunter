// Fictional canned extraction results for demo mode. They match sample-card.png and sample-directory.png,
// which are rendered by render-samples.mjs. Every plan, name and number is invented; phones use 555-01xx.
import type { ExtractedCard, ExtractedDirectory } from "../../domain/intake/schema";
import sampleCardUrl from "./sample-card.png";
import sampleDirectoryUrl from "./sample-directory.png";

export { sampleCardUrl, sampleDirectoryUrl };

export const DEMO_CARD: ExtractedCard = {
  planName: "Hollowbrook Health Evergreen Choice Silver PPO",
  planType: "marketplace",
  planTypeConfidence: 0.9,
  state: "CO",
  memberServicesPhone: "(303) 555-0190",
  planAddress: "PO Box 0190, Denver, CO 80201",
  notes: "Network: Evergreen PPO. Sample card, not real coverage.",
};

const c = (name: string, credential: string, specialty: string, line1: string, city: string, zip: string, phone: string) => ({
  name,
  credential,
  specialty,
  phone,
  line1,
  city,
  state: "CO",
  zip,
});

export const DEMO_DIRECTORY: ExtractedDirectory = {
  clinicians: [
    c("Amelia J. Thornfield", "PhD", "Psychologist", "1420 Larimer St Ste 300", "Denver", "80202", "(303) 555-0111"),
    c("Edgar Whitlock", "MD", "Psychiatry", "220 E 17th Ave", "Denver", "80203", "(303) 555-0112"),
    c("Mina Harker-Lopez", "LCSW", "Clinical Social Worker", "3001 Federal Blvd", "Denver", "80211", "(303) 555-0113"),
    c("Victor Okonkwo", "LPC", "Professional Counselor", "7800 E Orchard Rd", "Greenwood Village", "80111", "(303) 555-0114"),
    c("Hester Prynne-Walsh", "LCSW", "Clinical Social Worker", "2525 W Alameda Ave", "Denver", "80219", "(303) 555-0119"),
    c("Quentin Marlowe", "LMFT", "Marriage & Family Therapist", "77 Fogg St", "Denver", "80205", "(303) 555-0177"),
  ],
};
