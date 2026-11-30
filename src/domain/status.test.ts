import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { deriveStatus, isDecisive, statusForOutcome } from "./status";
import { arbAttempt } from "./test-arbitraries";
import type { Attempt, Outcome } from "./types";

const at = (iso: string, outcome: Outcome, id = iso + outcome): Attempt => ({ id, at: iso, outcome, note: "" });

describe("deriveStatus (Hunt Req 2)", () => {
  it("covers each rule", () => {
    expect(deriveStatus([])).toBe("uncalled");
    expect(deriveStatus([at("2026-11-01T15:00:00Z", "no_answer")])).toBe("haunting");
    expect(deriveStatus([at("2026-11-01T15:00:00Z", "disconnected")])).toBe("ghost");
    expect(deriveStatus([at("2026-11-01T15:00:00Z", "not_accepting")])).toBe("phantom");
    expect(deriveStatus([at("2026-11-01T15:00:00Z", "out_of_network")])).toBe("imposter");
    expect(deriveStatus([at("2026-11-01T15:00:00Z", "disconnected"), at("2026-11-02T15:00:00Z", "in_network_accepting")])).toBe("alive");
    const threeDays = [at("2026-11-01T15:00:00Z", "no_answer"), at("2026-11-02T15:00:00Z", "voicemail_left"), at("2026-11-03T15:00:00Z", "no_answer")];
    expect(deriveStatus(threeDays)).toBe("ghost");
    expect(deriveStatus(threeDays, { k: 4 })).toBe("haunting");
  });

  it("uses local days: 11pm and 1am the next day (UTC-5) are two days", () => {
    const a = [at("2026-11-02T04:00:00Z", "no_answer", "a"), at("2026-11-02T04:30:00Z", "no_answer", "b"), at("2026-11-02T06:00:00Z", "no_answer", "c")];
    expect(deriveStatus(a, { tzOffsetMinutes: -300 })).toBe("ghost");
    expect(deriveStatus(a, { tzOffsetMinutes: 0 })).toBe("haunting");
  });

  it("property 1: order invariance", () => {
    fc.assert(
      fc.property(fc.array(arbAttempt, { maxLength: 12 }), fc.integer({ min: -720, max: 840 }), (list, tz) => {
        const shuffled = [...list].reverse();
        return deriveStatus(list, { tzOffsetMinutes: tz }) === deriveStatus(shuffled, { tzOffsetMinutes: tz });
      }),
    );
  });

  it("property 4: unanswered attempts on a single day never make a Ghost", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20 }), fc.array(fc.integer({ min: 0, max: 86_399 }), { minLength: 1, maxLength: 20 }), (dayOffset, secs) => {
        const base = Date.UTC(2026, 0, dayOffset);
        const attempts = secs.map((s, i) => at(new Date(base + s * 1000).toISOString(), i % 2 ? "voicemail_left" : "no_answer", String(i)));
        return deriveStatus(attempts) === "haunting";
      }),
    );
  });

  it("property 5: a later decisive attempt dominates", () => {
    const decisive = fc.constantFrom<Outcome>("disconnected", "not_accepting", "out_of_network", "in_network_accepting");
    fc.assert(
      fc.property(fc.array(arbAttempt, { maxLength: 10 }), decisive, (list, outcome) => {
        expect(isDecisive(outcome)).toBe(true);
        const last = at("2027-06-01T12:00:00Z", outcome, "last");
        return deriveStatus([...list, last]) === statusForOutcome(outcome);
      }),
    );
  });
});
