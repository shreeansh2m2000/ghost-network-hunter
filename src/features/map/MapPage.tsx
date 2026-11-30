import { useEntries } from "../../lib/derived";
import { useStore } from "../../lib/store";
import { LinkButton } from "../../components/ui/Button";
import { PageTitle, Sheet } from "../../components/ui/Sheet";
import { HauntedMap } from "./HauntedMap";
import { useRegion } from "../regions/region";

/** #/map: every listing in the hunt on the haunted map. Lazy-load it; MapLibre itself loads only when the map mounts. */
export function MapPage() {
  const entries = useEntries();
  const isSample = useStore((s) => s.isSample);
  const region = useRegion();

  return (
    <div aria-labelledby="map-title">
      <PageTitle id="map-title" kicker="The haunted map" title="Where the ghosts gather">
        Each listing wears its costume on the map: a lit candle for the clinicians you can reach, a fading spirit for the ghosts. Use it to spot the dead streets, then call
        the nearest candles first.
      </PageTitle>

      {isSample && (
        <p className="mb-4 rounded-sm border border-candle/40 bg-candle/10 px-4 py-2 text-sm text-parchment">
          You're looking at a <strong>sample hunt</strong>. The clinicians are fictional, placed at ordinary {region.id === "US" ? "Denver-area" : (region.sampleCities ?? "local")} addresses.
        </p>
      )}

      {entries.length === 0 ? (
        <Sheet>
          <p className="font-display text-xl">Nothing to map yet.</p>
          <p className="mt-1 text-iron">Add clinicians to your hunt, and they'll appear on the map.</p>
          <LinkButton href="#/summon" className="mt-4">
            Find clinicians
          </LinkButton>
        </Sheet>
      ) : (
        <HauntedMap entries={entries} />
      )}
    </div>
  );
}

export default MapPage;
