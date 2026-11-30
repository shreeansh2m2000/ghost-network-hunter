import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import { Copy, Download, Printer, Check } from "lucide-react";
import { intlLettersFor, letterProfile, planTypeLabel } from "../../domain/regions";
import { buildIntlLetter } from "../../domain/regions/letters/builders";
import { INTL_LETTER_SHORT, INTL_LETTER_TITLE, type IntlLetterContext, type IntlLetterKind } from "../../domain/regions/letters/context";
import { pendingFacts, uiNotes } from "../../domain/regions/letters/facts";
import { ExternalLink } from "lucide-react";
import { divisionName } from "../../domain/regions/divisions";
import { GHOST_TYPES } from "../../domain/types";
import { useTally } from "../../lib/derived";
import { downloadText, todayIso } from "../../lib/format";
import { useStore } from "../../lib/store";
import { Button } from "../../components/ui/Button";
import { Disclaimer } from "../../components/ui/Disclaimer";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { PlanForm } from "../hunt/PlanForm";
import { SEAL_HOLD_MS, sealAnimationPhases } from "../../domain/haunting/moments";
import { WaxSeal } from "../haunting/WaxSeal";
import { usePlaceName, useRegion } from "./region";

/** Letters outside the US: generic complaint, escalation, coverage request and evidence log. No US law appears here. */
export function IntlLettersPage() {
  const region = useRegion();
  const planType = useStore((s) => s.intlPlanType ?? "unknown");
  const kinds = intlLettersFor(region, planType);
  // Only facts that a letter could contain count here; screen-only notes (ui_*) never appear in letters.
  const pending = pendingFacts(region.facts).filter((f) => !f.id.startsWith("ui_")).length;
  const note = region.letters.system === "intl" ? region.letters.note : null;

  return (
    <div aria-labelledby="letters-title">
      <PageTitle id="letters-title" kicker="Step four · The exorcism" title="Turn your call log into letters">
        Your evidence, in plain language. Review every letter before you send it.
      </PageTitle>

      <Disclaimer className="sheet mb-6" intl />

      {note && <p className="sheet mb-6 border-l-4 border-spirit/60 px-4 py-3 text-sm text-ink">{note}</p>}

      {pending > 0 && (
        <p className="mb-6 max-w-prose text-sm text-smoke">
          Some legal references for {region.label} are still being checked against official sources, so these letters leave them out for now. Each letter is complete without them.
        </p>
      )}

      <PlanForm compact />

      {kinds.length === 0 ? <NotSure /> : <Workbench kinds={kinds} />}
    </div>
  );
}

function NotSure() {
  const region = useRegion();
  const help = region.letters.system === "intl" ? region.letters.notSureHelp : [];
  return (
    <Sheet className="mt-6">
      <h2 className="text-xl">First, how are you covered?</h2>
      <p className="mt-2 max-w-prose text-ink">The right letter depends on the kind of cover, so the app waits until you choose. Here's how to find out:</p>
      <ul className="mt-2 grid max-w-prose list-disc gap-1 pl-5 text-ink">
        {help.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </Sheet>
  );
}

function Workbench({ kinds }: { kinds: IntlLetterKind[] }) {
  const region = useRegion();
  const place = usePlaceName();
  const { list } = useTally();
  const s = useStore();
  const planType = s.intlPlanType ?? "unknown";
  const [kind, setKind] = useState<IntlLetterKind>(kinds[0]!);
  const active = kinds.includes(kind) ? kind : kinds[0]!;
  const [patientName, setPatientName] = useState("");
  const [policyNumber, setPolicyNumber] = useState("");
  const [inquiryDate, setInquiryDate] = useState(todayIso());
  const [priorDate, setPriorDate] = useState("");
  const [priorRef, setPriorRef] = useState("");
  const [copied, setCopied] = useState(false);
  const [seal, setSeal] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!seal) return;
    const t = setTimeout(() => setSeal(0), sealAnimationPhases(true).duration + SEAL_HOLD_MS);
    return () => clearTimeout(t);
  }, [seal]);

  const log = useMemo(() => list.map((e) => ({ provider: e.provider, status: e.status, attempts: e.attempts })), [list]);
  const evidence = useMemo(() => log.filter((e) => GHOST_TYPES.includes(e.status)), [log]);
  const profile = letterProfile(region, planType, place)!;
  const division = region.divisions ? divisionName(region.divisions.list, s.stateCode) : "";
  const placeName = region.id === "OTHER" ? (s.country ? place : "") : [division, region.label].filter(Boolean).join(", ");

  const ctx: IntlLetterContext = {
    patientName,
    insurerName: s.planName,
    tpaName: s.tpaName,
    policyNumber,
    planType,
    planTypeLabel: planTypeLabel(region, planType),
    placeName,
    inquiryDate,
    priorComplaintDate: priorDate,
    priorComplaintRef: priorRef,
    evidence,
    log,
  };
  const letter = buildIntlLetter(active, ctx, profile);
  const isError = letter.startsWith("ERROR:");
  const noteKind = active === "escalation" ? "escalation" : active === "parity_request" ? "parity" : active === "insurer_complaint" ? "complaint" : null;
  const notes = noteKind ? uiNotes(profile.facts, noteKind) : [];
  // Every verified fact that made it into this letter, with its official source.
  const cited = isError ? [] : profile.facts.filter((f) => f.status === "verified" && !f.id.startsWith("ui_") && letter.includes(f.text));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    if (sealAnimationPhases(true).show && !reduce) setSeal((n) => n + 1);
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-5">
      <Sheet className="lg:col-span-2">
        <div role="group" aria-label="Letter type" className="grid gap-2">
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={active === k}
              onClick={() => setKind(k)}
              className={`rounded-sm border px-3 py-2 text-left text-sm ${active === k ? "border-ink bg-ink text-exposure" : "border-iron/30 bg-white/60 text-ink hover:border-ink"}`}
            >
              <span className="block font-semibold">{INTL_LETTER_SHORT[k]}</span>
              <span className={`block text-xs ${active === k ? "text-parchment" : "text-silver"}`}>{INTL_LETTER_TITLE[k]}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            <span>Your name {active === "evidence_log" && <span className="font-normal text-silver">(optional)</span>}</span>
            <input className="field" value={patientName} onChange={(e) => setPatientName(e.target.value)} autoComplete="name" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            <span>
              Policy or member number <span className="font-normal text-silver">(optional)</span>
            </span>
            <input className="field" value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)} autoComplete="off" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Letter date
            <input type="date" className="field" value={inquiryDate} onChange={(e) => setInquiryDate(e.target.value)} />
          </label>
          {active === "escalation" && (
            <>
              <label className="grid gap-1 text-sm font-medium">
                <span>
                  Date you complained to the insurer <span className="font-normal text-silver">(optional)</span>
                </span>
                <input type="date" className="field" value={priorDate} onChange={(e) => setPriorDate(e.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                <span>
                  The insurer's complaint reference <span className="font-normal text-silver">(optional)</span>
                </span>
                <input className="field" value={priorRef} onChange={(e) => setPriorRef(e.target.value)} autoComplete="off" />
              </label>
            </>
          )}
        </div>
        {active === "escalation" && (
          <p className="mt-4 text-sm text-iron">Usually you complain to the insurer first, and escalate if the reply doesn't resolve it. Keep copies of everything you send.</p>
        )}
        {active === "evidence_log" && <p className="mt-4 text-sm text-iron">A neutral record of every listing, call and outcome. Attach it to any complaint.</p>}
        {notes.length > 0 && (
          <ul className="mt-4 grid gap-2 border-l-4 border-spirit/60 bg-spirit/5 px-3 py-2 text-sm text-iron">
            {notes.map((n) => (
              <li key={n.id}>
                {n.text}{" "}
                <a href={n.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-spirit underline">
                  Source <ExternalLink className="size-3" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
      </Sheet>

      <section aria-labelledby="preview-title" className="lg:col-span-3">
        <h2 id="preview-title" className="sr-only">
          Letter preview
        </h2>
        <div className="sheet !bg-white p-6 pb-24 sm:p-10 sm:pb-24">
          {isError ? (
            <div role="status" className="text-ink">
              <p className="font-display text-xl">One more detail before the letter appears</p>
              <p className="mt-1 text-iron">{letter.replace(/^ERROR:\s*/, "")}</p>
            </div>
          ) : (
            <pre className="max-w-[68ch] whitespace-pre-wrap font-display text-[15px] leading-relaxed text-ink">{letter}</pre>
          )}
          <AnimatePresence>{seal > 0 && <WaxSeal key={seal} className="no-print absolute bottom-3 right-4 size-20" />}</AnimatePresence>
        </div>
        {cited.length > 0 && (
          <div className="mt-3 text-sm text-smoke">
            <p>Sources for the references in this letter:</p>
            <ul className="mt-1 grid gap-1">
              {[...new Set(cited.map((f) => f.source))].map((src) => (
                <li key={src}>
                  <a href={src} target="_blank" rel="noreferrer" className="break-all text-ghostlight underline">
                    {src}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="no-print mt-4 flex flex-wrap gap-2">
          <Button variant="candle" onClick={() => void copy()} disabled={isError}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy letter"}
          </Button>
          <Button
            variant="secondary"
            className="!border-smoke/50 !text-parchment hover:!bg-white/5"
            onClick={() => downloadText(`${active.replace(/_/g, "-")}-${inquiryDate}.txt`, letter)}
            disabled={isError}
          >
            <Download className="size-4" aria-hidden /> Download .txt
          </Button>
          <Button variant="secondary" className="!border-smoke/50 !text-parchment hover:!bg-white/5" onClick={() => window.print()} disabled={isError}>
            <Printer className="size-4" aria-hidden /> Print
          </Button>
        </div>
      </section>
    </div>
  );
}
