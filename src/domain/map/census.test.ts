import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  MAX_ADDRESSES,
  buildCensusCsv,
  buildCsvLine,
  cleanText,
  csvField,
  parseCensusCsv,
  parseCsvLine,
  parseZctaJson,
  resultsForIds,
  validateGeocodeBody,
} from "./census";

const noBreaks = fc.string({ unit: "grapheme", maxLength: 40 }).map((s) => s.replace(/[\r\n]/g, ""));
const tricky = fc.oneof(noBreaks, fc.constantFrom('"', '""', ",", '","', 'a"b,c', " ", ""));

describe("CSV building (Haunted map Req 2.1)", () => {
  it("quotes every field and doubles embedded quotes", () => {
    expect(csvField('Suite "B", rear')).toBe('"Suite ""B"", rear"');
    expect(buildCsvLine(["1", "1700 Bassett St", "Denver"])).toBe('"1","1700 Bassett St","Denver"');
  });

  it("Property 1: parseCsvLine(buildCsvLine(fields)) round-trips any fields without line breaks", () => {
    fc.assert(
      fc.property(fc.array(tricky, { minLength: 1, maxLength: 8 }), (fields) => {
        expect(parseCsvLine(buildCsvLine(fields))).toEqual(fields);
      }),
    );
  });

  it("Property 2: a Census row is always one line and parses back to its cleaned fields", () => {
    const anyText = fc.string({ maxLength: 40 });
    fc.assert(
      fc.property(fc.record({ id: fc.stringMatching(/^[A-Za-z0-9_-]{1,10}$/), line1: anyText, city: anyText, state: anyText, zip: anyText }), (a) => {
        const csv = buildCensusCsv([a]);
        expect(csv).not.toMatch(/[\r\n]/);
        expect(parseCsvLine(csv)).toEqual([a.id, cleanText(a.line1), cleanText(a.city), cleanText(a.state), cleanText(a.zip)]);
      }),
    );
  });

  it("joins rows with newlines, one per address", () => {
    const csv = buildCensusCsv([
      { id: "a", line1: "1 Main St", city: "Denver", state: "CO", zip: "80202" },
      { id: "b", line1: "2 Elm St\nApt 3", city: "Denver", state: "CO", zip: "80203" },
    ]);
    expect(csv.split("\n")).toEqual(['"a","1 Main St","Denver","CO","80202"', '"b","2 Elm St Apt 3","Denver","CO","80203"']);
  });
});

describe("parseCensusCsv (Req 2.2–2.3)", () => {
  it("reads the verified Denver example and unmatched rows", () => {
    const text = [
      '"1","1700 Bassett St, Denver, CO, 80202","Match","Exact","1700 BASSETT ST, DENVER, CO, 80202","-105.003467274306,39.756607852296","647270959","R"',
      '"3",", , , 80203","No_Match"',
      '"4","x","Tie"',
      "",
    ].join("\r\n");
    const r = parseCensusCsv(text);
    expect(r).toHaveLength(3);
    expect(r[0]).toEqual({ id: "1", lat: 39.756607852296, lng: -105.003467274306, matched: true });
    expect(r[0]!.lng).toBeCloseTo(-105.0035, 4);
    expect(r[0]!.lat).toBeCloseTo(39.7566, 4);
    expect(r[1]).toEqual({ id: "3", lat: null, lng: null, matched: false });
    expect(r[2]).toMatchObject({ id: "4", matched: false });
  });

  it("rejects out-of-range or missing coordinates on a Match row", () => {
    expect(parseCensusCsv('"1","x","Match","Exact","x","-500,39"')[0]?.matched).toBe(false);
    expect(parseCensusCsv('"1","x","Match","Exact","x",""')[0]?.matched).toBe(false);
  });

  it("Property 3: never throws on any input, and matches always have valid coordinates", () => {
    const line = fc
      .tuple(fc.string(), fc.constantFrom("Match", "No_Match", "Tie", ""), fc.string(), fc.double(), fc.double())
      .map(([id, m, junk, a, b]) => buildCsvLine([id.replace(/[\r\n]/g, ""), "in", m, "Exact", junk.replace(/[\r\n]/g, ""), `${a},${b}`]));
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.array(line).map((l) => l.join("\n")), fc.anything()), (input) => {
        const out = parseCensusCsv(input);
        expect(Array.isArray(out)).toBe(true);
        for (const r of out) {
          if (r.matched) {
            expect(Number.isFinite(r.lat) && Math.abs(r.lat!) <= 90).toBe(true);
            expect(Number.isFinite(r.lng) && Math.abs(r.lng!) <= 180).toBe(true);
          } else {
            expect(r.lat).toBeNull();
          }
        }
      }),
    );
  });
});

describe("parseZctaJson and resultsForIds (Req 1.4–1.5)", () => {
  it("reads a TIGERweb ZCTA answer", () => {
    const body = { features: [{ attributes: { ZCTA5: "80203", INTPTLAT: "+39.7314186", INTPTLON: "-104.9827641" } }] };
    expect(parseZctaJson(body)).toEqual({ id: "zip", lat: 39.7314186, lng: -104.9827641, matched: true });
    expect(parseZctaJson({ features: [] }).matched).toBe(false);
  });

  it("never throws on any JSON", () => {
    fc.assert(fc.property(fc.anything(), (x) => void expect(typeof parseZctaJson(x).matched).toBe("boolean")));
  });

  it("returns exactly one result per id, in request order", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.stringMatching(/^[a-z0-9]{1,6}$/), { maxLength: 20 }), fc.array(fc.stringMatching(/^[a-z0-9]{1,6}$/)), (ids, answered) => {
        const out = resultsForIds(
          ids,
          answered.map((id) => ({ id, lat: 1, lng: 2, matched: true })),
        );
        expect(out.map((r) => r.id)).toEqual(ids);
      }),
    );
  });
});

describe("validateGeocodeBody (Req 1.2–1.4)", () => {
  const addr = { id: "1", line1: "1700 Bassett St", city: "Denver", state: "co", zip: "80202" };

  it("accepts addresses and normalises the state", () => {
    const r = validateGeocodeBody({ addresses: [addr] });
    expect(r).toEqual({ ok: true, kind: "addresses", addresses: [{ ...addr, state: "CO" }] });
  });

  it("accepts a ZIP on its own", () => {
    expect(validateGeocodeBody({ zip: "80203" })).toEqual({ ok: true, kind: "zip", zip: "80203" });
    expect(validateGeocodeBody({ zip: "8020" }).ok).toBe(false);
  });

  it("rejects empty, oversized, duplicate and malformed batches", () => {
    expect(validateGeocodeBody({ addresses: [] }).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: Array.from({ length: MAX_ADDRESSES + 1 }, (_, i) => ({ ...addr, id: String(i) })) }).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: [addr, addr] }).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: [{ ...addr, id: "a b" }] }).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: [{ ...addr, state: "Colorado" }] }).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: [{ ...addr, zip: "ABCDE" }] }).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: [{ ...addr, line1: "x".repeat(121) }] }).ok).toBe(false);
    expect(validateGeocodeBody(null).ok).toBe(false);
    expect(validateGeocodeBody({ addresses: [addr], zip: "80203" }).ok).toBe(false);
  });

  it("Property 9: never throws, and accepted batches are 1 to 50 well-formed ids", () => {
    const arbAddr = fc.record({
      id: fc.oneof(fc.string(), fc.stringMatching(/^[A-Za-z0-9_-]{1,40}$/)),
      line1: fc.oneof(fc.string(), fc.constant("1 Main St")),
      city: fc.oneof(fc.string(), fc.constant("Denver")),
      state: fc.oneof(fc.string(), fc.constant("CO")),
      zip: fc.oneof(fc.string(), fc.constant("80202")),
    });
    fc.assert(
      fc.property(fc.oneof(fc.anything(), fc.record({ addresses: fc.array(arbAddr, { maxLength: 60 }) })), (body) => {
        const r = validateGeocodeBody(body);
        if (r.ok && r.kind === "addresses") {
          expect(r.addresses.length).toBeGreaterThanOrEqual(1);
          expect(r.addresses.length).toBeLessThanOrEqual(MAX_ADDRESSES);
          for (const a of r.addresses) expect(a.id).toMatch(/^[A-Za-z0-9_-]{1,40}$/);
        }
      }),
    );
  });
});
