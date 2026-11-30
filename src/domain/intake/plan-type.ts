// Pure: maps free text from an insurance card (or a model's guess) to one of the app's plan types.
import type { PlanType } from "../types.js";

const EXACT: Record<string, PlanType> = {
  employer: "employer",
  marketplace: "marketplace",
  medicare_advantage: "medicare_advantage",
  medicaid: "medicaid",
  unknown: "unknown",
};

// Order matters: the first rule that matches wins.
const RULES: { type: PlanType; test: RegExp }[] = [
  // Original Medicare and Medigap are not Medicare Advantage; we can't tell what the user has.
  { type: "unknown", test: /\b(original medicare|medicare supplement|medigap|medicare part [ab]\b)/ },
  {
    type: "medicare_advantage",
    test: /\b(medicare advantage|medicare\s*(hmo|ppo|pffs|plan)|ma\s*-?\s*pd|mapd|part c|d\s*-?\s*snp|dual special needs|medicare)\b|^ma$|\bma (plan|hmo|ppo)\b|\bh\d{4}\b/,
  },
  {
    type: "medicaid",
    test: /\b(medicaid|medi\s*-?\s*cal|masshealth|tenncare|apple health|soonercare|husky|badgercare|healthy louisiana|health first colorado|chip|managed medicaid|medical assistance)\b/,
  },
  {
    type: "marketplace",
    test: /\b(marketplace|healthcare\.gov|aca|obamacare|exchange|individual( (and|&) family)?( plan)?|covered california|connect for health|bought (it )?myself|on my own)\b/,
  },
  {
    type: "employer",
    test: /\b(employer|employee|group( plan| health| number| no)?|through (my )?(work|job|employer|company)|union|cobra|self\s*-?\s*funded|aso|company plan|fehb|federal employee|work plan)\b/,
  },
  // Metal tiers are a weak marketplace signal: small-group employer plans use them too.
  { type: "marketplace", test: /\b(bronze|silver|gold|platinum|catastrophic)\b/ },
];

/** Normalises free text ("Medicare Advantage", "MA", "HMO through employer", …) to a PlanType. Total and deterministic. */
export function normalisePlanType(input: unknown): PlanType {
  if (typeof input !== "string") return "unknown";
  const raw = input.trim().toLowerCase();
  if (raw === "") return "unknown";
  const snake = raw.replace(/[\s-]+/g, "_");
  const exact = EXACT[snake];
  if (exact) return exact;
  const text = raw.replace(/[_/]+/g, " ").replace(/\s+/g, " ");
  for (const rule of RULES) if (rule.test.test(text)) return rule.type;
  return "unknown";
}
