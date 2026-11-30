import { useId, useRef, useState, type FormEvent } from "react";
import { LocateFixed } from "lucide-react";
import type { LatLng } from "../../domain/map/geo";
import { FIXTURE_ZIPS } from "../../fixtures/map/coords";
import { Button } from "../../components/ui/Button";
import { GeocodeError, geocodeZip } from "./geocode-client";

export type Origin = { at: LatLng; label: string };

/**
 * "Distance from my ZIP". The ZIP goes through /api/geocode (or the bundled demo ZIPs).
 * Device location is used only when asked for, and stays in memory on this device: it is never sent or saved.
 */
export function DistanceControls({ origin, onOrigin, demo }: { origin: Origin | null; onOrigin: (o: Origin | null) => void; demo: boolean }) {
  const [zip, setZip] = useState("");
  const [busy, setBusy] = useState<"zip" | "geo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const errId = useId();
  const zipId = useId();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const z = zip.trim();
    if (!/^\d{5}$/.test(z)) {
      setError("Enter a 5-digit ZIP code.");
      return;
    }
    setError(null);
    const known = FIXTURE_ZIPS[z];
    if (known) return onOrigin({ at: known, label: `ZIP ${z}` });
    if (demo) {
      setError(`Demo mode only knows a few Denver-area ZIP codes, such as ${Object.keys(FIXTURE_ZIPS).slice(0, 3).join(", ")}.`);
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy("zip");
    try {
      const at = await geocodeZip(z, ctrl.signal);
      if (at) onOrigin({ at, label: `ZIP ${z}` });
      else setError(`The Census doesn't have a location for ZIP ${z}.`);
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError(err instanceof GeocodeError ? err.message : "Couldn't look up that ZIP code.");
    } finally {
      setBusy(null);
    }
  };

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      setError("This browser can't share a location. Try a ZIP code instead.");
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
        setError("Location wasn't shared. You can use a ZIP code instead.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
        <label htmlFor={zipId} className="grid gap-1 text-sm font-medium text-ink">
          Sort by distance from ZIP
          <input
            id={zipId}
            className="field w-32"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={zip}
            onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errId : undefined}
            placeholder="80203"
          />
        </label>
        <Button type="submit" disabled={busy !== null} aria-busy={busy === "zip"}>
          {busy === "zip" ? "Looking up…" : "Sort"}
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
