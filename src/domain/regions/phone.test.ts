import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { formatPhoneCA, formatPhoneIN, formatPhoneIntl, formatPhoneSG, formatPhoneUS } from "./phone";

const digits = (n: number, first = "123456789") =>
  fc.tuple(fc.constantFrom(...first.split("")), fc.array(fc.constantFrom(..."0123456789".split("")), { minLength: n - 1, maxLength: n - 1 })).map(([a, b]) => a + b.join(""));

const FORMATTERS = { US: formatPhoneUS, CA: formatPhoneCA, IN: formatPhoneIN, SG: formatPhoneSG, Intl: formatPhoneIntl };

describe("phone formatters (Multi-region Req 2, Property 1)", () => {
  it("formats India numbers as +91 XXXXX XXXXX", () => {
    expect(formatPhoneIN("9000000012")).toBe("+91 90000 00012");
    expect(formatPhoneIN("+91 90000 00012")).toBe("+91 90000 00012");
    expect(formatPhoneIN("0 90000-00012")).toBe("+91 90000 00012");
    expect(formatPhoneIN("080 2222 3333")).toBe("+91 80222 23333");
    expect(formatPhoneIN("(900) 000-0012")).toBe("+91 90000 00012");
    expect(formatPhoneIN("12345")).toBeNull();
    expect(formatPhoneIN("0000000000")).toBeNull();
    expect(formatPhoneIN("")).toBeNull();
  });
  it("formats Singapore, Canada, US and international numbers", () => {
    expect(formatPhoneSG("60000012")).toBe("+65 6000 0012");
    expect(formatPhoneSG("+65 9123 4567")).toBe("+65 9123 4567");
    expect(formatPhoneSG("51234567")).toBeNull();
    expect(formatPhoneCA("416-555-0131")).toBe("(416) 555-0131");
    expect(formatPhoneCA("+1 604 555 0134")).toBe("(604) 555-0134");
    expect(formatPhoneCA("116-555-0131")).toBeNull();
    expect(formatPhoneUS("303.555.0142")).toBe("(303) 555-0142");
    expect(formatPhoneIntl("+49 (30) 123-4567")).toBe("+49 30 123 4567");
    expect(formatPhoneIntl("0049 30 1234567")).toBe("+49 30 1234567");
    expect(formatPhoneIntl("030 1234567")).toBeNull();
    expect(formatPhoneIntl("+12")).toBeNull();
    expect(formatPhoneIntl("+49 30 call me")).toBeNull();
  });

  it("property: never throws, and every output re-validates to itself (idempotent)", () => {
    for (const fmt of Object.values(FORMATTERS)) {
      fc.assert(
        fc.property(fc.oneof(fc.string(), fc.stringMatching(/^[+0-9 ()-]{0,20}$/), fc.anything()), (s) => {
          const out = fmt(s);
          return out === null || fmt(out) === out;
        }),
      );
    }
  });

  it("property: every valid India national number is accepted, in any common spelling", () => {
    fc.assert(
      fc.property(digits(10), fc.constantFrom("", "+91 ", "91", "0", "+91-"), (d, prefix) => {
        const out = formatPhoneIN(prefix + d);
        return out === `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
      }),
    );
  });

  it("property: Singapore numbers have 8 digits starting 3, 6, 8 or 9", () => {
    fc.assert(
      fc.property(digits(8, "3689"), fc.constantFrom("", "+65 ", "65"), (d, prefix) => formatPhoneSG(prefix + d) === `+65 ${d.slice(0, 4)} ${d.slice(4)}`),
    );
    fc.assert(fc.property(digits(8, "124570"), (d) => formatPhoneSG(d) === null));
  });

  it("property: international numbers keep 8 to 15 digits after the +", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const out = formatPhoneIntl(s);
        if (out === null) return true;
        const n = out.replace(/\D/g, "").length;
        return out.startsWith("+") && n >= 8 && n <= 15 && /^\+[1-9][\d ]*$/.test(out);
      }),
    );
    fc.assert(fc.property(digits(11), (d) => formatPhoneIntl(`+${d}`) === `+${d}`));
  });
});
