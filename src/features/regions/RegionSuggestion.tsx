import { useMemo } from "react";
import { getRegion } from "../../domain/regions";
import { suggestRegionForTimeZone } from "../../domain/regions/timezone";
import { useStore } from "../../lib/store";
import { useRegionStore } from "./region-store";
import { switchRegion, useRegionId } from "./region";

const browserTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
};

const PHRASE: Record<string, string> = {
  IN: "Looks like you're in India. Switch to India mode?",
  CA: "Looks like you're in Canada. Switch to Canada mode?",
  SG: "Looks like you're in Singapore. Switch to Singapore mode?",
  OTHER: "Looks like you're outside the US. Switch to another country?",
};

/**
 * A gentle, dismissible first-visit suggestion based on the browser's time zone. It never switches by itself, and
 * the time zone is read on this device only; nothing is sent anywhere.
 */
export function RegionSuggestion() {
  const dismissed = useRegionStore((s) => s.suggestionDismissed);
  const dismiss = useRegionStore((s) => s.dismissSuggestion);
  const region = useRegionId();
  const hasHunt = useStore((s) => s.order.length > 0);
  const suggestion = useMemo(() => suggestRegionForTimeZone(browserTimeZone()), []);

  if (dismissed || !suggestion || region !== "US" || hasHunt) return null;
  const target = getRegion(suggestion);

  return (
    <aside aria-label="Region suggestion" className="no-print relative z-10 border-b border-white/10 bg-candle/10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-sm text-parchment">
        <p>
          <span aria-hidden="true">{target.flag} </span>
          {PHRASE[suggestion]}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-10 rounded-sm bg-candle px-3 font-medium text-night"
            onClick={() => {
              dismiss();
              switchRegion(suggestion);
            }}
          >
            Switch to {suggestion === "OTHER" ? "another country" : target.label}
          </button>
          <button type="button" className="min-h-10 px-2 text-smoke underline underline-offset-4 hover:text-parchment" onClick={dismiss}>
            No thanks, stay in the US
          </button>
        </div>
      </div>
    </aside>
  );
}
