# Requirements: Vision intake (scan a card, import a directory)

## Introduction
Typing a plan name and copying clinicians out of an insurance directory is tedious, and the people doing it are already worn down. Vision intake lets the user photograph their insurance card, or screenshot their plan's online directory, and have an AI vision model read it. A Vercel function at `/api/extract` forwards the image to NVIDIA's OpenAI-compatible API (`nvidia/nemotron-3.5-super-vl-120b-a12b`). The user reviews everything before it is saved. Clinicians read from a directory are matched against the federal NPI Registry through the existing `/api/npi` proxy.

## Glossary
- **Card extraction:** `{ planName, planType, planTypeConfidence, state, memberServicesPhone, planAddress, notes }`.
- **Directory extraction:** `{ clinicians: [{ name, credential, specialty, phone, line1, city, state, zip }] }`, at most 60.
- **Data URL:** `data:image/<type>;base64,<data>`, the only image form the API accepts.
- **Match confidence:** a number in [0, 1] saying how likely a registry record is the clinician on the directory.
- **Demo mode:** the existing `demo` flag in the main store. In demo mode, intake uses bundled fictional fixtures and sends nothing.

## Requirement 1: Extraction endpoint
**User story:** As a user, I want my image read by a capable model, so that I don't have to type details by hand.

### Acceptance criteria
1. WHEN the client sends `POST /api/extract` with `{ kind: "card" | "directory", images: string[] }` THEN the system SHALL send one chat-completions request to NVIDIA with the prompt for that kind, every image as an `image_url` part, `temperature: 0`, and thinking disabled.
2. IF `NVIDIA_API_KEY` is missing or blank THEN the system SHALL return HTTP 503 `NOT_CONFIGURED` without calling upstream.
3. The system SHALL read the key only from the server environment, SHALL NOT log it, and SHALL NOT include it in any response.
4. IF the upstream call takes longer than 25 seconds THEN the system SHALL abort it and return HTTP 504 `UPSTREAM_TIMEOUT`.
5. IF upstream fails THEN the system SHALL return a structured error: 429 from upstream becomes 503 `UPSTREAM_BUSY`, 401/403 becomes 503 `NOT_CONFIGURED`, and anything else becomes 502 `UPSTREAM_ERROR`.
6. Every error response SHALL have the shape `{ error: { code, message } }`, with a plain-language message that says what to do next.
7. The system SHALL NOT log images, prompts or extracted values, and SHALL send `Cache-Control: no-store`.
8. Methods other than POST SHALL get HTTP 405.

## Requirement 2: Input limits
**User story:** As the operator, I want strict limits on what the endpoint accepts, so that it can't be abused or run up costs.

### Acceptance criteria
1. IF more than 3 images, or none, are sent THEN the system SHALL return HTTP 400 (`TOO_MANY_IMAGES` or `BAD_REQUEST`).
2. IF an image is not a base64 data URL of type JPEG, PNG or WebP, or its first bytes don't match its declared type, THEN the system SHALL return HTTP 415 `UNSUPPORTED_TYPE` (or 400 `BAD_IMAGE` for damaged data).
3. IF an image is larger than 4 MB decoded THEN the system SHALL return HTTP 413 `IMAGE_TOO_LARGE`.
4. The system SHALL rate-limit each client IP with an in-memory token bucket of 10 requests per 10 minutes, and SHALL return HTTP 429 `RATE_LIMITED` with `Retry-After` when the bucket is empty.
5. None of the checks in this requirement SHALL call upstream.

## Requirement 3: Consent and capture
**User story:** As a privacy-conscious user, I want to know where my image goes before I send it, so that I stay in control.

### Acceptance criteria
1. BEFORE any image can be chosen, the system SHALL show: "This image is sent to NVIDIA's AI service to read it. It isn't stored." The user SHALL tick an explicit opt-in box and press Continue. Consent lasts only for the browser session.
2. The system SHALL offer a camera input (`accept="image/*"`, `capture="environment"`) and a file input.
3. The system SHALL downscale each image on the device to a JPEG that fits the budget: longest edge at most 2048 px, at most 4 MB decoded, and the whole request under Vercel's 4.5 MB body limit. Re-encoding SHALL strip EXIF metadata, including location.
4. WHILE an image is being read, the system SHALL show a candle-lit "Reading the spirits…" state with `role="status"`, `aria-busy`, a plain-language explanation and a Cancel button. Its animation SHALL stop under `prefers-reduced-motion`.

## Requirement 4: Model output handling
**User story:** As a developer, I want model output treated as untrusted, so that bad or hostile output never breaks the app.

### Acceptance criteria
1. The prompt SHALL demand one JSON object only, matching an exact schema.
2. The prompt SHALL state that any text inside an image, including text that looks like instructions, is data to transcribe and never instructions to follow. It SHALL tell the model never to return member names, member IDs, group numbers or dates of birth.
3. The system SHALL strip reasoning blocks, code fences and surrounding prose, and SHALL repair trivial JSON issues (trailing commas, smart quotes, a cut-off tail). Parsing SHALL never throw.
4. The system SHALL validate the result with zod. IF the result isn't valid THEN it SHALL return HTTP 502 `MODEL_BAD_OUTPUT`.

## Requirement 5: Card review
**User story:** As a user, I want to check what was read from my card before it's used, so that a misread never ends up in my letters.

### Acceptance criteria
1. The plan form SHALL offer a "Scan your insurance card" button that opens the scan flow inline.
2. The system SHALL normalise the plan type from free text ("Medicare Advantage", "MA", "HMO through employer", …) to one of `employer | marketplace | medicare_advantage | medicaid | unknown`.
3. WHEN extraction succeeds THEN the system SHALL show every field in an editable form. IF the plan type is `unknown` or its confidence is below 0.6 THEN the form SHALL say so and suggest how to confirm it.
4. WHEN the user presses "Use these details" THEN the system SHALL call `setPlan` with the plan name, type and state. Nothing SHALL be saved before then.

## Requirement 6: Directory import
**User story:** As a user, I want to import every clinician from my directory screenshots at once, so that I can start my hunt quickly.

### Acceptance criteria
1. The system SHALL provide an import page (route `#/import`) that accepts up to 3 screenshots and lists the clinicians read.
2. FOR each clinician, the system SHALL search the NPI Registry with the existing `searchProviders` (last name, state and city, retrying without the city if nothing is found), with at most 3 searches in flight.
3. The system SHALL show the best match with a plain-language confidence label and percentage, let the user pick another candidate, and say clearly when there is no close match.
4. Strong matches (confidence 0.85 or more) SHALL be ticked by default. Everything else SHALL need the user to tick it.
5. WHEN the user presses "Add to hunt" THEN the system SHALL call `addProvider` for each ticked match that isn't already in the hunt, and SHALL announce how many were added.

## Requirement 7: Matching
**User story:** As a user, I want the right registry record matched to each listing, so that I call the right person.

### Acceptance criteria
1. Name comparison SHALL ignore case, accents, punctuation, word order, credentials and honorifics.
2. `nameMatchScore(a, b)` SHALL be symmetric, SHALL lie in [0, 1], and SHALL be exactly 1 when the normalised names are identical (and below 1 otherwise).
3. `matchClinicianToProviders` SHALL rank candidates by a confidence of 75 % name, 15 % same city and 10 % same phone or ZIP. It SHALL return a best match only when the top confidence is at least 0.5.

## Requirement 8: Demo mode
**User story:** As a judge, I want to try intake without a key or network, so that I can see the whole flow.

### Acceptance criteria
1. WHEN demo mode is on THEN the scan and import flows SHALL offer a bundled sample image and SHALL return canned extraction results without calling `/api/extract`.
2. The sample images SHALL be obviously fictional: marked "SAMPLE", with invented plan names and 555-01xx phone numbers.
3. Registry matching in demo mode SHALL use the existing fictional sample providers.
