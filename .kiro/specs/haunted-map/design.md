# Design: Haunted map

## Architecture
```
MapPage ──> useEntries() ──> HauntedMap(entries)
                               ├─ useCoordinates(providers) ──> coords-store (persisted, keyed by NPI)
                               │        ├─ fixtures/map/coords.ts      (fictional sample NPIs, demo mode)
                               │        └─ geocode-client ──> POST /api/geocode ──> Census batch geocoder
                               │                                   (api/geocode.ts uses domain/map/census.ts)
                               ├─ MapCanvas ── lazy import("./map-engine") ──> maplibre-gl + OpenFreeMap dark style
                               │        │                                       restyled by domain/map/restyle.ts
                               │        └─ HTML marker overlay: clusterPoints() → MarkerButton / ClusterButton / MarkerPopup
                               ├─ MapLegend
                               └─ MapList (always rendered; sorted by distance when an origin is set)
```

The map library is only reached through `import("./map-engine")` inside an effect, so Vite puts MapLibre (and its CSS) in its own chunk. `MapPage` and `HauntedMap` are themselves lazy-loadable with `React.lazy`.

## Markers as an HTML overlay
MapLibre draws the tiles on a canvas. Markers are real `<button>` elements in an absolutely positioned overlay on top of it. On every `move` event (throttled to one animation frame) the overlay reprojects each point with `map.project()`, clusters points closer than 44 px with `clusterPoints`, and renders only what is inside the viewport. That gives:
- one focusable button per marker or cluster, in list order, with a proper accessible name;
- no off-screen buttons in the tab order;
- popups that are React components with focus management (Escape returns focus to the marker).

Reduced motion: cluster zoom and "show on map" use `jumpTo`; otherwise a short `easeTo` (no `flyTo`). `fadeDuration` is 0.

## Geocoding proxy (`api/geocode.ts`)
- `geocode(body, fetchImpl)` holds the logic; the default export only adapts Vercel's req/res.
- `validateGeocodeBody` (in `src/domain/map/census.ts`, shared and dependency-free) accepts either `{ addresses: [...] }` (1 to 50) or `{ zip }`.
- Addresses: CSV built with `buildCensusCsv`, posted as `multipart/form-data` (`addressFile`, `benchmark=Public_AR_Current`) to `https://geocoding.geo.census.gov/geocoder/locations/addressbatch`. The CSV response is parsed with `parseCensusCsv`, then reduced to exactly one result per requested id.
- ZIP: the batch geocoder does not match a ZIP on its own, so the proxy asks the Census TIGERweb ZCTA layer for the ZIP's internal point (`INTPTLAT`/`INTPTLON`). Also free and keyless.
- 15 s `AbortController` timeout; `Cache-Control: no-store`; nothing is logged.

| Case | Proxy | UI |
|---|---|---|
| Bad body | 400 BAD_INPUT | "Couldn't place these addresses" note, list still works |
| Upstream timeout | 504 UPSTREAM_TIMEOUT | Same note with retry |
| Upstream error | 502 UPSTREAM_ERROR | Same note with retry |
| No match | 200, `matched: false` | "Not on the map: the Census couldn't match this address" |

## Data model
```ts
type GeocodeAddress = { id: string; line1: string; city: string; state: string; zip: string };
type GeocodeResult  = { id: string; lat: number | null; lng: number | null; matched: boolean };
type CachedCoord    = { lat: number | null; lng: number | null; key: string };   // key = addressKey(address)
type MarkerKind     = "ghost" | "phantom" | "imposter" | "alive" | "keyhole";
type ScreenPoint    = { id: string; x: number; y: number; kind: MarkerKind };
type Cluster        = { ids: string[]; x: number; y: number; tally: Record<MarkerKind, number> };
```
The coordinate store (`gnh.map.coords.v1` in localStorage) holds only coordinates and a short hash of the address, never the address itself.

## Modules
- `src/domain/map/census.ts`: `csvField`, `buildCsvLine`, `parseCsvLine`, `buildCensusCsv`, `parseCensusCsv`, `parseZctaJson`, `validateGeocodeBody`.
- `src/domain/map/geo.ts`: `haversineKm`, `kmToMiles`, `sortByDistance`, `chunk`, `addressKey`.
- `src/domain/map/markers.ts`: `markerKindFor`, `MARKER_KINDS`, `MARKER_LABEL`, `MARKER_GLYPH`, `clusterPoints`, `clusterTally`, `tallyLabel`.
- `src/domain/map/restyle.ts`: `nightCartographer(style)` returns a recoloured copy of a MapLibre style.
- `src/fixtures/map/coords.ts`: Census-matched coordinates for the fictional sample addresses, and ZCTA centroids for the demo ZIPs.
- `src/features/map/`: `coords-store.ts`, `geocode-client.ts`, `useCoordinates.ts`, `map-engine.ts`, `MarkerIcon.tsx`, `MapCanvas.tsx`, `MarkerPopup.tsx`, `MapLegend.tsx`, `MapList.tsx`, `DistanceControls.tsx`, `HauntedMap.tsx`, `MapPage.tsx`, `hunt-link.ts`, `haunted-map.css`. A dev-only harness, `dev/preview.html`, renders `MapPage` with the real store before the route is mounted.

## Palette for the restyle
| Layer group | Colour |
|---|---|
| Background, land | `#14110F` night |
| Landuse, parks, wood | `#1A1714`, `#1B1A13` |
| Water | `#161C20` |
| Buildings | `#1E1915`, outline `#2A231D` |
| Minor roads, paths | `#3D3530` iron |
| Major roads | `#5C4A36` sepia, casing `#2A221B` |
| Motorways | `#7A5F40` aged brass |
| Boundaries | `#6E675F` silver, dashed |
| Place labels | `#E8E0D0` parchment; minor places `#B9B2A6` smoke; halo `#14110F` |
| Road labels | `#8F8578` |
| Water labels | `#6F8AA3` |

## Correctness properties (fast-check)
1. **CSV round trip:** for any list of strings without line breaks, `parseCsvLine(buildCsvLine(fields))` equals `fields`, including commas and quotes.
2. **Census row safety:** for any address, `buildCensusCsv([a])` is one line, and parses back to `[id, line1, city, state, zip]` with line breaks replaced by spaces.
3. **Parse totality:** for any string, `parseCensusCsv` never throws, and every returned result with `matched: true` has finite coordinates with `|lat| ≤ 90` and `|lng| ≤ 180`.
4. **Haversine metric:** `haversineKm` is symmetric, non-negative, 0 for the same point, bounded by half the Earth's circumference, and satisfies the triangle inequality.
5. **Marker totality:** `markerKindFor` returns a member of `MARKER_KINDS` for every status, and uncalled and haunting both map to `keyhole`.
6. **Cluster conservation:** for any points and radius, every point id appears in exactly one cluster, and the sum of all cluster tallies equals the number of points. With radius 0, every cluster has one member.
7. **Distance sort:** `sortByDistance` returns a permutation of its input; distances are non-decreasing; items without coordinates come last in their original order.
8. **Chunking:** `chunk(xs, n)` concatenates back to `xs`, and every chunk has 1 to n items.
9. **Validation:** `validateGeocodeBody` never throws, and every accepted body has 1 to 50 addresses with ids matching `^[A-Za-z0-9_-]{1,40}$`.
10. **Restyle:** `nightCartographer` never throws on arbitrary layer lists, and keeps layer ids and order.

## Testing
- Property and unit tests next to each domain module.
- `api/geocode.test.ts` with a mocked `fetch`: multipart body shape, CSV parsing, one result per id, validation, timeout, upstream errors, ZIP path.
- One live geocode through the Vite dev middleware.
- Playwright screenshot of the map with the sample hunt for visual review.
