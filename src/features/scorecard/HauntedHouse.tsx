import { motion, useReducedMotion } from "framer-motion";
import { windowsFor, type Tally } from "../../domain/scorecard";

/** Haunted-house facade: one window per resolved listing. Lit = Alive. Dark windows show who lurks inside. */
export function HauntedHouse({ tally, label }: { tally: Tally; label: string }) {
  const reduce = useReducedMotion();
  const windows = windowsFor(tally);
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
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: reduce ? 0 : i * 0.06 }}
          >
            {w.lit && <rect x={cx - 6} y={cy - 6} width={cell + 12} height={cell + 12} fill="var(--color-candle)" opacity="0.35" filter="url(#soft)" />}
            <rect x={cx} y={cy} width={cell} height={cell} fill={w.lit ? "url(#glow)" : "#0d0b0a"} stroke="#4a403a" strokeWidth="2" />
            <path d={`M${cx + cell / 2} ${cy} V${cy + cell} M${cx} ${cy + cell / 2} H${cx + cell}`} stroke="#4a403a" strokeWidth="2" />
            {!w.lit && <Lurker kind={w.status} x={cx + cell / 2} y={cy + cell / 2} />}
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
