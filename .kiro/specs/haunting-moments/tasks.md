# Implementation Plan: Haunting Moments

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2"] },
    { "id": 1, "tasks": ["3", "4", "5", "6", "7", "8", "9", "13"] },
    { "id": 2, "tasks": ["10"] },
    { "id": 3, "tasks": ["11"] },
    { "id": 4, "tasks": ["12"] }
  ]
}
```

- [x] 1. Pure helpers in `src/domain/haunting/moments.ts`: `transitionFor`, `verdictAnnouncement`, `reducedMotionGate`, `developDelay`, `windowFlickerDelays`, `sealAnimationPhases`. _Req 7.1–7.10_
  - [x] 1.1 Property tests: totality, determinism, identity → none, verdict arrival, gate, develop cap, flicker bounds and budget, seal. _Req 7.11, Design: Correctness 1–9_
- [x] 2. Verdict cues as data in `src/domain/haunting/cues.ts`, with a property test that every cue is quiet and short. _Req 6.3–6.4, 6.9, Design: Correctness 10_
- [x] 3. HuntCard transformation: `data-moment`, `CardMoment` layers, and keyframes for the ghost drain and echo, phantom mist roll, imposter mask slide, and alive candle and glow. _Req 1.1–1.4, 1.7–1.10_
- [x] 4. Page-level `aria-live="polite"` verdict announcement that survives filters. _Req 1.5–1.6, 8.6_
- [x] 5. Summon results develop like photographs (sepia/blur → sharp, stagger capped at index 8). _Req 2_
- [x] 6. HauntedHouse: `windowFlickerDelays` flicker-on, plus slow clipped spirits drifting past dark windows. _Req 3_
- [x] 7. Letters: crimson `WaxSeal` on a successful copy, in a reserved corner; clipboard failures are caught. _Req 4_
- [x] 8. `AmbientFog` band and Landing `CandlelightHighlight` (hover devices only). _Req 5_
- [x] 9. Sound: `prefs.ts` store, `SoundToggle` (`aria-pressed`), and Web Audio `playVerdict`, which only plays after the user logs a call. _Req 6_
- [x] 10. Mount `<AmbientFog/>` and `<SoundToggle/>` in `App.tsx` (owned by the shell engineer; see the design's "Mount points"). _Req 5.1, 6.2_
- [x] 11. Reduced-motion pass: React gates and the CSS reduce block, verified in Playwright with `reducedMotion: "reduce"`. _Req 8.1–8.2_
- [x] 12. `npm test`, the e2e suite and the axe checks (desktop and mobile) are green; screenshots reviewed. _Req 8.3–8.8_
- [x] 13. Fix: the Landing hero cards were stacking in normal flow, because the unlayered `.sheet { position: relative }` overrode Tailwind's `absolute`, which hid the Ghost card. They now use `!absolute`. _Req 8.4_
