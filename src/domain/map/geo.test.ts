import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { EARTH_RADIUS_KM, addressKey, chunk, haversineKm, kmToMiles, sortByDistance, type LatLng } from "./geo";

const arbPoint: fc.Arbitrary<LatLng> = fc.record({
  lat: fc.double({ min: -90, max: 90, noNaN: true }),
  lng: fc.double({ min: -180, max: 180, noNaN: true }),
});

describe("haversineKm (Haunted map Req 5.1)", () => {
  it("matches a known distance: Denver Union Station to Boulder Pearl St is about 39 km", () => {
    const d = haversineKm({ lat: 39.7527, lng: -105.0003 }, { lat: 40.0173, lng: -105.2825 });
    expect(d).toBeGreaterThan(36);
    expect(d).toBeLessThan(40);
    expect(kmToMiles(d)).toBeCloseTo(d * 0.621371, 6);
  });

  it("Property 4a: is 0 for the same point, non-negative and symmetric", () => {
    fc.assert(
      fc.property(arbPoint, arbPoint, (a, b) => {
        expect(haversineKm(a, a)).toBeCloseTo(0, 9);
        const ab = haversineKm(a, b);
        expect(ab).toBeGreaterThanOrEqual(0);
        expect(ab).toBeLessThanOrEqual(Math.PI * EARTH_RADIUS_KM + 1e-6);
        expect(Math.abs(ab - haversineKm(b, a))).toBeLessThan(1e-6);
      }),
    );
  });

  it("Property 4b: satisfies the triangle inequality", () => {
    fc.assert(
      fc.property(arbPoint, arbPoint, arbPoint, (a, b, c) => {
        // Floating-point slack for near-antipodal points: 1 m absolute plus a relative term.
        const ab = haversineKm(a, b), bc = haversineKm(b, c);
        expect(haversineKm(a, c)).toBeLessThanOrEqual(ab + bc + 1e-3 + (ab + bc) * 1e-12);
      }),
    );
  });
});

describe("sortByDistance (Req 5.1, 5.3)", () => {
  type Item = { id: number; at: LatLng | null };
  const arbItems = fc
    .array(fc.option(arbPoint, { nil: null }), { maxLength: 25 })
    .map((ps) => ps.map((at, id): Item => ({ id, at })));

  it("Property 7: is a permutation, nearest first, unplaced last in original order", () => {
    fc.assert(
      fc.property(arbItems, arbPoint, (items, origin) => {
        const out = sortByDistance(items, origin, (i) => i.at);
        expect(out.map((o) => o.item.id).sort((x, y) => x - y)).toEqual(items.map((i) => i.id));
        const placed = out.filter((o) => o.km !== null);
        for (let i = 1; i < placed.length; i++) expect(placed[i]!.km!).toBeGreaterThanOrEqual(placed[i - 1]!.km!);
        const firstNull = out.findIndex((o) => o.km === null);
        if (firstNull >= 0) {
          const tail = out.slice(firstNull);
          expect(tail.every((o) => o.km === null)).toBe(true);
          expect(tail.map((o) => o.item.id)).toEqual(items.filter((i) => !i.at).map((i) => i.id));
        }
      }),
    );
  });
});

describe("chunk and addressKey (Req 6.1)", () => {
  it("Property 8: chunks concatenate back and are 1..n long", () => {
    fc.assert(
      fc.property(fc.array(fc.integer()), fc.integer({ min: 1, max: 60 }), (xs, n) => {
        const cs = chunk(xs, n);
        expect(cs.flat()).toEqual(xs);
        for (const c of cs) {
          expect(c.length).toBeGreaterThanOrEqual(1);
          expect(c.length).toBeLessThanOrEqual(n);
        }
      }),
    );
  });

  it("addressKey ignores case and spacing, and changes when the address changes", () => {
    const a = { line1: "1420 Larimer St", city: "Denver", state: "CO", zip: "80202" };
    expect(addressKey(a)).toBe(addressKey({ ...a, line1: "  1420  LARIMER st " }));
    expect(addressKey(a)).not.toBe(addressKey({ ...a, zip: "80203" }));
    expect(addressKey(a)).not.toContain("Larimer");
  });
});
