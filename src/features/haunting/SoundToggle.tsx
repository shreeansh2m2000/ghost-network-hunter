import { Volume2, VolumeX } from "lucide-react";
import { useHauntingPrefs } from "./prefs";
import { playVerdict } from "./sound";

/** Header toggle for the optional verdict sounds. Off by default; turning it on plays a short preview chime. */
export function SoundToggle({ className = "" }: { className?: string }) {
  const on = useHauntingPrefs((s) => s.soundEnabled);
  const set = useHauntingPrefs((s) => s.setSoundEnabled);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        set(!on);
        if (!on) playVerdict("alive", { force: true });
      }}
      className={`no-print inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-sm border px-3 text-sm font-medium transition-colors duration-100 ${
        on ? "border-candle/70 text-candle" : "border-smoke/40 text-smoke hover:border-parchment hover:text-parchment"
      } ${className}`}
    >
      {on ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
      <span>Sound</span>
      <span aria-hidden className="text-xs opacity-90">
        {on ? "on" : "off"}
      </span>
      <span className="sr-only">effects</span>
    </button>
  );
}
