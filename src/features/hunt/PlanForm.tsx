import { lazy, Suspense, useState } from "react";
import { ScanLine } from "lucide-react";
import { US_STATES } from "../../domain/npi/params";
import type { PlanType } from "../../domain/types";
import { useStore } from "../../lib/store";
import { Sheet } from "../../components/ui/Sheet";
import { Button } from "../../components/ui/Button";
import { IntlPlanForm } from "../regions/IntlPlanForm";

const CardScanPanel = lazy(() => import("../intake/CardScanPanel").then((m) => ({ default: m.CardScanPanel })));

export const PLAN_TYPE_LABEL: Record<PlanType, string> = {
  employer: "Through an employer (group plan)",
  marketplace: "Bought myself (ACA marketplace or direct)",
  medicare_advantage: "Medicare Advantage",
  medicaid: "Medicaid",
  unknown: "Not sure",
};

const STATES = [...US_STATES].sort();

/** The plan form for the active region. The US form below is unchanged; other regions use their own. */
export function PlanForm({ compact = false }: { compact?: boolean }) {
  const region = useStore((s) => s.region ?? "US");
  return region === "US" ? <UsPlanForm compact={compact} /> : <IntlPlanForm compact={compact} />;
}

function UsPlanForm({ compact = false }: { compact?: boolean }) {
  const planName = useStore((s) => s.planName);
  const planType = useStore((s) => s.planType);
  const stateCode = useStore((s) => s.stateCode);
  const setPlan = useStore((s) => s.setPlan);
  const [scanning, setScanning] = useState(false);
  return (
    <Sheet aria-labelledby="plan-title" className={compact ? "" : "mt-2"}>
      <h2 id="plan-title" className="text-xl">
        Your insurance plan
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-iron">It's on your insurance card. This tells the app which of your rights apply.</p>
        {!scanning && (
          <Button variant="secondary" onClick={() => setScanning(true)}>
            <ScanLine className="size-4" aria-hidden /> Scan your insurance card
          </Button>
        )}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-6">
        <label className="grid gap-1 text-sm font-medium sm:col-span-3">
          Plan name
          <input className="field" value={planName} onChange={(e) => setPlan({ planName: e.target.value })} placeholder="e.g. Evergreen Choice Silver PPO" />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">
          How do you get this plan?
          <select className="field" value={planType} onChange={(e) => setPlan({ planType: e.target.value as PlanType })}>
            {(Object.keys(PLAN_TYPE_LABEL) as PlanType[]).map((t) => (
              <option key={t} value={t}>
                {PLAN_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-1">
          State
          <select className="field" value={stateCode} onChange={(e) => setPlan({ stateCode: e.target.value })}>
            <option value="">Choose…</option>
            {STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {scanning && (
        <Suspense fallback={<p className="mt-4 text-sm text-iron">Lighting the candles…</p>}>
          <CardScanPanel onClose={() => setScanning(false)} />
        </Suspense>
      )}
    </Sheet>
  );
}
