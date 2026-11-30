// mcp/ghost-network/mcp.test.ts
// Feature: ghost-network-mcp, Properties 1–5
// Tests call domain functions directly — they test the MCP layer's integration with src/domain/.
// The only MCP-layer export under test is mcpError from ./errors.

import { describe, it, expect } from "vitest";
import fc from "fast-check";

// Domain imports
import { sanitiseParams, US_STATES } from "../../src/domain/npi/params";
import { deriveStatus } from "../../src/domain/status";
import { tally, ghostRate } from "../../src/domain/scorecard";
import { nextBusinessDay, isValidIsoDate, isBusinessDay } from "../../src/domain/business-days";
import { buildLetter } from "../../src/domain/letters/builders";
import { lettersForPlan, validateContext, type LetterContext, type EvidenceItem } from "../../src/domain/letters/context";
import { OUTCOMES, type Attempt } from "../../src/domain/types";
import { arbProvider, arbAttempt } from "../../src/domain/test-arbitraries";

// MCP layer
import { mcpError, ERROR_MESSAGES, type ErrorCode } from "./errors";

// ── Property 1: sanitiseParams accepts all valid search inputs ──────────────
// Feature: ghost-network-mcp, Property 1: sanitiseParams always accepts valid search inputs
describe("Property 1 — sanitiseParams accepts valid search inputs", () => {
  const states = Array.from(US_STATES) as [string, ...string[]];

  it("returns ok:true for any valid state + non-empty taxonomy_description", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...states),
        fc
          .string({ minLength: 1, maxLength: 50 })
          .filter((s) => s.trim().length > 0),
        fc.option(
          fc
            .string({ minLength: 1, maxLength: 50 })
            .filter((s) => s.trim().length > 0),
          { nil: undefined },
        ),
        (state, taxonomy_description, city) => {
          const input: Record<string, unknown> = { state, taxonomy_description };
          if (city !== undefined) input["city"] = city;
          const result = sanitiseParams(input);
          if (!result.ok) return false;
          const lim = Number(result.params["limit"]);
          return Number.isFinite(lim) && lim >= 1 && lim <= 50;
        },
      ),
      { numRuns: 200 },
    );
  });

  it("returns ok:false with BAD_STATE for a non-US state code", () => {
    const result = sanitiseParams({ state: "XX", taxonomy_description: "Psychiatry" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("BAD_STATE");
    }
  });

  it("returns ok:false with NO_CRITERIA when no searchable field is present", () => {
    // limit/skip are not criteria
    const result = sanitiseParams({ limit: "10" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("NO_CRITERIA");
    }
  });

  it("clamps limit to [1, 50]", () => {
    const high = sanitiseParams({ taxonomy_description: "Psychiatry", state: "CA", limit: "999" });
    if (high.ok) expect(Number(high.params["limit"])).toBe(50);
    const low = sanitiseParams({ taxonomy_description: "Psychiatry", state: "CA", limit: "0" });
    if (low.ok) expect(Number(low.params["limit"])).toBe(1);
  });
});

// ── Property 2: citation scope — restricted plan types never produce § 300gg-115 ──
// Feature: ghost-network-mcp, Property 2: citation scope for draft_letter
describe("Property 2 — citation scope for restricted plan types", () => {
  const arbEvidenceItem: fc.Arbitrary<EvidenceItem> = fc.record({
    provider: arbProvider,
    status: fc.constantFrom("ghost" as const, "phantom" as const, "imposter" as const),
    attempts: fc.array(arbAttempt, { minLength: 1, maxLength: 5 }),
  });

  it("buildLetter never contains '300gg-115' for medicare_advantage or medicaid", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("medicare_advantage" as const, "medicaid" as const),
        fc
          .string({ minLength: 1, maxLength: 50 })
          .filter((s) => s.trim().length > 0),
        fc.constantFrom("CO", "NY", "TX", "CA", "FL"),
        fc.array(arbEvidenceItem, { minLength: 1, maxLength: 5 }),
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
            const text = buildLetter(kind, ctx);
            if (text.includes("300gg-115")) return false;
          }
          return true;
        },
      ),
      { numRuns: 200 },
    );
  });

  it("lettersForPlan(medicare_advantage) contains only evidence_complaint", () => {
    expect(lettersForPlan("medicare_advantage")).toEqual(["evidence_complaint"]);
  });

  it("lettersForPlan(medicaid) contains only evidence_complaint", () => {
    expect(lettersForPlan("medicaid")).toEqual(["evidence_complaint"]);
  });

  it("none of the evidence_complaint letters cite § 300gg-115 for MA/medicaid", () => {
    const evidence: EvidenceItem[] = [
      {
        provider: {
          npi: "1234567890",
          kind: "individual",
          name: "Dr. Ghost",
          credential: null,
          specialty: "Psychiatry",
          address: null,
          phone: null,
          fax: null,
        },
        status: "ghost",
        attempts: [
          { id: "a1", at: "2026-06-01T10:00:00Z", outcome: "disconnected", note: "" },
        ],
      },
    ];
    for (const planType of ["medicare_advantage", "medicaid"] as const) {
      const ctx: LetterContext = {
        patientName: "Alice",
        planName: "Test Plan",
        planType,
        stateCode: "CO",
        inquiryDate: "2026-07-01",
        evidence,
        ghostRate: 1,
      };
      const text = buildLetter("evidence_complaint", ctx);
      expect(text).not.toContain("300gg-115");
    }
  });
});

// ── Property 3: deriveStatus determinism ────────────────────────────────────
// Feature: ghost-network-mcp, Property 3: deriveStatus determinism
describe("Property 3 — deriveStatus is deterministic and order-independent", () => {
  it("same array twice returns the same status", () => {
    fc.assert(
      fc.property(fc.array(arbAttempt, { minLength: 1, maxLength: 10 }), (attempts) => {
        return deriveStatus(attempts) === deriveStatus(attempts);
      }),
      { numRuns: 500 },
    );
  });

  it("shuffled array returns the same status", () => {
    fc.assert(
      fc.property(
        fc.array(arbAttempt, { minLength: 1, maxLength: 10 }),
        fc.integer({ min: 0, max: 999 }),
        (attempts, seed) => {
          const original = deriveStatus(attempts);
          // Deterministic shuffle using the seed — mirrors what tools.ts will see
          const shuffled = [...attempts].sort((a, b) => {
            const ha = (a.id.charCodeAt(0) + seed) % 7;
            const hb = (b.id.charCodeAt(0) + seed) % 7;
            return ha - hb;
          });
          return original === deriveStatus(shuffled);
        },
      ),
      { numRuns: 500 },
    );
  });

  it("reversed array returns the same status", () => {
    fc.assert(
      fc.property(fc.array(arbAttempt, { minLength: 1, maxLength: 10 }), (attempts) => {
        return deriveStatus(attempts) === deriveStatus([...attempts].reverse());
      }),
      { numRuns: 300 },
    );
  });
});

// ── Property 4: ghost_rate output bounds ────────────────────────────────────
// Feature: ghost-network-mcp, Property 4: ghost_rate output bounds
describe("Property 4 — ghost_rate is bounded and tally preserves count", () => {
  const STATUSES = ["uncalled", "haunting", "alive", "ghost", "phantom", "imposter"] as const;

  it("rate is null or in [0,1] and tally sum equals input length", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...STATUSES)), (statuses) => {
        const t = tally(statuses);
        const rate = ghostRate(t);
        const tallySum = Object.values(t).reduce((a, b) => a + b, 0);

        if (tallySum !== statuses.length) return false;
        if (rate === null) return true;
        return rate >= 0 && rate <= 1;
      }),
      { numRuns: 500 },
    );
  });

  it("rate is null iff no resolved statuses", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...STATUSES)), (statuses) => {
        const t = tally(statuses);
        const rate = ghostRate(t);
        const resolved = t.alive + t.ghost + t.phantom + t.imposter;
        return resolved === 0 ? rate === null : rate !== null;
      }),
      { numRuns: 500 },
    );
  });

  it("adding a ghost to a resolved tally never decreases the rate", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...STATUSES)), (statuses) => {
        const t = tally(statuses);
        const before = ghostRate(t);
        // Add one ghost — if there was at least 1 resolved before, rate can only stay or rise
        const after = ghostRate({ ...t, ghost: t.ghost + 1 });
        if (before === null) return after !== null && after >= 0 && after <= 1;
        return after !== null && after >= before;
      }),
      { numRuns: 500 },
    );
  });
});

// ── Property 5: next_business_day output validity ───────────────────────────
// Feature: ghost-network-mcp, Property 5: next_business_day output validity
describe("Property 5 — next_business_day output is valid, future, and a business day", () => {
  // Restrict to 2000-2100 as the spec requires
  const arbValidDate = fc
    .integer({
      min: Math.floor(Date.UTC(2000, 0, 1) / 86_400_000),
      max: Math.floor(Date.UTC(2100, 11, 31) / 86_400_000),
    })
    .map((d) => new Date(d * 86_400_000).toISOString().slice(0, 10))
    .filter(isValidIsoDate);

  it("result passes isValidIsoDate, is strictly after input, and passes isBusinessDay", () => {
    fc.assert(
      fc.property(arbValidDate, (isoDate) => {
        const result = nextBusinessDay(isoDate);
        return isValidIsoDate(result) && result > isoDate && isBusinessDay(result);
      }),
      { numRuns: 500 },
    );
  });

  it("result is never the same as the input", () => {
    fc.assert(
      fc.property(arbValidDate, (isoDate) => {
        return nextBusinessDay(isoDate) !== isoDate;
      }),
      { numRuns: 200 },
    );
  });
});

// ── Example-based unit tests ─────────────────────────────────────────────────

describe("mcpError", () => {
  it("returns isError:true with JSON {code, message} content", () => {
    const result = mcpError("TIMEOUT", ERROR_MESSAGES.TIMEOUT);
    expect(result.isError).toBe(true);
    expect(result.content).toHaveLength(1);
    const item = result.content[0];
    expect(item).toBeDefined();
    if (item && item.type === "text") {
      const parsed = JSON.parse(item.text) as { code: string; message: string };
      expect(parsed.code).toBe("TIMEOUT");
      expect(parsed.message).toBe(ERROR_MESSAGES.TIMEOUT);
    }
  });

  it("content[0].type is 'text'", () => {
    const result = mcpError("BAD_INPUT", ERROR_MESSAGES.BAD_INPUT);
    expect(result.content[0]?.type).toBe("text");
  });

  it("ERROR_MESSAGES has no undefined values", () => {
    const codes: ErrorCode[] = [
      "UNKNOWN_PRESET",
      "BAD_STATE",
      "NO_CRITERIA",
      "BAD_INPUT",
      "TIMEOUT",
      "NOT_FOUND",
      "INVALID_INPUT",
      "INVALID_DATE",
      "PLAN_SCOPE_VIOLATION",
      "VALIDATION_ERROR",
      "FETCH_ERROR",
    ];
    for (const code of codes) {
      expect(ERROR_MESSAGES[code]).toBeTruthy();
    }
  });

  it("every error code round-trips through mcpError", () => {
    const codes: ErrorCode[] = [
      "UNKNOWN_PRESET",
      "BAD_STATE",
      "NO_CRITERIA",
      "BAD_INPUT",
      "TIMEOUT",
      "NOT_FOUND",
      "INVALID_INPUT",
      "INVALID_DATE",
      "PLAN_SCOPE_VIOLATION",
      "VALIDATION_ERROR",
      "FETCH_ERROR",
    ];
    for (const code of codes) {
      const result = mcpError(code, ERROR_MESSAGES[code]);
      expect(result.isError).toBe(true);
      const item = result.content[0];
      if (item && item.type === "text") {
        const parsed = JSON.parse(item.text) as { code: string; message: string };
        expect(parsed.code).toBe(code);
      }
    }
  });
});

describe("derive_status tool logic", () => {
  it("empty attempts array returns uncalled", () => {
    const status = deriveStatus([]);
    expect(status).toBe("uncalled");
  });

  it("valid attempt with in_network_accepting returns alive", () => {
    const attempt: Attempt = {
      id: "1",
      at: "2026-06-01T10:00:00Z",
      outcome: "in_network_accepting",
      note: "",
    };
    expect(deriveStatus([attempt])).toBe("alive");
  });

  it("single no_answer returns haunting", () => {
    const attempt: Attempt = {
      id: "2",
      at: "2026-06-01T10:00:00Z",
      outcome: "no_answer",
      note: "",
    };
    expect(deriveStatus([attempt])).toBe("haunting");
  });

  it("disconnected returns ghost", () => {
    const attempt: Attempt = {
      id: "3",
      at: "2026-06-01T10:00:00Z",
      outcome: "disconnected",
      note: "",
    };
    expect(deriveStatus([attempt])).toBe("ghost");
  });

  it("not_accepting returns phantom", () => {
    const attempt: Attempt = {
      id: "4",
      at: "2026-06-01T10:00:00Z",
      outcome: "not_accepting",
      note: "",
    };
    expect(deriveStatus([attempt])).toBe("phantom");
  });

  it("out_of_network returns imposter", () => {
    const attempt: Attempt = {
      id: "5",
      at: "2026-06-01T10:00:00Z",
      outcome: "out_of_network",
      note: "",
    };
    expect(deriveStatus([attempt])).toBe("imposter");
  });

  it("later decisive outcome overrides earlier no_answers", () => {
    const attempts: Attempt[] = [
      { id: "a", at: "2026-06-01T10:00:00Z", outcome: "no_answer", note: "" },
      { id: "b", at: "2026-06-02T10:00:00Z", outcome: "in_network_accepting", note: "" },
    ];
    expect(deriveStatus(attempts)).toBe("alive");
  });

  it("OUTCOMES constant contains all 6 expected values", () => {
    expect(OUTCOMES).toContain("no_answer");
    expect(OUTCOMES).toContain("voicemail_left");
    expect(OUTCOMES).toContain("disconnected");
    expect(OUTCOMES).toContain("not_accepting");
    expect(OUTCOMES).toContain("out_of_network");
    expect(OUTCOMES).toContain("in_network_accepting");
    expect(OUTCOMES).toHaveLength(6);
  });
});

describe("ghost_rate tool logic", () => {
  it("empty array returns null rate", () => {
    const t = tally([]);
    expect(ghostRate(t)).toBeNull();
  });

  it("all uncalled returns null rate", () => {
    const t = tally(["uncalled", "uncalled"]);
    expect(ghostRate(t)).toBeNull();
  });

  it("all haunting returns null rate", () => {
    const t = tally(["haunting", "haunting"]);
    expect(ghostRate(t)).toBeNull();
  });

  it("all alive returns rate 0", () => {
    const t = tally(["alive", "alive", "alive"]);
    expect(ghostRate(t)).toBe(0);
  });

  it("all ghost returns rate 1", () => {
    const t = tally(["ghost", "ghost"]);
    expect(ghostRate(t)).toBe(1);
  });

  it("mixed: 3 ghost, 1 alive gives rate 0.75", () => {
    const t = tally(["ghost", "ghost", "ghost", "alive"]);
    expect(ghostRate(t)).toBe(0.75);
  });

  it("tally sum equals input length across status types", () => {
    const statuses = ["uncalled", "haunting", "alive", "ghost", "phantom", "imposter"] as const;
    const input = [...statuses, ...statuses];
    const t = tally(input);
    const sum = Object.values(t).reduce((a, b) => a + b, 0);
    expect(sum).toBe(input.length);
    expect(t.uncalled).toBe(2);
    expect(t.haunting).toBe(2);
    expect(t.alive).toBe(2);
    expect(t.ghost).toBe(2);
    expect(t.phantom).toBe(2);
    expect(t.imposter).toBe(2);
  });
});

describe("next_business_day tool logic", () => {
  it("INVALID_DATE check rejects invalid date string", () => {
    expect(isValidIsoDate("not-a-date")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("2026-00-01")).toBe(false);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
  });

  it("isValidIsoDate accepts well-formed dates", () => {
    expect(isValidIsoDate("2026-01-01")).toBe(true);
    expect(isValidIsoDate("2026-12-31")).toBe(true);
    expect(isValidIsoDate("2000-02-29")).toBe(true); // leap year
  });

  it("valid date returns a future business day", () => {
    // 2026-07-03 is a Friday; 2026-07-04 is Independence Day (Saturday),
    // observed on Friday. So 2026-07-03 itself is the observed holiday,
    // next business day should skip to Monday 2026-07-06.
    const result = nextBusinessDay("2026-07-03");
    expect(isValidIsoDate(result)).toBe(true);
    expect(result > "2026-07-03").toBe(true);
    expect(isBusinessDay(result)).toBe(true);
  });

  it("Monday after a weekend is a business day", () => {
    // 2026-01-02 is a Friday
    const result = nextBusinessDay("2026-01-02");
    expect(isValidIsoDate(result)).toBe(true);
    expect(result > "2026-01-02").toBe(true);
    expect(isBusinessDay(result)).toBe(true);
  });

  it("isBusinessDay returns false for Saturday", () => {
    // 2026-01-03 is a Saturday
    expect(isBusinessDay("2026-01-03")).toBe(false);
  });

  it("isBusinessDay returns false for Sunday", () => {
    // 2026-01-04 is a Sunday
    expect(isBusinessDay("2026-01-04")).toBe(false);
  });

  it("isBusinessDay returns false for Christmas Day 2026", () => {
    // 2026-12-25 is a Friday
    expect(isBusinessDay("2026-12-25")).toBe(false);
  });
});

describe("draft_letter plan scope", () => {
  it("employer plan supports network_status, cost_sharing, state_complaint", () => {
    const kinds = lettersForPlan("employer");
    expect(kinds).toContain("network_status");
    expect(kinds).toContain("cost_sharing");
    expect(kinds).toContain("state_complaint");
    expect(kinds).not.toContain("evidence_complaint");
  });

  it("marketplace plan supports network_status, cost_sharing, state_complaint", () => {
    const kinds = lettersForPlan("marketplace");
    expect(kinds).toContain("network_status");
    expect(kinds).toContain("cost_sharing");
    expect(kinds).toContain("state_complaint");
    expect(kinds).not.toContain("evidence_complaint");
  });

  it("medicare_advantage supports only evidence_complaint", () => {
    expect(lettersForPlan("medicare_advantage")).toEqual(["evidence_complaint"]);
  });

  it("medicaid supports only evidence_complaint", () => {
    expect(lettersForPlan("medicaid")).toEqual(["evidence_complaint"]);
  });

  it("unknown has no letters", () => {
    expect(lettersForPlan("unknown")).toEqual([]);
  });
});

describe("validateContext propagation", () => {
  it("returns ERROR: message for missing planName", () => {
    const ctx: LetterContext = {
      patientName: "Alice",
      planName: "",
      planType: "employer",
      stateCode: "CO",
      inquiryDate: "2026-01-15",
      evidence: [],
      ghostRate: null,
    };
    const result = validateContext("network_status", ctx);
    expect(result).toMatch(/^ERROR:/);
  });

  it("returns null for a valid network_status context", () => {
    const ctx: LetterContext = {
      patientName: "Alice",
      planName: "Acme Health",
      planType: "employer",
      stateCode: "CO",
      inquiryDate: "2026-01-15",
      evidence: [],
      ghostRate: null,
      provider: {
        npi: "1234567890",
        kind: "individual",
        name: "Dr. Smith",
        credential: "MD",
        specialty: "Psychiatry",
        address: null,
        phone: null,
        fax: null,
      },
    };
    expect(validateContext("network_status", ctx)).toBeNull();
  });

  it("returns ERROR: for medicare_advantage attempting network_status", () => {
    const ctx: LetterContext = {
      patientName: "Alice",
      planName: "MA Plan",
      planType: "medicare_advantage",
      stateCode: "CO",
      inquiryDate: "2026-01-15",
      evidence: [],
      ghostRate: null,
      provider: {
        npi: "1234567890",
        kind: "individual",
        name: "Dr. Smith",
        credential: null,
        specialty: "Psychiatry",
        address: null,
        phone: null,
        fax: null,
      },
    };
    expect(validateContext("network_status", ctx)).toMatch(/^ERROR:/);
  });

  it("returns ERROR: for state_complaint with empty evidence", () => {
    const ctx: LetterContext = {
      patientName: "Alice",
      planName: "Acme Health",
      planType: "employer",
      stateCode: "CO",
      inquiryDate: "2026-01-15",
      evidence: [],
      ghostRate: null,
    };
    expect(validateContext("state_complaint", ctx)).toMatch(/^ERROR:/);
  });

  it("returns null for a valid evidence_complaint for medicare_advantage", () => {
    const ctx: LetterContext = {
      patientName: "Bob",
      planName: "MA Gold",
      planType: "medicare_advantage",
      stateCode: "TX",
      inquiryDate: "2026-03-10",
      evidence: [
        {
          provider: {
            npi: "1111111111",
            kind: "individual",
            name: "Dr. Ghost",
            credential: null,
            specialty: "Psychiatry",
            address: null,
            phone: null,
            fax: null,
          },
          status: "ghost",
          attempts: [
            { id: "x1", at: "2026-03-01T10:00:00Z", outcome: "disconnected", note: "" },
          ],
        },
      ],
      ghostRate: 1,
    };
    expect(validateContext("evidence_complaint", ctx)).toBeNull();
  });

  it("returns ERROR: for cost_sharing with missing relianceDate", () => {
    const ctx: LetterContext = {
      patientName: "Carol",
      planName: "Employer Plan",
      planType: "employer",
      stateCode: "NY",
      inquiryDate: "2026-04-01",
      evidence: [],
      ghostRate: null,
      provider: {
        npi: "1234567890",
        kind: "individual",
        name: "Dr. Smith",
        credential: null,
        specialty: "Psychiatry",
        address: null,
        phone: null,
        fax: null,
      },
      shownStatus: "In-network",
      // relianceDate intentionally omitted
    };
    expect(validateContext("cost_sharing", ctx)).toMatch(/^ERROR:/);
  });
});
