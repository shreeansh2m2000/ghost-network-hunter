import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { arbProvider } from "../test-arbitraries";
import type { Provider } from "../types";
import { confidenceLabel, lastNameOf, matchClinicianToProviders, nameMatchScore, normaliseName } from "./name-match";
import type { ExtractedClinician } from "./schema";

const word = fc
  .array(fc.constantFrom(..."abcdefghijklmnopqrstuvwxyz".split("")), { minLength: 3, maxLength: 9 })
  .map((a) => a.join(""));
const arbPersonName = fc.array(word, { minLength: 1, maxLength: 4 }).map((w) => w.join(" "));
// Decorate a name without changing who it is: case, punctuation, credentials, an honorific, extra spaces.
const decorate = (name: string, seed: number) => {
  const cred = ["", ", PhD", ", LCSW", " MD", ", L.P.C."][seed % 5];
  const pre = seed % 3 === 0 ? "Dr. " : "";
  const cased = seed % 2 === 0 ? name.toUpperCase() : name.replace(/\b\w/g, (c) => c.toUpperCase());
  return `${pre}${cased.replace(/ /g, seed % 4 === 0 ? "  " : " ")}${cred}`;
};

describe("nameMatchScore (Intake Req 7.2, Property 3)", () => {
  it("ignores case, credentials, punctuation, accents and word order", () => {
    expect(nameMatchScore("Amelia Thornfield, PhD", "AMELIA THORNFIELD")).toBe(1);
    expect(nameMatchScore("Thornfield, Amelia", "Amelia Thornfield")).toBe(1);
    expect(nameMatchScore("Mina Harker-Lopez, LCSW", "Mina Harker Lopez")).toBe(1);
    expect(nameMatchScore("José Núñez", "Jose Nunez")).toBe(1);
    expect(nameMatchScore("Dr. Edgar Whitlock MD", "Edgar Whitlock")).toBe(1);
  });

  it("scores near-misses high and strangers low", () => {
    expect(nameMatchScore("Amelia J. Thornfield", "Amelia Thornfield")).toBeGreaterThanOrEqual(0.8);
    expect(nameMatchScore("Amelia Jane Thornfield", "Amelia J Thornfield")).toBeGreaterThanOrEqual(0.9);
    expect(nameMatchScore("Amelia Thornfeld", "Amelia Thornfield")).toBeGreaterThan(0.7);
    expect(nameMatchScore("Amelia Thornfield", "Quentin Marlowe")).toBeLessThan(0.3);
    expect(nameMatchScore("", "Quentin Marlowe")).toBe(0);
    expect(nameMatchScore("PhD", "MD")).toBe(0);
  });

  it("property: symmetric and within [0, 1]", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), fc.string({ maxLength: 40 }), (a, b) => {
        const s = nameMatchScore(a, b);
        return s >= 0 && s <= 1 && s === nameMatchScore(b, a);
      }),
      { numRuns: 500 },
    );
    fc.assert(fc.property(arbPersonName, arbPersonName, (a, b) => nameMatchScore(a, b) === nameMatchScore(b, a)));
  });

  it("property: exactly 1 for identical normalised names, and below 1 otherwise", () => {
    fc.assert(
      fc.property(arbPersonName, fc.nat(), fc.nat(), (name, s1, s2) => nameMatchScore(decorate(name, s1), decorate(name, s2)) === 1),
    );
    fc.assert(
      fc.property(arbPersonName, arbPersonName, (a, b) => (normaliseName(a) === normaliseName(b)) === (nameMatchScore(a, b) === 1)),
    );
  });
});

describe("lastNameOf", () => {
  it.each([
    ["Thornfield, Amelia J., PhD", "Thornfield"],
    ["Amelia J. Thornfield, PhD", "Thornfield"],
    ["Mina Harker-Lopez LCSW", "Harker-Lopez"],
    ["Whitlock, MD", "Whitlock"],
    ["John Smith Jr.", "Smith"],
    ["Dr. Siobhan O'Neil", "O'Neil"],
    ["", ""],
  ])("%s -> %s", (input, expected) => expect(lastNameOf(input)).toBe(expected));
});

const clin = (over: Partial<ExtractedClinician> = {}): ExtractedClinician => ({
  name: "Amelia Thornfield",
  credential: "PhD",
  specialty: "Psychologist",
  phone: "(303) 555-0111",
  line1: "1420 Larimer St",
  city: "Denver",
  state: "CO",
  zip: "80202",
  ...over,
});
const prov = (npi: string, name: string, city = "Denver", phone: string | null = null): Provider => ({
  npi,
  kind: "individual",
  name,
  credential: null,
  specialty: "Psychologist",
  address: { line1: "x", line2: null, city, state: "CO", zip: "80299" },
  phone,
  fax: null,
});

describe("matchClinicianToProviders (Intake Req 7.3, Property 4)", () => {
  it("picks the right person and uses city and phone as evidence", () => {
    const r = matchClinicianToProviders(clin(), [
      prov("9000000002", "Amelia Thornfield", "Boulder"),
      prov("9000000001", "Amelia Thornfield", "Denver", "(303) 555-0111"),
      prov("9000000003", "Edgar Thornfield", "Denver"),
    ]);
    expect(r.best?.provider.npi).toBe("9000000001");
    expect(r.best?.score).toBe(1);
    expect(r.candidates.map((c) => c.provider.npi)).toEqual(["9000000001", "9000000002", "9000000003"]);
  });

  it("returns no best match when nobody is close", () => {
    expect(matchClinicianToProviders(clin({ name: "Quentin Marlowe" }), [prov("9000000001", "Amelia Thornfield")]).best).toBeNull();
    expect(matchClinicianToProviders(clin(), [])).toEqual({ best: null, candidates: [] });
  });

  it("property: candidates are sorted, scored in [0, 1], one per provider; best is the top one", () => {
    const arbClin = fc.record({
      name: arbPersonName,
      credential: fc.constant(""),
      specialty: fc.constant(""),
      phone: fc.constantFrom("", "(303) 555-0142"),
      line1: fc.constant(""),
      city: fc.constantFrom("", "Denver", "Boulder"),
      state: fc.constant("CO"),
      zip: fc.constantFrom("", "80202"),
    });
    fc.assert(
      fc.property(arbClin, fc.array(arbProvider, { maxLength: 8 }), (c, ps) => {
        const r = matchClinicianToProviders(c, ps);
        const scores = r.candidates.map((x) => x.score);
        const sorted = scores.every((s, i) => i === 0 || scores[i - 1]! >= s);
        const inRange = scores.every((s) => s >= 0 && s <= 1);
        const bestOk = r.best === null || (r.best === r.candidates[0] && r.best.score >= 0.5);
        return sorted && inRange && bestOk && r.candidates.length === ps.length;
      }),
    );
  });

  it("confidence labels", () => {
    expect(confidenceLabel(0.9)).toBe("Strong match");
    expect(confidenceLabel(0.7)).toBe("Likely match");
    expect(confidenceLabel(0.2)).toBe("Weak match");
  });
});
