import { useId, useRef, useState, type FormEvent } from "react";
import { LocateFixed } from "lucide-react";
import type { RegionConfig } from "../../domain/regions";
import { Button } from "../../components/ui/Button";
import type { Origin } from "../map/DistanceControls";
import { IntlGeocodeError, geocodeIntlPostal } from "./geocode-intl-client";

/**
 * "Distance from my postal code" outside the US. The code goes through /api/geocode-intl (OpenStreetMap Nominatim).
 * Device location is used only when asked for, and stays in memory on this device: it is never sent or saved.
 */
export function IntlDistanceControls({
  origin,
  onOrigin,
  demo,
  region,
  countrycodes,
}: {
  origin: Origin | null;
  onOrigin: (o: Origin | null) => void;
  demo: boolean;
  region: RegionConfig;
  countrycodes: string;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"postal" | "geo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const errId = useId();
  const inputId = useId();
  const label = region.postal.label;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const norm = region.postal.normalise(code);
    if (!norm) {
      setError(region.postal.error);
      return;
    }
    if (demo) {
      setError(`Demo mode doesn't look up ${label.toLowerCase()}s. Use your location instead, or turn demo mode off.`);
      return;
    }
    if (!/^[a-z]{2}$/.test(countrycodes)) {
      setError("Choose your country in the plan details first.");
      return;
    }
    setError(null);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy("postal");
    try {
      const at = await geocodeIntlPostal(countrycodes, norm, ctrl.signal);
      if (at) onOrigin({ at, label: norm });
      else setError(`OpenStreetMap doesn't have a location for ${norm}.`);
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError(err instanceof IntlGeocodeError ? err.message : `Couldn't look up that ${label.toLowerCase()}.`);
    } finally {
      setBusy(null);
    }
  };

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      setError(`This browser can't share a location. Try a ${label.toLowerCase()} instead.`);
      return;
    }
    setError(null);
    setBusy("geo");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(null);
        onOrigin({ at: { lat: pos.coords.latitude, lng: pos.coords.longitude }, label: "your location" });
      },
      () => {
        setBusy(null);
        setError(`Location wasn't shared. You can use a ${label.toLowerCase()} instead.`);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
        <label htmlFor={inputId} className="grid gap-1 text-sm font-medium text-ink">
          Sort by distance from {label}
          <input
            id={inputId}
            className="field w-36"
            inputMode={region.postal.numeric ? "numeric" : "text"}
            autoComplete="postal-code"
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errId : undefined}
            placeholder={region.postal.placeholder}
          />
        </label>
        <Button type="submit" disabled={busy !== null} aria-busy={busy === "postal"}>
          {busy === "postal" ? "Looking up…" : "Sort"}
        </Button>
      </form>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button variant="secondary" onClick={useMyLocation} disabled={busy !== null} aria-busy={busy === "geo"}>
          <LocateFixed className="size-4" aria-hidden /> {busy === "geo" ? "Finding you…" : "Use my location"}
        </Button>
        <span className="text-xs text-silver">Your location stays on this device.</span>
      </div>
      {error && (
        <p id={errId} className="mt-2 text-sm text-crimson">
          {error}
        </p>
      )}
      <div role="status" className="mt-2 text-sm text-iron">
        {origin && (
          <span className="flex flex-wrap items-center gap-2">
            Sorted by distance from {origin.label}.
            <button type="button" onClick={() => onOrigin(null)} className="min-h-9 font-medium text-ink underline underline-offset-4">
              Clear
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
