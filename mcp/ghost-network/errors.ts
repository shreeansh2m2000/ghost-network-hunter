// mcp/ghost-network/errors.ts
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** All error codes the server may return. */
export type ErrorCode =
  | "UNKNOWN_PRESET"
  | "BAD_STATE"
  | "NO_CRITERIA"
  | "BAD_INPUT"
  | "TIMEOUT"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "INVALID_DATE"
  | "PLAN_SCOPE_VIOLATION"
  | "VALIDATION_ERROR"
  | "FETCH_ERROR";

/** Builds a structured error result. Never interpolates input values into message. */
export function mcpError(code: ErrorCode, message: string): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify({ code, message }) }],
  };
}

/** Static message templates — referenced by tool handlers, never formatted with user input. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  UNKNOWN_PRESET: "The presetId is not in the SPECIALTY_PRESETS list.",
  BAD_STATE: "Choose a valid two-letter US state code.",
  NO_CRITERIA: "Add at least one search detail, like a city or ZIP code.",
  BAD_INPUT: "One or more input values failed validation.",
  TIMEOUT: "The upstream request did not complete within 8 seconds.",
  NOT_FOUND: "No provider was found for that NPI.",
  INVALID_INPUT: "One or more input fields failed schema validation.",
  INVALID_DATE: "isoDate must be a valid YYYY-MM-DD calendar date.",
  PLAN_SCOPE_VIOLATION: "That letter kind is not available for this plan type.",
  VALIDATION_ERROR: "The letter context is missing a required field.",
  FETCH_ERROR: "The upstream request failed.",
};
