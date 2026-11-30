import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import { Copy, Download, Printer, Check, ExternalLink } from "lucide-react";
import { buildLetter, NSA_HELP_DESK } from "../../domain/letters/builders";
import { LETTER_SHORT, LETTER_TITLE, lettersForPlan, type LetterContext, type LetterKind } from "../../domain/letters/context";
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

const NAIC_URL = "https://content.naic.org/state-insurance-departments";

export function LettersPage() {
  const planType = useStore((s) => s.planType);
  const kinds = lettersForPlan(planType);

  return (
    <div aria-labelledby="letters-title">
      <PageTitle id="letters-title" kicker="Step four · The exorcism" title="Turn your call log into letters">
        Your evidence, your rights, in plain language. Review every letter before you send it.
      </PageTitle>

      <Disclaimer className="sheet mb-6" />

      <PlanForm compact />

      {kinds.length === 0 ? <NotSure /> : <LetterWorkbench kinds={kinds} />}
    </div>
  );
}

function NotSure() {
  return (
    <Sheet className="mt-6">
      <h2 className="text-xl">First, which kind of plan do you have?</h2>
      <p className="mt-2 max-w-prose text-ink">Your rights depend on the kind of plan, so the app waits until you choose. Here's how to find out:</p>
      <ul className="mt-2 grid max-w-prose list-disc gap-1 pl-5 text-ink">
        <li>Look at your insurance card. "Medicare Advantage", "Medicaid" or a state Medicaid program name is usually printed on it.</li>
        <li>If you get coverage through a job, it's an employer plan. Your HR team can confirm it.</li>
        <li>If you bought it yourself on HealthCare.gov or a state exchange, it's a marketplace plan.</li>
        <li>Your Summary of Benefits and Coverage also names the plan type.</li>
      </ul>
    </Sheet>
  );
}

function LetterWorkbench({ kinds }: { kinds: LetterKind[] }) {
  const { list, rate } = useTally();
  const s = useStore();
  const [kind, setKind] = useState<LetterKind>(kinds[0]!);
  const active = kinds.includes(kind) ? kind : kinds[0]!;
  const [patientName, setPatientName] = useState("");
  const [planAddress, setPlanAddress] = useState("");
  const [inquiryDate, setInquiryDate] = useState(todayIso());
  const [relianceDate, setRelianceDate] = useState("");
  const [shownStatus, setShownStatus] = useState("In-network, accepting new patients");
  const [providerNpi, setProviderNpi] = useState("");
  const [copied, setCopied] = useState(false);
  const [seal, setSeal] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!seal) return;
    const t = setTimeout(() => setSeal(0), sealAnimationPhases(true).duration + SEAL_HOLD_MS);
    return () => clearTimeout(t);
  }, [seal]);

  const evidence = useMemo(
    () => list.filter((e) => GHOST_TYPES.includes(e.status)).map((e) => ({ provider: e.provider, status: e.status, attempts: e.attempts })),
    [list],
  );
  const providerChoices = list;
  const provider = list.find((e) => e.provider.npi === providerNpi)?.provider ?? providerChoices[0]?.provider;

  const ctx: LetterContext = {
    patientName,
    planName: s.planName,
    planAddress,
    planType: s.planType,
    stateCode: s.stateCode,
    inquiryDate,
    relianceDate,
    provider,
    shownStatus,
    evidence,
    ghostRate: rate,
  };
  const letter = buildLetter(active, ctx);
  const isError = letter.startsWith("ERROR:");

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(letter);
      ok = true;
    } catch {
      ok = false;
    }
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    // The seal is the ceremony; the "Copied" label is the message. Skipped under reduced motion.
    if (sealAnimationPhases(ok).show && !reduce) setSeal((n) => n + 1);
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
              <span className="block font-semibold">{LETTER_SHORT[k]}</span>
              <span className={`block text-xs ${active === k ? "text-parchment" : "text-silver"}`}>{LETTER_TITLE[k]}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            Your name {(active === "state_complaint" || active === "evidence_complaint") && <span className="font-normal text-silver">(optional: leave blank to withhold)</span>}
            <input className="field" value={patientName} onChange={(e) => setPatientName(e.target.value)} autoComplete="name" />
          </label>
          {(active === "network_status" || active === "cost_sharing" || (active === "evidence_complaint" && s.planType === "medicare_advantage")) && (
            <label className="grid gap-1 text-sm font-medium">
              Plan mailing address <span className="font-normal text-silver">(optional, from your card)</span>
              <textarea className="field min-h-20" value={planAddress} onChange={(e) => setPlanAddress(e.target.value)} />
            </label>
          )}
          <label className="grid gap-1 text-sm font-medium">
            Letter date
            <input type="date" className="field" value={inquiryDate} onChange={(e) => setInquiryDate(e.target.value)} />
          </label>
          {(active === "network_status" || active === "cost_sharing") && (
            <label className="grid gap-1 text-sm font-medium">
              Provider
              <select className="field" value={provider?.npi ?? ""} onChange={(e) => setProviderNpi(e.target.value)}>
                {providerChoices.length === 0 && <option value="">Add providers to your hunt first</option>}
                {providerChoices.map((e) => (
                  <option key={e.provider.npi} value={e.provider.npi}>
                    {e.provider.name} ({e.status})
                  </option>
                ))}
              </select>
            </label>
          )}
          {active === "cost_sharing" && (
            <>
              <label className="grid gap-1 text-sm font-medium">
                Date you saw the provider
                <input type="date" className="field" value={relianceDate} onChange={(e) => setRelianceDate(e.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                What the directory said
                <input className="field" value={shownStatus} onChange={(e) => setShownStatus(e.target.value)} />
              </label>
            </>
          )}
        </div>

        {active === "state_complaint" && s.planType === "employer" && (
          <p className="mt-4 border-l-4 border-spirit/60 bg-spirit/5 px-3 py-2 text-sm text-iron">
            <strong className="text-ink">Employer plan?</strong> If your employer's plan is <em>self-funded</em>, your state may not have authority over it. You can also file with the federal No Surprises Help Desk at{" "}
            <a className="font-semibold text-spirit underline" href={`tel:${NSA_HELP_DESK.replace(/\D/g, "")}`}>
              {NSA_HELP_DESK}
            </a>
            .
          </p>
        )}
        {active === "state_complaint" && (
          <a href={NAIC_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-spirit underline">
            Find your state insurance department <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
        {active === "evidence_complaint" && (
          <p className="mt-4 text-sm text-iron">
            {s.planType === "medicare_advantage"
              ? "Send this to your plan's grievance department. You can also call Medicare at 1-800-MEDICARE."
              : "Send this to your state's Medicaid agency or your plan's member services."}
          </p>
        )}
      </Sheet>

      <section aria-labelledby="preview-title" className="lg:col-span-3">
        <h2 id="preview-title" className="sr-only">
          Letter preview
        </h2>
        {/* Extra bottom padding reserves the seal's corner, so it never covers letter text or the buttons. */}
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
        <div className="no-print mt-4 flex flex-wrap gap-2">
          <Button variant="candle" onClick={() => void copy()} disabled={isError}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy letter"}
          </Button>
          <Button
            variant="secondary"
            className="!border-smoke/50 !text-parchment hover:!bg-white/5"
            onClick={() => downloadText(`${active.replace("_", "-")}-${inquiryDate}.txt`, letter)}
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
