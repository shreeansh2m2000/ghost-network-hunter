import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { normalisePinIN, normalisePostalCA, normalisePostalOther, normalisePostalSG, normaliseZipUS } from "./postal";

const ALL = [normaliseZipUS, normalisePinIN, normalisePostalCA, normalisePostalSG, normalisePostalOther];

describe("postal codes (Multi-region Req 2, Property 2)", () => {
  it("India PIN: 6 digits, not starting with 0", () => {
    expect(normalisePinIN("560038")).toBe("560038");
    expect(normalisePinIN(" 400 050 ")).toBe("400050");
    expect(normalisePinIN("060038")).toBeNull();
    expect(normalisePinIN("56003")).toBeNull();
    expect(normalisePinIN("5600381")).toBeNull();
    expect(normalisePinIN("56003a")).toBeNull();
  });
  it("Canada, Singapore, US and other", () => {
    expect(normalisePostalCA("m5h2n2")).toBe("M5H 2N2");
    expect(normalisePostalCA("V6Z-1Y6")).toBe("V6Z 1Y6");
    expect(normalisePostalCA("D5H 2N2")).toBeNull();
    expect(normalisePostalCA("W5H 2N2")).toBeNull();
    expect(normalisePostalSG("048616")).toBe("048616");
    expect(normalisePostalSG("48616")).toBeNull();
    expect(normaliseZipUS("80203")).toBe("80203");
    expect(normaliseZipUS("80203-1234")).toBe("80203-1234");
    expect(normalisePostalOther("sw1a 1aa")).toBe("SW1A 1AA");
    expect(normalisePostalOther("1")).toBeNull();
  });

  it("property: every 6-digit PIN that doesn't start with 0 is accepted unchanged, and nothing else", () => {
    fc.assert(fc.property(fc.integer({ min: 100000, max: 999999 }), (n) => normalisePinIN(String(n)) === String(n)));
    fc.assert(
      fc.property(fc.string({ maxLength: 10 }), (s) => {
        const out = normalisePinIN(s);
        return out === null || /^[1-9]\d{5}$/.test(out);
      }),
    );
  });

  it("property: validators never throw and are idempotent", () => {
    for (const v of ALL) {
      fc.assert(
        fc.property(fc.oneof(fc.string(), fc.anything()), (s) => {
          const out = v(s);
          return out === null || v(out) === out;
        }),
      );
    }
  });

  it("property: Canadian codes always come out as A1A 1A1", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 9 }), (s) => {
        const out = normalisePostalCA(s);
        return out === null || /^[A-Z]\d[A-Z] \d[A-Z]\d$/.test(out);
      }),
    );
  });
});
