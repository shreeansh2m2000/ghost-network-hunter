# Requirements Document

## Introduction

This feature adds information-bearing transformation moments to the Ghost Network Hunter UI. Every animation encodes a status meaning (the "Costume Contest" rule): a Ghost card drains of colour; a Phantom card is veiled in mist; an Imposter card receives a crimson mask; an Alive card blooms with candlelight. Supporting effects include a photograph-development reveal for search results, flickering haunted-house scorecard windows, a wax-seal stamp on letter copy, ambient fog and candlelight pointer effects, and an optional synthesised sound layer. All animations must be disabled under `prefers-reduced-motion: reduce`, must never flash faster than three times per second, and must never obscure interactive controls.

## Glossary

- **TransitionKind**: An enumerated value describing which status-change animation to play — one of `ghost`, `phantom`, `imposter`, `alive`, or `none`.
- **HuntCard**: The provider card rendered in `HuntPage.tsx` for each entry in the hunt log. It carries the `costume costume-${status}` class pattern.
- **ResultCard**: The search-result card in `SummonPage.tsx` that displays one NPI registry provider.
- **HauntedHouse**: The SVG scorecard facade in `HauntedHouse.tsx` whose windows represent resolved provider listings.
- **WaxSeal**: A decorative SVG element that stamps onto the letter preview to confirm a successful copy action.
- **FogBand**: A CSS gradient layer at the bottom of the viewport that scrolls slowly, conveying the app's haunted atmosphere.
- **CandlelightHighlight**: A radial gradient that follows the pointer position on the landing page, simulating candlelight.
- **StatusTransition**: The animated change between two provider statuses on a HuntCard after a call is logged.
- **SoundEnabled**: A boolean in the feature's own small persisted Zustand store (`src/features/haunting/prefs.ts`) controlling Web Audio API synthesis.
- **ReducedMotion**: The user's OS-level `prefers-reduced-motion: reduce` preference, read via Framer Motion's `useReducedMotion()` hook.
- **WindowFlickerDelay**: The per-window stagger delay (in milliseconds) assigned to each HauntedHouse window by the `windowFlickerDelays` domain function.
- **TransitionKind_Domain**: The pure domain type computed by `transitionFor(previousStatus, newStatus)`.
- **LetterPreview**: The white paper surface inside `LettersPage.tsx` where the composed letter text is displayed.
- **SealAnimationPhases**: The plain object `{ show: boolean; duration: number }` returned by the `sealAnimationPhases` domain function.

---

## Requirements

### Requirement 1: HuntCard status transformation animations

**User Story:** As a user logging call outcomes, I want each provider card to visually transform to match its new status, so that I can immediately understand what a listing turned out to be without reading the badge.

#### Acceptance Criteria

1. WHEN the status of a HuntCard changes to `ghost`, THE HuntCard SHALL play a desaturation animation over 600–900 ms that drains the card of colour and drifts a translucent double-exposure echo offset from the card edge, conveying that the listing has "given up the ghost".
2. WHEN the status of a HuntCard changes to `phantom`, THE HuntCard SHALL play an animation over 600–900 ms in which a mist band rolls across the portrait area of the card, leaving the control row (call button, log button) fully visible and not obscured.
3. WHEN the status of a HuntCard changes to `imposter`, THE HuntCard SHALL play an animation over 600–900 ms in which a crimson dashed mask outline slides onto the card from outside the card boundary.
4. WHEN the status of a HuntCard changes to `alive`, THE HuntCard SHALL play an animation over 600–900 ms in which a warm glow blooms outward from a candle-light point, using scale and opacity transforms only.
5. WHEN the status of a HuntCard changes, THE Hunt page SHALL emit an `aria-live="polite"` announcement containing the provider name, the new status label, and the status meaning (for example, "Amelia Thornfield is now a Ghost: dead or wrong number, or never answered across several days."). The announcement SHALL be emitted even if the active filter hides the card.
6. WHILE ReducedMotion is active, THE HuntCard SHALL skip all StatusTransition animations and switch to the new status class instantly, and SHALL still emit the `aria-live="polite"` announcement.
7. THE StatusTransition animations SHALL use scale and opacity transforms only on the echo and glow elements; no rotation or large-element translation that could cause vestibular discomfort.
8. THE StatusTransition animations SHALL NOT flash the card at a rate exceeding 3 flashes per second.
9. THE costume-body element within a HuntCard SHALL remain fully visible and legible (meeting WCAG AA contrast) at every frame of every StatusTransition animation.
10. THE interactive control row of a HuntCard (phone link, log-call button, call-history toggle) SHALL NOT be covered or have its pointer events blocked by any StatusTransition animation overlay.

---

### Requirement 2: Summon results photograph development

**User Story:** As a user who has just searched the NPI registry, I want the result cards to reveal like darkroom photographs developing, so that the metaphor of summoning reinforces that these listings may or may not turn out to be real.

#### Acceptance Criteria

1. WHEN NPI search results arrive and ResultCards are mounted, THE ResultCard SHALL animate from a sepia, low-contrast initial state (CSS filter: `sepia(0.9) contrast(0.7) brightness(0.85)`) to full unfiltered colour over approximately 500 ms.
2. THE ResultCard development animation SHALL be staggered by an index-based delay, with index capped at 8 so that cards beyond position 8 share the same maximum delay as card at index 8.
3. THE ResultCard development animation SHALL use opacity and CSS filter transitions only; it SHALL NOT use translate or other layout-affecting transforms during the reveal.
4. WHILE ReducedMotion is active, THE ResultCard SHALL appear instantly at full colour with no filter animation applied.
5. THE ResultCard text content SHALL meet WCAG AA contrast ratio (4.5:1 for body text) once the development animation has finished, which SHALL be no later than 1.2 s after the results arrive (600 ms reveal plus at most 560 ms stagger).
6. WHEN a development animation is in progress, THE add-to-hunt Button on the ResultCard SHALL remain fully interactive and visually legible.

---

### Requirement 3: HauntedHouse scorecard window effects

**User Story:** As a user viewing the scorecard, I want the haunted-house windows to flicker on one by one and show drifting ghost silhouettes in dark windows, so that the scorecard communicates dread and urgency rather than a plain bar chart.

#### Acceptance Criteria

1. WHEN the HauntedHouse component mounts, THE HauntedHouse SHALL reveal each window using a staggered flicker-on effect driven by the deterministic `windowFlickerDelays(n)` domain function, rather than a simultaneous fade.
2. THE `windowFlickerDelays` domain function SHALL accept a count `n` and return a non-decreasing `readonly number[]` of length `n` where every value is bounded in the closed interval `[0, 2000]` ms, and the largest delay plus the 600 ms flicker SHALL be below 2.5 s.
3. THE `windowFlickerDelays` domain function SHALL be deterministic: calling it with the same `n` SHALL always return the same array.
4. WHILE ReducedMotion is active, THE HauntedHouse SHALL render all windows at full opacity immediately, with no flicker stagger applied.
5. WHEN a window is in the dark (non-Alive) state, THE HauntedHouse SHALL render a ghost silhouette element, clipped to the window pane, that drifts slowly past in a looping horizontal translate (a small element, under 20 × 30 px), with an animation duration between 8 s and 12 s, opacity fixed at 0.18, with `pointer-events: none`. Lit windows SHALL flicker on with a single soft dip and never more than one luminance change per 600 ms.
6. WHILE ReducedMotion is active, THE ghost silhouette elements SHALL be rendered statically (no looping drift animation) and SHALL remain visible at their resting position.
7. THE ghost silhouette elements SHALL be `aria-hidden="true"` and SHALL NOT carry any information not already present in the adjacent text summary of the scorecard.
8. THE HauntedHouse SVG element SHALL retain its existing `role="img"` and `aria-label` description regardless of which window effects are active.

---

### Requirement 4: Letters wax-seal stamp

**User Story:** As a user who has just copied a letter, I want a wax-seal SVG to stamp onto the letter preview, so that the moment of commitment feels ceremonial and confirms the action succeeded.

#### Acceptance Criteria

1. WHEN the copy-letter action succeeds, THE LetterPreview SHALL animate a WaxSeal SVG onto the letter surface using a scale sequence from 0 to 1.05 to 1.0 combined with an opacity sequence from 0 to 1, completing in approximately 400 ms.
2. WHEN the WaxSeal animation completes, THE WaxSeal SHALL remain visible for 2 s and then disappear.
3. THE WaxSeal element SHALL be `aria-hidden="true"` because the copied confirmation state is communicated through the existing button label change ("Copied").
4. WHILE ReducedMotion is active, THE WaxSeal animation SHALL be skipped and the WaxSeal SHALL NOT appear; the copied state on the button SHALL still update normally.
5. THE WaxSeal element SHALL be positioned so that it does not obscure the letter text body or any interactive controls in the LetterPreview.
6. THE `sealAnimationPhases(copySucceeded: boolean)` domain function SHALL return `{ show: false, duration: 0 }` when `copySucceeded` is `false`, and `{ show: true, duration: 400 }` when `copySucceeded` is `true`.

---

### Requirement 5: Ambient effects

**User Story:** As a user navigating the app, I want subtle ambient effects (a fog band and a candlelight pointer highlight) to reinforce the haunted study atmosphere, so that the aesthetic remains immersive without distracting from the task at hand.

#### Acceptance Criteria

1. THE FogBand SHALL be a CSS gradient element fixed at the bottom of the viewport with `pointer-events: none`, an opacity between 0.10 and 0.20, rendered below all interactive content in the z-order.
2. THE FogBand SHALL animate in a slow horizontal or vertical drift cycle; the animation SHALL NOT flash at any rate.
3. WHILE ReducedMotion is active, THE FogBand animation SHALL be stopped; the FogBand gradient MAY remain visible as a static element.
4. THE FogBand SHALL NOT cover or visually obscure any interactive element (button, link, input) at any viewport width from 360 px to desktop.
5. WHEN the pointer moves on the landing/home page and the device supports hover (`@media (hover: hover)`), THE CandlelightHighlight SHALL update its radial-gradient centre to follow the pointer at an opacity between 0.20 and 0.30.
6. WHILE ReducedMotion is active, THE CandlelightHighlight SHALL be suppressed entirely and SHALL NOT track pointer position.
7. WHERE the device does not support hover (`@media (hover: none)`), THE CandlelightHighlight SHALL be suppressed entirely.
8. THE CandlelightHighlight SHALL be driven by `mousemove` events only; it SHALL NOT use scroll events or large-element CSS transforms.
9. THE CandlelightHighlight SHALL be `aria-hidden="true"` and convey no information not available through other means.
10. THE CandlelightHighlight SHALL be scoped to the landing/home page component; it SHALL NOT activate on Hunt, Scorecard, or Letters pages.

---

### Requirement 6: Optional sound layer

**User Story:** As a user who wants richer feedback, I want to optionally enable subtle synthesised sounds for Alive and Ghost verdicts, so that I can confirm call outcomes through an additional channel without being forced to hear anything.

#### Acceptance Criteria

1. THE App SHALL expose a `soundEnabled` boolean in a small feature-owned Zustand store (`src/features/haunting/prefs.ts`), persisted with the `persist` middleware under its own key, defaulting to `false`.
2. THE App SHALL provide a sound toggle control (`<SoundToggle/>`, a native button with `aria-pressed`) in the application header that updates `soundEnabled`.
3. WHEN `soundEnabled` is `true` and a provider's status transitions to `alive`, THE App SHALL synthesise a soft chime using the Web Audio API (oscillator-based, no audio files).
4. WHEN `soundEnabled` is `true` and a provider's status transitions to `ghost`, THE App SHALL synthesise a soft whisper-texture using the Web Audio API (noise-based, no audio files).
5. IF the Web Audio API is unavailable in the current browser context, THEN THE App SHALL suppress all audio synthesis silently and SHALL NOT throw an unhandled error.
6. THE sound toggle control SHALL be independently operable from ReducedMotion; enabling sound and enabling reduced motion are orthogonal user choices.
7. THE sound toggle control SHALL have a constant accessible name ("Sound effects") with its current state exposed through `aria-pressed`, and SHALL also show the state as visible text ("on" / "off"), never by icon or colour alone.
8. THE synthesised sounds SHALL NOT auto-play on page load; synthesis SHALL only be triggered by an explicit user action: logging a call outcome while `soundEnabled` is `true`, or turning sound on (one short preview chime). Undoing or deleting a call SHALL NOT play a sound.
9. WHEN `soundEnabled` is `true` and a status transitions to `phantom` or `imposter`, THE App MAY play a soft cue of its own; every cue SHALL peak at a gain of 0.15 or less and last 2 s or less.

---

### Requirement 7: Pure domain helpers

**User Story:** As a developer, I want deterministic, side-effect-free domain functions for animation logic, so that every animation decision is independently testable without a browser environment.

#### Acceptance Criteria

1. THE `transitionFor(previousStatus: Status, newStatus: Status) -> TransitionKind` function SHALL return a TransitionKind value for every possible combination of previousStatus and newStatus, with no undefined or thrown-error outcomes.
2. THE `transitionFor` function SHALL return `none` when previousStatus and newStatus are the same value.
3. THE `transitionFor` function SHALL be deterministic: the same pair of inputs SHALL always produce the same TransitionKind output.
4. THE `windowFlickerDelays(n: number) -> readonly number[]` function SHALL return an array of length exactly `n` for every non-negative integer input `n` up to 10,000, and SHALL never throw or hang on any numeric input.
5. THE `windowFlickerDelays` function SHALL return an empty array when `n` is 0.
6. THE `reducedMotionGate<T>(reduced: boolean, animated: T, instant: T) -> T` function SHALL return `instant` when `reduced` is `true`.
7. THE `reducedMotionGate` function SHALL return `animated` when `reduced` is `false`.
8. THE `sealAnimationPhases(copySucceeded: boolean) -> SealAnimationPhases` function SHALL return `{ show: false, duration: 0 }` when `copySucceeded` is `false`.
9. THE `sealAnimationPhases` function SHALL return a `SealAnimationPhases` object with `show: true` and `duration` greater than 0 when `copySucceeded` is `true`.
10. THE domain functions `transitionFor`, `windowFlickerDelays`, `reducedMotionGate`, and `sealAnimationPhases` SHALL have zero imports from React, Zustand, or any browser API.
11. WHEN any domain function in this feature is exported, THE corresponding test file SHALL include at least one fast-check property-based test verifying the function's invariants.

---

### Requirement 8: Motion safety and accessibility

**User Story:** As a user with photosensitivity or vestibular disorders, I want all animations to respect my OS motion preferences and never cause harm, so that I can use the app safely.

#### Acceptance Criteria

1. WHEN `prefers-reduced-motion: reduce` is set at the OS level, THE App SHALL disable all Framer Motion animations in this feature by reading `useReducedMotion()` and substituting `duration: 0` or static initial state.
2. THE App SHALL use the existing `@media (prefers-reduced-motion: reduce)` CSS rule in `index.css` to suppress CSS keyframe animations (FogBand drift, candlelight) independently of the React layer.
3. THE App SHALL ensure no animated element in this feature flashes at a frequency greater than 3 times per second (WCAG 2.3.1 Three Flashes or Below Threshold).
4. ALL animated overlays (mist veil, echo, glow, fog band, candlelight highlight, wax seal) SHALL be positioned with `pointer-events: none` and SHALL NOT intercept clicks, taps, or keyboard focus from underlying interactive elements.
5. ALL decorative animated SVG elements SHALL carry `aria-hidden="true"`.
6. ALL status-change animations SHALL be accompanied by an `aria-live="polite"` region update that announces the new status and its meaning in plain language.
7. THE App SHALL use scale and opacity transforms only for animations on elements larger than 100 × 100 px; rotation and large translate transforms SHALL NOT be used on such elements. Non-transform effects (a clip-path wipe, `outline-offset`, `background-position`) are allowed when they move no layout.
8. THE WCAG AA contrast requirement (4.5:1 for body text, 3:1 for large text) SHALL be met at every animation frame, including mid-transition states.
