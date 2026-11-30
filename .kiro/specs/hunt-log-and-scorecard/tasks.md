# Tasks: The Hunt and the Scorecard

- [x] 1. Domain types (`src/domain/types.ts`). _Design: Data model_
- [x] 2. `deriveStatus`, with unit tests for each rule. _Req 2.1–2.7_
  - [x] 2.1 Property tests: order invariance, same-day non-ghosting, decisive dominance. _Properties 1, 4, 5_
- [x] 3. `tally` and `ghostRate`, plus property tests for bounds and monotonicity. _Req 4.1–4.2, Properties 2–3_
- [x] 4. `serialiseHunt` and `parseHunt` with validation, plus property tests for the round trip and totality. _Req 5.1, Property 6_
- [x] 5. Zustand store with persist; `loadSample` seeds a realistic mixed hunt. _Req 1.3, Summon Req 4.2_
- [x] 6. HuntList, HuntCard (status costumes), OutcomePicker, AttemptHistory, undo toast. _Req 1, 3_
- [x] 7. PlanForm (plan name, plan type, state). _Req 3.4_
- [x] 8. Scorecard: HauntedHouse SVG, summary, comparison with the Senate study, print and copy. _Req 4_
- [x] 9. Export, import and delete-all controls. _Req 5_
- [x] 10. E2E: log attempts → the status changes → the scorecard updates. _Req 2, 4_
