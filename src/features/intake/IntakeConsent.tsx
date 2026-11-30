import { useId, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useIntakeStore } from "./intake-store";

export const CONSENT_TEXT = "This image is sent to an external AI vision service to read it. It isn't stored.";

/** The opt-in step. Nothing is sent until the user ticks the box and continues. */
export function IntakeConsent({ demo, onCancel }: { demo: boolean; onCancel?: () => void }) {
  const setConsented = useIntakeStore((s) => s.setConsented);
  const [agreed, setAgreed] = useState(false);
  const id = useId();
  return (
    <div className="grid gap-4" aria-labelledby={`${id}-title`} role="group">
      <h3 id={`${id}-title`} className="flex items-center gap-2 text-lg text-ink">
        <ShieldCheck className="size-5 text-iron" aria-hidden /> Before you share an image
      </h3>
      <p className="max-w-prose border-l-2 border-iron/40 pl-3 text-ink">
        <strong>{CONSENT_TEXT}</strong>
      </p>
      <ul className="max-w-prose list-disc space-y-1 pl-5 text-sm text-iron">
        <li>Crop out or cover anything you don't want read. The app never asks the AI for your name, member ID or date of birth.</li>
        <li>You check every detail before anything is saved, and everything you save stays on this device.</li>
        {demo && <li>Demo mode is on, so the fictional sample image stays on your device and nothing is sent.</li>}
      </ul>
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink">
        <input type="checkbox" className="size-5 accent-ink" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        I understand, and I agree to send my image to an external AI vision service.
      </label>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!agreed} onClick={() => setConsented(true)}>
          Continue
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Not now, I'll type it
          </Button>
        )}
      </div>
    </div>
  );
}
