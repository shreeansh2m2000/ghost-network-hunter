# Implementation Plan: Ghost Network MCP Server

## Overview

Build the stdio MCP server at `mcp/ghost-network/` that wraps the Ghost Network Hunter's existing domain logic and exposes it as six callable tools and one readable resource. The implementation adds the MCP SDK and Zod dependencies, creates the server entry point and supporting modules, registers all tools with correct schemas and LLM-readable descriptions, enforces privacy invariants (no PHI in logs), and validates correctness with five fast-check property tests.

## Tasks

- [x] 1. Add package dependencies and npm script _Req 12_
  - Add `@modelcontextprotocol/sdk` and `zod` to `dependencies` in `package.json`
  - Add `tsx` to `devDependencies` in `package.json`
  - Add `"mcp": "tsx mcp/ghost-network/index.ts"` to `scripts` in `package.json`
  - Add `"mcp"` to the root `tsconfig.json` `include` array so `tsc -b` covers the MCP sources

- [x] 2. Create MCP server registration file _Req 12_
  - Create `.kiro/settings/mcp.json` with the stdio server entry:
    `{ "mcpServers": { "ghost-network": { "command": "npm", "args": ["run", "mcp"], "type": "stdio" } } }`

- [x] 3. Implement `mcp/ghost-network/errors.ts` _Req 8_
  - Define the `ErrorCode` union of all 11 error codes
  - Implement `mcpError(code, message)` returning a `CallToolResult` with `isError: true` and `{ code, message }` JSON content
  - Define `ERROR_MESSAGES` as a `Record<ErrorCode, string>` using static template strings with no interpolated input values
  - Verify that none of the message strings contain placeholders that could be filled with user input

- [x] 4. Implement `mcp/ghost-network/http.ts` _Req 1, 2_
  - Export `NPPES_BASE_URL` constant pointing to `https://npiregistry.cms.hhs.gov/api/`
  - Implement `fetchWithTimeout(url: string)` using `AbortSignal.timeout(8_000)`
  - Throw `{ kind: "timeout" }` on `DOMException` with name `"TimeoutError"`, `{ kind: "fetch", cause }` on all other failures
  - Return parsed JSON body on success

- [x] 5. Implement `mcp/ghost-network/schemas.ts` _Req 1, 2, 3, 4, 5, 6_
  - Implement `SearchProvidersSchema`: `presetId` (string, required), `state` (length 2, required), `city` (optional), `zip` (5- or 9-digit regex, optional), `lastName` (optional)
  - Implement `GetProviderSchema`: `npi` matching `/^\d{10}$/`
  - Implement `AttemptSchema`: `id` (string), `at` (string), `outcome` (enum from `OUTCOMES`), `note` (string)
  - Implement `DeriveStatusSchema`: `attempts` as array of `AttemptSchema`
  - Implement `GhostRateSchema`: `statuses` as array of the six `Status` values
  - Implement `NextBusinessDaySchema`: `isoDate` (string)
  - Implement `DraftLetterSchema`: `kind` (enum of four `LetterKind` values) and `context` (full `LetterContext` shape including nested `ProviderSchema`, `AddressSchema`, `EvidenceItemSchema`)
  - Import `OUTCOMES` and `PLAN_TYPES` from `src/domain/types.ts`; `SPECIALTY_PRESETS` from `src/domain/npi/presets.ts`

- [x] 6. Implement `mcp/ghost-network/resource.ts` _Req 7_
  - Read `.kiro/steering/legal-and-letters.md` once at module load with `readFileSync`
  - Export `registerLegalFactsResource(server: McpServer)` that calls `server.resource(...)` with URI `ghost-network://legal-facts`, MIME type `text/markdown`
  - Set description stating this is the only source of statute citations, phone numbers, and regulatory facts
  - Return the file content as the resource body

- [x] 7. Implement `search_providers` tool in `mcp/ghost-network/tools.ts` _Req 1, 9, 10_
  - Export `registerSearchProvidersTool(server: McpServer)` calling `server.tool("search_providers", ...)`
  - Parse input with `SearchProvidersSchema.safeParse`; return `mcpError("INVALID_INPUT", ...)` on failure
  - Call `presetById(presetId)` from `src/domain/npi/presets.ts`; return `mcpError("UNKNOWN_PRESET", ...)` if undefined
  - Assemble raw params from preset query values and user inputs; pass through `sanitiseParams` from `src/domain/npi/params.ts`; map `ok: false` codes to `mcpError`
  - Call `fetchWithTimeout`; map `kind: "timeout"` to `mcpError("TIMEOUT", ...)`, `kind: "fetch"` to `mcpError("FETCH_ERROR", ...)`
  - Normalise response with `normaliseResults(body, preset.match)` from `src/domain/npi/normalise.ts`; return JSON array of `Provider` objects
  - Only forward params in `ALLOWED_PARAMS` from `src/domain/npi/params.ts`
  - Set `description` naming all input params, stating `presetId` must be from `SPECIALTY_PRESETS`, `state` must be two-letter, the 8-second timeout, and all possible error codes
  - Wrap handler body in top-level `try/catch` returning `mcpError("FETCH_ERROR", ...)` for unexpected exceptions

- [x] 8. Implement `get_provider` tool in `mcp/ghost-network/tools.ts` _Req 2, 9, 10_
  - Export `registerGetProviderTool(server: McpServer)` calling `server.tool("get_provider", ...)`
  - Parse input with `GetProviderSchema.safeParse`; return `mcpError("INVALID_INPUT", ...)` on failure
  - Fetch from NPPES using only `{ number: npi, version: "2.1", enumeration_type: "NPI-1" }` via `fetchWithTimeout`; map timeout/fetch errors to `mcpError`
  - Normalise with `normaliseResult` from `src/domain/npi/normalise.ts`; return `mcpError("NOT_FOUND", ...)` on `null`
  - Return `Provider` as JSON content; never log the NPI value
  - Set `description` stating 10-digit NPI requirement, 8-second timeout, and error codes `NOT_FOUND` and `TIMEOUT`

- [x] 9. Implement `derive_status` tool in `mcp/ghost-network/tools.ts` _Req 3, 10_
  - Export `registerDeriveStatusTool(server: McpServer)` calling `server.tool("derive_status", ...)`
  - Parse input with `DeriveStatusSchema.safeParse`; return `mcpError("INVALID_INPUT", ...)` on failure
  - Call `deriveStatus(attempts)` from `src/domain/status.ts`; for empty array the domain returns `"uncalled"`
  - Return `{ status, label: STATUS_LABEL[status], meaning: STATUS_MEANING[status] }` as JSON content
  - Set `description` naming all valid `outcome` values, ISO 8601 requirement for `at`, and that the tool is deterministic

- [x] 10. Implement `ghost_rate` tool in `mcp/ghost-network/tools.ts` _Req 4, 10_
  - Export `registerGhostRateTool(server: McpServer)` calling `server.tool("ghost_rate", ...)`
  - Parse input with `GhostRateSchema.safeParse`; return `mcpError("INVALID_INPUT", ...)` on failure
  - Call `tally(statuses)`, `ghostRate(t)`, and `summaryLine(t)` from `src/domain/scorecard.ts`
  - Return `{ rate, summary, tally: t }` as JSON content; `rate` is `null` for empty input
  - Set `description` naming all valid `Status` values, that `rate` is `null` when no statuses are resolved, and what "resolved" means

- [x] 11. Implement `next_business_day` tool in `mcp/ghost-network/tools.ts` _Req 5, 10_
  - Export `registerNextBusinessDayTool(server: McpServer)` calling `server.tool("next_business_day", ...)`
  - Parse input with `NextBusinessDaySchema.safeParse`; return `mcpError("INVALID_INPUT", ...)` on failure
  - Call `isValidIsoDate(isoDate)` from `src/domain/business-days.ts`; return `mcpError("INVALID_DATE", ...)` on false
  - Call `nextBusinessDay(isoDate)` and return `{ result }` as JSON content
  - Set `description` stating YYYY-MM-DD format, that result excludes weekends and US federal holidays with observed-date rules, and error code `INVALID_DATE`

- [x] 12. Implement `draft_letter` tool in `mcp/ghost-network/tools.ts` _Req 6, 10_
  - Export `registerDraftLetterTool(server: McpServer)` calling `server.tool("draft_letter", ...)`
  - Parse input with `DraftLetterSchema.safeParse`; return `mcpError("INVALID_INPUT", ...)` on failure
  - Call `lettersForPlan(context.planType)` from `src/domain/letters/context.ts`; return `mcpError("PLAN_SCOPE_VIOLATION", ...)` if `kind` not in result
  - Call `validateContext(kind, context)` from `src/domain/letters/context.ts`; return `mcpError("VALIDATION_ERROR", validationMessage)` if it returns an `ERROR:`-prefixed string
  - Call `buildLetter(kind, context)` from `src/domain/letters/builders.ts`; return `{ text }` as JSON content
  - Never call `buildLetter` for `medicare_advantage` or `medicaid` with a kind that includes `"300gg-115"` text (enforced by plan scope gate)
  - Set `description` naming all four `kind` values, which plan types each supports, which `LetterContext` fields are required per kind, and all three error codes

- [x] 13. Implement `mcp/ghost-network/index.ts` entry point _Req 12_
  - Create `McpServer({ name: "ghost-network", version: "1.0.0" })`
  - Call all six `register*Tool` functions and `registerLegalFactsResource`
  - Create `StdioServerTransport` and `await server.connect(transport)`
  - Ensure the process does not exit before receiving input (the SDK handles this via stdio)

- [x] 14. Write property tests in `mcp/ghost-network/mcp.test.ts` _Req 1, 3, 4, 5, 6, Properties 1–5_
  - [x] 14.1 Property 1 — `sanitiseParams` accepts all valid search inputs: for any `state` from the US state set and any non-empty `taxonomy_description`, `sanitiseParams` returns `ok: true` and `params.limit` is a number between 1 and 50 _Req 1.3, 1.9, Property 1_
  - [x] 14.2 Property 2 — citation scope: for any `LetterContext` with `planType` `"medicare_advantage"` or `"medicaid"`, `buildLetter` with every kind from `lettersForPlan` never produces the substring `"300gg-115"` _Req 6.6, Property 2_
  - [x] 14.3 Property 3 — `deriveStatus` determinism: for any non-empty `Attempt[]`, calling `deriveStatus` twice returns the same value; shuffling the array also returns the same value _Req 3.2, 3.3, Property 3_
  - [x] 14.4 Property 4 — `ghost_rate` bounds: for any `Status[]`, `rate` is `null` or in `[0, 1]`; sum of all tally values equals `statuses.length` _Req 4.2, 4.3, Property 4_
  - [x] 14.5 Property 5 — `next_business_day` output validity: for any valid ISO date in 2000-01-01 to 2100-12-31, result passes `isValidIsoDate`, is lexicographically greater than input, and passes `isBusinessDay` _Req 5.2, 5.3, Property 5_

- [x] 15. Audit and fix LLM tool descriptions _Req 11_
  - Verify every registered tool and the legal-facts resource has a non-empty `description`
  - Confirm each enum parameter (`outcome`, `Status`, `LetterKind`, `PlanType`) has all valid values listed inline in its description
  - Confirm required vs optional parameters are labelled in every description
  - Confirm every possible error code and its trigger condition is named in the relevant tool description
  - Confirm `draft_letter` description explicitly states that `medicare_advantage` and `medicaid` must use `kind: "evidence_complaint"` and any other kind returns `PLAN_SCOPE_VIOLATION`

## Notes

- Tasks are ordered so each depends only on previously completed tasks: package setup (1–2) → shared modules (3–5) → resource (6) → tools (7–13) → tests (14) → description audit (15).
- Task 14 sub-tasks (14.1–14.5) are independent and can run in parallel once tasks 7–13 are complete.
- Property tests in task 14 call domain functions directly — they test the MCP layer's integration with `src/domain/`, not the domain functions themselves.
- No implementation work belongs in this document; task 15 is a code-review / verification pass, not new code.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3", "4", "5"] },
    { "id": 2, "tasks": ["6"] },
    { "id": 3, "tasks": ["7", "8", "9", "10", "11", "12"] },
    { "id": 4, "tasks": ["13"] },
    { "id": 5, "tasks": ["14.1", "14.2", "14.3", "14.4", "14.5"] },
    { "id": 6, "tasks": ["15"] }
  ]
}
```
