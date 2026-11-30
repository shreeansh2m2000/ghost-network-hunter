import { useReducedMotion } from "framer-motion";

/**
 * A slow band of fog along the bottom of the viewport. Decorative, never interactive, and painted
 * beneath the page content (z-index 0 under the z-10 header/main), so it can never cover a control.
 */
export function AmbientFog() {
  const reduce = useReducedMotion();
  return <div aria-hidden className={`ambient-fog no-print ${reduce ? "is-still" : ""}`} />;
}
