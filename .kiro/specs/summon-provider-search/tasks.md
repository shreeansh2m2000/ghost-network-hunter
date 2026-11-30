# Tasks: Summon (provider search)

- [x] 1. Domain: params sanitiser
  - [x] 1.1 Implement `sanitiseParams` with a whitelist, limit clamping, state validation and NO_CRITERIA. _Req 1.1–1.5_
  - [x] 1.2 Property test: the whitelist is a subset and the limit is within bounds. _Property 5_
- [x] 2. Domain: normalisation
  - [x] 2.1 `formatPhone`, plus a property test for idempotence and format. _Req 2.2, Property 3_
  - [x] 2.2 `normaliseResult` / `normaliseResults` (individual and organisation names, primary taxonomy, LOCATION preference). _Req 2.1, 2.3–2.5_
  - [x] 2.3 Property tests: totality on arbitrary JSON, and location preference. _Properties 1–2_
  - [x] 2.4 `dedupeByNpi`, plus a property test. _Req 2.6, Property 4_
- [x] 3. API proxy `api/npi.ts`: timeout, error normalisation, cache headers, no logging. _Req 1.6–1.8_
  - [x] 3.1 Tests with a mocked fetch (success, timeout, upstream Errors). _Req 1_
- [x] 4. Client `lib/npi.ts`, with a demo-mode fixture branch. _Req 4.1_
- [x] 5. UI: SearchForm with presets and validation; ResultsList; ProviderCard; loading, empty and error states. _Req 3_
- [x] 6. "Add to hunt" action wired to the store, idempotent. _Req 3.5_
- [x] 7. Demo mode toggle, "Load a sample hunt" and sample-data labelling. _Req 4_
- [x] 8. E2E: demo search → add to hunt. _Req 3, 4_
