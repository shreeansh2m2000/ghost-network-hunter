import { useRef, useState, useTransition, type FormEvent } from "react";
import { MapPin, Phone, Plus, Check, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SPECIALTY_PRESETS } from "../../domain/npi/presets";
import { US_STATES } from "../../domain/npi/params";
import type { Provider } from "../../domain/types";
import { searchProviders, SearchError, type SearchQuery } from "../../lib/npi";
import { useStore } from "../../lib/store";
import { Button, LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { CandleIcon } from "../../components/ui/icons";
import { DEVELOP_MS, developDelay } from "../../domain/haunting/moments";
import { isManualId } from "../../domain/regions/ids";

// A darkroom print: sepia and soft at first, then it sharpens into the real listing.
const UNDEVELOPED = { opacity: 0.45, filter: "sepia(0.9) contrast(0.7) brightness(0.85) blur(1.5px)" };
const DEVELOPED = { opacity: 1, filter: "sepia(0) contrast(1) brightness(1) blur(0px)", transitionEnd: { filter: "none" } };

const STATES = [...US_STATES].sort();

type Phase = { kind: "idle" } | { kind: "loading" } | { kind: "done"; results: Provider[] } | { kind: "error"; message: string };

export function SummonPage() {
  const demo = useStore((s) => s.demo);
  const setDemo = useStore((s) => s.setDemo);
  const planState = useStore((s) => s.stateCode);
  const [q, setQ] = useState<SearchQuery>({ presetId: "psychologist", state: planState || "CO", city: "", zip: "", lastName: "" });
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [formError, setFormError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const abortRef = useRef<AbortController | null>(null);

  async function run() {
    if (!demo && !q.city.trim() && !q.zip.trim()) {
      setFormError("Add a city or ZIP code so the search stays near you.");
      return;
    }
    setFormError(null);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setPhase({ kind: "loading" });
    try {
      const results = await searchProviders(q, { demo, signal: ctrl.signal });
      startTransition(() => setPhase({ kind: "done", results }));
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setPhase({ kind: "error", message: e instanceof SearchError ? e.message : "Something went wrong with the search." });
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void run();
  };

  return (
    <div aria-labelledby="summon-title">
      <PageTitle id="summon-title" kicker="Step one · Summon" title="Find clinicians to check">
        Search the official federal NPI Registry. Pick the listings your insurance directory shows, then add them to your hunt.
      </PageTitle>

      <div className="no-print -mt-2 mb-6 flex flex-wrap items-center gap-3 text-sm text-smoke">
        <LinkButton href="#/import" variant="candle">
          Import from a directory screenshot
        </LinkButton>
        <span>Have a screenshot of your plan's directory? The spirits can read it for you.</span>
      </div>

      <Sheet className="ledger-rule">
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-6" aria-describedby={formError ? "form-error" : undefined}>
          <label className="grid gap-1 text-sm font-medium sm:col-span-3">
            Specialty
            <select
              className="field"
              value={q.presetId}
              onChange={(e) => setQ({ ...q, presetId: e.target.value })}
            >
              {SPECIALTY_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-1">
            State
            <select className="field" value={q.state} onChange={(e) => setQ({ ...q, state: e.target.value })} required>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            City
            <input className="field" value={q.city} onChange={(e) => setQ({ ...q, city: e.target.value })} placeholder="Denver" autoComplete="address-level2" />
          </label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            ZIP code <span className="font-normal text-silver">(optional)</span>
            <input className="field" value={q.zip} onChange={(e) => setQ({ ...q, zip: e.target.value })} inputMode="numeric" placeholder="80203" autoComplete="postal-code" />
          </label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            Last name <span className="font-normal text-silver">(optional)</span>
            <input className="field" value={q.lastName} onChange={(e) => setQ({ ...q, lastName: e.target.value })} />
          </label>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <Button type="submit" className="w-full sm:w-auto" disabled={phase.kind === "loading"}>
              <CandleIcon className="size-4" lit={phase.kind === "loading"} />
              {phase.kind === "loading" ? "Summoning…" : "Search the registry"}
            </Button>
          </div>
          {formError && (
            <p id="form-error" role="alert" className="text-sm font-medium text-crimson sm:col-span-6">
              {formError}
            </p>
          )}
          <label className="flex items-center gap-2 text-sm text-iron sm:col-span-6">
            <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="size-4 accent-ink" />
            Demo mode: use fictional sample clinicians (works offline)
          </label>
        </form>
      </Sheet>

      <div className="mt-8" aria-live="polite" aria-busy={phase.kind === "loading"}>
        {phase.kind === "loading" && <p className="font-display text-lg italic text-candle">Summoning the registry…</p>}
        {phase.kind === "error" && (
          <Sheet>
            <p role="alert" className="font-medium text-crimson">
              {phase.message}
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button onClick={() => void run()}>
                <RotateCcw className="size-4" aria-hidden /> Try again
              </Button>
              <Button variant="secondary" onClick={() => setDemo(true)}>
                Use demo mode instead
              </Button>
            </div>
          </Sheet>
        )}
        {phase.kind === "done" && <Results results={phase.results} demo={demo} />}
      </div>
    </div>
  );
}

function Results({ results, demo }: { results: Provider[]; demo: boolean }) {
  const count = useStore((s) => s.order.length);
  if (results.length === 0) {
    return (
      <Sheet>
        <p className="font-display text-xl">No one answered the summons.</p>
        <p className="mt-1 text-iron">No clinicians matched. Try a nearby city, remove the ZIP code, or pick a related specialty.</p>
      </Sheet>
    );
  }
  return (
    <section aria-labelledby="results-title">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="results-title" className="text-2xl text-parchment">
          {results.length} clinician{results.length === 1 ? "" : "s"} found {demo && <span className="text-base italic text-candle">(sample data)</span>}
        </h2>
        {count > 0 && (
          <LinkButton href="#/hunt" variant="candle">
            Go to your hunt ({count})
          </LinkButton>
        )}
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((p, i) => (
          <ResultCard key={p.npi} p={p} index={i} />
        ))}
      </ul>
    </section>
  );
}

function ResultCard({ p, index }: { p: Provider; index: number }) {
  const inHunt = useStore((s) => !!s.entries[p.npi]);
  const add = useStore((s) => s.addProvider);
  const reduce = useReducedMotion();
  return (
    <motion.li
      initial={reduce ? false : UNDEVELOPED}
      animate={DEVELOPED}
      transition={{ duration: reduce ? 0 : DEVELOP_MS / 1000, ease: "easeOut", delay: reduce ? 0 : developDelay(index) / 1000 }}
      className="sheet flex flex-col p-5"
    >
      <ProviderSummary p={p} />
      <div className="mt-auto pt-4">
        <AnimatePresence mode="wait" initial={false}>
          {inHunt ? (
            <a key="in" href="#/hunt" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ectoplasm underline-offset-4 hover:underline">
              <Check className="size-4" aria-hidden /> In your hunt
            </a>
          ) : (
            <Button key="add" variant="secondary" onClick={() => add(p)} aria-label={`Add ${p.name} to your hunt`}>
              <Plus className="size-4" aria-hidden /> Add to hunt
            </Button>
          )}
        </AnimatePresence>
      </div>
    </motion.li>
  );
}

export function ProviderSummary({ p, headingLevel = 3 }: { p: Provider; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  // Providers added by hand (outside the US) have no NPI and may have no street or state.
  const manual = isManualId(p.npi);
  return (
    <div>
      <H className="text-xl text-ink">
        {p.name}
        {p.credential && <span className="font-sans text-sm font-semibold text-iron">, {p.credential}</span>}
      </H>
      <p className="text-sm text-iron">{p.specialty}</p>
      <dl className="mt-3 grid gap-1.5 text-sm text-ink">
        {p.address && (
          <div className="flex gap-2">
            <dt>
              <MapPin className="mt-0.5 size-4 text-silver" aria-label="Address" />
            </dt>
            <dd>
              {p.address.line1}
              {p.address.line2 ? `, ${p.address.line2}` : ""}
              {!manual || p.address.line1 ? ", " : ""}
              {p.address.city}
              {!manual || p.address.state ? `, ${p.address.state}` : ""} {p.address.zip}
            </dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt>
            <Phone className="mt-0.5 size-4 text-silver" aria-label="Phone" />
          </dt>
          <dd>{p.phone ?? "No phone listed"}</dd>
        </div>
        {!manual && (
          <div className="flex gap-2 text-silver">
            <dt className="font-medium">NPI</dt>
            <dd className="tabular-nums">{p.npi}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
