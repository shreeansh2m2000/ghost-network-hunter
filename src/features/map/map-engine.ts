// The only module that imports maplibre-gl. It is reached through `import("./map-engine")`, so MapLibre and its CSS
// load in their own chunk, only when a map is actually shown.
import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type LngLatBoundsLike, type StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { nightCartographer, offlineStyle, type StyleLike } from "../../domain/map/restyle";

export const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
const STYLE_TIMEOUT_MS = 6000;

export type EngineMap = MapLibreMap;

// MapLibre finds its worker next to its own module by default, which Vite's bundling moves. Point it at the real file.
setWorkerUrl(workerUrl);

/** The OpenFreeMap dark style, recoloured for the night ledger. Falls back to a plain night chart when offline. */
export async function loadStyle(fetchImpl: typeof fetch = fetch): Promise<{ style: StyleSpecification; offline: boolean }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), STYLE_TIMEOUT_MS);
  try {
    const res = await fetchImpl(STYLE_URL, { signal: ctrl.signal });
    if (!res.ok) throw new Error("style");
    const raw = (await res.json()) as StyleLike;
    if (!raw || !Array.isArray(raw.layers)) throw new Error("style");
    return { style: nightCartographer(raw) as unknown as StyleSpecification, offline: false };
  } catch {
    return { style: offlineStyle() as unknown as StyleSpecification, offline: true };
  } finally {
    clearTimeout(timer);
  }
}

export type CreateOptions = {
  container: HTMLElement;
  bounds: LngLatBoundsLike | null;
  reduceMotion: boolean;
  /** Where to look when there are no points. Defaults to the continental US. */
  view?: { center: [number, number]; zoom: number };
};

export async function createMap({ container, bounds, reduceMotion, view }: CreateOptions): Promise<{ map: MapLibreMap; offline: boolean }> {
  const { style, offline } = await loadStyle();
  const map = new MapLibreMap({
    container,
    style,
    ...(bounds ? { bounds, fitBoundsOptions: { padding: 64, maxZoom: 13 } } : { center: view?.center ?? ([-98.6, 39.5] as [number, number]), zoom: view?.zoom ?? 3.4 }),
    attributionControl: false, // the page shows the OpenFreeMap / OpenMapTiles / OpenStreetMap credit itself
    fadeDuration: reduceMotion ? 0 : 200,
    minZoom: 2,
    maxZoom: 17,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    maxPitch: 0,
    renderWorldCopies: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  map.getCanvas().setAttribute("aria-label", "Map. Use the arrow keys to pan, and plus or minus to zoom.");
  return { map, offline };
}
