import { useId, useState, type FormEvent } from "react";
import { Check, Plus } from "lucide-react";
import { buildManualProvider, emptyManualFields, manualId, type ManualErrors, type ManualFields } from "../../domain/regions/manual-provider";
import { newId, useStore } from "../../lib/store";
import { navigate } from "../../lib/router";
import { Button, LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { REGION_SAMPLES } from "../../fixtures/regions";
import { CountryField } from "./IntlPlanForm";
import { usePlaceName, useRegion } from "./region";
import { enterDemo } from "../demo/demo-session";

/**
 * Summon outside the US. There is no free public registry of clinicians to search, so listings from the insurer's
 * list are typed in by hand (or read from a screenshot on #/import). Each gets an id like IN-<uuid>, never an NPI.
 */
export function ManualSummonPage() {
  const region = useRegion();
  const place = usePlaceName();
  const country = useStore((s) => s.country ?? "");
  const stateCode = useStore((s) => s.stateCode);
  const count = useStore((s) => s.order.length);
  const addProvider = useStore((s) => s.addProvider);
  const [f, setF] = useState<ManualFields>(() => emptyManualFields(stateCode));
  const [errors, setErrors] = useState<ManualErrors>({});
  const [added, setAdded] = useState<string | null>(null);
  const formId = useId();
  const needsCountry = region.id === "OTHER" && !country;
  const term = region.directoryTerm;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (region.id === "US") return;
    const r = buildManualProvider({ ...f, typeId: f.typeId || region.providerTypes[0]!.id }, region, manualId(region.id, newId()));
    if (!r.ok) {
      setErrors(r.errors);
      setAdded(null);
      const first = Object.keys(r.errors)[0];
      if (first) document.getElementById(`${formId}-${first}`)?.focus();
      return;
    }
    addProvider(r.provider);
    setErrors({});
    setAdded(r.provider.name);
    setF({ ...emptyManualFields(f.division), typeId: f.typeId, city: f.city });
  };

  const field = (key: keyof ManualFields) => ({
    id: `${formId}-${key}`,
    value: f[key],
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${formId}-${key}-error` : undefined,
    onChange: (e: { target: { value: string } }) => setF({ ...f, [key]: e.target.value }),
  });
  const err = (key: keyof ManualFields) =>
    errors[key] ? (
      <span id={`${formId}-${key}-error`} className="text-sm font-medium text-crimson">
        {errors[key]}
      </span>
    ) : null;

  return (
    <div aria-labelledby="summon-title">
      <PageTitle id="summon-title" kicker="Step one · Summon" title="Add the listings you want to check">
        {place.charAt(0).toUpperCase() + place.slice(1)} has no free public registry to search, so add doctors, clinics and hospitals from your {term} by hand. Copy each one exactly as the list shows it.
      </PageTitle>

      <div className="no-print -mt-2 mb-6 flex flex-wrap items-center gap-3 text-sm text-smoke">
        <LinkButton href="#/import" variant="candle">
          Import from a screenshot
        </LinkButton>
        <span>Have a screenshot of your {term}? The spirits can read it for you.</span>
        {REGION_SAMPLES[region.id] && (
          <Button
            variant="secondary"
            className="!border-smoke/50 !text-parchment hover:!bg-white/5"
            onClick={() => {
              enterDemo(region.id);
              navigate("hunt");
            }}
          >
            {region.id === "OTHER" ? "Try the sample hunt (Germany)" : `Try the ${region.label} sample hunt`}
          </Button>
        )}
      </div>

      {needsCountry ? (
        <Sheet>
          <h2 className="text-xl">First, which country is your cover in?</h2>
          <p className="mt-1 text-sm text-iron">The app uses it to check phone numbers and find addresses on the map.</p>
          <div className="mt-3 max-w-sm">
            <CountryField className="" />
          </div>
        </Sheet>
      ) : (
        <Sheet className="ledger-rule">
          <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-6" aria-labelledby={`${formId}-title`}>
            <h2 id={`${formId}-title`} className="text-xl sm:col-span-6">
              New listing
            </h2>
            <label className="grid gap-1 text-sm font-medium sm:col-span-4">
              <span>
                Doctor, clinic or hospital name <span aria-hidden="true">*</span>
              </span>
              <input className="field" {...field("name")} aria-required="true" autoComplete="off" placeholder="e.g. Dr. A. Rao" />
              {err("name")}
            </label>
            <label className="grid gap-1 text-sm font-medium sm:col-span-2">
              Type
              <select className="field" {...field("typeId")} value={f.typeId || region.providerTypes[0]!.id}>
                {region.providerTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium sm:col-span-2">
              <span>
                Phone <span aria-hidden="true">*</span>
              </span>
              <input className="field" {...field("phone")} aria-required="true" type="tel" inputMode="tel" autoComplete="off" placeholder={region.phone.placeholder} />
              {err("phone")}
            </label>
            <label className="grid gap-1 text-sm font-medium sm:col-span-4">
              <span>
                Address <span className="font-normal text-silver">(optional)</span>
              </span>
              <input className="field" {...field("line1")} autoComplete="off" />
            </label>
            <label className="grid gap-1 text-sm font-medium sm:col-span-2">
              <span>
                City or town <span aria-hidden="true">*</span>
              </span>
              <input className="field" {...field("city")} aria-required="true" autoComplete="off" />
              {err("city")}
            </label>
            {region.divisions && (
              <label className="grid gap-1 text-sm font-medium sm:col-span-2">
                <span>
                  {region.divisions.label} <span aria-hidden="true">*</span>
                </span>
                <select className="field" {...field("division")} aria-required="true">
                  <option value="">Choose…</option>
                  {region.divisions.list.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
                {err("division")}
              </label>
            )}
            <label className="grid gap-1 text-sm font-medium sm:col-span-2">
              <span>
                {region.postal.label} {region.postal.required ? <span aria-hidden="true">*</span> : <span className="font-normal text-silver">(optional)</span>}
              </span>
              <input
                className="field"
                {...field("postal")}
                aria-required={region.postal.required ? "true" : undefined}
                inputMode={region.postal.numeric ? "numeric" : "text"}
                maxLength={12}
                autoComplete="off"
                placeholder={region.postal.placeholder}
              />
              {err("postal")}
            </label>
            <div className="flex flex-wrap items-end gap-3 sm:col-span-6">
              <Button type="submit">
                <Plus className="size-4" aria-hidden /> Add to hunt
              </Button>
              <span className="text-xs text-silver">
                <span aria-hidden="true">*</span> Required
              </span>
            </div>
          </form>
        </Sheet>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3" role="status" aria-live="polite">
        {added && (
          <p className="flex items-center gap-2 font-medium text-parchment">
            <Check className="size-4 text-candle" aria-hidden /> Added {added} to your hunt.
          </p>
        )}
        {count > 0 && (
          <LinkButton href="#/hunt" variant="candle">
            Go to your hunt ({count})
          </LinkButton>
        )}
      </div>
    </div>
  );
}
