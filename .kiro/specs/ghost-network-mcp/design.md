# Design: Ghost Network MCP Server

## Overview

A stdio MCP server that wraps the Ghost Network Hunter's existing domain logic and exposes it as six callable tools and one readable resource for AI agents (Kiro, Kiro Crew, and any MCP-compatible client). The server lives in `mcp/ghost-network/`, imports exclusively from `src/domain/`, and adds no logic of its own. Every invariant enforced by the domain — parameter sanitisation, status derivation, plan-type scope, citation gating — is enforced exactly once, in the domain layer.

The server is started via `npm run mcp`, which uses `tsx` to run the TypeScript entry point directly without a Vite build step.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  AI Agent (Kiro / any MCP client)                   │
│  calls tools, reads resource over stdio             │
└──────────────────────┬──────────────────────────────┘
                       │  MCP stdio transport
┌──────────────────────▼──────────────────────────────┐
│  mcp/ghost-network/index.ts  (McpServer)            │
│  ┌──────────────┐  ┌────────────────┐               │
│  │  tools.ts    │  │  resource.ts   │               │
│  │  (6 tools)   │  │  (legal-facts) │               │
│  └──────┬───────┘  └───────┬────────┘               │
│         │                  │                        │
│  ┌──────▼───────┐  ┌───────▼────────┐               │
│  │  errors.ts   │  │  http.ts       │               │
│  │  (factory)   │  │  (fetch+abort) │               │
│  └──────────────┘  └────────────────┘               │
└──────────────────────┬──────────────────────────────┘
                       │  pure imports, no side effects
┌──────────────────────▼──────────────────────────────┐
│  src/domain/                                        │
│  status.ts · scorecard.ts · business-days.ts        │
│  npi/params.ts · npi/normalise.ts · npi/presets.ts  │
│  letters/builders.ts · letters/context.ts           │
│  types.ts                                           │
└─────────────────────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────┐
│  NPPES NPI Registry                                 │
│  https://npiregistry.cms.hhs.gov/api/?version=2.1   │
└─────────────────────────────────────────────────────┘
```

---

## Module layout

```
mcp/ghost-network/
├── index.ts          # Entry: creates McpServer, registers all tools/resource, starts stdio transport
├── tools.ts          # Tool registration helpers — one exported register*Tool function per tool
├── resource.ts       # Legal-facts resource registration
├── http.ts           # fetchWithTimeout + NPPES_BASE_URL constant
├── errors.ts         # mcpError(code, message) → CallToolResult with isError: true
├── schemas.ts        # Zod schemas for all six tool inputs (co-located for easy audit)
└── *.test.ts         # Vitest + fast-check property tests
```

---

## Components and Interfaces

### `index.ts`

```ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerSearchProvidersTool, registerGetProviderTool,
         registerDeriveStatusTool, registerGhostRateTool,
         registerNextBusinessDayTool, registerDraftLetterTool } from "./tools.js";
import { registerLegalFactsResource } from "./resource.js";

const server = new McpServer({ name: "ghost-network", version: "1.0.0" });

registerSearchProvidersTool(server);
registerGetProviderTool(server);
registerDeriveStatusTool(server);
registerGhostRateTool(server);
registerNextBusinessDayTool(server);
registerDraftLetterTool(server);
registerLegalFactsResource(server);

const transport = new StdioServerTransport();
await server.connect(transport);
```

Each `register*` function accepts the `McpServer` instance and calls `server.tool(name, schema, handler)` or `server.resource(...)`.

---

### `errors.ts`

```ts
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** All error codes the server may return. */
export type ErrorCode =
  | "UNKNOWN_PRESET" | "BAD_STATE" | "NO_CRITERIA" | "BAD_INPUT"
  | "TIMEOUT" | "NOT_FOUND" | "INVALID_INPUT" | "INVALID_DATE"
  | "PLAN_SCOPE_VIOLATION" | "VALIDATION_ERROR" | "FETCH_ERROR";

/** Builds a structured error result. Never interpolates input values into message. */
export function mcpError(code: ErrorCode, message: string): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify({ code, message }) }],
  };
}

/** Static message templates — referenced by tool handlers, never formatted with user input. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  UNKNOWN_PRESET:       "The presetId is not in the SPECIALTY_PRESETS list.",
  BAD_STATE:            "Choose a valid two-letter US state code.",
  NO_CRITERIA:          "Add at least one search detail, like a city or ZIP code.",
  BAD_INPUT:            "One or more input values failed validation.",
  TIMEOUT:              "The upstream request did not complete within 8 seconds.",
  NOT_FOUND:            "No provider was found for that NPI.",
  INVALID_INPUT:        "One or more input fields failed schema validation.",
  INVALID_DATE:         "isoDate must be a valid YYYY-MM-DD calendar date.",
  PLAN_SCOPE_VIOLATION: "That letter kind is not available for this plan type.",
  VALIDATION_ERROR:     "The letter context is missing a required field.",
  FETCH_ERROR:          "The upstream request failed.",
};
```

Error messages are **static constants**. Tool handlers pass `ERROR_MESSAGES[code]` as the message; they never construct a message string containing user input.

---

### `http.ts`

```ts
export const NPPES_BASE_URL = "https://npiregistry.cms.hhs.gov/api/";

/**
 * Fetch with an 8-second AbortController timeout.
 * Returns the parsed JSON body on success.
 * Throws { kind: "timeout" } or { kind: "fetch", cause } on failure.
 */
export async function fetchWithTimeout(url: string): Promise<unknown> {
  const signal = AbortSignal.timeout(8_000);
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw { kind: "fetch", cause: res.status };
    return await res.json();
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw { kind: "timeout" };
    }
    throw { kind: "fetch", cause: err };
  }
}
```

Tool handlers wrap `fetchWithTimeout` calls in a try/catch that maps `kind: "timeout"` to `mcpError("TIMEOUT", ...)` and `kind: "fetch"` to `mcpError("FETCH_ERROR", ...)`.

---

### `schemas.ts`

All Zod schemas in one file so they are easy to audit for missing/extra fields.

```ts
import { z } from "zod";
import { OUTCOMES, PLAN_TYPES } from "../../src/domain/types.js";
import { SPECIALTY_PRESETS } from "../../src/domain/npi/presets.js";

const STATUSES = ["uncalled","haunting","alive","ghost","phantom","imposter"] as const;
const presetIds = SPECIALTY_PRESETS.map((p) => p.id) as [string, ...string[]];

export const SearchProvidersSchema = z.object({
  presetId: z.string(),
  state:    z.string().length(2),
  city:     z.string().min(1).optional(),
  zip:      z.string().regex(/^\d{5}(\d{4})?$/).optional(),
  lastName: z.string().min(1).optional(),
});

export const GetProviderSchema = z.object({
  npi: z.string().regex(/^\d{10}$/),
});

export const AttemptSchema = z.object({
  id:      z.string(),
  at:      z.string(), // ISO 8601; validated by domain
  outcome: z.enum(OUTCOMES as unknown as [string, ...string[]]),
  note:    z.string(),
});

export const DeriveStatusSchema = z.object({
  attempts: z.array(AttemptSchema),
});

export const GhostRateSchema = z.object({
  statuses: z.array(z.enum(STATUSES)),
});

export const NextBusinessDaySchema = z.object({
  isoDate: z.string(),
});

const AddressSchema = z.object({
  line1: z.string(),
  line2: z.string().nullable(),
  city:  z.string(),
  state: z.string(),
  zip:   z.string(),
});

const ProviderSchema = z.object({
  npi:        z.string(),
  kind:       z.enum(["individual", "organization"]),
  name:       z.string(),
  credential: z.string().nullable(),
  specialty:  z.string(),
  address:    AddressSchema.nullable(),
  phone:      z.string().nullable(),
  fax:        z.string().nullable(),
});

const EvidenceItemSchema = z.object({
  provider: ProviderSchema,
  status:   z.enum(STATUSES),
  attempts: z.array(AttemptSchema),
});

export const DraftLetterSchema = z.object({
  kind: z.enum(["network_status","cost_sharing","state_complaint","evidence_complaint"]),
  context: z.object({
    patientName:  z.string(),
    planName:     z.string(),
    planAddress:  z.string().optional(),
    planType:     z.enum(PLAN_TYPES as unknown as [string, ...string[]]),
    stateCode:    z.string(),
    inquiryDate:  z.string(),
    relianceDate: z.string().optional(),
    provider:     ProviderSchema.optional(),
    shownStatus:  z.string().optional(),
    evidence:     z.array(EvidenceItemSchema),
    ghostRate:    z.number().nullable(),
  }),
});
```

---

### `tools.ts` — per-tool handler flows

#### `registerSearchProvidersTool`

```
input → SearchProvidersSchema.safeParse
      → UNKNOWN_PRESET if presetById(presetId) === undefined
      → build rawParams { taxonomy_description, state, city?, postal_code?, last_name? }
      → sanitiseParams(rawParams)
          → on ok:false → mcpError(result.code, ERROR_MESSAGES[result.code])
      → fetchWithTimeout(NPPES_BASE_URL + "?" + new URLSearchParams(result.params))
          → on timeout  → mcpError("TIMEOUT", ...)
          → on error    → mcpError("FETCH_ERROR", ...)
      → normaliseResults(body, preset.match)
      → { content: [{ type: "text", text: JSON.stringify(providers) }] }
```

#### `registerGetProviderTool`

```
input → GetProviderSchema.safeParse
      → fetch NPPES with params { number: npi, version: "2.1", enumeration_type: "NPI-1" }
          → on timeout  → mcpError("TIMEOUT", ...)
          → on error    → mcpError("FETCH_ERROR", ...)
      → normaliseResult(body?.results?.[0] ?? null)
          → null → mcpError("NOT_FOUND", ...)
      → { content: [{ type: "text", text: JSON.stringify(provider) }] }
```

Note: `get_provider` bypasses `sanitiseParams` because it uses the `number` field (exact NPI lookup), which is not in the standard `ALLOWED_PARAMS` list. Only `number` and `version` are sent; no other params are appended.

#### `registerDeriveStatusTool`

```
input → DeriveStatusSchema.safeParse
      → deriveStatus(attempts)   // empty array → "uncalled" (domain handles it)
      → { status, label: STATUS_LABEL[status], meaning: STATUS_MEANING[status] }
      → { content: [{ type: "text", text: JSON.stringify(result) }] }
```

#### `registerGhostRateTool`

```
input → GhostRateSchema.safeParse
      → t = tally(statuses)
      → { rate: ghostRate(t), summary: summaryLine(t), tally: t }
      → { content: [{ type: "text", text: JSON.stringify(result) }] }
```

Empty array: `tally([])` returns all-zero tally; `ghostRate` returns `null`; `summaryLine` returns the "not enough calls" string.

#### `registerNextBusinessDayTool`

```
input → NextBusinessDaySchema.safeParse
      → isValidIsoDate(isoDate)
          → false → mcpError("INVALID_DATE", ...)
      → { result: nextBusinessDay(isoDate) }
      → { content: [{ type: "text", text: JSON.stringify(result) }] }
```

#### `registerDraftLetterTool`

```
input → DraftLetterSchema.safeParse
      → lettersForPlan(context.planType).includes(kind)
          → false → mcpError("PLAN_SCOPE_VIOLATION", ...)
      → validateContext(kind, context)
          → non-null → mcpError("VALIDATION_ERROR", validationMessage)
      → buildLetter(kind, context)
      → { content: [{ type: "text", text: JSON.stringify({ text: letter }) }] }
```

---

### `resource.ts`

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const LEGAL_FACTS_PATH = resolve(
  new URL(import.meta.url).pathname,
  "../../.kiro/steering/legal-and-letters.md",
);

const LEGAL_FACTS_CONTENT = readFileSync(LEGAL_FACTS_PATH, "utf-8");

export function registerLegalFactsResource(server: McpServer): void {
  server.resource(
    "legal-facts",
    "ghost-network://legal-facts",
    {
      mimeType: "text/markdown",
      description:
        "The only statute citations, phone numbers, and regulatory facts this agent is permitted " +
        "to include in a drafted letter. Contains: disclaimer text, No Surprises Act facts " +
        "(42 U.S.C. § 300gg-115), plan-type scope table, three letter template descriptions, " +
        "LetterContext required fields, and letter builder rules.",
    },
    async () => ({
      contents: [{ uri: "ghost-network://legal-facts", mimeType: "text/markdown", text: LEGAL_FACTS_CONTENT }],
    }),
  );
}
```

The file is read once at startup with `readFileSync` (synchronous, before the event loop starts). No re-reads per request.

---

## Data Models

### Domain types in use (imported, not redefined)

| Type | Source |
|------|--------|
| `Provider`, `Attempt`, `Outcome`, `Status`, `PlanType`, `HuntEntry` | `src/domain/types.ts` |
| `Tally` | `src/domain/scorecard.ts` |
| `LetterKind`, `LetterContext`, `EvidenceItem` | `src/domain/letters/context.ts` |
| `SpecialtyPreset` | `src/domain/npi/presets.ts` |
| `SanitiseResult` | `src/domain/npi/params.ts` |

### Tool output shapes

| Tool | Success content (JSON) |
|------|------------------------|
| `search_providers` | `Provider[]` |
| `get_provider` | `Provider` |
| `derive_status` | `{ status: Status, label: string, meaning: string }` |
| `ghost_rate` | `{ rate: number \| null, summary: string, tally: Tally }` |
| `next_business_day` | `{ result: string }` |
| `draft_letter` | `{ text: string }` |

### Error payload shape (all tools, on failure)

```ts
{ code: ErrorCode, message: string }
```

Returned as `CallToolResult` with `isError: true` and `content: [{ type: "text", text: JSON.stringify({code, message}) }]`.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: `sanitiseParams` always accepts valid search inputs

*For any* `state` drawn from the full set of valid US state codes and any non-empty `taxonomy_description` string, calling `sanitiseParams({ state, taxonomy_description })` SHALL return `{ ok: true }`. The resulting `params.limit` SHALL be a numeric string in the range `"1"` to `"50"`.

**fast-check sketch:**
```ts
fc.assert(fc.property(
  fc.record({
    state:                fc.constantFrom(...US_STATES),
    taxonomy_description: fc.string({ minLength: 1, maxLength: 50 }),
    city:                 fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
  }),
  (input) => {
    const result = sanitiseParams(input);
    if (!result.ok) return false;
    const lim = Number(result.params["limit"]);
    return Number.isFinite(lim) && lim >= 1 && lim <= 50;
  }
), { numRuns: 200 });
```

**Validates: Requirements 1.3, 1.9**

---

### Property 2: Citation scope — restricted plan types never produce § 300gg-115 text

*For any* `LetterContext` whose `planType` is `"medicare_advantage"` or `"medicaid"`, calling `buildLetter` with every `LetterKind` returned by `lettersForPlan(planType)` SHALL return a string that does not contain the substring `"300gg-115"`.

**fast-check sketch:**
```ts
const maOrMedicaid = fc.constantFrom("medicare_advantage" as const, "medicaid" as const);
const evidenceItemArb: fc.Arbitrary<EvidenceItem> = /* arbitrary EvidenceItem with ≥1 attempt */;

fc.assert(fc.property(
  maOrMedicaid,
  fc.string({ minLength: 1 }),   // planName
  fc.string({ minLength: 2, maxLength: 2 }), // stateCode
  fc.array(evidenceItemArb, { minLength: 1 }),
  (planType, planName, stateCode, evidence) => {
    const ctx: LetterContext = {
      patientName: "Test Patient",
      planName,
      planType,
      stateCode,
      inquiryDate: "2026-01-15",
      evidence,
      ghostRate: null,
    };
    for (const kind of lettersForPlan(planType)) {
      if (buildLetter(kind, ctx).includes("300gg-115")) return false;
    }
    return true;
  }
), { numRuns: 200 });
```

**Validates: Requirements 6.2, 6.3, 6.6**

---

### Property 3: `deriveStatus` is deterministic and order-independent

*For any* non-empty array of valid `Attempt` objects, calling `deriveStatus` twice with the same array SHALL return the same `Status` value both times. Shuffling the array in any order SHALL also return the same `Status` value.

**fast-check sketch:**
```ts
const attemptArb = fc.record({
  id:      fc.uuid(),
  at:      fc.date({ min: new Date("2024-01-01"), max: new Date("2026-12-31") })
              .map((d) => d.toISOString()),
  outcome: fc.constantFrom(...OUTCOMES),
  note:    fc.string(),
});

fc.assert(fc.property(
  fc.array(attemptArb, { minLength: 1 }),
  (attempts) => {
    const original = deriveStatus(attempts);
    const shuffled = [...attempts].sort(() => Math.random() - 0.5);
    return original === deriveStatus(shuffled);
  }
), { numRuns: 500 });
```

**Validates: Requirements 3.2, 3.3**

---

### Property 4: `ghost_rate` output is bounded and tally preserves count

*For any* array of valid `Status` values, the `rate` returned by `ghostRate(tally(statuses))` SHALL be `null` (when no statuses are resolved) or a number in the closed interval `[0, 1]`. The sum of all values in the `Tally` returned by `tally(statuses)` SHALL equal `statuses.length`.

**fast-check sketch:**
```ts
const STATUSES = ["uncalled","haunting","alive","ghost","phantom","imposter"] as const;

fc.assert(fc.property(
  fc.array(fc.constantFrom(...STATUSES)),
  (statuses) => {
    const t = tally(statuses);
    const rate = ghostRate(t);
    const tallySum = Object.values(t).reduce((a, b) => a + b, 0);

    if (tallySum !== statuses.length) return false;
    if (rate === null) return true;
    return rate >= 0 && rate <= 1;
  }
), { numRuns: 500 });
```

**Validates: Requirements 4.2, 4.3**

---

### Property 5: `next_business_day` output is valid, future, and a business day

*For any* valid ISO date string `d` in the range 2000-01-01 to 2100-12-31, the value returned by `nextBusinessDay(d)` SHALL pass `isValidIsoDate`, SHALL be lexicographically strictly greater than `d`, and SHALL pass `isBusinessDay`.

**fast-check sketch:**
```ts
fc.assert(fc.property(
  fc.date({ min: new Date("2000-01-01"), max: new Date("2100-12-31") })
    .map((d) => d.toISOString().slice(0, 10)),
  (isoDate) => {
    if (!isValidIsoDate(isoDate)) return true; // skip invalid dates from mapping
    const result = nextBusinessDay(isoDate);
    return isValidIsoDate(result) && result > isoDate && isBusinessDay(result);
  }
), { numRuns: 500 });
```

**Validates: Requirements 5.2, 5.3**

---

## Error Handling

### Error code catalogue

| Code | Trigger | Tool(s) |
|------|---------|---------|
| `UNKNOWN_PRESET` | `presetById(presetId)` returns `undefined` | `search_providers` |
| `BAD_STATE` | `sanitiseParams` returns `code: "BAD_STATE"` | `search_providers` |
| `NO_CRITERIA` | `sanitiseParams` returns `code: "NO_CRITERIA"` | `search_providers` |
| `BAD_INPUT` | `sanitiseParams` returns `code: "BAD_INPUT"` | `search_providers` |
| `TIMEOUT` | HTTP request exceeds 8 seconds | `search_providers`, `get_provider` |
| `NOT_FOUND` | `normaliseResult` returns `null` for the looked-up NPI | `get_provider` |
| `INVALID_INPUT` | Zod schema `.safeParse` returns `success: false` | all tools |
| `INVALID_DATE` | `isValidIsoDate(isoDate)` returns `false` | `next_business_day` |
| `PLAN_SCOPE_VIOLATION` | `kind` not in `lettersForPlan(context.planType)` | `draft_letter` |
| `VALIDATION_ERROR` | `validateContext` returns a non-null `ERROR:` string | `draft_letter` |
| `FETCH_ERROR` | HTTP request fails for any reason other than timeout | `search_providers`, `get_provider` |

### No-PHI rule in errors

All tool handlers follow this pattern for Zod failures:

```ts
const parsed = SomeSchema.safeParse(input);
if (!parsed.success) {
  return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
  // ↑ static message only — parsed.error is NOT included
}
```

No `catch` block may include `String(err)` or any interpolation of tool input values in its returned message.

### Unexpected exceptions

Each tool handler wraps its body in a top-level `try/catch`:

```ts
try {
  /* ... tool logic ... */
} catch {
  return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
}
```

The innermost `fetchWithTimeout` distinguishes `timeout` from `fetch` before this outer catch runs; the outer catch handles truly unexpected exceptions (e.g. a `JSON.parse` failure on a malformed upstream body).

---

## Testing Strategy

### Unit / property tests (Vitest + fast-check)

Tests live at `mcp/ghost-network/*.test.ts`, co-located with the source files they test.

**Property-based tests** (fast-check, minimum 200 runs each):
- Property 1: `sanitiseParams` accepts valid inputs — `mcp/ghost-network/tools.test.ts`
- Property 2: Citation scope for restricted plan types — `mcp/ghost-network/tools.test.ts`
- Property 3: `deriveStatus` determinism — `mcp/ghost-network/tools.test.ts`
- Property 4: `ghost_rate` output bounds + tally count — `mcp/ghost-network/tools.test.ts`
- Property 5: `next_business_day` validity — `mcp/ghost-network/tools.test.ts`

Each test is tagged:
```ts
// Feature: ghost-network-mcp, Property 1: sanitiseParams always accepts valid search inputs
```

**Example-based unit tests** (`mcp/ghost-network/tools.test.ts`, `errors.test.ts`):
- `mcpError` output shape: `isError: true`, content is JSON `{code, message}`
- `search_providers`: `UNKNOWN_PRESET` for unknown preset ID
- `search_providers`: `TIMEOUT` when fetch hangs (mocked)
- `search_providers`: `FETCH_ERROR` when fetch rejects (mocked)
- `search_providers`: returns `Provider[]` for valid mocked response
- `get_provider`: `NOT_FOUND` when `normaliseResult` returns null
- `get_provider`: `TIMEOUT` for mocked hang
- `derive_status`: empty attempts → `{ status: "uncalled", ... }`
- `derive_status`: `INVALID_INPUT` for unrecognised outcome string
- `ghost_rate`: empty array → `rate: null`
- `ghost_rate`: `INVALID_INPUT` for unrecognised status string
- `next_business_day`: `INVALID_DATE` for `"not-a-date"`
- `draft_letter`: `PLAN_SCOPE_VIOLATION` for employer plan + `evidence_complaint`
- `draft_letter`: `VALIDATION_ERROR` propagated from `validateContext`
- `draft_letter`: returns `{ text: string }` for a fully valid context

**Resource test** (`mcp/ghost-network/resource.test.ts`):
- Reading `ghost-network://legal-facts` returns markdown containing the disclaimer text and "300gg-115".

### Smoke checks

The following are verified by code review and import analysis (no fast-check tests):
- No domain logic is reimplemented inside `mcp/ghost-network/`; every tool delegates to `src/domain/`.
- No tool input value appears in any error message string.
- The legal-facts resource path resolves relative to `import.meta.url`.

---

## Package.json and Configuration Additions

### `package.json` — `scripts`

```json
"mcp": "tsx mcp/ghost-network/index.ts"
```

### `package.json` — `dependencies`

```json
"@modelcontextprotocol/sdk": "^1.0.0",
"zod": "^3.23.0"
```

### `package.json` — `devDependencies`

```json
"tsx": "^4.0.0"
```

### `.kiro/settings/mcp.json`

```json
{
  "mcpServers": {
    "ghost-network": {
      "command": "npm",
      "args": ["run", "mcp"],
      "type": "stdio"
    }
  }
}
```

---

## TypeScript / tsx approach

The `mcp/ghost-network/` directory is **outside** the main Vite project (`src/`). Two options exist:

**Option A** — give the directory its own `tsconfig.json`:
```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "../../dist-mcp"
  }
}
```
This enables `tsc` type-checking of the MCP code independently of the Vite build.

**Option B (recommended)** — use `tsx` as the runtime, skip separate compilation:
- `npm run mcp` runs `tsx mcp/ghost-network/index.ts` directly.
- `tsx` strips TypeScript at runtime; it does not perform type-checking.
- Type-checking for the MCP server is covered by `npm run lint` (the root `tsc -b` already has `strict: true` and `noUncheckedIndexedAccess: true`; add `mcp/ghost-network` to the root `tsconfig.json`'s `include` array so `tsc -b` sees it).

Option B is preferred because it avoids a separate build artefact, keeps the developer workflow simple (`npm run mcp` just works), and means the CI lint step (`tsc -b`) still catches type errors without an extra build command.

**To add MCP sources to the root tsconfig** (required for Option B):
```json
// tsconfig.json (root)
{
  "include": ["src", "api", "mcp"]
}
```
