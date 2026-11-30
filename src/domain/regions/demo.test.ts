import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { emptyHunt } from "../hunt-io";
import { arbAttempt, arbIso, arbName, arbProvider } from "../test-arbitraries";
import { PLAN_TYPES } from "../types";
import { beginDemo, endDemo, parseDemoLink, type RealSnapshot } from "./demo";
import type { RegionId } from "./ids";
import { huntOnly, type Stashed } from "./switch";

const arbStashed: fc.Arbitrary<Stashed> = fc
  .uniqueArray(fc.record({ provider: arbProvider, addedAt: arbIso, attempts: fc.array(arbAttempt, { maxLength: 3 }) }), { maxLength: 5, selector: (e) => e.provider.npi })
  .chain((entries) =>
    fc.record(
      {
        version: fc.constant(1 as const),
        planName: fc.oneof(fc.constant(""), arbName),
        planType: fc.constantFrom(...PLAN_TYPES),
        stateCode: fc.constantFrom("", "CO", "KA"),
        entries: fc.constant(Object.fromEntries(entries.map((e) => [e.provider.npi, e]))),
        order: fc.constant(entries.map((e) => e.provider.npi)),
        region: fc.constantFrom<RegionId>("IN", "CA", "SG", "OTHER"),
        country: fc.constantFrom("DE", "FR"),
        intlPlanType: fc.constantFrom("individual", "unknown"),
        tpaName: arbName,
        isSample: fc.boolean(),
      },
      { requiredKeys: ["version", "planName", "planType", "stateCode", "entries", "order", "isSample"] },
    ),
  );

const arbReal: fc.Arbitrary<RealSnapshot> = fc.record({
  hunt: arbStashed,
  demo: fc.boolean(),
  regionStash: fc.dictionary(fc.constantFrom("US", "IN", "CA", "SG", "OTHER:DE"), arbStashed, { maxKeys: 3 }),
});

describe("demo session (Demo Req, Property 13)", () => {
  it("property: stash -> demo -> exit gives back any real state exactly", () => {
    fc.assert(
      fc.property(arbReal, arbStashed, (real, sample) => {
        const before = JSON.stringify({ hunt: huntOnly(real.hunt), demo: real.demo, regionStash: real.regionStash });
        const { saved, show } = beginDemo(real, sample);
        // Anything done during the demo (logging calls, deleting listings) can't reach the saved copy.
        for (const id of Object.keys(show.entries)) show.entries[id]!.attempts.push({ id: "x", at: "2026-11-30T00:00:00.000Z", outcome: "disconnected", note: "" });
        show.order.length = 0;
        real.hunt.planName = "changed after saving";
        return JSON.stringify(endDemo(saved)) === before;
      }),
    );
  });
  it("the sample is always marked as a sample", () => {
    expect(beginDemo({ hunt: { ...emptyHunt(), isSample: false }, demo: false, regionStash: {} }, { ...emptyHunt(), isSample: false }).show.isSample).toBe(true);
  });
  it("parses demo deep links and keeps other params", () => {
    expect(parseDemoLink("#/map?demo=1&region=in&country=de")).toEqual({ demo: true, region: "IN", country: "DE", rest: "#/map" });
    expect(parseDemoLink("#/hunt?card=IN-1&demo=1")).toEqual({ demo: true, region: null, country: null, rest: "#/hunt?card=IN-1" });
    expect(parseDemoLink("#/hunt").demo).toBe(false);
    expect(parseDemoLink("#/hunt?demo=0").demo).toBe(false);
  });
  it("property: parseDemoLink never throws", () => {
    fc.assert(fc.property(fc.string(), (s) => typeof parseDemoLink(s).demo === "boolean"));
  });
});
