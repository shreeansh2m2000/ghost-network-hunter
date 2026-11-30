import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { PLAN_TYPES } from "../types";
import { normalisePlanType } from "./plan-type";

describe("normalisePlanType (Intake Req 5.2, Property 2)", () => {
  it.each([
    ["Medicare Advantage", "medicare_advantage"],
    ["MA", "medicare_advantage"],
    ["Humana Medicare HMO", "medicare_advantage"],
    ["MAPD plan", "medicare_advantage"],
    ["Contract H1234-001", "medicare_advantage"],
    ["D-SNP", "medicare_advantage"],
    ["Original Medicare", "unknown"],
    ["Medicare Supplement Plan G", "unknown"],
    ["Medicaid", "medicaid"],
    ["Medi-Cal", "medicaid"],
    ["Health First Colorado", "medicaid"],
    ["HMO through employer", "employer"],
    ["Group plan", "employer"],
    ["Acme Corp employee benefits", "employer"],
    ["COBRA", "employer"],
    ["Silver PPO through my employer", "employer"],
    ["ACA Marketplace", "marketplace"],
    ["Individual & Family Plan", "marketplace"],
    ["Bought on HealthCare.gov", "marketplace"],
    ["Covered California", "marketplace"],
    ["Evergreen Choice Silver PPO", "marketplace"],
    ["PPO", "unknown"],
    ["", "unknown"],
    ["medicare_advantage", "medicare_advantage"],
    ["Employer", "employer"],
  ])("%s -> %s", (input, expected) => {
    expect(normalisePlanType(input)).toBe(expected);
  });

  it("non-strings are unknown", () => {
    expect(normalisePlanType(undefined)).toBe("unknown");
    expect(normalisePlanType(3)).toBe("unknown");
  });

  it("property: always returns a valid plan type", () => {
    fc.assert(fc.property(fc.anything(), (x) => PLAN_TYPES.includes(normalisePlanType(x))));
  });

  it("property: fixed point on the enum values and case-insensitive", () => {
    fc.assert(
      fc.property(fc.constantFrom(...PLAN_TYPES), (t) => normalisePlanType(t) === t && normalisePlanType(normalisePlanType(t)) === t),
    );
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (s) => normalisePlanType(s.toUpperCase()) === normalisePlanType(s.toLowerCase())),
    );
  });
});
