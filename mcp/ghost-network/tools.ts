// mcp/ghost-network/tools.ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

// Domain imports (Req 10 — reuse mandate)
import { sanitiseParams, ALLOWED_PARAMS } from "../../src/domain/npi/params";
import { normaliseResults, normaliseResult } from "../../src/domain/npi/normalise";
import { SPECIALTY_PRESETS, presetById } from "../../src/domain/npi/presets";
import { deriveStatus, STATUS_LABEL, STATUS_MEANING } from "../../src/domain/status";
import { tally, ghostRate, summaryLine } from "../../src/domain/scorecard";
import { buildLetter } from "../../src/domain/letters/builders";
import { lettersForPlan, validateContext, type LetterContext } from "../../src/domain/letters/context";
import { isValidIsoDate, nextBusinessDay } from "../../src/domain/business-days";
import { OUTCOMES, PLAN_TYPES } from "../../src/domain/types";

// MCP layer modules
import { mcpError, ERROR_MESSAGES } from "./errors";
import { fetchWithTimeout, NPPES_BASE_URL } from "./http";
import {
  SearchProvidersSchema,
  GetProviderSchema,
  DeriveStatusSchema,
  GhostRateSchema,
  NextBusinessDaySchema,
  DraftLetterSchema,
  STATUSES,
} from "./schemas";

// --- search_providers ---

const PRESET_IDS = SPECIALTY_PRESETS.map((p) => p.id).join(", ");
const OUTCOME_VALUES = OUTCOMES.join(", ");
const STATUS_VALUES = STATUSES.join(", ");
const LETTER_KINDS = ["network_status", "cost_sharing", "state_complaint", "evidence_complaint"].join(", ");

export function registerSearchProvidersTool(server: McpServer): void {
  server.tool(
    "search_providers",
    `Search for mental-health providers in the NPPES NPI Registry.

PARAMETERS (all required unless marked optional):
- presetId (required, string): Specialty filter. Must be one of: ${PRESET_IDS}
- state (required, string): Two-letter US state code, e.g. "CA", "NY", "TX"
- city (optional, string): City name
- zip (optional, string): Five-digit or nine-digit ZIP code (e.g. "80202" or "802020000")
- lastName (optional, string): Provider last name

RETURNS: JSON array of Provider objects, each with fields: npi, kind, name, credential, specialty, address, phone, fax.

TIMEOUTS AND ERRORS:
- UNKNOWN_PRESET: presetId is not in the list above
- BAD_STATE: state code is not a valid US state
- NO_CRITERIA: no searchable criteria provided
- BAD_INPUT: malformed ZIP or other input failure
- TIMEOUT: upstream request did not complete within 8 seconds
- FETCH_ERROR: upstream request failed
- INVALID_INPUT: input failed schema validation`,
    SearchProvidersSchema.shape,
    async (args) => {
      try {
        const parsed = SearchProvidersSchema.safeParse(args);
        if (!parsed.success) {
          return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
        }
        const { presetId, state, city, zip, lastName } = parsed.data;

        const preset = presetById(presetId);
        if (!preset) {
          return mcpError("UNKNOWN_PRESET", ERROR_MESSAGES.UNKNOWN_PRESET);
        }

        const rawParams: Record<string, unknown> = {
          taxonomy_description: preset.query,
          state,
          enumeration_type: "NPI-1",
        };
        if (city) rawParams.city = city;
        if (zip) rawParams.postal_code = zip;
        if (lastName) rawParams.last_name = lastName;

        const sanResult = sanitiseParams(rawParams);
        if (!sanResult.ok) {
          return mcpError(sanResult.code, ERROR_MESSAGES[sanResult.code]);
        }

        // Only forward ALLOWED_PARAMS (Req 1.9)
        const safeParams: Record<string, string> = {};
        for (const key of ALLOWED_PARAMS) {
          const v = sanResult.params[key];
          if (v !== undefined) safeParams[key] = v;
        }
        safeParams.version = "2.1";

        const url = `${NPPES_BASE_URL}?${new URLSearchParams(safeParams).toString()}`;
        let body: unknown;
        try {
          body = await fetchWithTimeout(url);
        } catch (err) {
          if (typeof err === "object" && err !== null && "kind" in err) {
            const e = err as { kind: string };
            if (e.kind === "timeout") return mcpError("TIMEOUT", ERROR_MESSAGES.TIMEOUT);
          }
          return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
        }

        const providers = normaliseResults(body, preset.match);
        return {
          content: [{ type: "text", text: JSON.stringify(providers) }],
        };
      } catch {
        return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
      }
    },
  );
}

// --- get_provider ---

export function registerGetProviderTool(server: McpServer): void {
  server.tool(
    "get_provider",
    `Look up a single provider by their 10-digit NPI (National Provider Identifier).

PARAMETERS:
- npi (required, string): Exactly 10 digits, e.g. "1234567890"

RETURNS: JSON Provider object with fields: npi, kind, name, credential, specialty, address, phone, fax.

ERRORS:
- INVALID_INPUT: npi is not exactly 10 digits
- NOT_FOUND: no provider found for that NPI
- TIMEOUT: upstream request did not complete within 8 seconds
- FETCH_ERROR: upstream request failed`,
    GetProviderSchema.shape,
    async (args) => {
      try {
        const parsed = GetProviderSchema.safeParse(args);
        if (!parsed.success) {
          return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
        }
        const { npi } = parsed.data;

        const params = new URLSearchParams({
          number: npi,
          version: "2.1",
          enumeration_type: "NPI-1",
        });
        const url = `${NPPES_BASE_URL}?${params.toString()}`;

        let body: unknown;
        try {
          body = await fetchWithTimeout(url);
        } catch (err) {
          if (typeof err === "object" && err !== null && "kind" in err) {
            const e = err as { kind: string };
            if (e.kind === "timeout") return mcpError("TIMEOUT", ERROR_MESSAGES.TIMEOUT);
          }
          return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
        }

        const results =
          typeof body === "object" &&
          body !== null &&
          "results" in body &&
          Array.isArray((body as Record<string, unknown>).results)
            ? ((body as Record<string, unknown>).results as unknown[])
            : [];

        const provider = normaliseResult(results[0] ?? null);
        if (!provider) {
          return mcpError("NOT_FOUND", ERROR_MESSAGES.NOT_FOUND);
        }

        return {
          content: [{ type: "text", text: JSON.stringify(provider) }],
        };
      } catch {
        return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
      }
    },
  );
}

// --- derive_status ---

export function registerDeriveStatusTool(server: McpServer): void {
  server.tool(
    "derive_status",
    `Derive a provider's status from their call-attempt history. Deterministic: same input always yields same output.

PARAMETERS:
- attempts (required, array): Array of attempt objects, each with:
  - id (required, string): Unique identifier for the attempt
  - at (required, string): ISO 8601 timestamp of the attempt, e.g. "2026-01-15T14:30:00Z"
  - outcome (required, string): One of: ${OUTCOME_VALUES}
  - note (required, string): Free-text note (pass empty string if none)

RETURNS: JSON object { status, label, meaning }
- status is one of: uncalled, haunting, alive, ghost, phantom, imposter
- label is a short human-readable label
- meaning is a one-sentence explanation

OUTCOME MEANINGS:
- no_answer: Phone rang but no one answered
- voicemail_left: Left a voicemail message
- disconnected: Dead or wrong number
- not_accepting: Provider is real but not accepting new patients
- out_of_network: Provider is not in-network
- in_network_accepting: Provider is in-network and accepting new patients

ERRORS:
- INVALID_INPUT: attempt is missing required fields or outcome is not one of the valid values
- FETCH_ERROR: unexpected internal error`,
    DeriveStatusSchema.shape,
    async (args) => {
      try {
        const parsed = DeriveStatusSchema.safeParse(args);
        if (!parsed.success) {
          return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
        }
        const { attempts } = parsed.data;
        const status = deriveStatus(attempts);
        const result = {
          status,
          label: STATUS_LABEL[status],
          meaning: STATUS_MEANING[status],
        };
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
        };
      } catch {
        return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
      }
    },
  );
}

// --- ghost_rate ---

export function registerGhostRateTool(server: McpServer): void {
  server.tool(
    "ghost_rate",
    `Calculate the ghost rate for a set of provider statuses.

PARAMETERS:
- statuses (required, array): Array of Status values. Each must be one of: ${STATUS_VALUES}

RESOLVED statuses are those with a final verdict: alive, ghost, phantom, or imposter.
UNRESOLVED statuses (uncalled, haunting) are excluded from the rate calculation.

RETURNS: JSON object { rate, summary, tally }
- rate: number in [0, 1] representing the fraction of resolved listings that were ghosts/phantoms/imposters, or null if no statuses have been resolved yet
- summary: human-readable summary string
- tally: object with counts for each status value

ERRORS:
- INVALID_INPUT: a status value is not one of the valid values listed above`,
    GhostRateSchema.shape,
    async (args) => {
      try {
        const parsed = GhostRateSchema.safeParse(args);
        if (!parsed.success) {
          return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
        }
        const { statuses } = parsed.data;
        const t = tally(statuses);
        const rate = ghostRate(t);
        const summary = summaryLine(t);
        const result = { rate, summary, tally: t };
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
        };
      } catch {
        return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
      }
    },
  );
}

// --- next_business_day ---

export function registerNextBusinessDayTool(server: McpServer): void {
  server.tool(
    "next_business_day",
    `Calculate the next US business day after a given date. Excludes weekends and all 11 US federal holidays with observed-date rules (a Saturday holiday is observed on Friday; a Sunday holiday is observed on Monday).

PARAMETERS:
- isoDate (required, string): A valid YYYY-MM-DD calendar date, e.g. "2026-07-03"

RETURNS: JSON object { result } where result is the ISO date string of the next US business day.

Federal holidays excluded: New Year's Day, Martin Luther King Jr. Day, Washington's Birthday, Memorial Day, Juneteenth, Independence Day, Labor Day, Columbus Day, Veterans Day, Thanksgiving Day, Christmas Day.

ERRORS:
- INVALID_DATE: isoDate is not a valid YYYY-MM-DD calendar date
- INVALID_INPUT: input failed schema validation`,
    NextBusinessDaySchema.shape,
    async (args) => {
      try {
        const parsed = NextBusinessDaySchema.safeParse(args);
        if (!parsed.success) {
          return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
        }
        const { isoDate } = parsed.data;
        if (!isValidIsoDate(isoDate)) {
          return mcpError("INVALID_DATE", ERROR_MESSAGES.INVALID_DATE);
        }
        const result = nextBusinessDay(isoDate);
        return {
          content: [{ type: "text", text: JSON.stringify({ result }) }],
        };
      } catch {
        return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
      }
    },
  );
}

// --- draft_letter ---

export function registerDraftLetterTool(server: McpServer): void {
  server.tool(
    "draft_letter",
    `Generate a pre-filled legal letter from a hunt log. Returns plain text with \\n line breaks — no HTML or Markdown.

LETTER KINDS (kind parameter):
- network_status: Request written confirmation of a provider's network status (1-business-day reply deadline). For employer and marketplace plans only.
- cost_sharing: Assert right to in-network cost-sharing rates after relying on an incorrect directory listing. For employer and marketplace plans only.
- state_complaint: Complaint to the state insurance department listing all Ghost/Phantom/Imposter providers. For employer and marketplace plans only.
- evidence_complaint: Generic evidence-log complaint for Medicare Advantage or Medicaid plans. MUST use this kind for medicare_advantage and medicaid plan types.

PLAN TYPE RESTRICTIONS:
- employer, marketplace: may use network_status, cost_sharing, or state_complaint
- medicare_advantage, medicaid: MUST use kind "evidence_complaint" — any other kind returns PLAN_SCOPE_VIOLATION
- unknown: no letters available

PARAMETERS:
- kind (required, string): One of: ${LETTER_KINDS}
- context (required, object): LetterContext with fields:
  - patientName (string, required for network_status and cost_sharing)
  - planName (string, required)
  - planAddress (string, optional): Mailing address of the plan
  - planType (string, required): One of: ${PLAN_TYPES.join(", ")}
  - stateCode (string, required for state_complaint and evidence_complaint/medicaid): Two-letter state code
  - inquiryDate (string, required): YYYY-MM-DD date of the request
  - relianceDate (string, required for cost_sharing): YYYY-MM-DD date care was received
  - provider (object, required for network_status and cost_sharing): Provider object with fields npi, kind, name, credential, specialty, address, phone, fax
  - shownStatus (string, required for cost_sharing): What the directory showed (e.g. "In-network")
  - evidence (required, array): Array of EvidenceItem objects, each with { provider, status (one of: ${STATUS_VALUES}), attempts }
  - ghostRate (optional, number | null): Ghost rate as a fraction (0–1) or null; pass null if not yet calculated

RETURNS: JSON object { text: string } where text is the full letter as a plain string.

ERRORS:
- PLAN_SCOPE_VIOLATION: kind is not permitted for the given planType (e.g. medicare_advantage with network_status)
- VALIDATION_ERROR: context is missing a required field for the chosen kind
- INVALID_INPUT: input failed schema validation`,
    DraftLetterSchema.shape,
    async (args) => {
      try {
        const parsed = DraftLetterSchema.safeParse(args);
        if (!parsed.success) {
          return mcpError("INVALID_INPUT", ERROR_MESSAGES.INVALID_INPUT);
        }
        const { kind, context } = parsed.data;

        // Cast is safe: DraftLetterSchema.context mirrors LetterContext exactly.
        const ctx = context as LetterContext;

        const allowedKinds = lettersForPlan(ctx.planType);
        if (!allowedKinds.includes(kind)) {
          return mcpError("PLAN_SCOPE_VIOLATION", ERROR_MESSAGES.PLAN_SCOPE_VIOLATION);
        }

        const validationError = validateContext(kind, ctx);
        if (validationError !== null) {
          return mcpError("VALIDATION_ERROR", validationError);
        }

        const text = buildLetter(kind, ctx);
        return {
          content: [{ type: "text", text: JSON.stringify({ text }) }],
        };
      } catch {
        return mcpError("FETCH_ERROR", ERROR_MESSAGES.FETCH_ERROR);
      }
    },
  );
}
