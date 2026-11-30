import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Maximize2, X } from "lucide-react";
import type { LatLng } from "../../domain/map/geo";
import { MARKER_KINDS, clusterPoints, tallyLabel, type MarkerKind, type ScreenPoint } from "../../domain/map/markers";
import { STATUS_LABEL } from "../../domain/status";
import type { Status } from "../../domain/types";
import { MarkerIcon } from "./MarkerIcon";
import type { EngineMap } from "./map-engine";
import "./haunted-map.css";

export type MapItem = { npi: string; name: string; status: Status; kind: MarkerKind; at: LatLng };
export type SelectRequest = { npi: string; nonce: number } | null;

type Props = {
  items: MapItem[];
  origin: LatLng | null;
  originLabel?: string;
  selectRequest: SelectRequest;
  renderPopup: (npi: string) => ReactNode;
  /** Where to look when there are no points (outside the US). */
  defaultView?: { center: [number, number]; zoom: number };
};

const CLUSTER_RADIUS_PX = 40;
const EDGE_PX = 22;
const SPREAD_EPS = 1e-5;

type Bounds = [[number, number], [number, number]];

function boundsOf(points: LatLng[]): Bounds | null {
  if (points.length === 0) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const p of points) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  // A single point (or one building): pad so the map doesn't zoom to the maximum.
  if (e - w < 0.01 && n - s < 0.01) return [[w - 0.02, s - 0.015], [e + 0.02, n + 0.015]];
  return [[w, s], [e, n]];
}

/** True when the points are not all at the same spot, so zooming in can separate them. */
const spread = (points: LatLng[]) =>
  points.length > 1 && points.some((p) => Math.abs(p.lat - points[0]!.lat) > SPREAD_EPS || Math.abs(p.lng - points[0]!.lng) > SPREAD_EPS);

export function MapCanvas({ items, origin, originLabel = "You", selectRequest, renderPopup, defaultView }: Props) {
  const reduce = useReducedMotion() ?? false;
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapElRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<{ map: EngineMap; offline: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [, setFrame] = useState(0);
  const [open, setOpen] = useState<string[] | null>(null);
  const [popupH, setPopupH] = useState(0);
  const userMoved = useRef(false);
  const pendingFocus = useRef<string | null>(null);
  const focusPopup = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const byId = new Map(items.map((i) => [i.npi, i]));
  const idsKey = items.map((i) => `${i.npi}@${i.at.lat.toFixed(5)},${i.at.lng.toFixed(5)}`).join("|");

  // Create the map once. MapLibre is fetched here, on demand.
  useEffect(() => {
    let cancelled = false;
    let map: EngineMap | null = null;
    let raf = 0;
    const tick = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setFrame((n) => n + 1);
      });
    };
    (async () => {
      try {
        const { createMap } = await import("./map-engine");
        if (cancelled || !mapElRef.current) return;
        const created = await createMap({
          container: mapElRef.current,
          bounds: boundsOf(itemsRef.current.map((i) => i.at)),
          reduceMotion: reduce,
          view: defaultView,
        });
        if (cancelled) {
          created.map.remove();
          return;
        }
        map = created.map;
        map.on("move", tick);
        map.on("resize", tick);
        map.on("moveend", tick);
        map.on("load", tick);
        map.on("movestart", (e: { originalEvent?: unknown }) => {
          if (e.originalEvent) userMoved.current = true;
        });
        map.on("click", () => setOpen(null));
        setEngine(created);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      map?.remove();
    };
    // The map is created once; later changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refit to the listings when they change, unless the user has moved the map themselves.
  useEffect(() => {
    if (!engine || userMoved.current) return;
    const b = boundsOf(itemsRef.current.map((i) => i.at));
    if (b) engine.map.fitBounds(b, { padding: 64, maxZoom: 13, animate: false });
  }, [engine, idsKey]);

  // "Show on map" from the list: bring the listing into view and open its popup.
  useEffect(() => {
    if (!engine || !selectRequest) return;
    const it = itemsRef.current.find((i) => i.npi === selectRequest.npi);
    if (!it) return;
    const zoom = Math.max(engine.map.getZoom(), 13);
    // Park the marker low in the frame so its popup fits above it. Reduced motion: duration 0, a plain jump.
    const offsetY = Math.round((wrapRef.current?.clientHeight ?? 0) * 0.3);
    engine.map.easeTo({ center: [it.at.lng, it.at.lat], zoom, offset: [0, offsetY], duration: reduce ? 0 : 450 });
    focusPopup.current = true;
    setOpen([it.npi]);
    // On narrow screens the list sits below the map, so bring the map back into view.
    wrapRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [engine, selectRequest, reduce]);

  // Move focus into a newly opened popup, or onto a marker after a cluster zoom settles.
  useLayoutEffect(() => {
    const ph = popupRef.current?.offsetHeight ?? 0;
    if (ph !== popupH) setPopupH(ph);
    // A popup is hidden until it has been measured once; focus it on the render after that.
    if (focusPopup.current && popupRef.current && popupH > 0) {
      focusPopup.current = false;
      popupRef.current.focus({ preventScroll: true });
    }
    if (pendingFocus.current && engine && !engine.map.isMoving()) {
      const el = overlayRef.current?.querySelector<HTMLElement>(`[data-ids~="${pendingFocus.current}"]`);
      pendingFocus.current = null;
      el?.focus();
    }
  });

  const closePopup = () => {
    const first = open?.[0];
    setOpen(null);
    if (first) {
      requestAnimationFrame(() => overlayRef.current?.querySelector<HTMLElement>(`[data-ids~="${first}"]`)?.focus());
    }
  };

  const openMarker = (npi: string) => {
    focusPopup.current = true;
    setOpen([npi]);
  };

  const openCluster = (ids: string[]) => {
    const pts = ids.map((id) => byId.get(id)?.at).filter((p): p is LatLng => !!p);
    if (engine && spread(pts) && engine.map.getZoom() < 15.5) {
      const b = boundsOf(pts)!;
      setOpen(null);
      pendingFocus.current = ids[0] ?? null;
      engine.map.fitBounds(b, { padding: 90, maxZoom: 16, animate: !reduce, duration: 450, linear: true });
      return;
    }
    // Same building, or already zoomed all the way: list them instead.
    focusPopup.current = true;
    setOpen(ids);
  };

  const showAll = () => {
    const b = boundsOf(items.map((i) => i.at));
    if (!engine || !b) return;
    userMoved.current = false;
    setOpen(null);
    engine.map.fitBounds(b, { padding: 64, maxZoom: 13, animate: !reduce, duration: 450, linear: true });
  };

  // Project, cull and cluster on every render (renders are throttled to one per animation frame while moving).
  const w = wrapRef.current?.clientWidth ?? 0;
  const h = wrapRef.current?.clientHeight ?? 0;
  const project = (p: LatLng) => {
    const pt = engine!.map.project([p.lng, p.lat]);
    return { x: pt.x, y: pt.y };
  };
  const screen: ScreenPoint[] = engine
    ? items
        .map((i) => ({ id: i.npi, kind: i.kind, ...project(i.at) }))
        .filter((p) => p.x >= -EDGE_PX && p.x <= w + EDGE_PX && p.y >= -EDGE_PX && p.y <= h + EDGE_PX)
    : [];
  const clusters = clusterPoints(screen, CLUSTER_RADIUS_PX);
  const originPt = engine && origin ? project(origin) : null;

  const anchorId = open?.[0];
  const anchorItem = anchorId ? byId.get(anchorId) : undefined;
  const anchor = engine && anchorItem ? project(anchorItem.at) : null;
  const popupW = Math.min(300, Math.max(220, w - 16));
  // Prefer above the marker; flip below if there's no room; always stay inside the map.
  const popupTop = (() => {
    if (!anchor) return 0;
    const gap = 28;
    let top = anchor.y - gap - popupH;
    if (top < 8) top = anchor.y + gap;
    const floor = h - 52; // keep clear of "Show all listings" and the attribution
    if (top + popupH > floor) top = floor - popupH;
    return Math.max(8, top);
  })();

  return (
    <div ref={wrapRef} className="haunted-map relative h-[62vh] min-h-[22rem] max-h-[40rem] overflow-hidden rounded-sm border border-iron bg-night">
      {/* MapLibre's own CSS makes its container position: relative, so it fills an absolute wrapper instead. */}
      <div className="absolute inset-0">
        <div ref={mapElRef} className="h-full w-full" />
      </div>

      {/* Candle vignette and a cartographer's neat line; decorative, never intercepts the pointer. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_90px_20px_rgb(10_8_6/0.85)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[1px] border border-parchment/15" />
      <CompassRose />

      {!engine && !failed && <p className="absolute inset-0 grid place-items-center font-display italic text-smoke">Unrolling the map…</p>}
      {failed && (
        <p role="status" className="absolute inset-0 grid place-items-center p-6 text-center text-smoke">
          The map couldn't start on this device. Every listing is in the list.
        </p>
      )}
      {engine?.offline && (
        <p className="absolute left-3 top-3 z-20 max-w-[16rem] rounded-sm bg-night/90 px-2.5 py-1.5 text-xs text-smoke">
          Street tiles couldn't load, so only the markers show.
        </p>
      )}

      <div ref={overlayRef} className="pointer-events-none absolute inset-0 z-10">
        {originPt && (
          <div aria-hidden="true" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: originPt.x, top: originPt.y }}>
            <span className="block size-4 rounded-full border-2 border-ghostlight bg-ghostlight/30 shadow-[0_0_0_6px_rgb(127_163_199/0.18)]" />
            <span className="absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap rounded-sm bg-night/85 px-1.5 text-xs text-ghostlight">{originLabel}</span>
          </div>
        )}

        {clusters.map((c) => {
          if (c.ids.length === 1) {
            const it = byId.get(c.ids[0]!)!;
            const isOpen = open?.length === 1 && open[0] === it.npi;
            return (
              <button
                key={it.npi}
                type="button"
                data-ids={it.npi}
                aria-label={`${it.name}, ${STATUS_LABEL[it.status]}`}
                aria-expanded={isOpen}
                aria-haspopup="dialog"
                onClick={() => (isOpen ? closePopup() : openMarker(it.npi))}
                className={`map-marker map-marker-${it.kind} pointer-events-auto absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${isOpen ? "is-open" : ""}`}
                style={{ left: c.x, top: c.y }}
              >
                <MarkerIcon kind={it.kind} />
              </button>
            );
          }
          const label = `${c.ids.length} listings close together: ${tallyLabel(c.tally)}. Select to zoom in.`;
          return (
            <button
              key={c.ids.join(" ")}
              type="button"
              data-ids={c.ids.join(" ")}
              aria-label={label}
              onClick={() => openCluster(c.ids)}
              className="map-cluster pointer-events-auto absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-2 rounded-full border border-parchment/70 bg-night/95 px-3 text-sm font-semibold tabular-nums text-parchment"
              style={{ left: c.x, top: c.y }}
            >
              {MARKER_KINDS.filter((k) => c.tally[k] > 0).map((k) => (
                <span key={k} aria-hidden="true" className="inline-flex items-center gap-0.5 whitespace-nowrap">
                  <MarkerIcon kind={k} className="size-5" />
                  {c.tally[k]}
                </span>
              ))}
            </button>
          );
        })}

        {open && anchor && (
          <div
            ref={popupRef}
            role="dialog"
            tabIndex={-1}
            aria-label={open.length === 1 && anchorItem ? `${anchorItem.name}, ${STATUS_LABEL[anchorItem.status]}` : `${open.length} listings at this spot`}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                closePopup();
              }
            }}
            className="sheet pointer-events-auto absolute z-20 max-h-[calc(100%-1rem)] overflow-auto p-4 pr-10 text-left outline-none"
            style={{
              width: popupW,
              left: Math.min(Math.max(8, anchor.x - popupW / 2), Math.max(8, w - popupW - 8)),
              top: popupTop,
              visibility: popupH ? "visible" : "hidden",
            }}
          >
            <button
              type="button"
              onClick={closePopup}
              aria-label="Close"
              className="absolute right-1.5 top-1.5 grid size-9 place-items-center rounded-sm text-iron hover:bg-ink/5 hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
            {open.length === 1 ? (
              renderPopup(open[0]!)
            ) : (
              <>
                <p className="font-display text-lg text-ink">{open.length} listings at this spot</p>
                <ul className="mt-2 grid gap-1">
                  {open.map((id) => {
                    const it = byId.get(id);
                    if (!it) return null;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => openMarker(id)}
                          className="flex min-h-11 w-full items-center gap-2 rounded-sm px-1 text-left text-sm text-ink hover:bg-ink/5"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-night">
                            <MarkerIcon kind={it.kind} className="size-6" />
                          </span>
                          <span>
                            <span className="font-semibold">{it.name}</span>, {STATUS_LABEL[it.status]}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        )}
      </div>

      {engine && items.length > 1 && !open && (
        <button
          type="button"
          onClick={showAll}
          className="absolute bottom-9 left-3 z-20 inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-parchment/25 bg-night/90 px-3 text-sm text-parchment hover:border-parchment/60"
        >
          <Maximize2 className="size-4" aria-hidden /> Show all listings
        </button>
      )}

      <p className="absolute bottom-0 right-0 z-20 rounded-tl-sm bg-night/90 px-2 py-0.5 text-xs text-smoke">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="text-ghostlight">
          OpenFreeMap
        </a>{" "}
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer" className="text-ghostlight">
          © OpenMapTiles
        </a>{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-ghostlight">
          © OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}

function CompassRose() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="pointer-events-none absolute bottom-10 right-3 z-[5] size-16 text-parchment opacity-30">
      <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1.5 2" />
      <path d="M32 6 36 32 32 58 28 32Z" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="0.6" />
      <path d="M6 32 32 28 58 32 32 36Z" fill="none" stroke="currentColor" strokeWidth="0.6" />
      <text x="32" y="5" textAnchor="middle" fontSize="6" fill="currentColor" fontFamily="Playfair Display, serif">
        N
      </text>
    </svg>
  );
}
