import { useId } from "react";
import type { MarkerKind } from "../../domain/map/markers";

// Map markers in the costume language (design-system.md). Each has a light outline so it holds 3:1 against
// the night map. Decorative: the button around it carries the accessible name.
const C = {
  parchment: "#E8E0D0",
  exposure: "#F0EBE0",
  ink: "#1A1612",
  smoke: "#B9B2A6",
  silver: "#6E675F",
  mist: "#4F5561",
  crimson: "#9B2335",
  candle: "#E9B872",
  night: "#14110F",
};

const GHOST = "M6.5 21V11.5a5.5 5.5 0 0 1 11 0V21l-1.85-1.3L13.8 21 12 19.7 10.2 21l-1.85-1.3Z";

function Ghost() {
  return (
    <>
      {/* Double exposure: a faint copy, offset like a second plate on a spirit photograph */}
      <path d={GHOST} transform="translate(2.6 -1.8)" fill={C.exposure} opacity="0.32" />
      <path d={GHOST} fill={C.parchment} fillOpacity="0.9" stroke={C.ink} strokeWidth="1.1" strokeDasharray="2 1.4" strokeLinejoin="round" />
      <circle cx="10" cy="12" r="0.95" fill={C.ink} />
      <circle cx="14" cy="12" r="0.95" fill={C.ink} />
    </>
  );
}

const CLOUD = "M7.2 18.5a3.7 3.7 0 0 1-.4-7.4 5.4 5.4 0 0 1 10.3-1.3 4.4 4.4 0 0 1 .5 8.7Z";

function Phantom() {
  return (
    <>
      <path d={CLOUD} fill={C.mist} opacity="0.55" style={{ filter: "blur(1.6px)" }} transform="translate(0 1)" />
      <path d={CLOUD} fill={C.mist} stroke={C.smoke} strokeWidth="1" strokeLinejoin="round" />
      <path d="M5 21h9M10 23h8" stroke={C.smoke} strokeWidth="0.9" strokeLinecap="round" strokeDasharray="2.2 1.6" opacity="0.8" />
    </>
  );
}

function Imposter() {
  return (
    <>
      <path d="M3 9 1.2 7.6M21 9l1.8-1.4" stroke={C.parchment} strokeWidth="1" strokeLinecap="round" />
      <path
        d="M3 8.5c3-1.5 6-2 9-2s6 .5 9 2c0 5-2.5 9-6 9-1.7 0-2.3-1.5-3-1.5s-1.3 1.5-3 1.5c-3.5 0-6-4-6-9Z"
        fill={C.crimson}
        stroke={C.parchment}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <ellipse cx="8.4" cy="11" rx="1.7" ry="1.05" fill={C.night} />
      <ellipse cx="15.6" cy="11" rx="1.7" ry="1.05" fill={C.night} />
    </>
  );
}

function Alive({ glowId }: { glowId: string }) {
  return (
    <>
      <defs>
        <radialGradient id={glowId}>
          <stop offset="0" stopColor={C.candle} stopOpacity="0.85" />
          <stop offset="0.45" stopColor={C.candle} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.candle} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="8" r="9" fill={`url(#${glowId})`} />
      <path className="flame" d="M12 2.6c1.5 1.9 2.3 3.2 2.3 4.5a2.3 2.3 0 0 1-4.6 0c0-1.3.8-2.6 2.3-4.5Z" fill={C.candle} />
      <path d="M12 9.4v1.4" stroke={C.ink} strokeWidth="1" strokeLinecap="round" />
      <rect x="9.2" y="10.8" width="5.6" height="9.4" rx="0.9" fill={C.parchment} stroke={C.ink} strokeWidth="0.9" />
      <path d="M7 21.4h10" stroke={C.smoke} strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

function Keyhole() {
  return (
    <>
      <path d="M12 22.4s-6.8-6.4-6.8-11.6a6.8 6.8 0 0 1 13.6 0c0 5.2-6.8 11.6-6.8 11.6Z" fill={C.silver} stroke={C.smoke} strokeWidth="1.1" strokeLinejoin="round" />
      <circle cx="12" cy="9.4" r="1.9" fill={C.night} />
      <path d="M11.1 10.6 10.4 14.6h3.2l-.7-4Z" fill={C.night} />
    </>
  );
}

export function MarkerIcon({ kind, className = "size-9" }: { kind: MarkerKind; className?: string }) {
  const glowId = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" overflow="visible">
      {kind === "ghost" && <Ghost />}
      {kind === "phantom" && <Phantom />}
      {kind === "imposter" && <Imposter />}
      {kind === "alive" && <Alive glowId={glowId} />}
      {kind === "keyhole" && <Keyhole />}
    </svg>
  );
}
