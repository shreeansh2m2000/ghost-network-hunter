import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * A soft candlelight pool that follows the mouse across the landing page. Only on devices that can hover
 * with a fine pointer, never under reduced motion. Updates a CSS custom property; React never re-renders.
 * Render it as the first child of a `relative` container: it paints behind that container's content.
 */
export function CandlelightHighlight() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const active = canHover && !reduce;

  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!active || !el || !host) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      el.style.setProperty("--cx", `${x}px`);
      el.style.setProperty("--cy", `${y}px`);
      el.style.opacity = "1";
    };
    const onMove = (e: MouseEvent) => {
      const r = host.getBoundingClientRect();
      x = e.clientX - r.left;
      y = e.clientY - r.top;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onLeave = () => {
      el.style.opacity = "0";
    };
    host.addEventListener("mousemove", onMove);
    host.addEventListener("mouseleave", onLeave);
    return () => {
      host.removeEventListener("mousemove", onMove);
      host.removeEventListener("mouseleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [active]);

  if (!active) return null;
  return <div ref={ref} aria-hidden className="candlelight" />;
}
