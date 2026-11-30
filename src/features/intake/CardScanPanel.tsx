import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Check, RotateCcw } from "lucide-react";
import { US_STATES } from "../../domain/npi/params";
import type { ExtractedCard } from "../../domain/intake/schema";
import type { PlanType } from "../../domain/types";
import { useStore } from "../../lib/store";
import { Button } from "../../components/ui/Button";
import { PLAN_TYPE_LABEL } from "../hunt/PlanForm";
import { sampleCardUrl } from "../../fixtures/intake/demo-results";
import { downscaleToDataUrl, ImageReadError, sampleToDataUrl } from "./downscale";
import { ExtractError, readCard } from "./extract-client";
import { useIntakeStore } from "./intake-store";
import { IntakeConsent } from "./IntakeConsent";
import { ImagePicker } from "./ImagePicker";
import { SpiritReading } from "./SpiritReading";

const STATES = [...US_STATES].sort();

type Phase =
  | { kind: "pick" }
  | { kind: "reading"; preview: string }
  | { kind: "review"; card: ExtractedCard; preview: string }
  | { kind: "saved" }
  | { kind: "error"; message: string };

/** Scan an insurance card: consent, photo, spirit reading, then an editable review that fills in the plan. */
export function CardScanPanel({ onClose }: { onClose: () => void }) {
  const demo = useStore((s) => s.demo);
  const consented = useIntakeStore((s) => s.consented);
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const abortRef = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    if (phase.kind === "review" || phase.kind === "saved" || phase.kind === "error") headingRef.current?.focus();
  }, [phase.kind]);

  async function run(getImage: () => Promise<string>) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const image = await getImage();
      setPhase({ kind: "reading", preview: image });
      const card = await readCard([image], { demo, signal: ctrl.signal });
      setPhase({ kind: "review", card, preview: image });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const message = e instanceof ExtractError || e instanceof ImageReadError ? e.message : "Something went wrong reading the card.";
      setPhase({ kind: "error", message });
    }
  }

  const cancel = () => {
    abortRef.current?.abort();
    setPhase({ kind: "pick" });
  };

  const title =
    phase.kind === "review" ? "Check what was read" : phase.kind === "saved" ? "Your plan is filled in" : phase.kind === "error" ? "The card couldn't be read" : "Scan your insurance card";

  return (
    <div className="mt-5 rounded-sm border border-iron/30 bg-exposure p-4 sm:p-5" role="region" aria-labelledby={`${id}-h`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 id={`${id}-h`} ref={headingRef} tabIndex={-1} className="text-lg text-ink outline-none">
          {title}
        </h3>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>

      {!consented ? (
        <IntakeConsent demo={demo} onCancel={onClose} />
      ) : phase.kind === "pick" ? (
        <ImagePicker
          hint="Photograph the front of your card in good light, flat and filling the frame. The image is shrunk on your device before it's sent."
          onPick={([f]) => f && void run(() => downscaleToDataUrl(f, 1))}
          onUseSample={demo ? () => void run(() => sampleToDataUrl(sampleCardUrl)) : undefined}
          sampleLabel="Use the sample card"
        />
      ) : phase.kind === "reading" ? (
        <SpiritReading label={demo ? "Reading the sample card on your device." : "The AI vision service is reading your card. This usually takes 5 to 20 seconds."} preview={phase.preview} onCancel={cancel} />
      ) : phase.kind === "review" ? (
        <CardReview card={phase.card} preview={phase.preview} onDone={() => setPhase({ kind: "saved" })} onRetry={() => setPhase({ kind: "pick" })} />
      ) : phase.kind === "saved" ? (
        <div className="grid gap-3">
          <p role="status" className="flex items-center gap-2 text-ectoplasm">
            <Check className="size-4" aria-hidden /> Saved. Your plan name, type and state are updated above.
          </p>
          <div>
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          <p role="alert" className="font-medium text-crimson">
            {phase.message}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setPhase({ kind: "pick" })}>
              <RotateCcw className="size-4" aria-hidden /> Try another photo
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Type the details instead
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function CardReview({ card, preview, onDone, onRetry }: { card: ExtractedCard; preview: string; onDone: () => void; onRetry: () => void }) {
  const setPlan = useStore((s) => s.setPlan);
  const [draft, setDraft] = useState(card);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const unsure = draft.planType === "unknown" || card.planTypeConfidence < 0.6;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.planName.trim()) {
      setError("Add the plan name. It's usually the largest text on the card.");
      return;
    }
    setPlan({ planName: draft.planName.trim(), planType: draft.planType, ...(draft.state ? { stateCode: draft.state } : {}) });
    onDone();
  };

  const field = <K extends keyof ExtractedCard>(k: K, v: ExtractedCard[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="flex flex-wrap items-start gap-4">
        <img src={preview} alt="The card image that was read" className="max-h-28 w-auto rounded-sm border border-iron/30" />
        <p className="max-w-prose text-sm text-iron">The AI can misread things. Check each field against your card and fix anything that's wrong.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-6">
        <label className="grid gap-1 text-sm font-medium sm:col-span-3">
          Plan name <span className="sr-only">(required)</span>
          <input
            className="field"
            value={draft.planName}
            aria-required="true"
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? `${id}-err` : undefined}
            onChange={(e) => field("planName", e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">
          How do you get this plan?
          <select className="field" value={draft.planType} aria-describedby={unsure ? `${id}-unsure` : undefined} onChange={(e) => field("planType", e.target.value as PlanType)}>
            {(Object.keys(PLAN_TYPE_LABEL) as PlanType[]).map((t) => (
              <option key={t} value={t}>
                {PLAN_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-1">
          State
          <select className="field" value={draft.state} onChange={(e) => field("state", e.target.value)}>
            <option value="">Choose…</option>
            {STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {unsure && (
          <p id={`${id}-unsure`} className="text-sm text-iron sm:col-span-6">
            The card doesn't say clearly how you get this plan. It matters for which letters you can send, so check your plan documents or ask member services.
          </p>
        )}
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">
          Member services phone
          <input className="field" value={draft.memberServicesPhone} inputMode="tel" onChange={(e) => field("memberServicesPhone", e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-4">
          Plan mailing address
          <input className="field" value={draft.planAddress} onChange={(e) => field("planAddress", e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-6">
          Notes from the card
          <input className="field" value={draft.notes} onChange={(e) => field("notes", e.target.value)} />
        </label>
      </div>
      <p className="text-xs text-silver">The app saves the plan name, type and state. Note the phone number and address somewhere for your calls and letters.</p>
      {error && (
        <p id={`${id}-err`} role="alert" className="text-sm font-medium text-crimson">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit">
          <Check className="size-4" aria-hidden /> Use these details
        </Button>
        <Button variant="secondary" onClick={onRetry}>
          Scan again
        </Button>
      </div>
    </form>
  );
}
