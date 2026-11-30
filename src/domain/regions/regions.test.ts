import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { emptyHunt, parseHunt, serialiseHunt } from "../hunt-io";
import { arbAttempt, arbIso, arbName, arbProvider } from "../test-arbitraries";
import { PLAN_TYPES, type HuntState, type Provider } from "../types";
import { REGION_LIST, REGIONS, getRegion } from ".";
import { ISO_COUNTRY_CODES, countryFromLocale, countryName, countryOptions } from "./countries";
import { CANADA_PROVINCES, INDIA_STATES } from "./divisions";
import { REGION_IDS, isManualId, type RegionId } from "./ids";
import { buildManualProvider, emptyManualFields, guessProviderType, manualId } from "./manual-provider";
import { suggestRegionForTimeZone } from "./timezone";
import { freshHunt, huntOnly, planSwitch, stashKey, type Stashed } from "./switch";

describe("region registry (Multi-region Req 1)", () => {
  it("lists US, IN, CA, SG first, then Other", () => {
    expect(REGION_LIST.map((r) => r.id)).toEqual(["US", "IN", "CA", "SG", "OTHER"]);
    expect(getRegion(undefined).id).toBe("US");
  });
  it("the US config describes today's behaviour", () => {
    const us = REGIONS.US;
    expect(us.providerSource).toBe("npi");
    expect(us.geocoder).toBe("census");
    expect(us.letters.system).toBe("us");
    expect(us.planTypes.map((p) => p.id)).toEqual([...PLAN_TYPES]);
    expect(us.facts.map((f) => f.text)).toContain("42 U.S.C. § 300gg-115");
  });
  it("every other region is manual + screenshot, Nominatim, with its own facts file", () => {
    for (const r of REGION_LIST.filter((x) => x.id !== "US")) {
      expect(r.providerSource).toBe("manual+screenshot");
      expect(r.geocoder).toBe("nominatim");
      expect(r.legalFactsPath).toMatch(new RegExp(`^src/domain/regions/${r.id.toLowerCase()}/legal-facts\\.ts$`));
      expect(r.planTypes.at(-1)?.id).toBe("unknown");
      expect(r.providerTypes.length).toBeGreaterThan(1);
      for (const f of r.facts) {
        expect(f.text.trim()).not.toBe("");
        // A fact may only be verified with an official source URL.
        if (f.status === "verified") expect(f.source).toMatch(/^https:\/\//);
      }
    }
  });
  it("divisions: 28 states + 8 union territories for India, 13 for Canada, none for Singapore", () => {
    expect(INDIA_STATES).toHaveLength(36);
    expect(CANADA_PROVINCES).toHaveLength(13);
    expect(REGIONS.SG.divisions).toBeNull();
    expect(new Set(INDIA_STATES.map((d) => d.code)).size).toBe(36);
  });
  it("countries: 249 ISO codes, named by Intl.DisplayNames", () => {
    expect(ISO_COUNTRY_CODES).toHaveLength(249);
    expect(new Set(ISO_COUNTRY_CODES).size).toBe(249);
    expect(countryName("DE")).toBe("Germany");
    expect(countryOptions()[0]?.name.length).toBeGreaterThan(0);
    expect(countryFromLocale("de-DE")).toBe("DE");
    expect(countryFromLocale("en")).toBe("");
  });
});

describe("time-zone suggestion (Multi-region Req 3, Property 11)", () => {
  it("maps zones to regions", () => {
    expect(suggestRegionForTimeZone("Asia/Kolkata")).toBe("IN");
    expect(suggestRegionForTimeZone("Asia/Calcutta")).toBe("IN");
    expect(suggestRegionForTimeZone("America/Toronto")).toBe("CA");
    expect(suggestRegionForTimeZone("America/Vancouver")).toBe("CA");
    expect(suggestRegionForTimeZone("Asia/Singapore")).toBe("SG");
    expect(suggestRegionForTimeZone("Europe/Berlin")).toBe("OTHER");
    expect(suggestRegionForTimeZone("America/Denver")).toBeNull();
    expect(suggestRegionForTimeZone("America/Indiana/Indianapolis")).toBeNull();
    expect(suggestRegionForTimeZone("UTC")).toBeNull();
    expect(suggestRegionForTimeZone("")).toBeNull();
  });
  it("property: never throws and never suggests the US", () => {
    fc.assert(fc.property(fc.oneof(fc.string(), fc.anything()), (tz) => suggestRegionForTimeZone(tz) !== ("US" as never)));
  });
});

const arbIntlProvider: fc.Arbitrary<Provider> = fc.tuple(arbProvider, fc.uuid(), fc.constantFrom("IN", "CA", "SG", "XX")).map(([p, id, prefix]) => ({
  ...p,
  npi: `${prefix}-${id}`,
  credential: null,
  address: p.address ? { ...p.address, state: "Karnataka", zip: "560038" } : null,
  phone: "+91 90000 00011",
}));

const arbRegionHunt: fc.Arbitrary<HuntState> = fc
  .uniqueArray(fc.record({ provider: fc.oneof(arbIntlProvider, arbProvider), addedAt: arbIso, attempts: fc.array(arbAttempt, { maxLength: 4 }) }), {
    maxLength: 6,
    selector: (e) => e.provider.npi,
  })
  .chain((entries) =>
    fc.record({
      version: fc.constant(1 as const),
      planName: fc.oneof(fc.constant(""), arbName),
      planType: fc.constantFrom(...PLAN_TYPES),
      stateCode: fc.constantFrom("", "KA", "ON"),
      entries: fc.constant(Object.fromEntries(entries.map((e) => [e.provider.npi, e]))),
      order: fc.constant(entries.map((e) => e.provider.npi)),
      region: fc.constantFrom<RegionId>("IN", "CA", "SG", "OTHER"),
      country: fc.constantFrom("", "DE", "FR"),
      intlPlanType: fc.constantFrom("individual", "pmjay", "unknown"),
      tpaName: fc.oneof(fc.constant(""), arbName),
    }),
  );

describe("hunt files with regions (Multi-region Req 4, Properties 3-4)", () => {
  it("property: parseHunt round-trips hunts with manual (IN-, CA-, SG-, XX-) providers and region fields", () => {
    fc.assert(fc.property(arbRegionHunt, (s) => JSON.stringify(parseHunt(serialiseHunt(s))) === JSON.stringify({ ok: true, state: s })));
  });
  it("a legacy file (no region) parses unchanged, with no region key", () => {
    const r = parseHunt(serialiseHunt(emptyHunt()));
    expect(r).toEqual({ ok: true, state: emptyHunt() });
    expect(r.ok && "region" in r.state).toBe(false);
  });
  it("rejects unknown regions and malformed ids", () => {
    const base = JSON.parse(serialiseHunt(emptyHunt())) as Record<string, unknown>;
    expect(parseHunt(JSON.stringify({ ...base, region: "XX" })).ok).toBe(false);
    expect(parseHunt(JSON.stringify({ ...base, country: "germany" })).ok).toBe(false);
    expect(isManualId("IN-123")).toBe(true);
    expect(isManualId("1234567890")).toBe(false);
    expect(isManualId("ZZ-1")).toBe(false);
  });
});

describe("region switching (Multi-region Req 3.4, Property 12)", () => {
  const arbStashed: fc.Arbitrary<Stashed> = arbRegionHunt.map((h) => ({ ...h, isSample: false }));
  it("property: switching A -> B -> A restores A exactly, and B's hunt is never mixed into it", () => {
    fc.assert(
      fc.property(arbStashed, fc.constantFrom<RegionId>(...REGION_IDS), (a, b) => {
        const there = planSwitch(a, {}, b, b === "OTHER" ? "JP" : undefined);
        const back = planSwitch(there.next, there.stash, a.region ?? "US", a.country);
        return JSON.stringify(back.next) === JSON.stringify(huntOnly(a));
      }),
    );
  });
  it("a fresh US hunt is exactly the empty hunt, with no region fields", () => {
    expect(freshHunt("US")).toEqual({ ...emptyHunt(), isSample: false });
    expect(stashKey("OTHER", "DE")).toBe("OTHER:DE");
    expect(stashKey("IN", "DE")).toBe("IN");
  });
});

describe("manual providers (Multi-region Req 6, Property 5)", () => {
  const cfg = REGIONS.IN;
  it("builds a provider with an IN- id that can't collide with an NPI", () => {
    const r = buildManualProvider(
      { name: "Dr. A. Rao", typeId: "psychiatrist", phone: "9000000012", line1: "1 MG Road", city: "Bengaluru", division: "KA", postal: "560001" },
      cfg,
      manualId("IN", "abc"),
    );
    expect(r.ok && r.provider).toMatchObject({ npi: "IN-abc", phone: "+91 90000 00012", specialty: "Psychiatrist", address: { state: "Karnataka", zip: "560001" } });
  });
  it("reports each bad field", () => {
    const r = buildManualProvider({ ...emptyManualFields(), phone: "12", postal: "012345" }, cfg, "IN-x");
    expect(r.ok).toBe(false);
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["city", "division", "name", "phone", "postal"]);
  });
  it("guesses the provider type from a specialty", () => {
    expect(guessProviderType(cfg, "Consultant Psychiatrist")).toBe("psychiatrist");
    expect(guessProviderType(cfg, "Multi-speciality hospital")).toBe("hospital");
    expect(guessProviderType(REGIONS.SG, "Counselling")).toBe("counsellor");
    expect(guessProviderType(cfg, "Dentist")).toBe("other");
  });
  it("property: never throws; every accepted provider has a manual id and a valid phone and postal code", () => {
    fc.assert(
      fc.property(
        fc.record({ name: fc.string(), typeId: fc.string(), phone: fc.string(), line1: fc.string(), city: fc.string(), division: fc.constantFrom("", "KA", "ZZ"), postal: fc.string() }),
        fc.constantFrom(...REGION_LIST.filter((r) => r.id !== "US")),
        fc.uuid(),
        (f, region, uuid) => {
          const r = buildManualProvider(f, region, manualId(region.id as Exclude<RegionId, "US">, uuid));
          if (!r.ok) return true;
          const p = r.provider;
          return isManualId(p.npi) && p.phone !== null && region.phone.format(p.phone) === p.phone && (p.address!.zip === "" || region.postal.normalise(p.address!.zip) === p.address!.zip);
        },
      ),
    );
  });
});
