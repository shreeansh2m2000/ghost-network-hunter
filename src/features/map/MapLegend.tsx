import type { MarkerKind } from "../../domain/map/markers";
import { MarkerIcon } from "./MarkerIcon";
import { useRegion } from "../regions/region";

const LEGEND: Record<MarkerKind, { label: string; meaning: string }> = {
  alive: { label: "Alive", meaning: "a lit candle: answered, in-network and accepting" },
  ghost: { label: "Ghost", meaning: "a fading spirit: dead number, or never answered" },
  phantom: { label: "Phantom", meaning: "mist: real, but not taking new patients" },
  imposter: { label: "Imposter", meaning: "a crimson mask: listed in-network, but isn't" },
  keyhole: { label: "Not resolved yet", meaning: "a keyhole: not called yet, or still haunting" },
};

const ORDER: MarkerKind[] = ["alive", "ghost", "phantom", "imposter", "keyhole"];

export function MapLegend() {
  const region = useRegion();
  // Region wording for the Imposter's meaning (e.g. Canada: not covered under my plan). The US keeps its own.
  const imposter = region.statusMeanings?.imposter;
  const meaning = (k: MarkerKind) => (k === "imposter" && imposter ? `a crimson mask: ${imposter.replace(/\.$/, "").toLowerCase()}` : LEGEND[k].meaning);
  return (
    <section aria-labelledby="map-legend-title" className="mt-3 rounded-sm border border-white/10 bg-night/60 px-4 py-3">
      <h2 id="map-legend-title" className="font-display text-base text-parchment">
        Legend
      </h2>
      <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm text-smoke sm:grid-cols-2">
        {ORDER.map((k) => (
          <li key={k} className="flex items-center gap-2">
            <MarkerIcon kind={k} className="size-7 shrink-0" />
            <span>
              <strong className="font-semibold text-parchment">{LEGEND[k].label}</strong>, {meaning(k)}
            </span>
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-parchment/70 bg-night px-2 text-xs font-semibold tabular-nums text-parchment">
            <span className="inline-flex items-center">
              <MarkerIcon kind="ghost" className="size-4" />3
            </span>
            <span className="inline-flex items-center">
              <MarkerIcon kind="alive" className="size-4" />1
            </span>
          </span>
          <span>
            <strong className="font-semibold text-parchment">Cluster</strong>, listings close together. Select it to zoom in.
          </span>
        </li>
      </ul>
    </section>
  );
}
