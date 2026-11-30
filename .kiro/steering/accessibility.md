---
inclusion: fileMatch
fileMatchPattern: "src/**/*.tsx"
---

# Ghost Network Hunter — Accessibility (WCAG 2.2 AA)

## Colour and contrast
- All text/background pairs must meet 4.5:1 (body) or 3:1 (large text ≥ 18px / 14px bold).
- Status badges: verify each colour token pairing in `design-system.md` before shipping.
- Never convey status by colour alone — always pair with the icon and a text label.
- Ghost dashed-border badge: dashed border is decorative; the text label carries the meaning.

## Keyboard navigation
- Every interactive element is reachable by Tab in DOM order.
- Focus order matches visual reading order; do not use `tabindex > 0`.
- All custom components (status picker, scorecard meter, letter selector) are operable with Enter / Space and arrow keys where the ARIA pattern requires it.
- Modals and dialogs trap focus while open and return focus to the trigger on close.
- "Skip to main content" link is the first focusable element in `App.tsx`.

## Focus styles
- Never remove `:focus-visible` outlines. Use `ring-2 ring-spirit ring-offset-2` from the design token.
- Apply focus styles consistently to buttons, links, inputs, and custom controls.

## Screen reader labels for spooky visuals
- All decorative SVGs and emoji icons get `aria-hidden="true"`.
- Functional icons (copy, download, phone) get `aria-label` on the button, or a visually-hidden `<span>` sibling — not `title` on the SVG.
- Status badges: `<span aria-label="Ghost — no reply after 3 attempts">👻 Ghost</span>`.
- Scorecard meter: use `role="meter"` with `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, and `aria-label="Ghost rate: 7 of 9 listings"`.
- Haunted-house illustration (scorecard): `aria-hidden="true"`, described in adjacent visible text.
- Animate-on-load SVG paths: `aria-hidden="true"` throughout; never the only carrier of meaning.

## Motion and animation
- Wrap every Framer Motion animation in `useReducedMotion()`; set `duration: 0` and skip transforms when true.
- No auto-playing animations that flash more than 3 times per second (WCAG 2.3.1 — seizure threshold).
- No parallax or vestibular-triggering transforms. Scale and opacity only; avoid `rotate` and `translate` on large elements.

## Forms and inputs
- Every `<input>` and `<select>` has an associated `<label>` (not just placeholder text).
- Error messages are associated via `aria-describedby`; the input gets `aria-invalid="true"` on error.
- Required fields are marked with `aria-required="true"` and a visible indicator (not colour alone).
- Search results list: use `role="status"` or `aria-live="polite"` to announce result count after NPPES fetch.

## Semantic HTML
- Use `<main>`, `<nav>`, `<section>` with `aria-labelledby`, and `<article>` for provider cards.
- Hunt list: `<ul>` / `<li>` per provider. Status picker: `<fieldset>` + `<legend>` + radio buttons.
- Letter preview area: `<article aria-label="Letter preview">` with a visually-present heading.
- Avoid `<div>` and `<span>` as interactive elements; use the correct semantic element and add ARIA only when no native element fits.

## Touch and pointer
- Minimum tap target: 44 × 44 px (WCAG 2.5.8).
- Spacing between adjacent targets: ≥ 8 px.
