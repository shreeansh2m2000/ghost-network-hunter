import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { ghostRate, summaryLine, tally, windowsFor, type Tally } from "./scorecard";
import type { Status } from "./types";

const arbStatus = fc.constantFrom<Status>("uncalled", "haunting", "alive", "ghost", "phantom", "imposter");
const arbTally: fc.Arbitrary<Tally> = fc.array(arbStatus, { maxLength: 60 }).map(tally);

describe("scorecard (Hunt Req 4)", () => {
  it("computes the summary", () => {
    const t = tally(["alive", "ghost", "ghost", "phantom", "imposter", "uncalled", "haunting"]);
    expect(ghostRate(t)).toBe(0.8);
    expect(summaryLine(t)).toBe("4 of 5 listings were ghosts (80%).");
    expect(ghostRate(tally(["uncalled", "haunting"]))).toBeNull();
  });

  it("property 2: rate is null iff nothing resolved, else within [0,1]", () => {
    fc.assert(
      fc.property(arbTally, (t) => {
        const r = ghostRate(t);
        const resolved = t.alive + t.ghost + t.phantom + t.imposter;
        return resolved === 0 ? r === null : r !== null && r >= 0 && r <= 1;
      }),
    );
  });

  it("property 3: monotonic in ghosts and alive", () => {
    fc.assert(
      fc.property(arbTally, fc.constantFrom<Status>("ghost", "phantom", "imposter"), (t, g) => {
        const before = ghostRate(t);
        const moreGhost = ghostRate({ ...t, [g]: t[g] + 1 })!;
        const moreAlive = ghostRate({ ...t, alive: t.alive + 1 })!;
        return before === null || (moreGhost >= before && moreAlive <= before);
      }),
    );
  });

  it("windowsFor: one window per resolved listing, lit = alive", () => {
    fc.assert(
      fc.property(arbTally, (t) => {
        const w = windowsFor(t);
        return w.length === t.alive + t.ghost + t.phantom + t.imposter && w.filter((x) => x.lit).length === t.alive;
      }),
    );
  });
});
