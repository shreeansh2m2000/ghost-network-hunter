import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { emptyHunt, parseHunt, serialiseHunt } from "./hunt-io";
import { arbAttempt, arbIso, arbName, arbProvider } from "./test-arbitraries";
import { PLAN_TYPES, type HuntState } from "./types";

const arbHunt: fc.Arbitrary<HuntState> = fc
  .uniqueArray(fc.record({ provider: arbProvider, addedAt: arbIso, attempts: fc.array(arbAttempt, { maxLength: 5 }) }), {
    maxLength: 8,
    selector: (e) => e.provider.npi,
  })
  .chain((entries) =>
    fc.record({
      version: fc.constant(1 as const),
      planName: fc.oneof(fc.constant(""), arbName),
      planType: fc.constantFrom(...PLAN_TYPES),
      stateCode: fc.constantFrom("", "CO", "NY"),
      entries: fc.constant(Object.fromEntries(entries.map((e) => [e.provider.npi, e]))),
      order: fc.constant(entries.map((e) => e.provider.npi)),
    }),
  );

describe("hunt import/export (Hunt Req 5, Property 6)", () => {
  it("round-trips the empty hunt", () => {
    expect(parseHunt(serialiseHunt(emptyHunt()))).toEqual({ ok: true, state: emptyHunt() });
  });
  it("property: round trip", () => {
    fc.assert(fc.property(arbHunt, (s) => JSON.stringify(parseHunt(serialiseHunt(s))) === JSON.stringify({ ok: true, state: s })));
  });
  it("property: never throws on arbitrary strings or JSON", () => {
    fc.assert(fc.property(fc.oneof(fc.string(), fc.jsonValue().map((v) => JSON.stringify(v))), (s) => typeof parseHunt(s).ok === "boolean"));
  });
});
