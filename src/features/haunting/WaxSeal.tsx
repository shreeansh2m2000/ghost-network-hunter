import { motion } from "framer-motion";
import { SEAL_MS } from "../../domain/haunting/moments";

/** A crimson wax seal pressed onto the letter when it is copied. Purely decorative: the button says "Copied". */
export function WaxSeal({ className = "" }: { className?: string }) {
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 100 100"
      className={`pointer-events-none ${className}`}
      initial={{ scale: 0, opacity: 0, rotate: -12 }}
      animate={{ scale: [0, 1.05, 1], opacity: [0, 1, 1], rotate: -8 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      transition={{ duration: SEAL_MS / 1000, ease: "easeOut", times: [0, 0.7, 1] }}
    >
      <defs>
        <radialGradient id="wax" cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#c8475a" />
          <stop offset="55%" stopColor="#9b2335" />
          <stop offset="100%" stopColor="#5e1220" />
        </radialGradient>
      </defs>
      {/* the poured blob, with an irregular rim */}
      <path
        d="M50 4c7 0 9 4 15 5s11-1 14 4 1 9 5 13 9 6 8 12-5 8-4 13 5 10 1 15-9 3-12 8-3 11-9 12-10-3-16-2-10 6-16 3-4-8-9-11-12-1-14-7 3-9 1-14-8-8-6-14 7-6 8-12-3-11 2-14 10 1 14-3 6-8 12-9 7 1 11-2Z"
        fill="url(#wax)"
      />
      {/* drips */}
      <path d="M70 88c2 5 1 9-2 9s-3-4-2-8Z M24 82c-1 5-4 7-6 6s-1-5 2-8Z" fill="#7a1828" />
      {/* pressed rings */}
      <circle cx="50" cy="50" r="30" fill="none" stroke="#5e1220" strokeWidth="2.5" opacity="0.7" />
      <circle cx="50" cy="50" r="25" fill="none" stroke="#d9707f" strokeWidth="1" opacity="0.55" />
      {/* the ghost emblem, embossed */}
      <g transform="translate(36 34) scale(1.15)" stroke="#5e1220" strokeWidth="2" fill="#b33a4c" strokeLinejoin="round">
        <path d="M5 22V11a7 7 0 0 1 14 0v11l-2.3-1.6-2.3 1.6-2.4-1.6-2.4 1.6-2.3-1.6Z" />
        <circle cx="9.5" cy="11.5" r="1.1" fill="#5e1220" stroke="none" />
        <circle cx="14.5" cy="11.5" r="1.1" fill="#5e1220" stroke="none" />
      </g>
      {/* highlight sheen */}
      <path d="M28 26c6-7 15-10 24-9" stroke="#f2b3bc" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.45" />
    </motion.svg>
  );
}
