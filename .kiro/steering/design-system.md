---
inclusion: fileMatch
fileMatchPattern: "src/**/*.tsx,src/**/*.css"
---

# Ghost Network Hunter — Design System

## Aesthetic direction
**Victorian séance-ledger meets spirit-photography.** Think foxed paper, cabinet-card portraiture, engraved letterhead, and the quiet eeriness of a 19th-century document that shouldn't exist. This is *not* generic Halloween purple-and-orange. The horror is bureaucratic: the ghost is in the spreadsheet, not under the bed.

Avoid these AI-default tells: warm cream + terracotta accent, acid-green on near-black, identical rounded cards with soft grey shadows, tracked ALL-CAPS eyebrows everywhere, middle-dot meta strings.

## Scene: the candlelit ledger room
The page is a dark study at night (`--color-night`). The content sits on **parchment ledger sheets** lit by a soft, warm candle vignette (radial gradient, no flicker animation over text). Ghost outcomes are drawn like **19th-century spirit photographs**: double exposure, a translucent offset copy of the card, and a light silver grain.

The costume must *carry information*:
- A **Ghost** card literally fades (opacity 0.55 with the double-exposure echo). You can see at a glance which listings are dead.
- A **Phantom** card is veiled in mist (a blurred overlay band) because it is real but unreachable.
- An **Imposter** card wears a mask outline in crimson, because it is not what it claimed to be.
- An **Alive** card is crisp, warm and fully lit.
- The **scorecard** is a haunted-house facade whose windows light up, one per Alive listing. The ghost rate also shows as a plain number and percentage.

Extra night tokens:
```css
@theme {
  --color-night:  #14110F; /* page background (dark study) */
  --color-candle: #E9B872; /* warm highlight; decorative only, never body text on parchment */
  --color-smoke:  #B9B2A6; /* body text on night background (8.9:1) */
  --color-ghostlight: #7FA3C7; /* focus ring + links on night (7.1:1) */
}
```
Body text on `night` uses `parchment` or `smoke`. Text on parchment sheets uses `ink` / `iron`.

## Palette tokens (Tailwind CSS v4 `@theme`)

```css
@theme {
  --color-parchment:   #E8E0D0; /* base background — aged paper, not warm cream */
  --color-ink:         #1A1612; /* primary text — true dark brown-black, not #111 */
  --color-iron:        #3D3530; /* secondary text, borders */
  --color-silver:      #6E675F; /* muted / placeholder (4.69:1 on exposure) */
  --color-spirit:      #4A5568; /* cool blue-grey — interactive / focus rings */
  --color-ectoplasm:   #2D6A4F; /* Alive — deep forest green, AA on parchment */
  --color-void:        #1A1612; /* Ghost — ink black badge */
  --color-mist:        #4F5561; /* Phantom — slate grey, parchment text 6.3:1 */
  --color-crimson:     #9B2335; /* Imposter — deep Victorian red, AA on parchment */
  --color-exposure:    #F0EBE0; /* card/surface — slightly lighter than parchment */
}
```

All foreground/background pairings must meet WCAG AA (4.5:1 for body, 3:1 for large text). Verify with the contrast checker before finalising.

## Typography
- **Display / headings:** `Playfair Display` (serif) — evokes engraved Victorian letterheads. Weights 400 and 700 only.
- **Body / UI:** `Inter` (sans-serif) — legible at small sizes for call-log data and letter text.
- Self-host both via `@font-face` or Fontsource; never load from Google Fonts CDN at runtime.
- Type scale: `text-xs` (12) / `text-sm` (14) / `text-base` (16) / `text-lg` (18) / `text-2xl` (24) / `text-4xl` (36).
- Line length: cap prose and letter text at `max-w-prose` (~65ch). Give Playfair Display slightly more `leading` (1.4–1.5).
- Sentence case throughout. No ALL-CAPS labels. No single-word colour accents in headlines.

## Motion rules (Framer Motion)
- Wrap every animated value in a `useReducedMotion()` check; substitute `duration: 0` or static state when true.
- One orchestrated entrance per page transition — a single `staggerChildren` fade on the main content area. No per-card slide-ups.
- Status badge reveal: short scale + opacity (`duration: 0.15`).
- Scorecard meter fill: `duration: 0.6`, `ease: "easeOut"`.
- Hover/focus transitions: `duration: 0.1` max. No transforms on hover.

## Status visualisation
| Status | Badge style | Colour token | Icon |
|--------|------------|--------------|------|
| Alive 🟢 | Filled pill | `ectoplasm` bg, `parchment` text | `CheckCircle` |
| Ghost 👻 | Outlined pill, dashed border | `void` border + text | `Ghost` (custom SVG) |
| Phantom 🌫️ | Filled pill | `mist` bg, `exposure` text | `Cloud` |
| Imposter 🎭 | Filled pill | `crimson` bg, `parchment` text | `Mask` (custom SVG) |
| Uncalled | Outlined pill | `silver` border + text | `Phone` |

## Iconography
Use Lucide React for utility icons (phone, copy, download, print, chevron). For Ghost and Imposter, use custom SVGs stored in `src/components/ui/icons/`. All icons need an `aria-label` or are `aria-hidden="true"` with a sibling text label.

## Cards and surfaces
- Provider cards in the hunt list: `bg-exposure`, `border border-iron/20`, `rounded-sm` (2px) — echoes the sharp corners of cabinet cards, not the SaaS rounded-xl default.
- Letter preview: render inside a `max-w-2xl` centered white (`#FFFFFF`) surface with a subtle inset box-shadow to simulate paper on the parchment background.
- Scorecard meter: a horizontal bar using a hand-drawn-style SVG path fill, not a plain `<progress>`. Fill colour shifts from `ectoplasm` → `mist` → `crimson` as ghost rate rises.

## Empty states
State what the user can do next — never decorative copy. Example: "No providers in your hunt yet. Search for a clinician to get started." Keep one illustrative element (a small engraving-style SVG) maximum per empty state.

## Copy voice in UI
Plain verbs, sentence case. "Add to hunt" not "Track Provider". "Copy letter" not "Export". "Your ghost rate" not "Directory Accuracy Score". Spooky labels are fine for features; clinical-action buttons stay literal so anxious users always know what will happen.
