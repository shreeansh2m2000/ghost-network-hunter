import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { windowsFor, type Tally } from "../../domain/scorecard";
import { WINDOW_FLICKER_MS, windowFlickerDelays } from "../../domain/haunting/moments";

/** Haunted-house facade: one window per resolved listing. Lit = Alive. Dark windows show who lurks inside. */
export function HauntedHouse({ tally, label }: { tally: Tally; label: string }) {
  const reduce = useReducedMotion();
  const windows = windowsFor(tally);
  const delays = windowFlickerDelays(windows.length);
  const n = Math.max(windows.length, 1);
  const cols = Math.min(6, Math.max(2, Math.ceil(Math.sqrt(n * 1.4))));
  const rows = Math.ceil(n / cols);
  const W = 360;
  const bodyTop = 150;
  const cell = 44;
  const gap = 14;
  const gridW = cols * cell + (cols - 1) * gap;
  const bodyH = rows * (cell + gap) + 110;
  const H = bodyTop + bodyH + 20;
  const x0 = (W - gridW) / 2;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="mx-auto w-full max-w-md">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#ffe2a8" />
          <stop offset="60%" stopColor="var(--color-candle)" />
          <stop offset="100%" stopColor="#b9792c" />
        </radialGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {/* moon */}
      <circle cx="300" cy="46" r="24" fill="#e8e0d0" opacity="0.9" />
      <circle cx="310" cy="40" r="22" fill="var(--color-night)" />

      {/* roof + chimney */}
      <rect x={W / 2 + 70} y="58" width="22" height="60" fill="#221c18" />
      <path d={`M${x0 - 34} ${bodyTop} L${W / 2} 40 L${W - x0 + 34} ${bodyTop} Z`} fill="#1d1815" stroke="#3d3530" strokeWidth="2" />
      <circle cx={W / 2} cy="104" r="15" fill={tally.alive > 0 ? "url(#glow)" : "#2a2420"} stroke="#3d3530" strokeWidth="2" />
      <path d={`M${W / 2} 89 V119 M${W / 2 - 15} 104 H${W / 2 + 15}`} stroke="#3d3530" strokeWidth="2" />

      {/* body */}
      <rect x={x0 - 26} y={bodyTop} width={gridW + 52} height={bodyH} fill="#1f1a17" stroke="#3d3530" strokeWidth="2" />
      {/* clapboard lines */}
      {Array.from({ length: Math.floor(bodyH / 16) }, (_, i) => (
        <line key={i} x1={x0 - 26} x2={x0 + gridW + 26} y1={bodyTop + 16 * (i + 1)} y2={bodyTop + 16 * (i + 1)} stroke="#2a2420" strokeWidth="1" />
      ))}

      {windows.map((w, i) => {
        const cx = x0 + (i % cols) * (cell + gap);
        const cy = bodyTop + 22 + Math.floor(i / cols) * (cell + gap);
        return (
          <motion.g
            key={i}
            initial={reduce ? false : { opacity: 0 }}
            // Lit windows catch light like a candle: up, one soft dip, then steady. Dark ones simply fade in.
            animate={{ opacity: w.lit && !reduce ? [0, 0.8, 0.5, 1] : 1 }}
            transition={{
              duration: reduce ? 0 : WINDOW_FLICKER_MS / 1000,
              delay: reduce ? 0 : (delays[i] ?? 0) / 1000,
              times: w.lit && !reduce ? [0, 0.35, 0.6, 1] : undefined,
              ease: "easeOut",
            }}
          >
            {w.lit && <rect x={cx - 6} y={cy - 6} width={cell + 12} height={cell + 12} fill="var(--color-candle)" opacity="0.35" filter="url(#soft)" />}
            <rect x={cx} y={cy} width={cell} height={cell} fill={w.lit ? "url(#glow)" : "#0d0b0a"} stroke="#4a403a" strokeWidth="2" />
            <path d={`M${cx + cell / 2} ${cy} V${cy + cell} M${cx} ${cy + cell / 2} H${cx + cell}`} stroke="#4a403a" strokeWidth="2" />
            {!w.lit && <Lurker kind={w.status} x={cx + cell / 2} y={cy + cell / 2} />}
            {!w.lit && <Spirit id={`win-${i}`} x={cx} y={cy} size={cell} seed={i} still={!!reduce} />}
          </motion.g>
        );
      })}

      {/* door */}
      <path
        d={`M${W / 2 - 20} ${bodyTop + bodyH} V${bodyTop + bodyH - 56} a20 20 0 0 1 40 0 V${bodyTop + bodyH} Z`}
        fill="#120f0d"
        stroke="#4a403a"
        strokeWidth="2"
      />
      <circle cx={W / 2 + 11} cy={bodyTop + bodyH - 26} r="2.4" fill="var(--color-candle)" />
      {/* ground */}
      <path d={`M0 ${bodyTop + bodyH} Q ${W / 2} ${bodyTop + bodyH - 6} ${W} ${bodyTop + bodyH} V${H} H0 Z`} fill="#0f0c0b" />
    </svg>
  );
}

function Lurker({ kind, x, y }: { kind: string; x: number; y: number }) {
  if (kind === "ghost")
    return <path d={`M${x - 7} ${y + 9} V${y - 1} a7 7 0 0 1 14 0 V${y + 9} l-3.5 -2.5 -3.5 2.5 -3.5 -2.5 Z`} fill="#e8e0d0" opacity="0.55" />;
  if (kind === "imposter")
    return <path d={`M${x - 9} ${y - 3} c6 -3 12 -3 18 0 c0 7 -3 10 -6 10 c-2 0 -2 -2 -3 -2 s-1 2 -3 2 c-3 0 -6 -3 -6 -10Z`} fill="var(--color-crimson)" opacity="0.85" />;
  return <ellipse cx={x} cy={y + 2} rx="12" ry="5" fill="#b9b2a6" opacity="0.35" />;
}

/** A faint silhouette drifting slowly past behind a dark window pane. Decorative; clipped to the pane. */
function Spirit({ id, x, y, size, seed, still }: { id: string; x: number; y: number; size: number; seed: number; still: boolean }) {
  const drift = 9 + (seed % 3) * 1.5; // 9–12 s per pass: slow, never a flash
  const style = { "--drift": `${drift}s`, "--drift-delay": `${-((seed * 3.7) % drift)}s` } as CSSProperties;
  const cx = x + size / 2;
  const top = y + size * 0.22;
  return (
    <g clipPath={`url(#${id})`} pointerEvents="none">
      <clipPath id={id}>
        <rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} />
      </clipPath>
      <g className={still ? undefined : "window-spirit"} style={still ? undefined : style} opacity="0.18">
        <path
          transform={still ? `translate(${size * 0.2} 0)` : undefined}
          d={`M${cx - 8} ${top + 26} V${top + 9} a8 8 0 0 1 16 0 V${top + 26} l-4 -3 -4 3 -4 -3 Z`}
          fill="#e8e0d0"
        />
      </g>
    </g>
  );
}
