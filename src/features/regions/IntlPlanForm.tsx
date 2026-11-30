import { useMemo, useState } from "react";
import { countryName, countryOptions } from "../../domain/regions/countries";
import { useStore } from "../../lib/store";
import { Button } from "../../components/ui/Button";
import { Sheet } from "../../components/ui/Sheet";
import { switchRegion, useRegion } from "./region";

/** The plan form outside the US: insurer, kind of cover, TPA where asked, and state/province or country. */
export function IntlPlanForm({ compact = false }: { compact?: boolean }) {
  const region = useRegion();
  const planName = useStore((s) => s.planName);
  const planType = useStore((s) => s.intlPlanType ?? "unknown");
  const tpaName = useStore((s) => s.tpaName ?? "");
  const stateCode = useStore((s) => s.stateCode);
  const setPlan = useStore((s) => s.setPlan);
  const known = region.planTypes.some((p) => p.id === planType) ? planType : "unknown";
  // Options that share a label are one choice with a follow-up question (Canada: insured or self-funded?).
  const groups = useMemo(() => {
    const out: { label: string; ids: string[]; pick: string }[] = [];
    for (const p of region.planTypes) {
      const g = out.find((x) => x.label === p.label);
      if (g) g.ids.push(p.id);
      else out.push({ label: p.label, ids: [p.id], pick: p.id });
    }
    for (const g of out) {
      // Default the follow-up to "Not sure", so the app never assumes the answer.
      const unsure = region.planTypes.find((p) => g.ids.includes(p.id) && p.sub?.label === "Not sure");
      if (unsure) g.pick = unsure.id;
    }
    return out;
  }, [region]);
  const group = groups.find((g) => g.ids.includes(known));
  const current = region.planTypes.find((p) => p.id === known);

  return (
    <Sheet aria-labelledby="plan-title" className={compact ? "" : "mt-2"}>
      <h2 id="plan-title" className="text-xl">
        Your insurance plan
      </h2>
      <p className="text-sm text-iron">It's on your policy document or insurance card. This tells the app which letters fit your cover.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-6">
        <label className="grid gap-1 text-sm font-medium sm:col-span-3">
          {region.insurerLabel}
          <input className="field" value={planName} onChange={(e) => setPlan({ planName: e.target.value })} placeholder={region.insurerPlaceholder} />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-3">
          How are you covered?
          <select className="field" value={group?.pick ?? known} onChange={(e) => setPlan({ intlPlanType: e.target.value })}>
            {groups.map((g) => (
              <option key={g.pick} value={g.pick}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        {current?.sub && group && (
          <label className="grid gap-1 text-sm font-medium sm:col-span-3">
            {current.sub.question}
            <select className="field" value={known} onChange={(e) => setPlan({ intlPlanType: e.target.value })}>
              {group.ids.map((id) => (
                <option key={id} value={id}>
                  {region.planTypes.find((p) => p.id === id)?.sub?.label ?? id}
                </option>
              ))}
            </select>
          </label>
        )}
        {region.askTpa && (
          <label className="grid gap-1 text-sm font-medium sm:col-span-3">
            <span>
              TPA name <span className="font-normal text-silver">(optional: the third-party administrator on your e-card)</span>
            </span>
            <input className="field" value={tpaName} onChange={(e) => setPlan({ tpaName: e.target.value })} />
          </label>
        )}
        {region.divisions && (
          <label className="grid gap-1 text-sm font-medium sm:col-span-3">
            {region.divisions.label}
            <select className="field" value={stateCode} onChange={(e) => setPlan({ stateCode: e.target.value })}>
              <option value="">Choose…</option>
              {region.divisions.list.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {region.id === "OTHER" && <CountryField />}
      </div>
    </Sheet>
  );
}

/** Country picker for "Other country". Each country keeps its own hunt, so changing it never mixes listings. */
export function CountryField({ className = "sm:col-span-3" }: { className?: string }) {
  const country = useStore((s) => s.country ?? "");
  const count = useStore((s) => s.order.length);
  const options = useMemo(() => countryOptions(), []);
  const [pending, setPending] = useState<string | null>(null);

  const choose = (cc: string) => {
    if (!cc || cc === country) return;
    // No country yet, or nothing to keep apart: set it on this hunt.
    if (!country || count === 0) {
      useStore.setState({ country: cc });
      return;
    }
    setPending(cc);
  };

  return (
    <div className={`grid gap-1 ${className}`}>
      <label className="grid gap-1 text-sm font-medium">
        Country
        <select className="field" value={pending ?? country} onChange={(e) => choose(e.target.value)} aria-describedby={pending ? "country-warning" : undefined}>
          <option value="">Choose…</option>
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      {pending && (
        <div id="country-warning" role="alert" className="mt-1 rounded-sm border border-iron/30 bg-white/60 p-3 text-sm text-ink">
          <p>
            Your {countryName(country)} hunt has {count} listing{count === 1 ? "" : "s"}. It stays saved on this device, and comes back if you choose {countryName(country)} again.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              onClick={() => {
                switchRegion("OTHER", pending);
                setPending(null);
              }}
            >
              Start a {countryName(pending)} hunt
            </Button>
            <Button variant="secondary" onClick={() => setPending(null)}>
              Keep {countryName(country)}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
