import { useId, useMemo, useState } from "react";
import { sortByDistance } from "../../domain/map/geo";
import { markerKindFor } from "../../domain/map/markers";
import type { Provider, Status } from "../../domain/types";
import { useStore } from "../../lib/store";
import { Button } from "../../components/ui/Button";
import { DistanceControls, type Origin } from "./DistanceControls";
import { MapCanvas, type MapItem, type SelectRequest } from "./MapCanvas";
import { MapLegend } from "./MapLegend";
import { MapList, type ListRow } from "./MapList";
import { MarkerPopup } from "./MarkerPopup";
import { useCoordinates } from "./useCoordinates";
import { useCountryCode, useRegion } from "../regions/region";
import { INTL_PLACEMENT_REASON, useIntlCoordinates } from "../regions/useIntlCoordinates";
import { IntlDistanceControls } from "../regions/IntlDistanceControls";

const NONE: readonly Provider[] = [];

/** Anything with a provider; hunt entries carry a status, search results default to "Not called yet". */
export type MapEntry = { provider: Provider; status?: Status };

type Props = {
  entries: readonly MapEntry[];
  /** Show "Open hunt card" links. True for hunt entries; set false for search results that aren't in the hunt. */
  inHunt?: boolean;
};

/**
 * The haunted map: themed markers on a night chart, a legend, and a text list with the same information.
 * The map is an enhancement; the list always works on its own.
 */
export function HauntedMap({ entries, inHunt = true }: Props) {
  const demo = useStore((s) => s.demo);
  const providers = useMemo(() => entries.map((e) => e.provider), [entries]);
  // Outside the US, addresses go to OpenStreetMap Nominatim instead of the US Census. Both hooks always run; the
  // unused one gets no providers and does nothing.
  const region = useRegion();
  const intl = region.geocoder === "nominatim";
  const countrycodes = useCountryCode();
  const census = useCoordinates(intl ? NONE : providers, { demo });
  const nominatim = useIntlCoordinates(intl ? providers : NONE, { demo, countrycodes });
  const { placements, pending, error, retry } = intl ? nominatim : census;
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [selectRequest, setSelectRequest] = useState<SelectRequest>(null);
  const noteId = useId();
  const listTitleId = useId();

  const byNpi = useMemo(() => new Map(entries.map((e) => [e.provider.npi, e])), [entries]);

  const items: MapItem[] = useMemo(
    () =>
      entries.flatMap((e) => {
        const pl = placements[e.provider.npi];
        if (pl?.kind !== "placed") return [];
        const status = e.status ?? "uncalled";
        return [{ npi: e.provider.npi, name: e.provider.name, status, kind: markerKindFor(status), at: pl.at }];
      }),
    [entries, placements],
  );

  const rows: ListRow[] = useMemo(() => {
    const base = entries.map((e) => ({
      provider: e.provider,
      status: e.status ?? ("uncalled" as Status),
      placement: placements[e.provider.npi] ?? ({ kind: "pending" } as const),
    }));
    if (!origin) return base.map((r) => ({ ...r, km: null }));
    return sortByDistance(base, origin.at, (r) => (r.placement.kind === "placed" ? r.placement.at : null)).map(({ item, km }) => ({ ...item, km }));
  }, [entries, placements, origin]);

  const placed = items.length;

  if (entries.length === 0) {
    return <p className="text-smoke">No listings to map yet. Add clinicians to your hunt, and they'll appear here.</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div>
        <p id={noteId} className="mb-2 text-sm text-smoke">
          <span className="sr-only">The map is a visual extra. </span>
          Every listing on the map is also in the list, with the same details.
        </p>
        <div role="region" aria-label="Map of your listings" aria-describedby={noteId}>
          <MapCanvas
            items={items}
            origin={origin?.at ?? null}
            originLabel={origin?.label === "your location" ? "You" : origin?.label}
            selectRequest={selectRequest}
            defaultView={intl ? region.mapView : undefined}
            renderPopup={(npi) => {
              const e = byNpi.get(npi);
              return e ? <MarkerPopup provider={e.provider} status={e.status ?? "uncalled"} inHunt={inHunt} /> : null;
            }}
          />
        </div>
        <MapLegend />
        {intl && (
          <p className="mt-2 text-xs text-smoke">
            Addresses are located with OpenStreetMap Nominatim, one at a time.{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-ghostlight underline">
              © OpenStreetMap contributors
            </a>
          </p>
        )}
      </div>

      <section aria-labelledby={listTitleId} className="sheet self-start p-5">
        <h2 id={listTitleId} className="text-xl text-ink">
          Listings
        </h2>
        <p role="status" className="mt-1 text-sm text-iron">
          {placed} of {entries.length} on the map.
          {pending > 0 && ` Finding ${pending} ${pending === 1 ? "address" : "addresses"}…`}
        </p>
        {error && (
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-crimson">
            {error}
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          </p>
        )}
        <div className="mt-4 border-t border-iron/15 pt-4">
          {intl ? (
            <IntlDistanceControls origin={origin} onOrigin={setOrigin} demo={demo} region={region} countrycodes={countrycodes} />
          ) : (
            <DistanceControls origin={origin} onOrigin={setOrigin} demo={demo} />
          )}
        </div>
        <MapList
          rows={rows}
          originLabel={origin?.label ?? null}
          inHunt={inHunt}
          {...(intl ? { unit: "km" as const, reasons: INTL_PLACEMENT_REASON } : {})}
          onShow={(npi) => setSelectRequest((r) => ({ npi, nonce: (r?.nonce ?? 0) + 1 }))}
        />
      </section>
    </div>
  );
}

export default HauntedMap;
