# Design: The Hunt and the Scorecard

## Data model
```ts
type Outcome = "no_answer" | "voicemail_left" | "disconnected" | "not_accepting" | "out_of_network" | "in_network_accepting";
type Attempt = { id: string; at: string /* ISO */; outcome: Outcome; note: string };
type HuntEntry = { provider: Provider; addedAt: string; attempts: Attempt[] };
type Status = "uncalled" | "haunting" | "alive" | "ghost" | "phantom" | "imposter";
type PlanType = "employer" | "marketplace" | "medicare_advantage" | "medicaid" | "unknown";
type HuntState = { version: 1; planName: string; planType: PlanType; stateCode: string; entries: Record<npi, HuntEntry>; order: npi[] };
```

## Modules
- `src/domain/status.ts`: `deriveStatus(attempts, { k = 3, tzOffsetMinutes }) => Status`, plus `isDecisive`. It is pure, and calendar days are computed from ISO strings with an explicit offset.
- `src/domain/scorecard.ts`: `tally(statuses) => Record<Status, number>` and `ghostRate(tally) => number | null`.
- `src/domain/hunt-io.ts`: `serialiseHunt(state) => string` and `parseHunt(json: string) => { ok, state } | { ok: false, error }`, with schema validation.
- `src/lib/store.ts`: Zustand store with `persist` (key `gnh.hunt.v1`). Actions: `addProvider`, `removeProvider`, `logAttempt`, `deleteAttempt`, `setPlan`, `importHunt`, `reset`, `loadSample`.
- `src/features/hunt/*`: `HuntList`, `HuntCard`, `OutcomePicker`, `AttemptHistory`, `PlanForm`.
- `src/features/scorecard/*`: `Scorecard`, `HauntedHouse` (SVG), `ScoreSummary`.

## Status derivation algorithm
1. If there are no attempts → `uncalled`.
2. Find the most recent decisive attempt (by `at`). Map it: `in_network_accepting` → alive, `disconnected` → ghost, `not_accepting` → phantom, `out_of_network` → imposter.
3. Otherwise, let U be the unanswered attempts. If |U| ≥ k and they span ≥ 2 distinct local days → ghost. Otherwise → haunting.

## Correctness properties (fast-check)
1. **Determinism and order invariance:** `deriveStatus` depends only on the multiset of attempts, so shuffling the input gives the same status.
2. **Ghost rate bounds:** for any tally, `ghostRate` is `null` iff alive + ghost + phantom + imposter = 0. Otherwise it is in [0, 1].
3. **Monotonicity:** adding a ghost-type provider never decreases the ghost rate, and adding an alive provider never increases it.
4. **Same-day non-ghosting:** any number of unanswered attempts all on one calendar day gives `haunting`, never `ghost`.
5. **Decisive dominance:** appending a decisive attempt later than all others sets the status to that attempt's mapped status.
6. **Round trip:** `parseHunt(serialiseHunt(s))` deep-equals `s` for every valid state, and `parseHunt` never throws on arbitrary strings.
