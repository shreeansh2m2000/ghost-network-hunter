# Design: Summon (provider search)

## Architecture
```
SearchForm ──> useNpiSearch (lib/npi.ts) ──> GET /api/npi ──> npiregistry.cms.hhs.gov
                     │                           (api/npi.ts uses domain/npi/params.ts)
                     └─> normaliseResults (domain/npi/normalise.ts) ──> Provider[] ──> ResultsList ──> store.addToHunt
Demo mode: lib/npi.ts reads src/fixtures/providers.ts instead of fetching.
```

## Data model
```ts
type Provider = {
  npi: string;            // 10 digits
  kind: "individual" | "organization";
  name: string;           // display name incl. credential
  credential: string | null;
  specialty: string;      // taxonomy description
  address: { line1: string; line2: string | null; city: string; state: string; zip: string } | null;
  phone: string | null;   // (XXX) XXX-XXXX
  fax: string | null;
};
```

## Modules
- `src/domain/npi/params.ts`: `sanitiseParams(input: Record<string, unknown>) => { ok: true, params } | { ok: false, code, message }`. Pure, and shared with the API function.
- `src/domain/npi/normalise.ts`: `normaliseResult(raw: unknown) => Provider | null`, `normaliseResults(raw: unknown) => Provider[]`, `formatPhone(s: unknown) => string | null`, `dedupeByNpi(list) => Provider[]`.
- `api/npi.ts`: Vercel Node function. Builds the upstream URL from the sanitised params, uses `AbortController` with an 8 s timeout, and normalises errors.
- `src/lib/npi.ts`: `searchProviders(query, { demo }) => Promise<Provider[]>`.
- `src/features/summon/*`: `SearchForm`, `ResultsList`, `ProviderCard`.

## Error handling
| Case | Proxy | UI |
|---|---|---|
| Invalid state | 400 BAD_STATE | Field error |
| No criteria | 400 NO_CRITERIA | Field error |
| Upstream timeout | 504 UPSTREAM_TIMEOUT | Retry + demo offer |
| Upstream error/non-JSON | 502 UPSTREAM_ERROR | Retry + demo offer |
| Registry `Errors` array | 400 UPSTREAM_REJECTED | Show message |

## Correctness properties (fast-check)
1. **Total normalisation:** for any JSON value `x`, `normaliseResults(x)` never throws and returns an array.
2. **Location preference:** for any result that has both a LOCATION and a MAILING address, the normalised address equals the LOCATION one.
3. **Phone idempotence:** `formatPhone(formatPhone(s)) === formatPhone(s)` for every string `s` that formats to non-null. The output is either null or matches `^\(\d{3}\) \d{3}-\d{4}$`.
4. **Dedupe:** `dedupeByNpi` is idempotent, output NPIs are unique, and the relative order of first occurrences is preserved.
5. **Whitelist:** for any input record, the keys of the sanitised params are a subset of the whitelist ∪ {version}, and `1 ≤ limit ≤ 50`.

## Testing
- Unit and property tests sit next to the domain modules.
- `api/npi.test.ts` uses a mocked `fetch`.
- A Playwright test covers the search → add-to-hunt flow in demo mode.
