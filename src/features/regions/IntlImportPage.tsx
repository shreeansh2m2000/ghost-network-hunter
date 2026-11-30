import { useEffect, useId, useRef, useState } from "react";
import { Check, Plus, RotateCcw } from "lucide-react";
import { MAX_IMAGES } from "../../domain/intake/image";
import type { ExtractedClinician } from "../../domain/intake/schema";
import { buildManualProvider, guessProviderType, manualId } from "../../domain/regions/manual-provider";
import type { RegionConfig } from "../../domain/regions";
import { newId, useStore } from "../../lib/store";
import { Button, LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { DEMO_INTL_DIRECTORY } from "../../fixtures/regions/demo-directories";
import { downscaleToDataUrl, ImageReadError } from "../intake/downscale";
import { ExtractError, readDirectory } from "../intake/extract-client";
import { useIntakeStore } from "../intake/intake-store";
import { IntakeConsent } from "../intake/IntakeConsent";
import { ImagePicker } from "../intake/ImagePicker";
import { SpiritReading } from "../intake/SpiritReading";
import { useRegion } from "./region";

type Phase = { kind: "pick" } | { kind: "reading"; previews: string[] } | { kind: "results"; rows: Row[] } | { kind: "error"; message: string };

type Row = { c: ExtractedClinician; phone: string; ticked: boolean };

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

/**
 * Import from a screenshot outside the US. It reuses the AI vision intake flow (consent, picker, reading), skips the
 * NPI Registry match, and adds the confirmed entries as manual providers. Route: #/import
 */
export function IntlImportPage() {
  const region = useRegion();
  const demo = useStore((s) => s.demo);
  const setDemo = useStore((s) => s.setDemo);
  const consented = useIntakeStore((s) => s.consented);
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const toRows = (list: ExtractedClinician[]): Row[] =>
    list.map((c) => {
      const phone = region.phone.format(c.phone) ?? c.phone;
      return { c, phone, ticked: region.phone.format(c.phone) !== null };
    });

  async function run(getImages: () => Promise<string[]>, sample = false) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      if (sample) {
        setPhase({ kind: "reading", previews: [] });
        await wait(1200, ctrl.signal);
        if (region.id === "US") return;
        setPhase({ kind: "results", rows: toRows(DEMO_INTL_DIRECTORY[region.id].map((c) => ({ ...c }))) });
        return;
      }
      const images = await getImages();
      setPhase({ kind: "reading", previews: images });
      const dir = await readDirectory(images, { demo: false, signal: ctrl.signal });
      setPhase({ kind: "results", rows: toRows(dir.clinicians) });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const message = e instanceof ExtractError || e instanceof ImageReadError ? e.message : "Something went wrong reading the screenshots.";
      setPhase({ kind: "error", message });
    }
  }

  const reset = () => {
    abortRef.current?.abort();
    setPhase({ kind: "pick" });
  };

  return (
    <div aria-labelledby="import-title">
      <PageTitle id="import-title" kicker="Summon · From a screenshot" title={`Import your ${region.directoryTerm}`}>
        Take screenshots of your insurer's {region.directoryTerm}. The app reads the listings, and you check each one before it's added to your hunt.
      </PageTitle>

      <Sheet className="ledger-rule" aria-labelledby="import-step">
        <h2 id="import-step" className="sr-only">
          Screenshots
        </h2>
        {!consented ? (
          <IntakeConsent demo={demo} />
        ) : phase.kind === "pick" ? (
          <ImagePicker
            multiple
            max={MAX_IMAGES}
            hint={`Add up to ${MAX_IMAGES} screenshots of the ${region.directoryTerm}. Zoom in so names and phone numbers are sharp. Images are shrunk on your device before they're sent.`}
            onPick={(files) => void run(() => Promise.all(files.map((f) => downscaleToDataUrl(f, files.length))))}
            onUseSample={demo ? () => void run(async () => [], true) : undefined}
            sampleLabel="Use the sample list"
          />
        ) : phase.kind === "reading" ? (
          <SpiritReading
            label={demo ? "Reading the sample list on your device." : "The AI vision service is reading your screenshots. This can take up to 25 seconds."}
            preview={phase.previews[0]}
            onCancel={reset}
          />
        ) : phase.kind === "error" ? (
          <div className="grid gap-3">
            <p role="alert" className="font-medium text-crimson">
              {phase.message}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={reset}>
                <RotateCcw className="size-4" aria-hidden /> Try other screenshots
              </Button>
              <LinkButton href="#/summon" variant="secondary">
                Add listings by hand
              </LinkButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-ink">
              Read {phase.rows.length} listing{phase.rows.length === 1 ? "" : "s"}
              {demo && <span className="italic text-iron"> (sample data)</span>}.
            </p>
            <Button variant="secondary" onClick={reset}>
              <RotateCcw className="size-4" aria-hidden /> Start over
            </Button>
          </div>
        )}
        <label className="mt-5 flex items-center gap-2 text-sm text-iron">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="size-4 accent-ink" />
          Demo mode: use a fictional sample list (nothing is sent)
        </label>
      </Sheet>

      {phase.kind === "results" && <ConfirmList region={region} rows={phase.rows} onRows={(rows) => setPhase({ kind: "results", rows })} />}
    </div>
  );
}

function ConfirmList({ region, rows, onRows }: { region: RegionConfig; rows: Row[]; onRows: (rows: Row[]) => void }) {
  const planState = useStore((s) => s.stateCode);
  const addProvider = useStore((s) => s.addProvider);
  const [division, setDivision] = useState(planState);
  const [added, setAdded] = useState<number | null>(null);
  const [problems, setProblems] = useState<Record<number, string>>({});
  const id = useId();
  const selected = rows.filter((r) => r.ticked).length;

  const addAll = () => {
    const rid = region.id;
    if (rid === "US") return;
    const next: Record<number, string> = {};
    let n = 0;
    const kept: Row[] = [];
    rows.forEach((r, i) => {
      if (!r.ticked) return kept.push(r);
      const out = buildManualProvider(
        { name: r.c.name, typeId: guessProviderType(region, r.c.specialty), phone: r.phone, line1: r.c.line1, city: r.c.city, division, postal: r.c.zip },
        region,
        manualId(rid, newId()),
      );
      if (out.ok) {
        addProvider(out.provider);
        n++;
        kept.push({ ...r, ticked: false });
      } else {
        next[i] = Object.values(out.errors)[0] ?? "Check this listing.";
        kept.push(r);
      }
    });
    setProblems(next);
    setAdded(n);
    onRows(kept);
  };

  if (rows.length === 0) {
    return (
      <Sheet className="mt-6">
        <p className="font-display text-xl">No listings in these screenshots.</p>
        <p className="mt-1 text-iron">Take screenshots of the list itself, with each name and phone number visible.</p>
      </Sheet>
    );
  }

  return (
    <section aria-labelledby={`${id}-title`} className="mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={`${id}-title`} className="text-2xl text-parchment">
            Check each listing
          </h2>
          <p className="text-sm text-smoke">There's no registry to match against, so compare each one with your screenshot. Fix a phone number if it was misread.</p>
        </div>
        {region.divisions && (
          <label className="grid gap-1 text-sm font-medium text-parchment">
            {region.divisions.label} for these listings
            <select className="field" value={division} onChange={(e) => setDivision(e.target.value)}>
              <option value="">Choose…</option>
              {region.divisions.list.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <ul className="grid gap-4">
        {rows.map((r, i) => {
          const valid = region.phone.format(r.phone) !== null;
          const rowId = `${id}-row-${i}`;
          const address = [r.c.line1, r.c.city, r.c.zip].filter(Boolean).join(", ");
          return (
            <li key={rowId} className="sheet grid gap-3 p-5 sm:grid-cols-[1fr_16rem]" aria-labelledby={`${rowId}-name`}>
              <div>
                <p className="text-xs text-silver">Your list shows</p>
                <h3 id={`${rowId}-name`} className="text-xl text-ink">
                  {r.c.name}
                </h3>
                {r.c.specialty && <p className="text-sm text-iron">{r.c.specialty}</p>}
                {address && <p className="mt-1 text-sm text-ink">{address}</p>}
                {problems[i] && (
                  <p className="mt-1 text-sm font-medium text-crimson" role="alert">
                    {problems[i]}
                  </p>
                )}
              </div>
              <div className="grid content-start gap-2">
                <label className="grid gap-1 text-sm font-medium text-ink">
                  Phone for {r.c.name}
                  <input
                    className="field"
                    value={r.phone}
                    type="tel"
                    aria-invalid={!valid || undefined}
                    aria-describedby={!valid ? `${rowId}-phone-error` : undefined}
                    onChange={(e) => onRows(rows.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))}
                  />
                </label>
                {!valid && (
                  <span id={`${rowId}-phone-error`} className="text-sm text-crimson">
                    Check this number. {region.phone.hint}
                  </span>
                )}
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink">
                  <input type="checkbox" className="size-5 accent-ink" checked={r.ticked} onChange={(e) => onRows(rows.map((x, j) => (j === i ? { ...x, ticked: e.target.checked } : x)))} />
                  Add {r.c.name} to my hunt
                </label>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-20 z-20 mt-6 sm:bottom-4">
        <div className="sheet flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-ink" role="status" aria-live="polite">
            {added !== null ? (
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-4" aria-hidden /> Added {added} listing{added === 1 ? "" : "s"} to your hunt.
              </span>
            ) : (
              `${selected} selected.`
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            {added !== null && (
              <LinkButton href="#/hunt" variant="secondary">
                Go to your hunt
              </LinkButton>
            )}
            <Button onClick={addAll} disabled={selected === 0}>
              <Plus className="size-4" aria-hidden /> Add to hunt{selected > 0 ? ` (${selected})` : ""}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
