import type { TransitionKind } from "../../domain/haunting/moments";
import { CandleIcon, MaskIcon } from "../../components/ui/icons";

/**
 * Decorative layers for a HuntCard's transformation. The card itself carries `data-moment={kind}`,
 * which index.css uses to animate the static costume into place; these layers add the echo, the
 * glow and the props. Every layer is aria-hidden and pointer-events: none.
 *
 * Layers sit at z-index -1 inside the card's isolated stacking context, so they paint above the
 * paper but beneath the text: contrast is never reduced mid-animation.
 */
export function CardMoment({ kind }: { kind: TransitionKind }) {
  switch (kind) {
    case "ghost":
      // "Gives up the ghost": a translucent copy of the card drifts out and fades.
      return <span aria-hidden className="moment-layer moment-echo" />;
    case "alive":
      return (
        <>
          <span aria-hidden className="moment-layer moment-glow" />
          <span aria-hidden className="moment-candle">
            <CandleIcon className="size-9 text-iron" />
          </span>
        </>
      );
    case "imposter":
      return (
        <span aria-hidden className="moment-mask">
          <MaskIcon className="size-6" />
        </span>
      );
    case "phantom":
      // The mist band itself rolls in via CSS (see `[data-moment="phantom"]` in index.css).
      return <span aria-hidden className="moment-layer moment-mist-shadow" />;
    case "none":
      return null;
  }
}
