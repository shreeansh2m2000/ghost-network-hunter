# Design: Haunted Shell UI

## Layout
- **Header:** the wordmark "Ghost Network Hunter" in Playfair Display, with the tagline "Find out which listings are real."
- **Nav:** tab-like links with counts. On mobile, a sticky bottom bar.
- **Main:** sheets of parchment (`bg-exposure`) on the `night` background, under a radial candle vignette (a CSS `radial-gradient` on a fixed pseudo-element) and a static SVG grain.
- **Footer:** the disclaimer, a privacy note, and data controls (export, import, delete).

## Router
`src/lib/router.ts` is a tiny hash router (`useHashRoute`) with routes `#/`, `#/summon`, `#/hunt`, `#/scorecard`, `#/letters`.

## Costume implementation
- `StatusCostume` wraps a card and applies a class per status:
  - `.costume-ghost`: `opacity: .6`, plus a `::after` double-exposure copy with `transform: translate(6px,-4px)` and `opacity .25` (or a `filter: grayscale(.6)` blend).
  - `.costume-phantom`: a `::before` mist band (`backdrop-filter: blur(2px)` with a translucent gradient).
  - `.costume-imposter`: a crimson dashed outline plus a mask icon in the corner.
  - `.costume-alive`: a warm shadow glow (`box-shadow` with the candle colour at low alpha).
- Framer Motion `layout` and `AnimatePresence` handle status changes, gated by `useReducedMotion`.
- `HauntedHouse` is an SVG facade with a grid of windows computed from the tally. Lit windows use a candle-colour fill.

## Correctness properties
- The window count equals alive + ghost + phantom + imposter. Lit windows equal alive. (This is a unit and property test on the `windowsFor(tally)` pure helper.)
