import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { PhoneCall, Trash2, Undo2, ChevronDown } from "lucide-react";
import { STATUS_LABEL } from "../../domain/status";
import { OUTCOMES, type Outcome, type Status } from "../../domain/types";
import { formatTimestampLocal } from "../../lib/format";
import { useEntries, type EntryWithStatus } from "../../lib/derived";
import { useStore } from "../../lib/store";
import { Button, LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { StatusBadge, StatusIcon } from "../../components/ui/StatusBadge";
import { ProviderSummary } from "../summon/SummonPage";
import { PlanForm } from "./PlanForm";
import { MOMENT_MS, transitionFor, verdictAnnouncement, type TransitionKind } from "../../domain/haunting/moments";
import { CardMoment } from "../haunting/CardMoment";
import { playVerdict } from "../haunting/sound";
import { useRegion } from "../regions/region";
import { useRegionCopy } from "../regions/copy";
import { useDemoActive } from "../demo/demo-session";

const FILTERS: (Status | "all")[] = ["all", "uncalled", "haunting", "alive", "ghost", "phantom", "imposter"];

export function HuntPage() {
  const list = useEntries();
  const [filter, setFilter] = useState<Status | "all">("all");
  const [undo, setUndo] = useState<{ npi: string; id: string; label: string } | null>(null);
  const deleteAttempt = useStore((s) => s.deleteAttempt);
  const isSample = useStore((s) => s.isSample);
  const region = useRegion();
  const demoActive = useDemoActive();
  const [announcement, setAnnouncement] = useState("");
  const seen = useRef<Map<string, Status> | null>(null);
  const justLogged = useRef<Set<string>>(new Set());

  // Announce every verdict change in plain words, and play its sound when the user just logged the call.
  // Lives at page level so the announcement survives a filter hiding the card.
  useEffect(() => {
    const prev = seen.current;
    const next = new Map<string, Status>();
    const said: string[] = [];
    for (const e of list) {
      next.set(e.provider.npi, e.status);
      const before = prev?.get(e.provider.npi);
      if (before === undefined || before === e.status) continue;
      said.push(verdictAnnouncement(e.provider.name, e.status));
      if (justLogged.current.has(e.provider.npi) && transitionFor(before, e.status) !== "none") playVerdict(e.status);
    }
    seen.current = next;
    justLogged.current.clear();
    if (said.length) setAnnouncement(said.join(" "));
  }, [list]);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 10_000);
    return () => clearTimeout(t);
  }, [undo]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: list.length };
    for (const e of list) c[e.status] = (c[e.status] ?? 0) + 1;
    return c;
  }, [list]);

  const shown = filter === "all" ? list : list.filter((e) => e.status === filter);

  return (
    <div aria-labelledby="hunt-title">
      <PageTitle id="hunt-title" kicker="Step two · The hunt" title="Call each listing and log what happens">
        Each call is saved with the date and time. That record becomes your evidence. A listing only becomes a <em>Ghost</em> after a dead number, or 3 unanswered calls on at least 2 different days.
      </PageTitle>

      {isSample && (
        <p className="mb-4 rounded-sm border border-candle/40 bg-candle/10 px-4 py-2 text-sm text-parchment">
          You're looking at a <strong>sample hunt</strong> with fictional clinicians. {demoActive ? "Exit demo to go back to your own hunt." : "Clear it from the footer when you start your own."}
        </p>
      )}

      <PlanForm />

      {list.length === 0 ? (
        <Sheet className="mt-6">
          <p className="font-display text-xl">Your hunt is empty.</p>
          <p className="mt-1 text-iron">
            {region.id === "US" ? "Search for clinicians from your insurance directory, then add them here to start calling." : `Add doctors, clinics and hospitals from your ${region.directoryTerm}, then start calling.`}
          </p>
          <LinkButton href="#/summon" className="mt-4">
            Find clinicians
          </LinkButton>
        </Sheet>
      ) : (
        <>
          <div role="group" aria-label="Filter by result" className="no-print mt-8 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                  filter === f ? "border-candle bg-candle text-night" : "border-smoke/40 text-smoke hover:border-parchment hover:text-parchment"
                }`}
              >
                {f !== "all" && <StatusIcon status={f} />}
                {f === "all" ? "All" : STATUS_LABEL[f]} <span className="tabular-nums opacity-80">{counts[f] ?? 0}</span>
              </button>
            ))}
          </div>

          <ul className="mt-5 grid gap-6 lg:grid-cols-2">
            {shown.map((e) => (
              <HuntCard
                key={e.provider.npi}
                entry={e}
                onLogged={(id, label) => {
                  justLogged.current.add(e.provider.npi);
                  setUndo({ npi: e.provider.npi, id, label });
                }}
              />
            ))}
          </ul>
        </>
      )}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {undo && (
        <div role="status" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-sm bg-parchment px-4 py-3 text-ink shadow-2xl sm:bottom-6">
          <span className="text-sm">Logged: {undo.label}</span>
          <Button
            variant="secondary"
            onClick={() => {
              deleteAttempt(undo.npi, undo.id);
              setUndo(null);
            }}
          >
            <Undo2 className="size-4" aria-hidden /> Undo
          </Button>
        </div>
      )}
    </div>
  );
}

const OUTCOME_HINT: Record<Outcome, string> = {
  no_answer: "Rang out, or no one picked up",
  voicemail_left: "Left a message, or the mailbox was full",
  disconnected: "Not in service, or the wrong office",
  not_accepting: "Real, but no new patients",
  out_of_network: "They don't take my plan",
  in_network_accepting: "Takes my plan, and has openings",
};

function HuntCard({ entry, onLogged }: { entry: EntryWithStatus; onLogged: (attemptId: string, label: string) => void }) {
  const { provider: p, status, attempts } = entry;
  const log = useStore((s) => s.logAttempt);
  const remove = useStore((s) => s.removeProvider);
  const deleteAttempt = useStore((s) => s.deleteAttempt);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(status === "uncalled" || status === "haunting");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const reduce = useReducedMotion();
  const headingId = `hunt-${p.npi}`;
  const [moment, setMoment] = useState<{ kind: TransitionKind; n: number } | null>(null);
  const prevStatus = useRef(status);
  const copy = useRegionCopy();

  // Play the costume change once, when the derived status moves to a new verdict.
  useEffect(() => {
    const kind = transitionFor(prevStatus.current, status);
    prevStatus.current = status;
    if (kind === "none" || reduce) return;
    setMoment((m) => ({ kind, n: (m?.n ?? 0) + 1 }));
    const t = setTimeout(() => setMoment(null), MOMENT_MS + 100);
    return () => clearTimeout(t);
  }, [status, reduce]);

  const record = (o: Outcome) => {
    const a = log(p.npi, o, note);
    if (a) {
      setNote("");
      onLogged(a.id, `${copy.outcome(o)} for ${p.name}`);
      setLogging(false);
    }
  };

  return (
    <motion.li
      layout={!reduce}
      transition={{ duration: 0.3 }}
      aria-labelledby={headingId}
      data-moment={moment?.kind}
      style={{ "--moment-ms": `${MOMENT_MS}ms` } as CSSProperties}
      className={`costume costume-${status} sheet`}
    >
      <div className="costume-body p-5 pb-3">
        {moment && <CardMoment key={moment.n} kind={moment.kind} />}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div id={headingId}>
            <ProviderSummary p={p} />
          </div>
          <motion.div key={status} initial={reduce ? false : { scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.15 }}>
            <StatusBadge status={status} />
          </motion.div>
        </div>
        <p className="mt-2 text-sm italic text-iron">{copy.meaning(status)}</p>
      </div>

      <div className="px-5 pb-5">
        <div className="no-print mt-1 flex flex-wrap gap-2">
          {p.phone && (
            <a
              href={`tel:${p.phone.trim().startsWith("+") ? "+" : ""}${p.phone.replace(/\D/g, "")}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-ink px-4 text-sm font-medium text-exposure hover:bg-iron"
            >
              <PhoneCall className="size-4" aria-hidden /> Call {p.phone}
            </a>
          )}
          <Button variant="secondary" aria-expanded={logging} onClick={() => setLogging(!logging)}>
            {logging ? "Hide call options" : "Log a call"}
          </Button>
        </div>

        {logging && (
        <fieldset className="no-print mt-4">
          <legend className="text-sm font-semibold text-ink">What happened on this call?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {OUTCOMES.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => record(o)}
                className="group flex min-h-11 flex-col items-start rounded-sm border border-iron/30 bg-white/60 px-3 py-2 text-left hover:border-ink hover:bg-white"
              >
                <span className="text-sm font-semibold text-ink">{copy.outcome(o)}</span>
                <span className="text-xs text-silver">{copy.hint(o, OUTCOME_HINT[o])}</span>
              </button>
            ))}
          </div>
          <label className="mt-3 grid gap-1 text-sm text-iron">
            Note for the next call you log <span className="sr-only">(optional, up to 500 characters)</span>
            <input className="field" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 'Spoke to Dana at the front desk'" />
          </label>
        </fieldset>
        )}

        <div className="mt-4 border-t border-iron/15 pt-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-iron hover:text-ink"
          >
            <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            Call history ({attempts.length})
          </button>
          {open && (
            <ol className="mt-2 grid gap-1.5 text-sm">
              {attempts.length === 0 && <li className="text-silver">No calls logged yet.</li>}
              {[...attempts]
                .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
                .map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-2">
                    <span>
                      <time dateTime={a.at} className="tabular-nums text-iron">
                        {formatTimestampLocal(a.at)}
                      </time>{" "}
                      · <strong>{copy.outcome(a.outcome)}</strong>
                      {a.note && <span className="text-iron">: {a.note}</span>}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteAttempt(p.npi, a.id)}
                      className="no-print shrink-0 rounded-sm p-1 text-silver hover:text-crimson"
                      aria-label={`Delete call from ${formatTimestampLocal(a.at)}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
            </ol>
          )}
        </div>

        <div className="no-print mt-3 flex justify-end">
          {confirmRemove ? (
            <span className="flex items-center gap-2 text-sm">
              Remove from hunt?
              <Button variant="danger" onClick={() => remove(p.npi)}>
                Remove
              </Button>
              <Button variant="secondary" onClick={() => setConfirmRemove(false)}>
                Keep
              </Button>
            </span>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmRemove(true)} aria-label={`Remove ${p.name} from your hunt`}>
              Remove
            </Button>
          )}
        </div>
      </div>
    </motion.li>
  );
}
