# Requirements: Multi-region (US, India, Canada, Singapore, Other country)

## Introduction
Ghost networks are not only a US problem. This feature lets the same hunt, costumes, scorecard and map work in India, Canada, Singapore and any other country, through one region registry. The US experience stays exactly as it is by default: NPI Registry search, Census geocoding and No Surprises Act letters.

Outside the US there is no free public provider registry, so providers are entered by hand or read from a screenshot of the plan's network list. Addresses are geocoded with OpenStreetMap Nominatim through a small proxy that follows its usage policy. Letters outside the US are generic and use only legal facts that have been verified against an official source.

## Glossary
- **Region:** one of `US`, `IN`, `CA`, `SG` or `OTHER`. The region decides labels, validators, plan types, provider source, geocoder and letters.
- **Region config:** the `RegionConfig` object that holds everything region-specific.
- **Other country:** the generic region. The user picks an ISO 3166-1 country, stored with the hunt.
- **Manual provider:** a provider added by hand or from a screenshot, with an id `<PREFIX>-<uuid>` (`IN-`, `CA-`, `SG-`, `XX-`) that can never collide with a 10-digit NPI.
- **Legal fact:** `{ id, text, source, status }` in a region's `legal-facts.ts`. Only facts with `status: "verified"` may be rendered.
- **Directory term:** the region's neutral name for the plan's list, for example "provider directory" (US), "network hospital list" (IN), "panel clinic list" (SG).
- **Stash:** the per-region copy of a hunt kept on the device while another region is active.

## Requirement 1: Region registry
**User story:** As a developer, I want every region-specific rule in one place, so that adding a region never touches the shared screens.

### Acceptance criteria
1. The system SHALL define one `RegionConfig` per region in `src/domain/regions/` (`us.ts`, `in.ts`, `ca.ts`, `sg.ts`, `other.ts`), each with: id, label, flag, locale and currency formatting, phone formatter, postal-code validator, divisions (states, provinces or territories; none for SG and Other), plan types with neutral labels, directory term, provider source, geocoder, letter builders and the path of its `legal-facts.ts`.
2. The registry SHALL list regions in the order US, IN, CA, SG, Other country.
3. The US config SHALL use provider source `"npi"` and geocoder `"census"`; every other config SHALL use `"manual+screenshot"` and `"nominatim"`.
4. WHEN no region has been chosen THEN the system SHALL use the US region, and every US screen, text and flow SHALL be identical to the app before this feature.

## Requirement 2: Validators and formatters
**User story:** As a user outside the US, I want phone numbers and postal codes checked the way my country writes them, so that my evidence is accurate.

### Acceptance criteria
1. The system SHALL format phone numbers per region: US and CA `(XXX) XXX-XXXX`, IN `+91 XXXXX XXXXX` for any 10-digit national number not starting with 0 (written with or without +91, 91 or a trunk 0), SG `+65 XXXX XXXX` for 8 digits starting 3, 6, 8 or 9, Other an E.164-style `+` followed by 8 to 15 digits.
2. IF a phone number is not valid for the region THEN the formatter SHALL return null, and the form SHALL show an error linked with `aria-describedby`.
3. The system SHALL validate postal codes per region: US 5-digit ZIP (optionally ZIP+4), IN 6-digit PIN not starting with 0, CA `A1A 1A1` (normalised to upper case with one space), SG exactly 6 digits, Other free text of at most 12 letters, digits, spaces or hyphens.
4. The validators and formatters SHALL never throw on any input.

## Requirement 3: Region switch and suggestion
**User story:** As a user, I want to choose my region without losing my hunt, so that I can use the app wherever I live.

### Acceptance criteria
1. The footer SHALL show an accessible "Region" selector with five options (🇺🇸 United States, 🇮🇳 India, 🇨🇦 Canada, 🇸🇬 Singapore, Other country…), not in the main navigation.
2. WHEN "Other country" is chosen THEN the system SHALL show a country picker with the full ISO 3166-1 list, named with `Intl.DisplayNames`, and SHALL store the country code with the hunt.
3. The system SHALL persist region preferences in `localStorage` under `gnh.region.v1`.
4. WHEN the user switches region THEN the system SHALL stash the current hunt under its region key (`US`, `IN`, `CA`, `SG` or `OTHER:<cc>`) and restore the stashed hunt of the target region, or an empty one, so that no data is lost and regions are never mixed.
5. WHEN the user switches region while the current hunt has listings THEN the system SHALL first say that the current hunt is kept and comes back when they switch back.
6. WHEN the user imports a hunt file from another region THEN the system SHALL switch to that region and say so.
7. WHEN the browser's time zone suggests a region other than the US (Asia/Kolkata or Asia/Calcutta → India, Canadian zones → Canada, Asia/Singapore → Singapore, other known zones → Other country) and the user has not chosen or dismissed THEN the system SHALL show a dismissible suggestion banner, for example "Looks like you're in India. Switch to India mode?".
8. The system SHALL NOT switch region automatically, and SHALL NOT send the time zone anywhere. US time zones, UTC and unknown values SHALL show no suggestion.

## Requirement 4: Hunt data
**User story:** As a user, I want my exported hunts to keep working, so that old files and new regions coexist.

### Acceptance criteria
1. The hunt state SHALL gain only optional fields: `region`, `country`, `intlPlanType` and `tpaName`. The state or province code SHALL reuse `stateCode`.
2. WHEN a hunt file has no `region` THEN `parseHunt` SHALL treat it as a US hunt and return it exactly as before, without adding the field.
3. `parseHunt` SHALL accept manual provider ids `<PREFIX>-<id>` alongside 10-digit NPIs, and SHALL reject an unknown region or a malformed country code.
4. Status derivation, the scorecard, costumes, the map and letters SHALL work for manual providers without change to their rules.
5. `parseHunt` SHALL never throw.

## Requirement 5: Plan form outside the US
**User story:** As a user outside the US, I want to describe my policy in my country's terms, so that the right letters are offered.

### Acceptance criteria
1. WHILE the region is not US the plan form SHALL ask for insurer name, policy type, the region's division (where it has one) and, for India, the TPA name (optional).
2. The plan types SHALL be neutral labels:
   - IN: Individual or family health policy; Employer / group policy; Ayushman Bharat PM-JAY; Government scheme (e.g. CGHS / ESIC); Not sure.
   - CA: Provincial public plan (e.g. OHIP / MSP); Group or employer extended health benefits; Individual private health insurance; Not sure.
   - SG: MediShield Life; Integrated Shield Plan; Employer group insurance; Not sure.
   - Other: Private health insurance; Employer / group insurance; Public or national scheme; Not sure.
3. WHILE the region is Other country the plan form SHALL show the country picker.

## Requirement 6: Adding providers outside the US
**User story:** As a user outside the US, I want to add the doctors and hospitals my plan lists, so that I can hunt them.

### Acceptance criteria
1. WHILE the region is not US the Summon page SHALL offer manual entry: name, type (psychiatrist, clinical psychologist, hospital or other, as the region labels them), phone, address line, city, division and postal code, validated with the region's rules.
2. WHEN a manual provider is added THEN the system SHALL give it a generated stable id with the region prefix.
3. The system SHALL offer "Import from a directory screenshot" by reusing the existing AI vision intake flow (consent, image picker, spirit reading), SHALL skip NPI Registry matching, and SHALL add only the entries the user ticks, as manual providers.
4. WHILE demo mode is on the import SHALL use a fictional region list and SHALL NOT send anything.
5. WHILE the region is IN, CA or SG the app SHALL show a "Try the <Region> sample hunt" button that loads fictional sample providers with obviously fake numbers. It SHALL NOT be shown in other regions.

## Requirement 7: Map outside the US
**User story:** As a user outside the US, I want my listings on the haunted map, so that I can see where the ghosts gather.

### Acceptance criteria
1. WHEN a listing outside the US needs coordinates THEN the client SHALL call `POST /api/geocode-intl` with one address and the region's `countrycodes`, and the proxy SHALL query OpenStreetMap Nominatim.
2. The proxy SHALL send a custom User-Agent naming the app and https://github.com/shreeansh2m2000/ghost-network-hunter, SHALL make at most 1 upstream request per second through an in-memory queue, and SHALL accept one address per request (no bulk).
3. The client SHALL also send geocode requests one at a time and SHALL cache results by provider id, re-geocoding only when the address changes.
4. The map SHALL show the attribution "© OpenStreetMap contributors".
5. WHEN there are no placed points THEN the map SHALL centre on the region (or chosen country) instead of the US.
6. WHILE the region is not US distances SHALL be shown in kilometres, and the origin SHALL be a postal code (through the same proxy) or the device location.
7. The proxy SHALL validate input, return HTTP 400 `BAD_INPUT` without calling upstream on bad input, 405 for non-POST, 504 on timeout and 502 on upstream failure, SHALL NOT log addresses, and SHALL send `Cache-Control: no-store`.
8. The sample providers SHALL use bundled coordinates and SHALL NOT call the proxy.

## Requirement 8: Legal facts
**User story:** As a user, I want every legal statement in a letter to be checked, so that I never send something wrong.

### Acceptance criteria
1. Every statute name, section, circular, timeline, monetary limit, portal URL and phone number for a non-US region SHALL live only in `src/domain/regions/<id>/legal-facts.ts`, shaped `{ id, text, source, status }`.
2. A fact SHALL be marked `verified` only if `.private/research/india.md` or `.private/research/canada-singapore.md` marks it VERIFIED with a quote and an official URL, and `source` SHALL hold that URL.
3. Letter builders SHALL render only verified facts. IF a fact is pending THEN it SHALL be left out entirely, and the letter SHALL still read correctly.
4. The Other country facts list SHALL be empty.

## Requirement 9: Letters outside the US
**User story:** As a user outside the US, I want letters built from my call log, so that I can complain and escalate with evidence.

### Acceptance criteria
1. WHILE the region is not US the Letters page SHALL show the existing "information, not legal advice" disclaimer above the letters, and SHALL NOT offer any US letter or the § 300gg-115 citation.
2. The letter kinds SHALL be pure builders `(ctx) => string`, returning `ERROR: …` when a required field is missing:
   - (a) a complaint to the insurer's or plan's complaints or grievance officer, with the evidence table;
   - (b) an escalation to the region's ombudsman or dispute body, with the evidence table;
   - (c) a mental-health coverage parity or access request, where the plan type allows it;
   - a neutral evidence log with providers, timestamps and outcomes only.
3. The escalation letter SHALL take the body's name and URL only from verified facts; IF they are not verified THEN it SHALL address "your insurer's external complaints body".
4. WHILE the region is Other country the letters SHALL be generic only (complaint, escalation to "your country's insurance regulator or ombudsman", evidence log), with no citations, regulator names or phone numbers, and the page SHALL show "Find your national insurance regulator or ombudsman and attach this evidence."
5. WHEN the Indian plan type is Ayushman Bharat PM-JAY THEN the complaint SHALL be addressed to PM-JAY grievance redressal instead of an insurer.
6. WHEN the plan type is "Not sure" THEN the page SHALL explain where to find it and offer no letters.
7. The page SHALL say how many legal references are still being verified and left out.

## Requirement 10: Demo mode
**User story:** As a judge or a curious user, I want one click to try the app with fictional data, so that my own hunt is never touched.

### Acceptance criteria
1. The header SHALL show a Demo button on every page and in every region.
2. WHEN the user enters demo THEN the system SHALL save the real hunt, its plan fields, the demo-mode flag and the region stash in a separate persisted slot, load the region's fictional sample and turn demo mode on.
3. WHILE demo is active the system SHALL show a bar "You're exploring with fictional demo data" with an Exit demo button.
4. WHEN the user exits demo THEN the system SHALL restore everything saved exactly and SHALL discard the demo hunt.
5. WHEN the location is `#/<route>?demo=1`, optionally with `region` and `country`, THEN the system SHALL enter demo for that region, SHALL ignore unknown parameters, and SHALL never exit demo by itself.
6. WHILE demo is active, switching region SHALL show that region's sample without touching the saved real data.

## Requirement 11: Region rules from research
### Acceptance criteria
1. IF a Canadian employer plan is self-funded (ASO), or the user is not sure, THEN the system SHALL NOT address the escalation letter to OLHI, and SHALL address it to the employer or plan administrator.
2. The Canadian coverage letter SHALL NOT claim a legal right to mental-health parity.
3. In Canada the Imposter meaning SHALL read "Not covered / not eligible under my plan"; the status id SHALL NOT change.
4. No user-visible text SHALL name the AI vision vendor.
