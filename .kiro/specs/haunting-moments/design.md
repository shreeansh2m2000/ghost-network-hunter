# Design: Haunting Moments

## Principle
Every effect is a costume change that *says something*. A card only transforms when its derived status moves to a new verdict, and the transformation shows what the verdict means. Every effect is decorative. The meaning is always carried by the status badge text and by an `aria-live` sentence.

## Modules
- `src/domain/haunting/moments.ts` (pure):
  - `transitionFor(prev, next) => TransitionKind` (`ghost | phantom | imposter | alive | none`)
  - `verdictAnnouncement(name, status) => string`
  - `reducedMotionGate(reduced, animated, instant)`
  - `developDelay(index)`
  - `windowFlickerDelays(n)`
  - `sealAnimationPhases(ok)`
  - timing constants (`MOMENT_MS = 800`, `WINDOW_FLICKER_MS = 600`, `SEAL_MS = 400`, `SEAL_HOLD_MS = 2000`)
- `src/domain/haunting/cues.ts` (pure): `VERDICT_CUES`, which describes each verdict's sound as plain data (sine/triangle partials, or filtered noise with an attack and release), plus `cueFor`, `cueLength` and `cuePeak`.
- `src/features/haunting/`:
  - `prefs.ts`: a persisted Zustand store, `useHauntingPrefs` (`soundEnabled`, default `false`, key `gnh.haunting.v1`).
  - `sound.ts`: `playVerdict(status, { force? })`. It creates an `AudioContext` lazily on the first user gesture and interprets the cue data. Every call is wrapped in `try/catch`, and it does nothing if Web Audio is missing.
  - `SoundToggle.tsx`: a native `<button aria-pressed>` with the constant name "Sound effects" and visible on/off text. Turning sound on plays one preview chime.
  - `AmbientFog.tsx`: a fixed fog band.
  - `CandlelightHighlight.tsx`: the pointer candlelight on Landing.
  - `CardMoment.tsx`: the HuntCard overlay layers.
  - `WaxSeal.tsx`: the crimson SVG seal.

## HuntCard transformation (Req 1)
- `HuntCard` keeps the previous status in a ref. When the status changes and motion isn't reduced, it sets `moment = { kind, n }` for `MOMENT_MS + 100` ms. The `<li>` gets `data-moment={kind}` and `--moment-ms: 800ms`, and `<CardMoment key={n}/>` renders inside `.costume-body`. That keeps the moment over the portrait and away from the control row.
- What each verdict does:
  - **Ghost:** `.costume-body` has `transition: filter, opacity 800ms`, so the existing grayscale costume *drains in* instead of snapping. A `.moment-echo` copy (z −1, dashed parchment edge) scales from 1 to 1.14 out of the bottom-left corner and fades. The static `::after` echo fades in.
  - **Phantom:** the existing mist band (`.costume-body::before`) rolls in with a `clip-path: inset(0 100% 0 0) → inset(0)` wipe. A faint slate sweep (`background-position`) passes beneath the text.
  - **Imposter:** the crimson dashed outline slides on from outside the card (`outline-offset: 18px → −7px`, colour 0 → 1). A small crimson mask disc drops onto the top-left edge, then fades.
  - **Alive:** a candle appears on the card's top edge and its flame catches (`scale(0) → scale(1)`). A radial candle glow blooms beneath the text, near the badge (scale and opacity).
- **Layering for contrast:** the card is `isolation: isolate`. Layers at `z-index: −1` paint over the paper but beneath all text, so contrast never drops mid-moment. Props (candle, mask) sit outside the text box, on the card edge.
- **Announcements:** `HuntPage` keeps a `Map<npi, Status>`. On every list change it announces `verdictAnnouncement` for each changed card into a page-level `sr-only` `aria-live="polite"` paragraph, so this still works when a filter hides the card. When the change came from a call the user just logged (a `justLogged` ref set in `onLogged`) and `transitionFor ≠ none`, it calls `playVerdict(status)`. Undo and delete stay silent.

## Summon development (Req 2)
`ResultCard` animates from `opacity 0.45, sepia(.9) contrast(.7) brightness(.85) blur(1.5px)` to `filter: none` over 600 ms. The delay is `developDelay(i)`: 70 ms × min(i, 8). There's no translate. The button stays clickable throughout.

## HauntedHouse (Req 3)
- Window group `i` waits `windowFlickerDelays(n)[i]`. Lit windows run the opacity keyframes `[0, .8, .5, 1]` over 600 ms: up, one soft dip, then steady. That is one luminance change per window on a < 1% screen area, well below the general flash threshold. Dark windows just fade in.
- `windowFlickerDelays` uses a step of `min(150, 1700 / (n − 1))` plus a deterministic hash jitter of < 0.45 × step. That makes it non-decreasing, bounded by 1768 ms, and finished (+600 ms) before 2.5 s.
- Each dark window gets a `Spirit`: a 16 × 17 silhouette at opacity 0.18, clipped to the pane, drifting −60 → 60 px over 9–12 s on a negative-delay stagger. Under reduced motion it rests, static, to one side.

## Letters wax seal (Req 4)
`copy()` now catches clipboard failures. On success and without reduced motion, it bumps a `seal` key. `WaxSeal` (Framer, scale `[0, 1.05, 1]`, opacity `[0, 1, 1]`, 400 ms) appears in the bottom-right corner of the preview. The preview reserves that corner with `pb-24`, so the seal can't cover text or buttons. A timer removes it after `400 + 2000` ms, and `AnimatePresence` fades it out.

## Ambient (Req 5)
- **`.ambient-fog`:** fixed to the bottom of the viewport, `min(40vh, 22rem)` tall, opacity 0.16, `z-index: 0`. That's beneath the z-10 header, main and footer, so it can never cover a control. Layered radial gradients drift by `background-position` over 90 s (`alternate`). `.is-still` and the global reduce block stop it, and `.no-print` hides it on paper.
- **`.candlelight`:** rendered only when `(hover: hover) and (pointer: fine)` matches and motion isn't reduced. Landing's root is `relative`. The layer is `absolute`, z −1 (beneath the text), and its radial gradient follows `--cx/--cy`, which a `mousemove` listener sets in `requestAnimationFrame`. React never re-renders on the move. Peak alpha is 0.25.

## Mount points (owned by `App.tsx`)
- `<AmbientFog/>` is the first child of `.scene`, before the skip link.
- `<SoundToggle/>` goes in the header's flex row, after `<nav>`.

## Reduced motion
- **React:** `useReducedMotion()` gates every moment. It sets no `data-moment`, renders no layers, uses `initial={false}` and duration 0 for the develop and flicker effects, keeps spirits static, skips the seal, and returns no candlelight.
- **CSS:** the existing reduce block kills animations and transitions. The moment layers and candlelight also get `display: none`.

## Correctness properties (fast-check)
1. **Totality:** for every `(prev, next)` in Status², `transitionFor` returns a member of `TRANSITION_KINDS`.
2. **Determinism:** `transitionFor(a, b) === transitionFor(a, b)`.
3. **Identity is silent:** `transitionFor(s, s) === "none"`.
4. **Verdict arrival:** for `a ≠ b` with `b ∈ {alive, ghost, phantom, imposter}`, `transitionFor(a, b) === b`.
5. **Announcement shape:** `verdictAnnouncement(name, s)` starts with the trimmed name and ends with a full stop.
6. **Gate:** `reducedMotionGate(r, a, b) === (r ? b : a)`.
7. **Develop stagger:** `developDelay(i)` is in `[0, 8 × 70]` and constant for i ≥ 8.
8. **Flicker:** `windowFlickerDelays(n)` has length n, every value is in [0, 2000], the array is non-decreasing and deterministic, and `max + 600 < 2500`. It never throws on any double.
9. **Seal:** `sealAnimationPhases(ok).show === ok` and `(duration > 0) === ok`.
10. **Quiet cues:** every non-null cue has `cuePeak ≤ 0.15` and `0 < cueLength ≤ 2 s`. `uncalled` and `haunting` have no cue.
