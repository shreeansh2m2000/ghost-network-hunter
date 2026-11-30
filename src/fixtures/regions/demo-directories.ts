// Fictional "read from a screenshot" results for demo mode outside the US. Nothing is sent anywhere in demo mode.
// Every name is invented; phone numbers use obviously fake patterns.
import type { ExtractedClinician } from "../../domain/intake/schema";
import type { RegionId } from "../../domain/regions/ids";

const c = (name: string, specialty: string, phone: string, line1: string, city: string, zip: string): ExtractedClinician => ({
  name,
  credential: "",
  specialty,
  phone,
  line1,
  city,
  state: "",
  zip,
});

export const DEMO_INTL_DIRECTORY: Record<Exclude<RegionId, "US">, ExtractedClinician[]> = {
  IN: [
    c("Dr. Ishaan Gloamwood", "Psychiatrist", "+91 90000 00021", "5, Church Street", "Bengaluru", "560001"),
    c("Nightingale Neuro Hospital", "Hospital", "+91 90000 00022", "18, Bellary Road, Hebbal", "Bengaluru", "560024"),
    c("Dr. Tara Fogarty-Iyer", "Clinical psychologist", "+91 90000 00023", "3, Linking Road, Khar West", "Mumbai", "400052"),
    c("Dr. Neel Hollowbrook", "Psychiatrist", "0 90000 0002", "12, Marine Drive", "Mumbai", "400020"),
  ],
  CA: [
    c("Dr. Imogen Fairweather", "Psychiatrist", "(416) 555-0141", "200 Bloor St E", "Toronto", "M4W 1E6"),
    c("Lanternway Counselling", "Counselling clinic", "(416) 555-0142", "1000 Gerrard St E", "Toronto", "M4M 3G6"),
    c("Dr. Silas Wexford", "Psychologist", "(604) 555-0143", "900 W Broadway", "Vancouver", "V5Z 1K5"),
    c("Hollow Pines Clinic", "Clinic", "(604) 555-01", "3300 Main St", "Vancouver", "V5V 3M8"),
  ],
  SG: [
    c("Dr. Vera Lim-Ashdown", "Psychiatrist", "+65 6000 0021", "6 Napier Road #05-12", "Singapore", "258499"),
    c("Mistral Mind Clinic", "Clinic", "+65 6000 0022", "1 Raffles Place #20-01", "Singapore", "048616"),
    c("Rowan Teo-Blackmere", "Counsellor", "+65 6000 0023", "10 Tampines Central 1 #04-01", "Singapore", "529536"),
    c("Dr. Felix Ong-Nightly", "Psychologist", "+65 1234", "38 Irrawaddy Road #09-01", "Singapore", "329563"),
  ],
  OTHER: [
    c("Dr. Mara Duskfield", "Psychiatrist", "+49 30 0000001", "Sample Street 1", "Sampleton", "10115"),
    c("Fogmoor Clinic", "Clinic", "+49 30 0000002", "Sample Street 2", "Sampleton", "10117"),
    c("Ilse Candlewright", "Psychotherapist", "+49 30 0000003", "Sample Street 3", "Sampleton", "10119"),
  ],
};
