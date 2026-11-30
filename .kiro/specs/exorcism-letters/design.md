# Design: Exorcism Letters

## Modules
- `src/domain/business-days.ts`
  - `federalHolidays(year) => string[]` (ISO dates, observed rules: a holiday on Saturday moves to Friday, on Sunday to Monday).
  - `isBusinessDay(iso)`.
  - `nextBusinessDay(iso)`.
  - Holidays covered: New Year's Day, Martin Luther King Jr. Day, Presidents' Day, Memorial Day, Juneteenth, Independence Day, Labor Day, Columbus Day, Veterans Day, Thanksgiving, Christmas.
- `src/domain/letters/context.ts`: the `LetterContext` type, `validateContext(kind, ctx)`, and `lettersForPlan(planType) => LetterKind[]`.
- `src/domain/letters/network-status-request.ts`, `cost-sharing-protection.ts`, `state-complaint.ts`, `evidence-complaint.ts`. Each is `(ctx) => string`.
- `src/domain/letters/evidence-table.ts`: plain-text fixed-width table rendering of providers and attempts.
- `src/features/letters/*`: `PlanGate`, `LetterPicker`, `LetterForm`, `LetterPreview`, `Disclaimer`.

## LetterContext
```ts
type LetterKind = "network_status" | "cost_sharing" | "state_complaint" | "evidence_complaint";
interface LetterContext {
  patientName: string; planName: string; planAddress?: string; planType: PlanType; stateCode: string;
  inquiryDate: string;            // ISO yyyy-mm-dd, supplied by UI
  relianceDate?: string;          // for cost_sharing
  provider?: Provider;            // for network_status / cost_sharing
  shownStatus?: string;           // what directory claimed, for cost_sharing
  evidence: { provider: Provider; status: Status; attempts: Attempt[] }[];
  ghostRate: number | null;
}
```
`requestedReplyBy` is derived inside the builder with `nextBusinessDay(inquiryDate)`. It is pure and deterministic.

## Correctness properties (fast-check)
1. **Business-day correctness:** for any date d, `nextBusinessDay(d)` is later than d, is a business day, and no business day lies strictly between them.
2. **Holiday sanity:** `federalHolidays(y)` returns 11 distinct dates for any y in 1990–2100, all within the year or the observed Dec 31 of the previous year. None of them falls on a weekend.
3. **No empty slots:** for any context missing a required field, the builder returns a string starting with `ERROR:`. For any valid context, the output contains no `undefined`, `null`, `NaN` or `{{`.
4. **Citation scope:** for any context with planType ∈ {medicare_advantage, medicaid}, no allowed letter output contains "300gg-115". `lettersForPlan` never returns network_status or cost_sharing for those types.
5. **Evidence completeness:** every attempt of every evidence provider appears in the state or evidence complaint output (each timestamp is present).
