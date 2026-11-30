import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { ALLOWED_PARAMS, sanitiseParams } from "./params";
import { dedupeByNpi, formatPhone, normaliseResult, normaliseResults } from "./normalise";
import { arbProvider } from "../test-arbitraries";

const sample = {
  number: "1234567890",
  enumeration_type: "NPI-1",
  basic: { first_name: "JANE", middle_name: "Q", last_name: "MCDONALD", credential: "Ph.D." },
  addresses: [
    { address_purpose: "MAILING", address_1: "PO BOX 1", city: "CROSBY", state: "TX", postal_code: "775321651", telephone_number: "281-462-7684" },
    { address_purpose: "LOCATION", address_1: "1700 BASSETT ST", city: "DENVER", state: "CO", postal_code: "802021921", telephone_number: "346-221-1597" },
  ],
  taxonomies: [
    { desc: "Counselor", primary: false },
    { desc: "Psychologist, Clinical", primary: true },
  ],
};

describe("sanitiseParams (Summon Req 1, Property 5)", () => {
  it("keeps whitelisted keys, uppercases state, clamps limit", () => {
    const r = sanitiseParams({ city: " Denver ", state: "co", limit: "500", evil: "x" });
    expect(r).toEqual({ ok: true, params: { version: "2.1", city: "Denver", state: "CO", limit: "50" } });
  });
  it("rejects bad states and empty criteria", () => {
    expect(sanitiseParams({ state: "ZZ" })).toMatchObject({ ok: false, code: "BAD_STATE" });
    expect(sanitiseParams({ limit: "5" })).toMatchObject({ ok: false, code: "NO_CRITERIA" });
  });
  it("property: never forwards unknown keys and limit is always within 1..50", () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.oneof(fc.string(), fc.integer(), fc.constant(null))), (input) => {
        const r = sanitiseParams(input);
        if (!r.ok) return true;
        const allowed = new Set<string>([...ALLOWED_PARAMS, "version"]);
        const limit = Number(r.params.limit);
        return Object.keys(r.params).every((k) => allowed.has(k)) && limit >= 1 && limit <= 50;
      }),
    );
  });
});

describe("formatPhone (Property 3)", () => {
  it("formats and rejects", () => {
    expect(formatPhone("1-303-555-0142")).toBe("(303) 555-0142");
    expect(formatPhone("555-0142")).toBeNull();
  });
  it("property: idempotent and well-formed", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.stringMatching(/^1?\d{10}$/)), (s) => {
        const once = formatPhone(s);
        if (once === null) return true;
        return /^\(\d{3}\) \d{3}-\d{4}$/.test(once) && formatPhone(once) === once;
      }),
    );
  });
});

describe("normaliseResult (Summon Req 2)", () => {
  it("prefers LOCATION address, builds name, picks primary taxonomy", () => {
    const p = normaliseResult(sample)!;
    expect(p.name).toBe("Jane Q McDonald");
    expect(p.credential).toBe("PHD");
    expect(p.specialty).toBe("Psychologist, Clinical");
    expect(p.address).toEqual({ line1: "1700 Bassett St", line2: null, city: "Denver", state: "CO", zip: "80202-1921" });
    expect(p.phone).toBe("(346) 221-1597");
  });
  it("filters by specialty match", () => {
    expect(normaliseResult(sample, /counselor/i)?.specialty).toBe("Counselor");
    expect(normaliseResult(sample, /psychiatry/i)).toBeNull();
  });
  it("property 1: total on arbitrary JSON", () => {
    fc.assert(fc.property(fc.jsonValue(), (v) => Array.isArray(normaliseResults(v)) && Array.isArray(normaliseResults({ results: [v] }))));
  });
  it("property 2: LOCATION always wins when present", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), fc.string({ minLength: 1 }), fc.boolean(), (loc, mail, locFirst) => {
        const L = { address_purpose: "LOCATION", address_1: `L ${loc}`, city: "Denver", state: "CO", postal_code: "80202" };
        const M = { address_purpose: "MAILING", address_1: `M ${mail}`, city: "Austin", state: "TX", postal_code: "73301" };
        const p = normaliseResult({ ...sample, addresses: locFirst ? [L, M] : [M, L] });
        return p?.address?.city === "Denver";
      }),
    );
  });
});

describe("dedupeByNpi (Property 4)", () => {
  it("property: idempotent, unique, order-preserving", () => {
    fc.assert(
      fc.property(fc.array(arbProvider, { maxLength: 30 }), (list) => {
        const once = dedupeByNpi(list);
        const firsts = list.filter((p, i) => list.findIndex((q) => q.npi === p.npi) === i).map((p) => p.npi);
        return (
          JSON.stringify(dedupeByNpi(once)) === JSON.stringify(once) &&
          new Set(once.map((p) => p.npi)).size === once.length &&
          JSON.stringify(once.map((p) => p.npi)) === JSON.stringify(firsts)
        );
      }),
    );
  });
});
