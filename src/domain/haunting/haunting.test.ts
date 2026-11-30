import { describe, expect, it } from "vitest";
import fc from "fast-check";
import type { Status } from "../types";
import {
  DEVELOP_MAX_INDEX,
  DEVELOP_STEP_MS,
  MOMENT_MS,
  TRANSITION_KINDS,
  WINDOW_FLICKER_MS,
  WINDOW_TOTAL_BUDGET_MS,
  developDelay,
  reducedMotionGate,
  sealAnimationPhases,
  transitionFor,
  verdictAnnouncement,
  windowFlickerDelays,
} from "./moments";
import { MAX_CUE_GAIN, MAX_CUE_S, cueFor, cueLength, cuePeak } from "./cues";

const STATUSES: Status[] = ["uncalled", "haunting", "alive", "ghost", "phantom", "imposter"];
const arbStatus = fc.constantFrom<Status>(...STATUSES);

describe("transitionFor (Req 1, 7.1–7.3)", () => {
  it("maps each verdict to its own costume", () => {
    expect(transitionFor("uncalled", "ghost")).toBe("ghost");
    expect(transitionFor("haunting", "phantom")).toBe("phantom");
    expect(transitionFor("alive", "imposter")).toBe("imposter");
    expect(transitionFor("ghost", "alive")).toBe("alive");
    expect(transitionFor("ghost", "haunting")).toBe("none");
    expect(transitionFor("alive", "uncalled")).toBe("none");
  });

  it("property: total and returns a known kind for every pair", () => {
    fc.assert(fc.property(arbStatus, arbStatus, (a, b) => TRANSITION_KINDS.includes(transitionFor(a, b))));
  });

  it("property: deterministic", () => {
    fc.assert(fc.property(arbStatus, arbStatus, (a, b) => transitionFor(a, b) === transitionFor(a, b)));
  });

  it("property: none when prev === next", () => {
    fc.assert(fc.property(arbStatus, (s) => transitionFor(s, s) === "none"));
  });

  it("property: a real change into a verdict always plays that verdict", () => {
    fc.assert(
      fc.property(arbStatus, fc.constantFrom<Status>("alive", "ghost", "phantom", "imposter"), (a, b) =>
        a === b ? transitionFor(a, b) === "none" : transitionFor(a, b) === b,
      ),
    );
  });

  it("moment length sits inside the 600–900 ms window", () => {
    expect(MOMENT_MS).toBeGreaterThanOrEqual(600);
    expect(MOMENT_MS).toBeLessThanOrEqual(900);
  });
});

describe("verdictAnnouncement (Req 1.5)", () => {
  it("names the provider, the verdict and its meaning", () => {
    expect(verdictAnnouncement("Amelia Thornfield", "ghost")).toBe(
      "Amelia Thornfield is now a Ghost: dead or wrong number, or never answered across several days.",
    );
    expect(verdictAnnouncement("Ridgeview Counseling", "imposter")).toBe("Ridgeview Counseling is now an Imposter: listed as in-network, but isn't.");
    expect(verdictAnnouncement("  ", "alive")).toMatch(/^This listing is now Alive: /);
  });

  it("property: always mentions the name and ends with a full stop", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }).filter((s) => s.trim().length > 0), arbStatus, (name, s) => {
        const text = verdictAnnouncement(name, s);
        return text.startsWith(name.trim()) && text.endsWith(".");
      }),
    );
  });
});

describe("reducedMotionGate (Req 7.6–7.7)", () => {
  it("property: instant when reduced, animated otherwise", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.anything(), fc.anything(), (r, a, b) => reducedMotionGate(r, a, b) === (r ? b : a)),
    );
  });
});

describe("developDelay (Req 2.2)", () => {
  it("property: non-negative, capped at index 8, deterministic", () => {
    fc.assert(
      fc.property(fc.integer({ min: -5, max: 500 }), (i) => {
        const d = developDelay(i);
        return d >= 0 && d <= DEVELOP_MAX_INDEX * DEVELOP_STEP_MS && d === developDelay(i) && (i < DEVELOP_MAX_INDEX || d === developDelay(DEVELOP_MAX_INDEX));
      }),
    );
  });
});

describe("windowFlickerDelays (Req 3.1–3.3, 7.4–7.5)", () => {
  it("returns an empty array for 0", () => {
    expect(windowFlickerDelays(0)).toEqual([]);
    expect(windowFlickerDelays(1)).toEqual([0]);
  });

  it("property: length n, bounded in [0, 2000], non-decreasing", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), (n) => {
        const d = windowFlickerDelays(n);
        if (d.length !== n) return false;
        for (let i = 0; i < d.length; i++) {
          const v = d[i]!;
          if (!(v >= 0 && v <= 2000)) return false;
          if (i > 0 && v < d[i - 1]!) return false;
        }
        return true;
      }),
    );
  });

  it("property: the whole house is lit before 2.5 s", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (n) => Math.max(...windowFlickerDelays(n)) + WINDOW_FLICKER_MS < WINDOW_TOTAL_BUDGET_MS),
    );
  });

  it("property: deterministic", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 200 }), (n) => JSON.stringify(windowFlickerDelays(n)) === JSON.stringify(windowFlickerDelays(n))));
  });

  it("property: never throws, even on odd input", () => {
    fc.assert(fc.property(fc.double(), (x) => Array.isArray(windowFlickerDelays(x)) && windowFlickerDelays(x).length >= 0));
  });
});

describe("sealAnimationPhases (Req 4.6, 7.8–7.9)", () => {
  it("is hidden when the copy failed and shown when it succeeded", () => {
    expect(sealAnimationPhases(false)).toEqual({ show: false, duration: 0 });
    expect(sealAnimationPhases(true)).toEqual({ show: true, duration: 400 });
  });

  it("property: show and duration > 0 agree", () => {
    fc.assert(fc.property(fc.boolean(), (ok) => {
      const p = sealAnimationPhases(ok);
      return p.show === ok && (p.duration > 0) === ok;
    }));
  });
});

describe("verdict cues (Req 6.3–6.4)", () => {
  it("only verdicts make a sound", () => {
    expect(cueFor("uncalled")).toBeNull();
    expect(cueFor("haunting")).toBeNull();
    expect(cueFor("alive")?.kind).toBe("tones");
    expect(cueFor("ghost")?.kind).toBe("noise");
  });

  it("property: every cue is soft and short", () => {
    fc.assert(
      fc.property(arbStatus, (s) => {
        const c = cueFor(s);
        return c === null || (cuePeak(c) <= MAX_CUE_GAIN && cueLength(c) > 0 && cueLength(c) <= MAX_CUE_S);
      }),
    );
  });
});
