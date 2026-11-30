// Fictional sample data for demo mode. NPIs start with 9, so they can never match a real NPI (real ones start with 1 or 2).
// Phone numbers use the reserved 555-01xx range.
import type { Provider } from "../domain/types";

const p = (
  npi: string,
  name: string,
  credential: string | null,
  specialty: string,
  line1: string,
  phone: string,
  city = "Denver",
  zip = "80203",
): Provider => ({
  npi,
  kind: "individual",
  name,
  credential,
  specialty,
  address: { line1, line2: null, city, state: "CO", zip },
  phone,
  fax: null,
});

export const SAMPLE_PROVIDERS: Provider[] = [
  p("9000000011", "Amelia Thornfield", "PHD", "Psychologist, Clinical", "1420 Larimer St Ste 300", "(303) 555-0111"),
  p("9000000012", "Edgar Whitlock", "MD", "Psychiatry & Neurology, Psychiatry", "220 E 17th Ave", "(303) 555-0112"),
  p("9000000013", "Mina Harker-Lopez", "LCSW", "Social Worker, Clinical", "3001 Federal Blvd", "(303) 555-0113"),
  p("9000000014", "Victor Okonkwo", "LPC", "Counselor, Mental Health", "7800 E Orchard Rd", "(303) 555-0114", "Greenwood Village", "80111"),
  p("9000000015", "Lenore Vasquez", "PMHNP", "Nurse Practitioner, Psych/Mental Health", "455 Sherman St", "(303) 555-0115"),
  p("9000000016", "Ichabod Reyes", "LMFT", "Marriage & Family Therapist", "1660 S Albion St", "(303) 555-0116"),
  p("9000000017", "Carmilla Nguyen", "PSYD", "Psychologist, Counseling", "950 S Cherry St", "(303) 555-0117"),
  p("9000000018", "Silas Abernathy", "MD", "Psychiatry & Neurology, Child & Adolescent Psychiatry", "13123 E 16th Ave", "(303) 555-0118", "Aurora", "80045"),
  p("9000000019", "Hester Prynne-Walsh", "LCSW", "Social Worker, Clinical", "2525 W Alameda Ave", "(303) 555-0119"),
  p("9000000020", "Rowan Blackwood", "LPC", "Counselor, Professional", "1000 Pearl St", "(303) 555-0120", "Boulder", "80302"),
  p("9000000021", "Ophelia Grant", "PHD", "Psychologist", "8200 E Belleview Ave", "(303) 555-0121", "Englewood", "80111"),
  p("9000000022", "Damien Holloway", "MD", "Psychiatry & Neurology, Psychiatry", "4500 E 9th Ave", "(303) 555-0122"),
];
