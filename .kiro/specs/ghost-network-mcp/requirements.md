# Requirements Document

## Introduction

A stdio MCP server (`mcp/ghost-network/`) that exposes the Ghost Network Hunter's domain logic as callable tools for AI agents (Kiro, Kiro Crew, and any MCP-compatible client). The server wraps existing pure functions from `src/domain/` — it does not duplicate them. Six tools cover provider search, status derivation, ghost-rate calculation, business-day arithmetic, and letter drafting. One resource exposes the allowed statutory facts. Privacy rules from the broader project apply: no PHI in logs, no secrets in source.

## Glossary

- **MCP_Server**: The stdio MCP server process defined in `mcp/ghost-network/index.ts`, started via `npm run mcp`.
- **Tool**: An MCP-protocol callable function registered by the MCP_Server and invoked by an AI agent.
- **Resource**: An MCP-protocol readable artifact registered by the MCP_Server and readable by an AI agent.
- **Domain_Layer**: The pure TypeScript modules under `src/domain/` (`status.ts`, `scorecard.ts`, `business-days.ts`, `letters/builders.ts`, `letters/context.ts`, `npi/params.ts`, `npi/normalise.ts`, `npi/presets.ts`).
- **NPPES_API**: The upstream NPI registry at `https://npiregistry.cms.hhs.gov/api/?version=2.1`.
- **Proxy**: The Vercel serverless function at `api/npi.ts` that forwards whitelisted params to the NPPES_API; also acceptable to call the NPPES_API directly from the MCP_Server in environments where the proxy is not running.
- **Zod_Schema**: An input validation schema defined with the Zod library, applied before any domain call.
- **CallToolResult**: The MCP SDK result shape returned by every Tool call, containing either a content array (success) or an `isError: true` flag with a structured error payload.
- **Provider**: The normalised provider record type defined in `src/domain/types.ts`.
- **Attempt**: The call-attempt record type defined in `src/domain/types.ts`.
- **Status**: The union type `"uncalled" | "haunting" | "alive" | "ghost" | "phantom" | "imposter"` defined in `src/domain/types.ts`.
- **Tally**: The `Record<Status, number>` type defined in `src/domain/scorecard.ts`.
- **LetterKind**: The union type `"network_status" | "cost_sharing" | "state_complaint" | "evidence_complaint"` defined in `src/domain/letters/context.ts`.
- **LetterContext**: The interface defined in `src/domain/letters/context.ts` describing all fields required to build a letter.
- **EvidenceItem**: `{ provider: Provider; status: Status; attempts: Attempt[] }` as defined in `src/domain/letters/context.ts`.
- **PlanType**: The union type `"employer" | "marketplace" | "medicare_advantage" | "medicaid" | "unknown"` defined in `src/domain/types.ts`.
- **PHI**: Protected health information — in this context, any patient name, insurance plan detail, or health-seeking query value.
- **Legal_Facts_Resource**: The MCP resource with URI `ghost-network://legal-facts` exposing the statutory facts, plan-type scope, disclaimer text, letter descriptions, and `LetterContext` field list from `.kiro/steering/legal-and-letters.md`.

---

## Requirements

### Requirement 1: Tool registry — `search_providers`

**User Story:** As an AI agent, I want to search for mental-health providers by specialty, location, and name so that I can present options to a user looking for in-network care.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Tool named `search_providers` with a Zod_Schema that accepts: `presetId` (string, required), `state` (two-letter US state code, required), `city` (string, optional), `zip` (five-digit or nine-digit string, optional), `lastName` (string, optional).
2. WHEN `search_providers` is called with a valid `presetId`, THE MCP_Server SHALL resolve the matching `SpecialtyPreset` using `presetById` from `src/domain/npi/presets.ts` and SHALL use the preset's `query` and `match` values when constructing the upstream request.
3. WHEN `search_providers` is called, THE MCP_Server SHALL pass the assembled parameters through `sanitiseParams` from `src/domain/npi/params.ts` before making any HTTP request.
4. WHEN `sanitiseParams` returns `{ ok: true }`, THE MCP_Server SHALL fetch from the NPPES_API (or Proxy) and SHALL normalise the response body with `normaliseResults` from `src/domain/npi/normalise.ts`, passing the preset's `match` regex.
5. WHEN `search_providers` completes successfully, THE MCP_Server SHALL return a `CallToolResult` whose content is a JSON array of `Provider` objects.
6. IF the HTTP request does not complete within 8 seconds, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `TIMEOUT`.
7. IF `sanitiseParams` returns `{ ok: false }`, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and the sanitisation error code (`BAD_STATE`, `NO_CRITERIA`, or `BAD_INPUT`) without logging any input value.
8. IF `presetById` returns `undefined` for the supplied `presetId`, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `UNKNOWN_PRESET`.
9. THE MCP_Server SHALL NOT forward any HTTP query parameter that is not in the allowed list (`taxonomy_description`, `city`, `state`, `postal_code`, `first_name`, `last_name`, `limit`, `skip`, `enumeration_type`).
10. THE `search_providers` Tool description field SHALL state: what the tool does, the meaning of each input parameter, that `presetId` must be a value from the `SPECIALTY_PRESETS` list, that `state` must be a two-letter code, the 8-second timeout, and the error codes the tool may return.

---

### Requirement 2: Tool registry — `get_provider`

**User Story:** As an AI agent, I want to look up a single provider by NPI so that I can retrieve their current details before drafting a letter.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Tool named `get_provider` with a Zod_Schema that accepts `npi` (string matching `/^\d{10}$/`, required).
2. WHEN `get_provider` is called with a valid 10-digit NPI, THE MCP_Server SHALL fetch from the NPPES_API (or Proxy) using `enumeration_type=NPI-1` and the supplied NPI as a search term, with an 8-second timeout.
3. WHEN the upstream response contains a matching result, THE MCP_Server SHALL normalise it with `normaliseResult` and SHALL return a `CallToolResult` with the `Provider` object as JSON content.
4. IF the upstream response contains no matching result or `normaliseResult` returns `null`, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `NOT_FOUND`.
5. IF the HTTP request does not complete within 8 seconds, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `TIMEOUT`.
6. THE MCP_Server SHALL NOT log the NPI value in any log output.
7. THE `get_provider` Tool description field SHALL state: what the tool does, that `npi` must be exactly 10 digits, the 8-second timeout, and the error codes `NOT_FOUND` and `TIMEOUT`.

---

### Requirement 3: Tool registry — `derive_status`

**User Story:** As an AI agent, I want to derive a provider's status from their call-attempt history so that I can report whether a listing is alive, a ghost, a phantom, or an imposter.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Tool named `derive_status` with a Zod_Schema that accepts `attempts` (an array of objects each with `id: string`, `at: string` (ISO 8601 timestamp), `outcome: Outcome`, `note: string`).
2. WHEN `derive_status` is called with a valid `attempts` array, THE MCP_Server SHALL call `deriveStatus` from `src/domain/status.ts` and SHALL return a `CallToolResult` with JSON content `{ status: Status, label: string, meaning: string }`, where `label` and `meaning` come from `STATUS_LABEL` and `STATUS_MEANING`.
3. WHEN `derive_status` is called with an empty `attempts` array, THE MCP_Server SHALL return `{ status: "uncalled", label: "Not called yet", meaning: "No calls logged yet." }`.
4. IF the Zod_Schema rejects any element of `attempts` (invalid `outcome` value or malformed `at` string), THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `INVALID_INPUT`.
5. THE `derive_status` Tool description field SHALL state: what the tool does, the valid values for `outcome`, that `at` must be an ISO 8601 timestamp, and that the same input always yields the same output.

---

### Requirement 4: Tool registry — `ghost_rate`

**User Story:** As an AI agent, I want to calculate the ghost rate for a set of provider statuses so that I can summarise how many directory listings failed.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Tool named `ghost_rate` with a Zod_Schema that accepts `statuses` (an array of `Status` values).
2. WHEN `ghost_rate` is called with a valid `statuses` array, THE MCP_Server SHALL call `tally` and `ghostRate` from `src/domain/scorecard.ts` and `summaryLine` from `src/domain/scorecard.ts`, and SHALL return a `CallToolResult` with JSON content `{ rate: number | null, summary: string, tally: Tally }`.
3. WHEN `statuses` is an empty array, THE MCP_Server SHALL return `{ rate: null, summary: "Not enough calls yet. Log some calls to see your ghost rate.", tally: <all-zero Tally> }`.
4. IF the Zod_Schema rejects any element of `statuses` (value not in the `Status` union), THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `INVALID_INPUT`.
5. THE `ghost_rate` Tool description field SHALL state: what the tool does, all valid `Status` values, that `rate` is `null` when no statuses have been resolved, and what "resolved" means (alive, ghost, phantom, or imposter).

---

### Requirement 5: Tool registry — `next_business_day`

**User Story:** As an AI agent, I want to calculate the next US business day after a given date so that I can compute letter reply-by dates without asking the user to do date arithmetic.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Tool named `next_business_day` with a Zod_Schema that accepts `isoDate` (string matching `YYYY-MM-DD` format, required).
2. WHEN `next_business_day` is called with a valid ISO date, THE MCP_Server SHALL call `nextBusinessDay` from `src/domain/business-days.ts` and SHALL return a `CallToolResult` with JSON content `{ result: string }` where `result` is the ISO date of the next US business day.
3. IF `isoDate` does not pass `isValidIsoDate` from `src/domain/business-days.ts`, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `INVALID_DATE`.
4. THE `next_business_day` Tool description field SHALL state: what the tool does, that the input must be a valid YYYY-MM-DD calendar date, that the result excludes weekends and US federal holidays (with observed-date rules), and the error code `INVALID_DATE`.

---

### Requirement 6: Tool registry — `draft_letter`

**User Story:** As an AI agent, I want to generate a pre-filled legal letter from a hunt log so that I can give a user a ready-to-send document without composing statutory language myself.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Tool named `draft_letter` with a Zod_Schema that accepts `kind` (`LetterKind`, required) and `context` (an object matching the `LetterContext` shape, required).
2. WHEN `draft_letter` is called, THE MCP_Server SHALL call `lettersForPlan` from `src/domain/letters/context.ts` with `context.planType` and SHALL verify that `kind` is in the returned list before proceeding.
3. IF `kind` is not in `lettersForPlan(context.planType)`, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `PLAN_SCOPE_VIOLATION`, without calling `buildLetter`.
4. WHEN plan-type scope is satisfied, THE MCP_Server SHALL call `validateContext` from `src/domain/letters/context.ts`; if `validateContext` returns an `ERROR:`-prefixed string, THE MCP_Server SHALL return a `CallToolResult` with `isError: true`, error code `VALIDATION_ERROR`, and the `ERROR:` message as the detail.
5. WHEN both scope and validation pass, THE MCP_Server SHALL call `buildLetter` from `src/domain/letters/builders.ts` and SHALL return a `CallToolResult` with JSON content `{ text: string }`.
6. IF `context.planType` is `medicare_advantage` or `medicaid`, THEN THE MCP_Server SHALL NEVER return a `CallToolResult` whose `text` field contains the string `"300gg-115"`.
7. IF the Zod_Schema rejects the input (malformed `context` or unknown `kind`), THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true` and error code `INVALID_INPUT`.
8. THE `draft_letter` Tool description field SHALL state: what the tool does; all four valid `kind` values and when each applies; that `medicare_advantage` and `medicaid` plan types support only `evidence_complaint`; that `employer` and `marketplace` support `network_status`, `cost_sharing`, and `state_complaint`; which `LetterContext` fields are required per `kind`; and the error codes `PLAN_SCOPE_VIOLATION`, `VALIDATION_ERROR`, and `INVALID_INPUT`.

---

### Requirement 7: Resource — `ghost-network://legal-facts`

**User Story:** As an AI agent, I want to read the allowed statutory facts before drafting a letter so that I do not invent statute text, case citations, or regulatory numbers.

#### Acceptance Criteria

1. THE MCP_Server SHALL register a Resource with URI `ghost-network://legal-facts` and MIME type `text/markdown`.
2. WHEN an MCP client reads `ghost-network://legal-facts`, THE MCP_Server SHALL return the full content of `.kiro/steering/legal-and-letters.md` including the disclaimer text, all statute facts, the plan-type scope table, the three letter template descriptions, the `LetterContext` required fields block, and the letter builder rules.
3. THE resource description SHALL state that this resource contains the only statute citations, phone numbers, and regulatory facts the agent is permitted to include in a drafted letter.

---

### Requirement 8: Structured errors

**User Story:** As an AI agent, I want every failure to be returned as a structured MCP error so that I can handle failures programmatically without parsing free-text error messages.

#### Acceptance Criteria

1. THE MCP_Server SHALL return all tool failures as a `CallToolResult` with `isError: true` and a JSON content payload of the shape `{ code: string, message: string }`.
2. THE MCP_Server SHALL use exactly these error codes and no others:

   | Code | Trigger |
   |------|---------|
   | `UNKNOWN_PRESET` | `presetId` not found in `SPECIALTY_PRESETS` |
   | `BAD_STATE` | State code not in the US state set |
   | `NO_CRITERIA` | No searchable criteria provided |
   | `BAD_INPUT` | Malformed ZIP or other sanitisation failure |
   | `TIMEOUT` | HTTP request exceeded 8 seconds |
   | `NOT_FOUND` | NPI lookup returned no matching provider |
   | `INVALID_INPUT` | Zod schema validation failure on any tool |
   | `INVALID_DATE` | `isoDate` fails `isValidIsoDate` |
   | `PLAN_SCOPE_VIOLATION` | `kind` not permitted for `context.planType` |
   | `VALIDATION_ERROR` | `validateContext` returned an `ERROR:` string |
   | `FETCH_ERROR` | HTTP request failed for any reason other than timeout |

3. THE MCP_Server SHALL NOT include query values (names, ZIP codes, NPIs, plan details) in any error `message` field or in any log output.
4. IF an unexpected exception propagates to a tool handler, THEN THE MCP_Server SHALL return a `CallToolResult` with `isError: true`, error code `FETCH_ERROR` (or the nearest applicable code), and a message that does not contain any input value.

---

### Requirement 9: Privacy and no-logging invariants

**User Story:** As a privacy-conscious user whose agent calls this server, I want to be sure that no personally identifiable or health-seeking information is written to logs or persisted anywhere.

#### Acceptance Criteria

1. THE MCP_Server SHALL NOT write to any log the value of any tool input parameter (provider name, NPI, ZIP code, city, patient name, plan name, or any `LetterContext` field).
2. THE MCP_Server SHALL NOT persist any tool input or output to disk, a database, or any external service.
3. WHEN structured error codes are emitted, THE MCP_Server SHALL emit only the code and a static message template with no interpolated input values.
4. THE MCP_Server SHALL NOT make any HTTP request other than to the NPPES_API (or its Proxy at `api/npi`) and SHALL NOT transmit any data to third-party services.

---

### Requirement 10: Reuse mandate — no duplicated domain logic

**User Story:** As a maintainer, I want all MCP tool logic to delegate to the existing domain modules so that a bug fix in `src/domain/` automatically applies to MCP callers without a second change.

#### Acceptance Criteria

1. THE MCP_Server SHALL import `sanitiseParams` and `ALLOWED_PARAMS` from `src/domain/npi/params.ts` and SHALL NOT reimplement parameter whitelisting.
2. THE MCP_Server SHALL import `normaliseResults` and `normaliseResult` from `src/domain/npi/normalise.ts` and SHALL NOT reimplement provider normalisation.
3. THE MCP_Server SHALL import `SPECIALTY_PRESETS` and `presetById` from `src/domain/npi/presets.ts` and SHALL NOT define its own specialty list.
4. THE MCP_Server SHALL import `deriveStatus`, `STATUS_LABEL`, and `STATUS_MEANING` from `src/domain/status.ts` and SHALL NOT reimplement status derivation.
5. THE MCP_Server SHALL import `tally`, `ghostRate`, and `summaryLine` from `src/domain/scorecard.ts` and SHALL NOT reimplement ghost-rate calculation.
6. THE MCP_Server SHALL import `buildLetter` from `src/domain/letters/builders.ts` and SHALL NOT reimplement letter construction.
7. THE MCP_Server SHALL import `lettersForPlan`, `validateContext`, `LetterContext`, and `LetterKind` from `src/domain/letters/context.ts` and SHALL NOT reimplement plan-type scope or letter validation.
8. THE MCP_Server SHALL import `nextBusinessDay` and `isValidIsoDate` from `src/domain/business-days.ts` and SHALL NOT reimplement business-day calculation.

---

### Requirement 11: LLM-oriented tool descriptions

**User Story:** As an AI agent, I want each tool's `description` field to tell me exactly how to call it correctly so that I can invoke it on the first attempt without trial-and-error.

#### Acceptance Criteria

1. THE MCP_Server SHALL set a non-empty `description` on every registered Tool and on the Legal_Facts_Resource.
2. WHEN a tool accepts an enum parameter (`outcome`, `Status`, `LetterKind`, `PlanType`), THE description SHALL enumerate all valid values inline.
3. WHEN a tool has required versus optional parameters, THE description SHALL identify which are required and which are optional.
4. WHEN a tool can return an error, THE description SHALL name each possible error code and the condition that triggers it.
5. THE description for `draft_letter` SHALL explicitly state that `medicare_advantage` and `medicaid` contexts MUST use `kind: "evidence_complaint"` and that any other kind will return `PLAN_SCOPE_VIOLATION`.

---

### Requirement 12: npm script and MCP registration

**User Story:** As a developer or agent-runtime operator, I want a single command to start the MCP server and a machine-readable registration so that the server is usable without manual wiring.

#### Acceptance Criteria

1. THE `package.json` in the workspace root SHALL contain a script `"mcp": "tsx mcp/ghost-network/index.ts"` that starts the MCP_Server via stdio.
2. THE file `.kiro/settings/mcp.json` SHALL register the server with an entry of the form `{ "ghost-network": { "command": "npm", "args": ["run", "mcp"], "type": "stdio" } }`.
3. WHEN `npm run mcp` is executed, THE MCP_Server SHALL start, register all six Tools and the Legal_Facts_Resource, and begin listening on stdio without exiting immediately.
4. THE MCP_Server entry point SHALL be `mcp/ghost-network/index.ts`.

---

## Correctness Properties

The following properties SHALL be verified with Vitest + fast-check in `mcp/ghost-network/*.test.ts`. They test the MCP layer's integration with the Domain_Layer, not the domain functions themselves.

### Property 1: `sanitiseParams` round-trip on valid tool inputs

For any combination of `state` drawn from the valid US state set, a non-empty `taxonomy_description` string, and an optional non-empty `city` string, calling `sanitiseParams` with those values SHALL return `{ ok: true }`. The result `params` object SHALL contain a `limit` key with a numeric string value between `"1"` and `"50"`.

**Testable:** yes — property (invariant: valid inputs always pass sanitisation; output shape is bounded).

### Property 2: Citation scope for `draft_letter`

For any `LetterContext` whose `planType` is `"medicare_advantage"` or `"medicaid"`, calling `buildLetter` with any `LetterKind` returned by `lettersForPlan(planType)` SHALL return a string that does not contain the substring `"300gg-115"`.

**Testable:** yes — property (invariant: plan-type gate never allows the statute citation to appear for restricted plan types).

### Property 3: `deriveStatus` determinism

For any non-empty array of valid `Attempt` objects, calling `deriveStatus` twice with the same array SHALL return the same `Status` value both times. Shuffling the array SHALL also return the same `Status` value.

**Testable:** yes — property (confluence: input order does not affect output).

### Property 4: `ghost_rate` output bounds

For any non-empty array of valid `Status` values, the `rate` returned by `ghostRate(tally(statuses))` SHALL either be `null` (when no statuses are resolved) or a number in the closed interval [0, 1]. The sum of all values in the `Tally` object returned by `tally(statuses)` SHALL equal `statuses.length`.

**Testable:** yes — property (invariant: rate is bounded; tally preserves count).

### Property 5: `next_business_day` output validity

For any valid ISO date string `d` in the range 2000-01-01 to 2100-12-31, the value returned by `nextBusinessDay(d)` SHALL be a string that passes `isValidIsoDate`, SHALL be strictly later than `d` (lexicographic comparison is sufficient for ISO dates), and SHALL satisfy `isBusinessDay`.

**Testable:** yes — property (invariant: output is valid, strictly future, and itself a business day).
