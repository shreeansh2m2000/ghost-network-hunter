// Shared fast-check generators for the domain property tests.
import fc from "fast-check";
import { OUTCOMES, type Attempt, type Provider } from "./types";

const safeText = (min: number, max: number) =>
  fc
    .array(fc.constantFrom(..."abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ'-.".split("")), {
      minLength: min,
      maxLength: max,
    })
    .map((a) => a.join(""));

export const arbName = safeText(1, 30).filter((s) => s.trim().length > 0 && !/null|undefined|nan/i.test(s));

export const arbNpi = fc.integer({ min: 1_000_000_000, max: 1_999_999_999 }).map(String);

export const arbProvider: fc.Arbitrary<Provider> = fc.record({
  npi: arbNpi,
  kind: fc.constantFrom("individual" as const, "organization" as const),
  name: arbName,
  credential: fc.option(fc.constantFrom("MD", "PHD", "LCSW", "LPC", "PMHNP"), { nil: null }),
  specialty: fc.constantFrom("Psychiatry & Neurology, Psychiatry", "Psychologist, Clinical", "Social Worker, Clinical"),
  address: fc.option(
    fc.record({
      line1: arbName,
      line2: fc.option(arbName, { nil: null }),
      city: arbName,
      state: fc.constantFrom("CO", "NY", "TX"),
      zip: fc.constantFrom("80202", "10001", "73301"),
    }),
    { nil: null },
  ),
  phone: fc.option(fc.constant("(303) 555-0142"), { nil: null }),
  fax: fc.constant(null),
});

// Timestamps between 2026-01-01 and 2026-12-31, rounded to whole minutes.
export const arbIso = fc
  .integer({ min: Date.UTC(2026, 0, 1) / 60_000, max: Date.UTC(2026, 11, 31) / 60_000 })
  .map((m) => new Date(m * 60_000).toISOString());

export const arbAttempt: fc.Arbitrary<Attempt> = fc.record({
  id: fc.uuid(),
  at: arbIso,
  outcome: fc.constantFrom(...OUTCOMES),
  note: fc.oneof(fc.constant(""), arbName),
});

export const arbIsoDate = fc
  .integer({ min: Date.UTC(1990, 0, 1) / 86_400_000, max: Date.UTC(2100, 11, 31) / 86_400_000 })
  .map((d) => new Date(d * 86_400_000).toISOString().slice(0, 10));
