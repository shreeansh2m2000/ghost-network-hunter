import { US_STATES } from "../../domain/npi/params";
import type { PlanType } from "../../domain/types";
import { useStore } from "../../lib/store";
import { Sheet } from "../../components/ui/Sheet";

export const PLAN_TYPE_LABEL: Record<PlanType, string> = {
  employer: "Through an employer (group plan)",
  marketplace: "Bought myself (ACA marketplace or direct)",
  medicare_advantage: "Medicare Advantage",
  medicaid: "Medicaid",
  unknown: "Not sure",
};

const STATES = [...US_STATES].sort();

export function PlanForm({ compact = false }: { compact?: boolean }) {
  const planName = useStore((s) => s.planName);
  const planType = useStore((s) => s.planType);
  const stateCode = useStore((s) => s.stateCode);
  const setPlan = useStore((s) => s.setPlan);
  return (
    <Sheet aria-labelledby="plan-title" className={compact ? "" : "mt-2"}>
      <h2 id="plan-title" className="text-xl">
        Your insurance plan
      </h2>
      <p className="text-sm text-iron">It's on your insurance card. This tells the app which of your rights apply.</p>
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
    </Sheet>
  );
}
