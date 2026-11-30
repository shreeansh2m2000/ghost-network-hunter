/** Link to a provider's card on the Hunt page. The router ignores the query, so this opens #/hunt. */
export const huntCardHref = (npi: string) => `#/hunt?card=${encodeURIComponent(npi)}`;

/**
 * After following a hunt-card link, waits for the card to render (the page transition takes a moment),
 * then scrolls it into view and moves focus to it. Hunt cards are labelled by an element with id `hunt-<npi>`.
 */
export function focusHuntCard(npi: string, opts: { reduceMotion?: boolean; timeoutMs?: number } = {}) {
  const deadline = Date.now() + (opts.timeoutMs ?? 2500);
  // Let the route change (and its own focus handling) run first.
  let seenOnce = false;
  const tick = () => {
    const label = document.getElementById(`hunt-${npi}`);
    const card = (label?.closest("li") as HTMLElement | null) ?? label;
    if (card && seenOnce) {
      if (!card.hasAttribute("tabindex")) card.setAttribute("tabindex", "-1");
      card.scrollIntoView({ block: "center", behavior: opts.reduceMotion ? "auto" : "smooth" });
      card.focus({ preventScroll: true });
      return;
    }
    if (card) seenOnce = true;
    if (Date.now() < deadline) window.setTimeout(tick, 60);
  };
  window.setTimeout(tick, 60);
}
