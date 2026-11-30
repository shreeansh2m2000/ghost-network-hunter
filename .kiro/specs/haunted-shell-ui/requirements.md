# Requirements: Haunted Shell UI (the costume)

## Introduction
This spec covers the app frame, navigation, onboarding and the signature "costume" effects. Every spooky element must make the function clearer (Costume Contest rule) and stay calm and accessible.

## Requirement 1: App frame and navigation
1. The app SHALL have four sections reachable from a persistent nav: Summon, Hunt, Scorecard, Letters. The nav SHALL show live counts (for example "Hunt · 9").
2. Navigation SHALL use URL hash routes, so that the browser back button works and links can be deep-linked.
3. The current section SHALL be indicated with `aria-current="page"`.

## Requirement 2: Landing / onboarding
1. WHEN a first-time user lands THEN the system SHALL show a short intro: what a ghost network is (with the Senate Finance statistic and its source), three steps, and two buttons: "Start a hunt" and "Try the sample hunt".
2. The intro SHALL state that data stays on the device and that the app is not legal advice.

## Requirement 3: Costume effects
1. Each status SHALL have a distinct, information-bearing treatment (see the design-system steering):
   - Ghost: faded double exposure.
   - Phantom: mist veil.
   - Imposter: crimson mask outline.
   - Alive: crisp and warm.
   - Haunting: a flickering candle icon, shown statically when reduced motion is on.
   - Uncalled: a plain card.
2. WHEN a status changes THEN the card SHALL play a short transition (≤ 400 ms), or none IF `prefers-reduced-motion: reduce` is set.
3. The background SHALL be a dark study with a candle vignette and subtle film grain. Grain SHALL be static (no animated noise over text).
4. Nothing SHALL flash more than 3 times per second.

## Requirement 4: Accessibility and quality
1. Text contrast SHALL meet WCAG AA, and all interactive elements SHALL be keyboard reachable with visible focus.
2. Status SHALL never be conveyed by colour or effect alone; a text label is always present.
3. The layout SHALL work from 360 px wide to desktop.
4. The Lighthouse accessibility score SHALL be at least 95.
