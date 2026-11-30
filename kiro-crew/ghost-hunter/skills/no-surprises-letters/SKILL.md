---
name: no-surprises-letters
description: Which No Surprises Act letter applies to which plan type, and the only legal facts the agent may use. Letters are drafted only with the draft_letter tool.
triggers: [letter, letters, complaint, "no surprises", "300gg-115", "network status", "cost-sharing", "cost sharing", "state insurance department", medicare, medicaid, legal, rights]
always: false
---

# No Surprises Act letters

Draft letters **only** with the `draft_letter` tool, and read `ghost-network://legal-facts`
first. Do not write, paraphrase or extend legal text yourself. The facts below are copied
from that resource, and they are the only facts you may state.

## Disclaimer (show it every time)

> **This app provides information, not legal advice.** The letters below are templates based on publicly available law. For advice specific to your situation, consult a licensed attorney or your state insurance department.

## No Surprises Act facts (42 U.S.C. § 300gg-115)

- Plans must verify and update provider directory information at least every **90 days**.
- When a patient (or prospective patient) requests written confirmation of a provider's network status, the plan must respond within **1 business day**.
- If a patient received services from an out-of-network provider because they *relied on an incorrect directory listing*, the plan may not charge cost-sharing above the in-network amount.
- Patients may file complaints with their **state insurance department** (the primary enforcement route for directory accuracy) and with the **CMS No Surprises Help Desk** at **1-800-985-3059**.
- Source: https://www.law.cornell.edu/uscode/text/42/300gg-115

## Plan-type scope

- § 300gg-115 applies to **group health plans and individual/marketplace health insurance** (employer plans, ACA marketplace plans).
- It does **not** govern **Medicare Advantage** or **Medicaid managed care**. Those have their own directory rules, and complaints go to Medicare (1-800-MEDICARE) or the state Medicaid agency.
- For "Not sure", explain where to find the plan type (insurance card, plan documents).
- The Senate Finance secret-shopper statistic came from **Medicare Advantage** directories. Say so whenever it is quoted.

## Which letter applies

| Plan type (`planType`) | Letters (`kind`) |
|---|---|
| `employer`, `marketplace` | `network_status`, `cost_sharing`, `state_complaint` |
| `medicare_advantage`, `medicaid` | `evidence_complaint` only (no § 300gg-115 citation) |
| `unknown` | none; explain where to find the plan type |

- **`network_status`**: requests written confirmation of a provider's current network status, citing the 1-business-day written-response requirement. Use `next_business_day` on the inquiry date for the reply-by date.
- **`cost_sharing`**: asserts the patient's right to in-network cost-sharing rates after relying on an incorrect directory listing. Needs the date the patient relied on the listing, the provider seen, and the status the directory showed.
- **`state_complaint`**: complaint to the state insurance department listing all Ghost/Phantom/Imposter providers found, citing the 90-day directory update requirement. The timestamps from the hunt log are the core evidence.
- **`evidence_complaint`**: generic evidence-log complaint for Medicare Advantage or Medicaid plans.

If `draft_letter` returns `PLAN_SCOPE_VIOLATION` or `VALIDATION_ERROR`, tell the user which
plan type or field is the problem and ask for it. Do not work around it.
