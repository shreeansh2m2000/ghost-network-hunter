import { useReducedMotion } from "framer-motion";
import { MapPinned } from "lucide-react";
import { kmToMiles } from "../../domain/map/geo";
import { markerKindFor } from "../../domain/map/markers";
import type { Provider, Status } from "../../domain/types";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { focusHuntCard, huntCardHref } from "./hunt-link";
import { MarkerIcon } from "./MarkerIcon";
import { PLACEMENT_REASON, type Placement } from "./useCoordinates";

const km1 = (km: number) => (km < 10 ? km.toFixed(1) : String(Math.round(km)));

export type ListRow = { provider: Provider; status: Status; placement: Placement; km: number | null };

const miles = (km: number) => {
  const mi = kmToMiles(km);
  return mi < 10 ? mi.toFixed(1) : String(Math.round(mi));
};

/** The text list that carries everything the map shows. Always rendered. */
export function MapList({
  rows,
  originLabel,
  inHunt,
  onShow,
  unit = "mi",
  reasons = PLACEMENT_REASON,
}: {
  rows: ListRow[];
  originLabel: string | null;
  inHunt: boolean;
  onShow: (npi: string) => void;
  /** Distance unit; kilometres outside the US. */
  unit?: "mi" | "km";
  reasons?: Record<Exclude<Placement["kind"], "placed">, string>;
}) {
  const reduce = useReducedMotion() ?? false;
  return (
    <ol className="mt-4 divide-y divide-iron/15">
      {rows.map(({ provider: p, status, placement, km }) => (
        <li key={p.npi} className="flex gap-3 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-night" aria-hidden="true">
            <MarkerIcon kind={markerKindFor(status)} className="size-7" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-sans text-base font-semibold text-ink">
              {p.name}
              {p.credential && <span className="text-sm font-normal text-iron">, {p.credential}</span>}
            </h3>
            <div className="mt-1">
              <StatusBadge status={status} />
            </div>
            {p.address && (
              <p className="mt-1 text-sm text-iron">
                {unit === "mi" ? `${p.address.line1}, ${p.address.city}, ${p.address.state} ${p.address.zip}` : [p.address.line1, p.address.city, [p.address.state, p.address.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}
              </p>
            )}
            {km !== null && originLabel && (
              <p className="text-sm font-medium text-ink">
                {unit === "mi" ? `${miles(km)} mi` : `${km1(km)} km`} from {originLabel}
              </p>
            )}
            {placement.kind !== "placed" && <p className="mt-1 text-sm italic text-silver">{reasons[placement.kind]}</p>}
            <div className="mt-1.5 flex flex-wrap gap-x-4">
              {placement.kind === "placed" && (
                <button
                  type="button"
                  onClick={() => onShow(p.npi)}
                  aria-label={`Show ${p.name} on the map`}
                  className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-ink underline-offset-4 hover:underline"
                >
                  <MapPinned className="size-4" aria-hidden /> Show on map
                </button>
              )}
              {inHunt && (
                <a
                  href={huntCardHref(p.npi)}
                  onClick={() => focusHuntCard(p.npi, { reduceMotion: reduce })}
                  aria-label={`Open the hunt card for ${p.name}`}
                  className="inline-flex min-h-10 items-center text-sm font-medium text-ink underline underline-offset-4"
                >
                  Open hunt card
                </a>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
