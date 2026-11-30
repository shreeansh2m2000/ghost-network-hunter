import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { NIGHT_PALETTE, nightCartographer, offlineStyle, type StyleLike } from "./restyle";

const sample: StyleLike = {
  version: 8,
  layers: [
    { id: "background", type: "background", paint: { "background-color": "rgb(12,12,12)" } },
    { id: "water", type: "fill", paint: { "fill-color": "rgb(27,27,29)" } },
    { id: "landcover_wood", type: "fill", paint: { "fill-color": "#202020", "fill-pattern": "wood" } },
    { id: "highway_minor", type: "line", paint: { "line-color": "#181818", "line-width": 2 } },
    { id: "highway_motorway_inner", type: "line", paint: { "line-color": ["interpolate", ["linear"], ["zoom"], 5, "#fff", 6, "#000"] } },
    { id: "place_city", type: "symbol", paint: { "text-color": "#656565" } },
    { id: "hillshade", type: "raster" },
  ],
};

describe("nightCartographer (Haunted map Req 3.2)", () => {
  it("paints the night palette onto land, water, roads and labels", () => {
    const out = nightCartographer(sample);
    const paint = (id: string) => out.layers.find((l) => l.id === id)!.paint ?? {};
    expect(paint("background")["background-color"]).toBe(NIGHT_PALETTE.night);
    expect(paint("water")["fill-color"]).toBe(NIGHT_PALETTE.water);
    expect(paint("landcover_wood")["fill-pattern"]).toBeUndefined();
    expect(paint("highway_minor")).toMatchObject({ "line-color": NIGHT_PALETTE.minorRoad, "line-width": 2 });
    expect(paint("highway_motorway_inner")["line-color"]).toBe(NIGHT_PALETTE.motorway);
    expect(paint("place_city")["text-color"]).toBe(NIGHT_PALETTE.labelMajor);
    expect(out.layers.find((l) => l.id === "hillshade")).toEqual({ id: "hillshade", type: "raster" });
  });

  it("does not mutate its input", () => {
    const before = JSON.stringify(sample);
    nightCartographer(sample);
    expect(JSON.stringify(sample)).toBe(before);
  });

  it("Property 10: never throws, and keeps layer ids and order", () => {
    const arbLayer = fc.record({
      id: fc.oneof(fc.string(), fc.constantFrom("water", "building", "road_path", "boundary_state", "place_town", "railway_dashline")),
      type: fc.constantFrom("background", "fill", "line", "symbol", "raster", "circle", "weird"),
      paint: fc.option(fc.dictionary(fc.string(), fc.jsonValue()), { nil: undefined }),
    });
    fc.assert(
      fc.property(fc.array(arbLayer, { maxLength: 30 }), (layers) => {
        const out = nightCartographer({ layers });
        expect(out.layers.map((l) => l.id)).toEqual(layers.map((l) => l.id));
      }),
    );
  });

  it("has an offline fallback with a night background", () => {
    expect(offlineStyle().layers[0]?.paint?.["background-color"]).toBe(NIGHT_PALETTE.night);
  });
});
