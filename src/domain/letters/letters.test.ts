import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { buildLetter, STATUTE } from "./builders";
import { lettersForPlan, type LetterContext, type LetterKind } from "./context";
import { formatTimestamp } from "./evidence-table";
import { arbAttempt, arbName, arbProvider } from "../test-arbitraries";
import { PLAN_TYPES } from "../types";

const arbEvidence = fc.array(
  fc.record({
    provider: arbProvider,
    status: fc.constantFrom("ghost" as const, "phantom" as const, "imposter" as const),
    attempts: fc.array(arbAttempt, { minLength: 1, maxLength: 4 }),
  }),
  { minLength: 1, maxLength: 5 },
);

const arbCtx: fc.Arbitrary<LetterContext> = fc.record({
  patientName: arbName,
  planName: arbName,
  planAddress: fc.option(arbName, { nil: undefined }),
  planType: fc.constantFrom(...PLAN_TYPES),
  stateCode: fc.constantFrom("CO", "NY", "TX"),
  inquiryDate: fc.constantFrom("2026-11-25", "2026-12-04", "2026-12-24", "2027-01-15"),
  relianceDate: fc.constantFrom("2026-10-02", "2026-11-12"),
  provider: arbProvider,
  shownStatus: fc.constant("In-network, accepting new patients"),
  evidence: arbEvidence,
  ghostRate: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null }),
});

const KINDS: LetterKind[] = ["network_status", "cost_sharing", "state_complaint", "evidence_complaint"];

describe("letters (Letters Req 1–2)", () => {
  it("network status letter states the next business day", () => {
    const ctx = fc.sample(arbCtx, { seed: 1, numRuns: 1 })[0]!;
    const out = buildLetter("network_status", { ...ctx, planType: "marketplace", inquiryDate: "2026-11-25" });
    expect(out).toContain("November 27, 2026");
    expect(out).toContain(STATUTE);
  });

  it("property 3: valid contexts never leave empty slots; missing fields give ERROR", () => {
    fc.assert(
      fc.property(arbCtx, fc.constantFrom(...KINDS), (ctx, kind) => {
        const out = buildLetter(kind, ctx);
        if (!lettersForPlan(ctx.planType).includes(kind)) return out.startsWith("ERROR:");
        return !out.startsWith("ERROR:") && !/undefined|null|NaN|\{\{/.test(out);
      }),
    );
    fc.assert(
      fc.property(arbCtx, fc.constantFrom(...KINDS), (ctx, kind) => buildLetter(kind, { ...ctx, planName: "  " }).startsWith("ERROR:")),
    );
  });

  it("property 4: Medicare Advantage and Medicaid never see § 300gg-115", () => {
    fc.assert(
      fc.property(arbCtx, fc.constantFrom("medicare_advantage" as const, "medicaid" as const), (ctx, planType) => {
        const allowed = lettersForPlan(planType);
        return (
          !allowed.includes("network_status") &&
          !allowed.includes("cost_sharing") &&
          allowed.every((k) => !buildLetter(k, { ...ctx, planType }).includes("300gg-115"))
        );
      }),
    );
  });

  it("property 5: every attempt timestamp appears in complaints", () => {
    fc.assert(
      fc.property(arbCtx, (ctx) => {
        const kind: LetterKind = ctx.planType === "employer" || ctx.planType === "marketplace" ? "state_complaint" : "evidence_complaint";
        if (ctx.planType === "unknown") return true;
        const out = buildLetter(kind, ctx);
        return ctx.evidence.every((e) => e.attempts.every((a) => out.includes(formatTimestamp(a.at))));
      }),
    );
  });
});
