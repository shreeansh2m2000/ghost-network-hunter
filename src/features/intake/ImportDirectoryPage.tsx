import { useEffect, useId, useRef, useState } from "react";
import { Check, MapPin, Phone, Plus, RotateCcw, SearchX } from "lucide-react";
import { confidenceLabel, type MatchCandidate } from "../../domain/intake/name-match";
import { MAX_IMAGES } from "../../domain/intake/image";
import type { ExtractedClinician } from "../../domain/intake/schema";
import { useStore } from "../../lib/store";
import { Button, LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { sampleDirectoryUrl } from "../../fixtures/intake/demo-results";
import { downscaleToDataUrl, ImageReadError, sampleToDataUrl } from "./downscale";
import { ExtractError, readDirectory } from "./extract-client";
import { useIntakeStore } from "./intake-store";
import { IntakeConsent } from "./IntakeConsent";
import { ImagePicker } from "./ImagePicker";
import { SpiritReading } from "./SpiritReading";
import { eachLimited, findInRegistry, type RowMatch } from "./registry-match";

type Phase =
  | { kind: "pick" }
  | { kind: "reading"; previews: string[] }
  | { kind: "results"; clinicians: ExtractedClinician[] }
  | { kind: "error"; message: string };

/** Import clinicians from directory screenshots, match each to the NPI Registry, and add the chosen ones to the hunt. Route: #/import */
export function ImportDirectoryPage() {
  const demo = useStore((s) => s.demo);
  const setDemo = useStore((s) => s.setDemo);
  const consented = useIntakeStore((s) => s.consented);
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function run(getImages: () => Promise<string[]>) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const images = await getImages();
      setPhase({ kind: "reading", previews: images });
      const dir = await readDirectory(images, { demo, signal: ctrl.signal });
      setPhase({ kind: "results", clinicians: dir.clinicians });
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
      <PageTitle id="import-title" kicker="Summon · From a screenshot" title="Import your insurance directory">
        Take screenshots of your plan's online directory. The app reads the listings, finds each clinician in the federal NPI Registry, and lets you add them to your hunt.
      </PageTitle>

      <Sheet className="ledger-rule" aria-labelledby="import-step">
        <h2 id="import-step" className="sr-only">
          Directory screenshots
        </h2>
        {!consented ? (
          <IntakeConsent demo={demo} />
        ) : phase.kind === "pick" ? (
          <ImagePicker
            multiple
            max={MAX_IMAGES}
            hint={`Add up to ${MAX_IMAGES} screenshots of directory results. Zoom in so names and phone numbers are sharp. Images are shrunk on your device before they're sent.`}
            onPick={(files) => void run(() => Promise.all(files.map((f) => downscaleToDataUrl(f, files.length))))}
            onUseSample={demo ? () => void run(async () => [await sampleToDataUrl(sampleDirectoryUrl)]) : undefined}
            sampleLabel="Use the sample directory"
          />
        ) : phase.kind === "reading" ? (
          <SpiritReading
            label={demo ? "Reading the sample directory on your device." : "The AI vision service is reading your screenshots. This can take up to 25 seconds."}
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
                Search the registry by hand
              </LinkButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-ink">
              Read {phase.clinicians.length} clinician{phase.clinicians.length === 1 ? "" : "s"} from your screenshots{demo && <span className="italic text-iron"> (sample data)</span>}.
            </p>
            <Button variant="secondary" onClick={reset}>
              <RotateCcw className="size-4" aria-hidden /> Start over
            </Button>
          </div>
        )}
        <label className="mt-5 flex items-center gap-2 text-sm text-iron">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="size-4 accent-ink" />
          Demo mode: use a fictional sample directory (nothing is sent)
        </label>
      </Sheet>

      {phase.kind === "results" && <MatchList key={phase.clinicians.map((c) => c.name).join("|")} clinicians={phase.clinicians} demo={demo} />}
    </div>
  );
}

function MatchList({ clinicians, demo }: { clinicians: ExtractedClinician[]; demo: boolean }) {
  const planState = useStore((s) => s.stateCode);
  const entries = useStore((s) => s.entries);
  const addProvider = useStore((s) => s.addProvider);
  const [matches, setMatches] = useState<RowMatch[]>(() => clinicians.map(() => ({ state: "searching" })));
  const [chosen, setChosen] = useState<Record<number, string>>({}); // row index -> NPI
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  const [added, setAdded] = useState<number | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    void eachLimited(
      clinicians,
      3,
      async (c, i) => {
        try {
          const result = await findInRegistry(c, planState, { demo, signal: ctrl.signal });
          if (ctrl.signal.aborted) return;
          setMatches((m) => m.map((x, j) => (j === i ? { state: "done", result } : x)));
          if (result.best) {
            const best = result.best;
            setChosen((s) => ({ ...s, [i]: best.provider.npi }));
            if (best.score >= 0.85) setTicked((t) => ({ ...t, [i]: true }));
          }
        } catch (e) {
          if ((e as Error).name === "AbortError" || ctrl.signal.aborted) return;
          setMatches((m) => m.map((x, j) => (j === i ? { state: "error", message: "The registry search failed for this clinician." } : x)));
        }
      },
      ctrl.signal,
    );
    return () => ctrl.abort();
  }, [clinicians, demo, planState]);

  const pick = (i: number): MatchCandidate | undefined => {
    const m = matches[i];
    return m?.state === "done" ? m.result.candidates.find((c) => c.provider.npi === chosen[i]) : undefined;
  };
  const selected = clinicians.map((_, i) => (ticked[i] ? pick(i) : undefined)).filter((c): c is MatchCandidate => !!c && !entries[c.provider.npi]);
  const searching = matches.filter((m) => m.state === "searching").length;

  const addAll = () => {
    for (const c of selected) addProvider(c.provider);
    setAdded(selected.length);
    setTicked({});
  };

  if (clinicians.length === 0) {
    return (
      <Sheet className="mt-6">
        <p className="font-display text-xl">No clinicians in these screenshots.</p>
        <p className="mt-1 text-iron">Take screenshots of the directory's results list, with each clinician's name and phone number visible.</p>
      </Sheet>
    );
  }

  return (
    <section aria-labelledby="matches-title" className="mt-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="matches-title" className="text-2xl text-parchment">
          Matches in the NPI Registry
        </h2>
        <p className="text-sm text-smoke" role="status" aria-live="polite">
          {searching > 0 ? `Searching the registry… ${clinicians.length - searching} of ${clinicians.length} done.` : `Checked all ${clinicians.length}. Tick the ones to add.`}
        </p>
      </div>
      <ul className="grid gap-4">
        {clinicians.map((c, i) => (
          <MatchRow
            key={`${i}-${c.name}`}
            clinician={c}
            match={matches[i] ?? { state: "searching" }}
            chosenNpi={chosen[i]}
            onChoose={(npi) => setChosen((s) => ({ ...s, [i]: npi }))}
            ticked={!!ticked[i]}
            onTick={(v) => setTicked((t) => ({ ...t, [i]: v }))}
            inHunt={!!(chosen[i] && entries[chosen[i]])}
          />
        ))}
      </ul>
      <div className="sticky bottom-20 z-20 mt-6 sm:bottom-4">
        <div className="sheet flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-ink" role="status" aria-live="polite">
            {added !== null ? `Added ${added} clinician${added === 1 ? "" : "s"} to your hunt.` : `${selected.length} selected.`}
          </p>
          <div className="flex flex-wrap gap-3">
            {added !== null && (
              <LinkButton href="#/hunt" variant="secondary">
                Go to your hunt
              </LinkButton>
            )}
            <Button onClick={addAll} disabled={selected.length === 0}>
              <Plus className="size-4" aria-hidden /> Add to hunt{selected.length > 0 ? ` (${selected.length})` : ""}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function MatchRow({
  clinician: c,
  match,
  chosenNpi,
  onChoose,
  ticked,
  onTick,
  inHunt,
}: {
  clinician: ExtractedClinician;
  match: RowMatch;
  chosenNpi: string | undefined;
  onChoose: (npi: string) => void;
  ticked: boolean;
  onTick: (v: boolean) => void;
  inHunt: boolean;
}) {
  const id = useId();
  const chosen = match.state === "done" ? match.result.candidates.find((x) => x.provider.npi === chosenNpi) : undefined;
  const listed = [c.line1, c.city, [c.state, c.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return (
    <li className="sheet grid gap-4 p-5 sm:grid-cols-2" aria-labelledby={`${id}-name`}>
      <div>
        <p className="text-xs text-silver">Your directory lists</p>
        <h3 id={`${id}-name`} className="text-xl text-ink">
          {c.name}
          {c.credential && <span className="font-sans text-sm font-semibold text-iron">, {c.credential}</span>}
        </h3>
        {c.specialty && <p className="text-sm text-iron">{c.specialty}</p>}
        <dl className="mt-2 grid gap-1 text-sm text-ink">
          {listed && (
            <div className="flex gap-2">
              <dt>
                <MapPin className="mt-0.5 size-4 text-silver" aria-label="Listed address" />
              </dt>
              <dd>{listed}</dd>
            </div>
          )}
          <div className="flex gap-2">
            <dt>
              <Phone className="mt-0.5 size-4 text-silver" aria-label="Listed phone" />
            </dt>
            <dd>{c.phone || "No phone listed"}</dd>
          </div>
        </dl>
      </div>

      <div className="border-t border-iron/20 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <p className="text-xs text-silver">NPI Registry</p>
        {match.state === "searching" ? (
          <p className="mt-1 italic text-iron">Searching the registry…</p>
        ) : match.state === "error" ? (
          <p className="mt-1 text-crimson">{match.message}</p>
        ) : !match.result.best && !chosen ? (
          <div className="mt-1 grid gap-1">
            <p className="flex items-center gap-2 font-medium text-ink">
              <SearchX className="size-4 text-iron" aria-hidden /> No clear match found
            </p>
            <p className="text-sm text-iron">
              The registry has no clinician with a close name{c.city ? ` in ${c.city}` : ""}. Check the spelling on your directory, or search by hand on the Summon page.
            </p>
            {match.result.candidates.length > 0 && (
              <label className="grid gap-1 text-sm font-medium">
                Weaker possibilities
                <select className="field" value="" onChange={(e) => e.target.value && onChoose(e.target.value)}>
                  <option value="">Pick one to review…</option>
                  {match.result.candidates.map((x) => (
                    <option key={x.provider.npi} value={x.provider.npi}>
                      {x.provider.name}
                      {x.provider.address ? `, ${x.provider.address.city}` : ""} ({Math.round(x.score * 100)}%)
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        ) : chosen ? (
          <div className="mt-1 grid gap-2">
            <p className="text-lg text-ink">
              {chosen.provider.name}
              {chosen.provider.credential && <span className="font-sans text-sm font-semibold text-iron">, {chosen.provider.credential}</span>}
            </p>
            <p className="text-sm text-iron">
              {chosen.provider.specialty}
              {chosen.provider.address ? `, ${chosen.provider.address.city}, ${chosen.provider.address.state}` : ""}. NPI <span className="tabular-nums">{chosen.provider.npi}</span>
            </p>
            <p className="text-sm">
              <span className={chosen.score >= 0.85 ? "font-semibold text-ectoplasm" : chosen.score >= 0.6 ? "font-semibold text-ink" : "font-semibold text-crimson"}>
                {confidenceLabel(chosen.score)}
              </span>{" "}
              <span className="text-iron">({Math.round(chosen.score * 100)}% confidence)</span>
            </p>
            {match.result.candidates.length > 1 && (
              <label className="grid gap-1 text-sm font-medium">
                Other people with this name
                <select className="field" value={chosen.provider.npi} onChange={(e) => onChoose(e.target.value)}>
                  {match.result.candidates.map((x) => (
                    <option key={x.provider.npi} value={x.provider.npi}>
                      {x.provider.name}
                      {x.provider.address ? `, ${x.provider.address.city}` : ""} ({Math.round(x.score * 100)}%)
                    </option>
                  ))}
                </select>
              </label>
            )}
            {inHunt ? (
              <p className="flex min-h-11 items-center gap-2 text-sm font-semibold text-ectoplasm">
                <Check className="size-4" aria-hidden /> In your hunt
              </p>
            ) : (
              <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink">
                <input type="checkbox" className="size-5 accent-ink" checked={ticked} onChange={(e) => onTick(e.target.checked)} />
                Add {chosen.provider.name} to my hunt
              </label>
            )}
          </div>
        ) : null}
      </div>
    </li>
  );
}
