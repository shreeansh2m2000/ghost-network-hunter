# Design: Multi-region

## Overview
One registry of region configs drives every region-specific choice. Shared screens branch only on the config (`providerSource`, `geocoder`, `letters.system`), so the US path is the existing code, unchanged. New code lives in `src/domain/regions/**`, `src/features/regions/**`, `src/fixtures/regions/**` and `api/geocode-intl.ts`.

## Architecture
```
App ── useActiveRegion() = getRegion(useStore(s => s.region ?? "US"))
 ├─ #/summon  npi ? SummonPage            : ManualSummonPage   (manual entry + sample + import link)
 ├─ #/import  npi ? ImportDirectoryPage   : IntlImportPage     (IntakeConsent → ImagePicker → SpiritReading → confirm list)
 ├─ #/hunt    HuntPage → PlanForm         ─ US: UsPlanForm  | else IntlPlanForm (+ CountryPicker for OTHER)
 ├─ #/map     HauntedMap ─ census: useCoordinates | nominatim: useIntlCoordinates → geocode-intl-client (1 at a time)
 │                                                    └─POST /api/geocode-intl─→ api/geocode-intl.ts (queue ≥1 s) → nominatim.openstreetmap.org/search
 ├─ #/letters US: LettersPage | else IntlLettersPage → domain/regions/letters (facts filtered to verified)
 ├─ RegionSuggestion banner (timezone → suggestion, dismissible)
 └─ Footer → RegionSelect (5 options, CountryPicker) → switchRegion() (stash in gnh.region.v1)
```
Dev: `vite.config.ts` mounts `/api/geocode-intl` as middleware, like the other proxies.

## Data model
```ts
type RegionId = "US" | "IN" | "CA" | "SG" | "OTHER";
type LegalFact = { id: string; text: string; source: string; status: "verified" | "pending" };
interface RegionConfig {
  id: RegionId; label: string; flag: string; locale: string; currency: string;
  phone: { format(input: string): string | null; placeholder: string };
  postal: { label: string; normalise(input: string): string | null; placeholder: string };
  divisions: { label: string; list: readonly { code: string; name: string }[] } | null;
  planTypes: readonly { id: string; label: string }[];
  directoryTerm: string;
  providerSource: "npi" | "manual+screenshot";
  geocoder: "census" | "nominatim";
  countryCode: string | null;                 // Nominatim countrycodes; null for OTHER (chosen at runtime)
  mapView: { center: [number, number]; zoom: number };
  distanceUnit: "mi" | "km";
  idPrefix: string;                           // "IN", "CA", "SG", "XX"
  letters: { system: "us" } | { system: "intl"; forPlan(planType: string): IntlLetterKind[]; recipientFor(planType: string): string; escalationFallback: string };
  legalFactsPath: string;
  facts: readonly LegalFact[];
}
// HuntState additions, all optional (missing region = US):
type HuntState = { /* existing fields */ region?: RegionId; country?: string; intlPlanType?: string; tpaName?: string };
```
Manual provider ids: `^(IN|CA|SG|XX)-[A-Za-z0-9-]{1,64}$`, accepted next to `^\d{10}$`. They reuse the existing `Provider` shape: `address.state` holds the division, `address.zip` the postal code, `specialty` the type label, `credential` and `fax` null.

## Modules
- `regions/ids.ts`: `RegionId`, `REGION_IDS`, `isRegionId`. No imports, so `types.ts` can use it.
- `regions/phone.ts`: `formatPhoneUS`, `formatPhoneIN`, `formatPhoneCA`, `formatPhoneSG`, `formatPhoneIntl` → `string | null`.
- `regions/postal.ts`: `normaliseZipUS`, `normalisePinIN`, `normalisePostalCA`, `normalisePostalSG`, `normalisePostalOther` → `string | null`.
- `regions/divisions.ts`: Indian states and union territories, Canadian provinces and territories.
- `regions/countries.ts`: ISO 3166-1 alpha-2 codes and `countryName(code, locale)` via `Intl.DisplayNames`, falling back to the code.
- `regions/timezone.ts`: `suggestRegionForTimeZone(tz) → RegionId | null`. Never returns `US`.
- `regions/nominatim.ts`: `validateIntlGeocodeBody`, `buildNominatimUrls`, `parseNominatim` (never throws; finite, in-range coordinates only).
- `regions/<id>/legal-facts.ts`: the facts. All non-US facts are pending until the research files mark them VERIFIED with a quote and an official URL. `other/legal-facts.ts` is empty. `us/legal-facts.ts` lists the steering-file facts as metadata; US builders are unchanged.
- `regions/letters/`: `IntlLetterKind = "insurer_complaint" | "escalation" | "parity_request" | "evidence_log"`, `IntlLetterContext`, `validateIntlContext`, `intlEvidenceTable` (no NPI), `buildIntlLetter(kind, ctx, profile)`. Each letter kind names the fact ids it may use; each fact text is a whole sentence, inserted only when verified.
- `regions/{us,in,ca,sg,other}.ts` and `regions/index.ts`: `REGIONS` (ordered), `getRegion(id)`.
- `features/regions/region-store.ts`: persisted `gnh.region.v1` `{ stash, suggestionDismissed }`.
- `features/regions/useRegion.ts`: `useActiveRegion`, `switchRegion(target, country?)`, `loadRegionSample(id)`.
- `features/regions/*.tsx`: `RegionSelect`, `CountryPicker`, `RegionSuggestion`, `IntlPlanForm`, `ManualSummonPage`, `IntlImportPage`, `IntlLettersPage`, `IntlDistanceControls`; hooks `useIntlCoordinates`, client `geocode-intl-client.ts`.
- `fixtures/regions/{in,ca,sg}.ts`: fictional providers, approximate bundled coordinates, fictional demo directory.

## Region switch
`switchRegion(target, country)` snapshots the current hunt (with `isSample`) into `stash[key(current)]`, where `key` is the region id or `OTHER:<cc>`, then loads `stash[key(target)]` or an empty hunt for the target. US keeps no `region` field, so a US hunt serialises exactly as before. `importHunt`, `loadSample` and `reset` clear the optional fields before applying their state, so a US file never inherits another region.

## Letters gating
| Region | Plan type | Letters |
|---|---|---|
| US | any | existing `lettersForPlan`, unchanged |
| IN | individual, employer | complaint, escalation, parity, evidence log |
| IN | PM-JAY | complaint (to PM-JAY grievance redressal), evidence log |
| IN | government scheme | complaint (to the scheme's grievance officer), evidence log |
| CA | group, individual | complaint, escalation, parity, evidence log |
| CA | provincial public | complaint, evidence log |
| SG | Integrated Shield, employer group | complaint, escalation, parity, evidence log |
| SG | MediShield Life | complaint, evidence log |
| Other | private, employer, public | complaint, escalation (generic), evidence log |
| any | not sure | none, with help text |

## Geocoding proxy
`POST /api/geocode-intl` with `{ countrycodes: "in", address: { line1, city, state, postal } }` or `{ countrycodes, postal }`. Response `{ result: { lat, lng, matched } }`. Upstream `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=…` with structured fields, a User-Agent `GhostNetworkHunter/1.0 (+https://github.com/shreeansh2m2000/ghost-network-hunter)`, a 15 s timeout and a module-level queue that spaces upstream calls at least 1 s apart. No logging, `Cache-Control: no-store`.

## Correctness properties (fast-check)
1. **Phone formatters:** for each region, the formatter never throws on any string; every non-null output formats to itself (idempotent); every generated valid number is accepted.
2. **Postal validators:** each validator never throws, accepts every string generated from its grammar, and rejects strings outside it (wrong length, leading 0 for PIN, forbidden letters for CA).
3. **Hunt round trip:** for any hunt with NPI and manual providers and any optional region fields, `parseHunt(serialiseHunt(s))` returns `s` exactly.
4. **Legacy files:** a hunt without `region` parses to a state without `region`, identical to the previous behaviour.
5. **Pending facts never render:** for any context and any fact list with random statuses, no intl builder output contains the text of a pending fact; every verified fact it uses appears verbatim.
6. **No US law outside the US:** no output of any non-US builder contains "300gg-115" or "No Surprises".
7. **No foreign facts in the US:** no US letter output contains the text of any non-US fact.
8. **Region gating:** US letter kinds are never offered outside the US; every offered intl kind either builds a letter or returns a string starting with `ERROR:`.
9. **Nominatim parser:** `parseNominatim` never throws, and every result has finite coordinates with `|lat| ≤ 90` and `|lng| ≤ 180`.
10. **Geocode body validation:** `validateIntlGeocodeBody` never throws, and every accepted body has a two-letter lower-case country code and bounded fields.
11. **Timezone suggestion:** `suggestRegionForTimeZone` never throws and never returns `US`.
12. **Stash round trip:** switching A → B → A restores hunt A exactly.
13. **Demo round trip:** for any real state (hunt, plan fields, demo flag, region stash), stash → demo (with any changes to the demo hunt) → exit restores it exactly; `parseDemoLink` never throws.
14. **Manual providers:** `buildManualProvider` never throws, and every accepted provider has a manual id and a phone and postal code that re-validate.

## Testing
- Property and unit tests next to each domain module (`src/domain/regions/**/*.test.ts`).
- `api/geocode-intl.test.ts` with a mocked fetch: User-Agent, query parameters, spacing of queued calls, validation, timeout and upstream errors.
- Playwright `tests/e2e/regions.spec.ts`: for IN, CA and SG, switch region, load the sample, log a call to Ghost, see map markers, see region letters, axe; for Other, pick Germany, add a manual provider, log a call, see the generic letter, axe.
- All existing unit and e2e tests run unchanged.
- Playwright screenshots of each region for visual review.

## Late additions
- **Verified facts.** `in/legal-facts.ts`, `ca/legal-facts.ts` and `sg/legal-facts.ts` are populated from the research notes; only VERIFIED items with an official URL are `verified`. Facts with ids `ui_<kind>_*` are shown as notes on the letters screen (with a Source link), never inside a letter. The letters screen lists the official source of every fact a letter contains.
- **Per-plan fact filters.** `RegionLetters.factFilter(planType, factId)` limits facts by plan type. India's IRDAI and Ombudsman facts apply to individual and employer policies, the CGRMS route to PM-JAY, and none to CGHS/ESIC. Canada's OLHI facts apply only to insured plans (OLHI excludes ASO plans); ASO, "not sure" and EAP plans escalate to "your employer or plan administrator" (`escalationFallbackFor`). Singapore's MOH panel context applies to Integrated Shield Plans.
- **Plan follow-up questions.** `PlanTypeOption.sub` groups options that share a label under one choice with a follow-up question (Canada: "Is your employer plan insured or self-funded (ASO)?", default "Not sure").
- **Region wording.** `statusMeanings`, `outcomeLabels` and `outcomeHints` change words only (Canada: Imposter means "Not covered / not eligible under my plan"; Singapore: not on the insurer's panel). Status ids and costumes never change.
- **Demo mode.** `domain/regions/demo.ts` (`beginDemo`, `endDemo`, `parseDemoLink`) and `features/demo/`: a header Demo button, a slim "You're exploring with fictional demo data" bar with Exit demo, and `#/<route>?demo=1[&region=..][&country=..]` deep links. The real hunt, plan fields, demo flag and region stash are deep-copied to `gnh.realHuntStash.v1` and restored exactly on exit. "Try the sample hunt" uses the same mechanism; unticking a Demo mode checkbox during a session exits demo. Other's sample is set in Germany.
