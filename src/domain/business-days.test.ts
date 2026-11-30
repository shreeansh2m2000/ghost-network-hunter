import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { federalHolidays, isBusinessDay, nextBusinessDay } from "./business-days";
import { arbIsoDate } from "./test-arbitraries";

describe("business days (Letters Req 3)", () => {
  it("knows 2026 holidays and observed dates", () => {
    expect(federalHolidays(2026)).toContain("2026-11-26"); // Thanksgiving
    expect(federalHolidays(2026)).toContain("2026-07-03"); // July 4 is a Saturday, observed Friday
    expect(federalHolidays(2022)).toContain("2021-12-31"); // New Year 2022 is a Saturday, observed Dec 31 2021
    expect(nextBusinessDay("2026-11-25")).toBe("2026-11-27"); // skip Thanksgiving
    expect(nextBusinessDay("2026-12-04")).toBe("2026-12-07"); // Friday → Monday
    expect(nextBusinessDay("2026-12-24")).toBe("2026-12-28"); // skip Christmas + weekend
  });

  it("property 1: next business day is the first business day after d", () => {
    fc.assert(
      fc.property(arbIsoDate, (d) => {
        const n = nextBusinessDay(d);
        if (!(n > d) || !isBusinessDay(n)) return false;
        let t = Date.parse(`${d}T00:00:00Z`) + 86_400_000;
        for (let cur = new Date(t).toISOString().slice(0, 10); cur < n; t += 86_400_000, cur = new Date(t).toISOString().slice(0, 10)) {
          if (isBusinessDay(cur)) return false;
        }
        return true;
      }),
    );
  });

  it("property 2: 11 distinct weekday holidays per year", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1990, max: 2100 }), (y) => {
        const h = federalHolidays(y);
        const weekdaysOnly = h.every((d) => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()));
        const inRange = h.every((d) => d.startsWith(String(y)) || d === `${y - 1}-12-31`);
        return h.length === 11 && new Set(h).size === 11 && weekdaysOnly && inRange;
      }),
    );
  });
});
