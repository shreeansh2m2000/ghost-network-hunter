import { motion, useReducedMotion } from "framer-motion";
import { CandleIcon } from "../../components/ui/icons";
import { Button } from "../../components/ui/Button";

/** The "spirit reading" loading state: three candles over the image while the AI reads it. Accessible and motion-aware. */
export function SpiritReading({ label, preview, onCancel }: { label: string; preview?: string; onCancel?: () => void }) {
  const reduce = useReducedMotion();
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="grid justify-items-center gap-4 py-4 text-center">
      <div className="relative w-full max-w-xs">
        {preview && (
          <img
            src={preview}
            alt=""
            className="mx-auto max-h-40 w-auto rounded-sm border border-iron/30 opacity-60 grayscale sepia-[0.35]"
          />
        )}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-sm"
          style={{ background: "radial-gradient(ellipse at 50% 85%, rgb(233 184 114 / 0.45), transparent 65%)" }}
          initial={false}
          animate={reduce ? { opacity: 0.7 } : { opacity: [0.45, 0.85, 0.45] }}
          transition={reduce ? { duration: 0 } : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <div className="flex items-end gap-3 text-iron" aria-hidden>
        <CandleIcon className="size-7" />
        <CandleIcon className="size-9" />
        <CandleIcon className="size-7" />
      </div>
      <div>
        <p className="font-display text-xl italic text-ink">Reading the spirits…</p>
        <p className="mt-1 max-w-prose text-sm text-iron">{label}</p>
      </div>
      {onCancel && (
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </div>
  );
}
