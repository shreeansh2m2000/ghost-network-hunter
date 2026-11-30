# Requirements: Summon (provider search)

## Introduction
Users search the federal NPPES NPI Registry for mental-health clinicians and add them to their hunt list. The registry sends no CORS headers, so the browser calls a minimal Vercel proxy at `/api/npi`.

## Glossary
- **NPI:** the 10-digit National Provider Identifier.
- **Provider:** a normalised clinician record used throughout the app.
- **Demo mode:** offline mode that uses bundled fixture data, so judges can try the app without network access.

## Requirement 1: Search proxy
**User story:** As a user, I want to search the official registry from the browser, so that I see real clinicians.

### Acceptance criteria
1. WHEN the client calls `GET /api/npi` with allowed params THEN the proxy SHALL forward only `taxonomy_description, city, state, postal_code, first_name, last_name, limit, skip` plus `version=2.1` to the upstream registry.
2. IF a query param is not in the whitelist THEN the proxy SHALL drop it and never forward it.
3. IF `limit` is missing, non-numeric, or greater than 50 THEN the proxy SHALL clamp it to the range 1 to 50 (default 20).
4. IF `state` is present and is not a valid 2-letter US state or territory code THEN the proxy SHALL return HTTP 400 with `{ "error": { "code": "BAD_STATE", "message": … } }`.
5. IF no search criterion other than `limit`/`skip` is provided THEN the proxy SHALL return HTTP 400 `NO_CRITERIA`.
6. IF the upstream request takes longer than 8 seconds or fails THEN the proxy SHALL return HTTP 502 or 504 with a normalised error JSON.
7. The proxy SHALL set `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` on success.
8. The proxy SHALL NOT log query values.

## Requirement 2: Normalisation
**User story:** As a developer, I want registry JSON normalised into a safe `Provider` type, so that the UI never crashes on odd data.

### Acceptance criteria
1. WHEN a registry result is normalised THEN the system SHALL prefer the `LOCATION` address over `MAILING`.
2. The system SHALL format US phone numbers as `(XXX) XXX-XXXX`, and SHALL return `null` for anything that is not 10 digits (after stripping a leading `1`).
3. The system SHALL build display names for individuals (NPI-1) from first, middle and last name plus credential, and for organisations (NPI-2) from the organisation name.
4. The system SHALL select the primary taxonomy, falling back to the first taxonomy.
5. IF a result is malformed (any shape) THEN normalisation SHALL skip it and SHALL NOT throw.
6. The system SHALL deduplicate results by NPI, keeping the first occurrence and preserving order.

## Requirement 3: Search UI
**User story:** As an anxious user, I want a simple search with mental-health presets, so that I can find clinicians quickly.

### Acceptance criteria
1. The form SHALL offer specialty presets: Psychiatry, Psychologist, Clinical Social Worker, Counselor, Marriage & Family Therapist, Psychiatric Nurse Practitioner.
2. The form SHALL require a state, plus a city or ZIP code.
3. WHILE a search is in flight THE system SHALL show an accessible loading state (`aria-busy`, a "Summoning…" label).
4. WHEN results arrive THEN the system SHALL render cabinet-card provider cards with name, credential, specialty, address, phone and NPI.
5. WHEN the user activates "Add to hunt" THEN the provider SHALL be added to the hunt list once (idempotent), and the button SHALL change to "In your hunt".
6. IF the search returns zero results THEN the system SHALL show an empty state that suggests widening the search.
7. IF the search fails THEN the system SHALL show a plain-language error with a retry action and an offer to use demo mode.

## Requirement 4: Demo mode
**User story:** As a judge, I want a demo that works without network access, so that I can evaluate the full flow quickly.

### Acceptance criteria
1. WHEN demo mode is on THEN search SHALL return bundled fixture providers, filtered by specialty and state.
2. The app SHALL offer "Load a sample hunt", which seeds a realistic hunt log with mixed statuses.
3. The UI SHALL clearly label demo data as sample data.
