import { describe, expect, it } from "vitest";
import fc from "fast-check";
import type { Status } from "../types";
import { MARKER_KINDS, clusterPoints, clusterTally, markerKindFor, tallyLabel, tallyTotal, type ScreenPoint } from "./markers";

const STATUSES: Status[] = ["uncalled", "haunting", "alive", "ghost", "phantom", "imposter"];
const arbKind = fc.constantFrom(...MARKER_KINDS);
const arbPoints = fc
  .array(
    fc.record({
      x: fc.oneof(fc.double({ min: -500, max: 1500, noNaN: true }), fc.constant(Number.NaN)),
      y: fc.double({ min: -500, max: 1500, noNaN: true }),
      kind: arbKind,
    }),
    { maxLength: 60 },
  )
  .map((ps) => ps.map((p, i): ScreenPoint => ({ ...p, id: `p${i}` })));

describe("markerKindFor (Haunted map Req 3.4)", () => {
  it("Property 5: is total over every status", () => {
    fc.assert(fc.property(fc.constantFrom(...STATUSES), (s) => void expect(MARKER_KINDS).toContain(markerKindFor(s))));
  });

  it("gives unresolved listings the keyhole and each ghost type its own costume", () => {
    expect(markerKindFor("uncalled")).toBe("keyhole");
    expect(markerKindFor("haunting")).toBe("keyhole");
    expect(new Set(["alive", "ghost", "phantom", "imposter"].map((s) => markerKindFor(s as Status))).size).toBe(4);
  });
});

describe("clusterTally and clusterPoints (Req 4.3)", () => {
  it("tally counts sum to the number of markers", () => {
    fc.assert(fc.property(fc.array(arbKind), (ks) => void expect(tallyTotal(clusterTally(ks))).toBe(ks.length)));
  });

  it("Property 6: every point lands in exactly one cluster, and cluster tallies sum to the marker count", () => {
    fc.assert(
      fc.property(arbPoints, fc.double({ min: 0, max: 200, noNaN: true }), (points, r) => {
        const cs = clusterPoints(points, r);
        const ids = cs.flatMap((c) => c.ids);
        expect(ids.slice().sort()).toEqual(points.map((p) => p.id).sort());
        expect(new Set(ids).size).toBe(ids.length);
        expect(cs.reduce((n, c) => n + tallyTotal(c.tally), 0)).toBe(points.length);
        for (const c of cs) expect(tallyTotal(c.tally)).toBe(c.ids.length);
      }),
    );
  });

  it("radius 0 never groups anything", () => {
    fc.assert(fc.property(arbPoints, (points) => void expect(clusterPoints(points, 0).every((c) => c.ids.length === 1)).toBe(true)));
  });

  it("groups near points and keeps far ones apart", () => {
    const cs = clusterPoints(
      [
        { id: "a", x: 0, y: 0, kind: "ghost" },
        { id: "b", x: 10, y: 0, kind: "ghost" },
        { id: "c", x: 5, y: 5, kind: "alive" },
        { id: "d", x: 300, y: 300, kind: "imposter" },
      ],
      44,
    );
    expect(cs.map((c) => c.ids)).toEqual([["a", "b", "c"], ["d"]]);
    expect(tallyLabel(cs[0]!.tally)).toBe("2 Ghosts, 1 Alive");
  });
});
