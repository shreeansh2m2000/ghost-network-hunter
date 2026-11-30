---
inclusion: fileMatch
fileMatchPattern: "src/features/letters/**,src/domain/letters/**"
---

# Ghost Network Hunter — Legal Context and Letter Rules

## Disclaimer (required, non-negotiable)
Every letter and every screen in the letters feature must display this disclaimer verbatim — render it as a visually distinct block (muted text, smaller size, border-left accent):

> **This app provides information, not legal advice.** The letters below are templates based on publicly available law. For advice specific to your situation, consult a licensed attorney or your state insurance department.

Never omit or abbreviate this disclaimer. It must be visible before the user copies or downloads any letter.

## No Surprises Act facts (42 U.S.C. § 300gg-115)
Use only these verified facts. Do not paraphrase statute text in ways that change meaning; quote it only where marked.

- Plans must verify and update provider directory information at least every **90 days**.
- When a patient (or prospective patient) requests written confirmation of a provider's network status, the plan must respond within **1 business day**.
- If a patient received services from an out-of-network provider because they *relied on an incorrect directory listing*, the plan may not charge cost-sharing above the in-network amount.
- Patients may file complaints with their **state insurance department** (the primary enforcement route for directory accuracy) and with the **CMS No Surprises Help Desk** at **1-800-985-3059**.
- Source: https://www.law.cornell.edu/uscode/text/42/300gg-115

## Plan-type scope (must be enforced in UI)
- § 300gg-115 applies to **group health plans and individual/marketplace health insurance** (employer plans, ACA marketplace plans).
- It does **not** govern **Medicare Advantage** or **Medicaid managed care**. Those have their own directory rules, and complaints go to Medicare (1-800-MEDICARE) or the state Medicaid agency.
- The letters flow must ask for plan type first: Employer / Marketplace / Medicare Advantage / Medicaid / Not sure.
  - Only offer letters (a) and (b) with the § 300gg-115 citations for Employer or Marketplace.
  - For Medicare Advantage or Medicaid, offer only a generic evidence-log complaint with the correct contact, and no § 300gg-115 citation.
  - For "Not sure", explain where to find the plan type (insurance card, plan documents).
- The Senate Finance secret-shopper statistic came from **Medicare Advantage** directories. Say so whenever it is quoted.

## Three letter templates
Each letter builder lives in `src/domain/letters/` as a pure function: `(ctx: LetterContext) => string`.

### (a) `network-status-request.ts`
Requests written confirmation of a provider's current network status.
- Cites the 1-business-day written-response requirement.
- Includes: patient name, insurance plan name, provider name, NPI, date of inquiry, requested response method and deadline.
- Tone: professional, factual, non-adversarial.

### (b) `cost-sharing-protection.ts`
Asserts the patient's right to in-network cost-sharing rates after relying on an incorrect directory.
- States the date the patient relied on the directory listing, the provider seen, and the incorrect status shown.
- Cites the cost-sharing protection provision.
- Requests: adjustment of the claim to in-network rates; written confirmation within 1 business day.
- Tone: firm, factual. Never accusatory.

### (c) `state-complaint.ts`
Complaint to the state insurance department listing all Ghost/Phantom/Imposter providers found.
- Includes: plan name, state, patient name (optional — user may redact), date range of search, full table of ghost providers with timestamps and attempt notes from the hunt log.
- Cites the 90-day directory update requirement.
- Requests: investigation and corrective action.
- Tone: formal, evidence-first. The timestamps from the hunt log are the core evidence — surface them prominently.

## `LetterContext` required fields
```ts
interface LetterContext {
  patientName:      string;
  planName:         string;
  planAddress?:     string;
  stateCode:        string;       // two-letter, for state complaint routing
  providers:        HuntEntry[];  // filtered to relevant statuses per letter type
  inquiryDate:      string;       // ISO date string — never Date.now() in domain layer
  requestedReplyBy: string;       // ISO date string, calculated as inquiryDate + 1 business day
}
```

## Letter builder rules
- Return a plain string with `\n` line breaks. No HTML. No Markdown.
- Never invent statute text, case citations, or regulatory numbers not listed in this document.
- If a required field is missing or empty, return an error string beginning with `ERROR:` rather than a letter with blank placeholders.
- Timestamps in the provider table must come from `HuntEntry.attemptedAt` (passed in via `LetterContext`), never generated inside the builder.
- Do not include the disclaimer text inside the letter string itself — the UI layer renders it separately above/below the letter.
