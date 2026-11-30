import { useState } from "react";
import { Copy, Printer, Check } from "lucide-react";
import { formatPercent, ghostCount, resolvedCount, SENATE_STUDY, summaryLine } from "../../domain/scorecard";
import { STATUS_LABEL } from "../../domain/status";
import { useTally } from "../../lib/derived";
import { useStore } from "../../lib/store";
import { Button, LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { StatusIcon } from "../../components/ui/StatusBadge";
import { HauntedHouse } from "./HauntedHouse";

export function ScorecardPage() {
  const { tally, rate } = useTally();
  const planName = useStore((s) => s.planName);
  const [copied, setCopied] = useState(false);
  const summary = summaryLine(tally);
  const plan = planName.trim() || "your plan";

  const copy = async () => {
    const text = [
      `Ghost Network Hunter: directory check for ${plan}`,
      summary,
      `Alive ${tally.alive} · Ghost ${tally.ghost} · Phantom ${tally.phantom} · Imposter ${tally.imposter} · Still haunting ${tally.haunting} · Not called ${tally.uncalled}`,
      `For comparison: ${formatPercent(SENATE_STUDY.rate)} of listings were inaccurate or unavailable in the ${SENATE_STUDY.label}.`,
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div aria-labelledby="score-title">
      <PageTitle id="score-title" kicker="Step three · The haunting scorecard" title="How haunted is your plan's directory?">
        <span className="text-parchment">{plan}</span>. Every lit window is a clinician you can actually reach. Every dark window is something lurking in the listing.
      </PageTitle>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <HauntedHouse tally={tally} label={`Haunted house with ${resolvedCount(tally)} windows: ${tally.alive} lit for Alive listings, ${ghostCount(tally)} dark for ghosts. ${summary}`} />
        </div>
        <Sheet className="lg:col-span-2">
          <p className="text-sm font-semibold text-iron">Your ghost rate</p>
          <p className="font-display text-6xl text-ink tabular-nums" aria-describedby="rate-summary">
            {rate === null ? "-" : formatPercent(rate)}
          </p>
          <p id="rate-summary" className="mt-1 text-ink">
            {summary}
          </p>

          <ul className="mt-5 grid grid-cols-2 gap-2 text-sm">
            {(["alive", "ghost", "phantom", "imposter", "haunting", "uncalled"] as const).map((s) => (
              <li key={s} className="flex items-center gap-2">
                <StatusIcon status={s} className="size-4 text-iron" />
                <span className="text-iron">{STATUS_LABEL[s]}</span>
                <span className="ml-auto font-semibold tabular-nums">{tally[s]}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 border-t border-iron/15 pt-4 text-sm text-iron">
            <p>
              For comparison, in a{" "}
              <a href={SENATE_STUDY.url} className="font-medium text-spirit underline" target="_blank" rel="noreferrer">
                {SENATE_STUDY.label}
              </a>
              , <strong className="text-ink">{formatPercent(SENATE_STUDY.rate)}</strong> of {SENATE_STUDY.listings} mental-health listings were inaccurate or unavailable. Only {SENATE_STUDY.usable} were in-network and accepting new patients.
            </p>
          </div>

          <div className="no-print mt-5 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void copy()}>
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy summary"}
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden /> Print
            </Button>
            {rate !== null && rate > 0 && (
              <LinkButton href="#/letters" variant="primary">
                Write the letters
              </LinkButton>
            )}
          </div>
        </Sheet>
      </div>
    </div>
  );
}
