import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { NOMINATIM_SEARCH_URL, buildNominatimUrls, parseNominatim, validateIntlGeocodeBody } from "./nominatim";

describe("Nominatim response parser", () => {
  it("reads the first result (jsonv2 returns strings)", () => {
    expect(parseNominatim([{ lat: "12.9757", lon: "77.6050", display_name: "MG Road" }])).toEqual({ lat: 12.9757, lng: 77.605 });
  });
  it("skips unusable items and rejects out-of-range points", () => {
    expect(parseNominatim([{ lat: "x", lon: "1" }, { lat: 1.5, lon: 2.5 }])).toEqual({ lat: 1.5, lng: 2.5 });
    expect(parseNominatim([{ lat: "91", lon: "0" }])).toBeNull();
    expect(parseNominatim([])).toBeNull();
    expect(parseNominatim({ error: "nope" })).toBeNull();
  });
  it("property: never throws, and any point it returns is in range", () => {
    const check = (v: unknown) => {
      const r = parseNominatim(v);
      return r === null || (Number.isFinite(r.lat) && Number.isFinite(r.lng) && Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180);
    };
    fc.assert(fc.property(fc.jsonValue(), check));
    fc.assert(fc.property(fc.anything(), check));
    fc.assert(
      fc.property(fc.array(fc.record({ lat: fc.oneof(fc.double(), fc.string()), lon: fc.oneof(fc.double(), fc.string()) })), check),
    );
  });
});

describe("geocode-intl body validation", () => {
  it("accepts one address and lowercases the country code", () => {
    const r = validateIntlGeocodeBody({ countrycodes: "IN", address: { line1: " MG Road ", city: "Bengaluru", state: "Karnataka", postal: "560001" } });
    expect(r).toEqual({ ok: true, value: { kind: "address", countrycodes: "in", address: { line1: "MG Road", city: "Bengaluru", state: "Karnataka", postal: "560001" } } });
  });
  it("accepts a postal-only lookup", () => {
    expect(validateIntlGeocodeBody({ countrycodes: "ca", postal: "M5V 2T6" })).toEqual({ ok: true, value: { kind: "postal", countrycodes: "ca", postal: "M5V 2T6" } });
  });
  it("rejects bulk, missing country, and empty addresses", () => {
    expect(validateIntlGeocodeBody({ countrycodes: "in", addresses: [] }).ok).toBe(false);
    expect(validateIntlGeocodeBody({ countrycodes: "in", address: [{ city: "x" }] }).ok).toBe(false);
    expect(validateIntlGeocodeBody({ address: { city: "Mumbai" } }).ok).toBe(false);
    expect(validateIntlGeocodeBody({ countrycodes: "ind", address: { city: "Mumbai" } }).ok).toBe(false);
    expect(validateIntlGeocodeBody({ countrycodes: "in", address: { line1: "1 Road" } }).ok).toBe(false);
    expect(validateIntlGeocodeBody({ countrycodes: "in", postal: "<script>" }).ok).toBe(false);
  });
  it("property: never throws, and accepted bodies respect the limits", () => {
    const body = fc.oneof(
      fc.anything(),
      fc.record({
        countrycodes: fc.oneof(fc.string({ maxLength: 3 }), fc.constantFrom("in", "SG", "ca")),
        address: fc.option(
          fc.record({ line1: fc.oneof(fc.string(), fc.integer()), city: fc.string(), state: fc.string(), postal: fc.string({ maxLength: 14 }) }, { requiredKeys: [] }),
          { nil: undefined },
        ),
        postal: fc.option(fc.string({ maxLength: 14 }), { nil: undefined }),
      }),
    );
    fc.assert(
      fc.property(body, (b) => {
        const r = validateIntlGeocodeBody(b);
        if (!r.ok) return r.code === "BAD_INPUT";
        const v = r.value;
        if (!/^[a-z]{2}$/.test(v.countrycodes)) return false;
        if (v.kind === "postal") return /^[A-Za-z0-9 -]{2,12}$/.test(v.postal);
        const a = v.address;
        return [a.line1, a.city, a.state].every((s) => s.length <= 120) && (a.city !== "" || a.postal !== "") && (a.postal === "" || /^[A-Za-z0-9 -]{2,12}$/.test(a.postal));
      }),
    );
  });
});

describe("Nominatim URL builder", () => {
  it("builds a structured search, then a city + postal fallback", () => {
    const urls = buildNominatimUrls({ kind: "address", countrycodes: "in", address: { line1: "MG Road", city: "Bengaluru", state: "Karnataka", postal: "560001" } });
    expect(urls).toHaveLength(2);
    const [a, b] = urls.map((u) => new URL(u));
    expect(`${a!.origin}${a!.pathname}`).toBe(NOMINATIM_SEARCH_URL);
    expect(a!.searchParams.get("street")).toBe("MG Road");
    expect(a!.searchParams.get("format")).toBe("jsonv2");
    expect(a!.searchParams.get("limit")).toBe("1");
    expect(b!.searchParams.get("street")).toBeNull();
    expect(b!.searchParams.get("postalcode")).toBe("560001");
  });
  it("property: always includes countrycodes, at most 2 urls, never empty params", () => {
    const arbReq = fc.oneof(
      fc.record({
        kind: fc.constant("address" as const),
        countrycodes: fc.constantFrom("in", "ca", "sg", "de"),
        address: fc.record({ line1: fc.string(), city: fc.string({ minLength: 1 }), state: fc.string(), postal: fc.constantFrom("", "560001", "M5V 2T6") }),
      }),
      fc.record({ kind: fc.constant("postal" as const), countrycodes: fc.constantFrom("in", "sg"), postal: fc.constantFrom("560001", "018989") }),
    );
    fc.assert(
      fc.property(arbReq, (req) => {
        const urls = buildNominatimUrls(req);
        return (
          urls.length >= 1 &&
          urls.length <= 2 &&
          urls.every((u) => {
            const p = new URL(u).searchParams;
            return p.get("countrycodes") === req.countrycodes && [...p.values()].every((v) => v !== "");
          })
        );
      }),
    );
  });
});
