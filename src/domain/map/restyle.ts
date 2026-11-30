// Recolours the OpenFreeMap "dark" style into the old-cartographer-at-night palette. Pure: returns a copy.

export const NIGHT_PALETTE = {
  night: "#14110F",
  land: "#1A1714",
  park: "#1B1A13",
  water: "#161C20",
  waterway: "#1E262B",
  building: "#1E1915",
  buildingEdge: "#2A231D",
  minorRoad: "#3D3530",
  path: "#3D3530",
  majorRoad: "#5C4A36",
  casing: "#2A221B",
  motorway: "#7A5F40",
  rail: "#2E2823",
  boundary: "#6E675F",
  labelMajor: "#E8E0D0",
  labelMinor: "#B9B2A6",
  labelRoad: "#8F8578",
  labelWater: "#6F8AA3",
  halo: "#14110F",
} as const;

type Paint = Record<string, unknown>;
export type StyleLayerLike = { id: string; type: string; paint?: Paint; layout?: Record<string, unknown>; [k: string]: unknown };
export type StyleLike = { layers: StyleLayerLike[]; [k: string]: unknown };

const P = NIGHT_PALETTE;

/** Paint overrides for a layer, chosen by id first and then by type. */
function paintFor(id: string, type: string): Paint | null {
  const has = (...parts: string[]) => parts.some((p) => id.includes(p));
  if (type === "background") return { "background-color": P.night };
  if (type === "fill") {
    if (has("water")) return { "fill-color": P.water };
    if (has("building")) return { "fill-color": P.building, "fill-outline-color": P.buildingEdge };
    if (has("park", "wood", "grass")) return { "fill-color": P.park };
    if (has("aeroway", "road", "pier")) return { "fill-color": P.land };
    return { "fill-color": P.land };
  }
  if (type === "line") {
    if (has("waterway")) return { "line-color": P.waterway };
    if (has("boundary")) return { "line-color": P.boundary, "line-opacity": 0.55 };
    if (has("rail")) return { "line-color": id.includes("dash") ? P.night : P.rail };
    if (has("casing")) return { "line-color": P.casing };
    if (has("motorway")) return { "line-color": P.motorway };
    if (has("major", "runway")) return { "line-color": P.majorRoad };
    if (has("path")) return { "line-color": P.path };
    return { "line-color": P.minorRoad };
  }
  if (type === "symbol") {
    const base = { "text-halo-color": P.halo, "text-halo-width": 1.2, "text-halo-blur": 0.4 };
    if (has("water")) return { ...base, "text-color": P.labelWater };
    if (has("highway", "road")) return { ...base, "text-color": P.labelRoad };
    if (has("city", "state", "country", "town")) return { ...base, "text-color": P.labelMajor };
    return { ...base, "text-color": P.labelMinor };
  }
  return null;
}

/** Returns a recoloured copy of the style. Total over any layer list: unknown layer types are kept untouched. */
export function nightCartographer<S extends StyleLike>(style: S): S {
  const layers = Array.isArray(style.layers) ? style.layers : [];
  return {
    ...style,
    layers: layers.map((layer) => {
      if (!layer || typeof layer !== "object") return layer;
      const id = typeof layer.id === "string" ? layer.id : "";
      const type = typeof layer.type === "string" ? layer.type : "";
      const over = paintFor(id, type);
      if (!over) return layer;
      const paint: Paint = { ...(layer.paint && typeof layer.paint === "object" ? layer.paint : {}), ...over };
      // Flat colours replace the style's zoom expressions and texture patterns, so the palette stays consistent.
      delete paint["fill-pattern"];
      return { ...layer, paint };
    }),
  };
}

/** Used when the tile style can't be fetched (offline): a plain night chart, the markers still show. */
export function offlineStyle(): StyleLike & { version: 8; sources: Record<string, never> } {
  return { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": P.night } }] };
}
