import { describe, expect, it } from "vitest";
import { parseHunt, serialiseHunt } from "../../domain/hunt-io";
import { REGIONS } from "../../domain/regions";
import { isManualId } from "../../domain/regions/ids";
import { deriveStatus } from "../../domain/status";
import { INTL_FIXTURE_COORDS } from "../../fixtures/regions";
import { buildRegionSampleHunt } from "./sample";

describe("region sample hunts (Multi-region Req 6.5)", () => {
  for (const id of ["IN", "CA", "SG", "OTHER"] as const) {
    it(`${id}: six fictional providers, valid phones and postal codes, bundled coordinates, and every costume`, () => {
      const hunt = buildRegionSampleHunt(id, new Date("2026-11-30T12:00:00Z"))!;
      const cfg = REGIONS[id];
      expect(hunt.region).toBe(id);
      expect(hunt.order).toHaveLength(6);
      for (const npi of hunt.order) {
        const p = hunt.entries[npi]!.provider;
        expect(isManualId(p.npi)).toBe(true);
        expect(cfg.phone.format(p.phone)).toBe(p.phone);
        expect(cfg.postal.normalise(p.address!.zip)).toBe(p.address!.zip);
        expect(INTL_FIXTURE_COORDS[p.npi]).toBeDefined();
      }
      const statuses = hunt.order.map((n) => deriveStatus(hunt.entries[n]!.attempts, { tzOffsetMinutes: 0 }));
      expect(statuses).toEqual(["uncalled", "ghost", "phantom", "imposter", "alive", "ghost"]);
      expect(parseHunt(serialiseHunt(hunt))).toEqual({ ok: true, state: hunt });
    });
  }
  it("the US keeps its own sample; Other's sample is set in Germany", () => {
    expect(buildRegionSampleHunt("US", new Date())).toBeNull();
    expect(buildRegionSampleHunt("OTHER", new Date())?.country).toBe("DE");
  });
});
