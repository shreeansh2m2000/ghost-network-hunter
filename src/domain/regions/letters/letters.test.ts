import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { buildLetter } from "../../letters/builders";
import type { LetterContext, LetterKind } from "../../letters/context";
import { arbAttempt, arbName, arbProvider } from "../../test-arbitraries";
import { PLAN_TYPES, type Provider } from "../../types";
import { REGIONS, REGION_LIST, intlLettersFor, letterProfile } from "..";
import type { LegalFact } from "../types";
import { buildIntlLetter } from "./builders";
import { INTL_LETTER_KINDS, type IntlLetterContext, type IntlLetterKind, type IntlLetterProfile } from "./context";
import { FACT_IDS } from "./facts";

const NON_US = REGION_LIST.filter((r) => r.id !== "US");
const US_KINDS: LetterKind[] = ["network_status", "cost_sharing", "state_complaint", "evidence_complaint"];

const arbManualProvider: fc.Arbitrary<Provider> = fc.tuple(arbProvider, fc.uuid()).map(([p, id]) => ({ ...p, npi: `IN-${id}`, credential: null }));

const arbItem = fc.record({
  provider: fc.oneof(arbProvider, arbManualProvider),
  status: fc.constantFrom("ghost" as const, "phantom" as const, "imposter" as const),
  attempts: fc.array(arbAttempt, { minLength: 1, maxLength: 3 }),
});

const arbCtx: fc.Arbitrary<IntlLetterContext> = fc.record({
  patientName: arbName,
  insurerName: arbName,
  tpaName: fc.option(arbName, { nil: undefined }),
  policyNumber: fc.option(arbName, { nil: undefined }),
  planType: fc.constant("x"),
  planTypeLabel: arbName,
  placeName: fc.oneof(fc.constant(""), arbName),
  inquiryDate: fc.constantFrom("2026-11-25", "2026-12-04", "2027-01-15"),
  priorComplaintDate: fc.constantFrom(undefined, "", "2026-11-01"),
  priorComplaintRef: fc.option(arbName, { nil: undefined }),
  evidence: fc.array(arbItem, { minLength: 0, maxLength: 4 }),
  log: fc.array(arbItem, { minLength: 0, maxLength: 4 }),
});

// Unique marker text, so "contains" can't match by accident.
const arbFacts: fc.Arbitrary<LegalFact[]> = fc
  .tuple(
    fc.uuid(),
    fc.array(fc.boolean(), {
      minLength: 9,
      maxLength: 9,
    }),
  )
  .map(([seed, flags]) => {
    const ids = [...FACT_IDS.complaint, ...FACT_IDS.scheme, FACT_IDS.escalationName, FACT_IDS.escalationUrl, ...FACT_IDS.escalation, ...FACT_IDS.parity];
    const unique = [...new Set(ids)];
    return unique.map((id, i) => ({
      id,
      text: `FACT[${id}:${seed}]`,
      source: "https://example.invalid/",
      status: flags[i % flags.length] ? ("verified" as const) : ("pending" as const),
    }));
  });

const profileWith = (facts: LegalFact[], scheme: string | null): IntlLetterProfile => ({
  regionLabel: "Testland",
  directoryTerm: "network hospital list",
  facts,
  allowed: INTL_LETTER_KINDS,
  complaintRecipient: "Grievance Redressal Officer",
  scheme,
  escalationFallback: "your insurer's external complaints body",
  signOff: "Yours faithfully",
});

describe("generic letters (Multi-region Req 9, Properties 6-9)", () => {
  it("property: no output ever contains the text of a pending fact; verified ones are allowed", () => {
    fc.assert(
      fc.property(arbCtx, arbFacts, fc.constantFrom(...INTL_LETTER_KINDS), fc.constantFrom(null, "Ayushman Bharat PM-JAY"), (ctx, facts, kind, scheme) => {
        const out = buildIntlLetter(kind, ctx, profileWith(facts, scheme));
        return facts.every((f) => f.status === "verified" || !out.includes(f.text));
      }),
    );
  });

  it("verified facts are rendered, and the escalation body falls back to generic wording", () => {
    const ctx = fc.sample(arbCtx, { seed: 3, numRuns: 1 })[0]!;
    const withEvidence = { ...ctx, evidence: fc.sample(arbItem, { seed: 4, numRuns: 2 }) };
    const facts: LegalFact[] = [
      { id: "escalation_body_name", text: "Example Ombuds Office", source: "https://example.invalid/", status: "verified" },
      { id: "escalation_body_url", text: "https://ombuds.example.invalid/", source: "https://example.invalid/", status: "pending" },
      { id: "parity_law", text: "A verified parity sentence.", source: "https://example.invalid/", status: "verified" },
    ];
    const esc = buildIntlLetter("escalation", withEvidence, profileWith(facts, null));
    expect(esc).toContain("To: Example Ombuds Office");
    expect(esc).not.toContain("ombuds.example.invalid");
    expect(buildIntlLetter("parity_request", withEvidence, profileWith(facts, null))).toContain("A verified parity sentence.");
    const generic = buildIntlLetter("escalation", withEvidence, profileWith([], null));
    expect(generic).toContain("To: Your insurer's external complaints body");
  });

  it("property: no non-US region's letters ever contain the US statute or the No Surprises Act", () => {
    fc.assert(
      fc.property(arbCtx, fc.constantFrom(...NON_US), fc.constantFrom(...INTL_LETTER_KINDS), (ctx, region, kind) => {
        for (const pt of region.planTypes) {
          const profile = letterProfile(region, pt.id, region.label)!;
          const out = buildIntlLetter(kind, { ...ctx, planType: pt.id }, profile);
          if (/300gg|No Surprises|1-800-985-3059|1-800-MEDICARE/.test(out)) return false;
        }
        return true;
      }),
    );
  });

  it("property: every real region's pending facts stay out of its letters", () => {
    fc.assert(
      fc.property(arbCtx, fc.constantFrom(...NON_US), fc.constantFrom(...INTL_LETTER_KINDS), (ctx, region, kind) =>
        region.planTypes.every((pt) => {
          const out = buildIntlLetter(kind, { ...ctx, planType: pt.id }, letterProfile(region, pt.id)!);
          return region.facts.every((f) => f.status === "verified" || !out.includes(f.text));
        }),
      ),
    );
  });

  it("property: US letters never contain any other region's facts", () => {
    const foreign = NON_US.flatMap((r) => r.facts.map((f) => f.text));
    const arbUsCtx: fc.Arbitrary<LetterContext> = fc.record({
      patientName: arbName,
      planName: arbName,
      planAddress: fc.option(arbName, { nil: undefined }),
      planType: fc.constantFrom(...PLAN_TYPES),
      stateCode: fc.constantFrom("CO", "NY", "TX"),
      inquiryDate: fc.constantFrom("2026-11-25", "2026-12-04"),
      relianceDate: fc.constant("2026-10-02"),
      provider: arbProvider,
      shownStatus: fc.constant("In-network, accepting new patients"),
      evidence: fc.array(fc.record({ provider: arbProvider, status: fc.constant("ghost" as const), attempts: fc.array(arbAttempt, { minLength: 1, maxLength: 3 }) }), {
        minLength: 1,
        maxLength: 3,
      }),
      ghostRate: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null }),
    });
    fc.assert(fc.property(arbUsCtx, fc.constantFrom(...US_KINDS), (ctx, kind) => foreign.every((t) => !buildLetter(kind, ctx).includes(t))));
  });

  it("property: region gating - US kinds are never offered outside the US, and the US offers no generic kinds", () => {
    for (const r of NON_US) {
      for (const pt of [...r.planTypes.map((p) => p.id), "medicare_advantage", "employer", "marketplace", "nonsense"]) {
        const kinds = intlLettersFor(r, pt) as string[];
        expect(kinds.every((k) => (INTL_LETTER_KINDS as readonly string[]).includes(k))).toBe(true);
        expect(kinds.some((k) => (US_KINDS as string[]).includes(k))).toBe(false);
      }
      expect(intlLettersFor(r, "unknown")).toEqual([]);
    }
    expect(intlLettersFor(REGIONS.US, "employer")).toEqual([]);
    expect(letterProfile(REGIONS.US, "employer")).toBeNull();
  });

  it("property: every offered letter builds a letter or a clear ERROR, never throws", () => {
    fc.assert(
      fc.property(arbCtx, fc.constantFrom(...NON_US), (ctx, region) =>
        region.planTypes.every((pt) =>
          intlLettersFor(region, pt.id).every((k: IntlLetterKind) => {
            const out = buildIntlLetter(k, { ...ctx, planType: pt.id }, letterProfile(region, pt.id)!);
            return out.length > 0 && (out.startsWith("ERROR:") || !out.includes("ERROR"));
          }),
        ),
      ),
    );
  });

  it("Other country: generic letters only, with no regulator named", () => {
    const ctx = { ...fc.sample(arbCtx, { seed: 9, numRuns: 1 })[0]!, evidence: fc.sample(arbItem, { seed: 2, numRuns: 1 }) };
    const profile = letterProfile(REGIONS.OTHER, "private", "Germany")!;
    expect(REGIONS.OTHER.facts).toEqual([]);
    expect(intlLettersFor(REGIONS.OTHER, "private")).toEqual(["insurer_complaint", "escalation", "evidence_log"]);
    expect(buildIntlLetter("escalation", ctx, profile)).toContain("To: Your country's insurance regulator or ombudsman");
  });

  it("PM-JAY routes the complaint to the scheme's grievance redressal, not an insurer", () => {
    const ctx = { ...fc.sample(arbCtx, { seed: 5, numRuns: 1 })[0]!, insurerName: "", evidence: fc.sample(arbItem, { seed: 6, numRuns: 1 }) };
    const out = buildIntlLetter("insurer_complaint", ctx, letterProfile(REGIONS.IN, "pmjay")!);
    expect(out).toContain("To: Grievance Redressal\nAyushman Bharat PM-JAY");
    expect(intlLettersFor(REGIONS.IN, "pmjay")).toEqual(["insurer_complaint", "evidence_log"]);
  });

  it("missing details give ERROR strings", () => {
    const ctx = fc.sample(arbCtx, { seed: 7, numRuns: 1 })[0]!;
    const p = letterProfile(REGIONS.IN, "individual")!;
    expect(buildIntlLetter("insurer_complaint", { ...ctx, insurerName: " " }, p)).toBe("ERROR: Add your insurer's name.");
    expect(buildIntlLetter("insurer_complaint", { ...ctx, evidence: [] }, p)).toMatch(/^ERROR: Log at least one/);
    expect(buildIntlLetter("evidence_log", { ...ctx, log: [] }, p)).toMatch(/^ERROR:/);
    expect(buildIntlLetter("escalation", { ...ctx, patientName: "" }, p)).toBe("ERROR: Add your name.");
  });
});
