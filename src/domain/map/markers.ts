// Marker costumes and screen-space clustering for the haunted map. Pure.
import type { Status } from "../types";

export type MarkerKind = "ghost" | "phantom" | "imposter" | "alive" | "keyhole";

export const MARKER_KINDS: readonly MarkerKind[] = ["ghost", "phantom", "imposter", "alive", "keyhole"];

const KIND: Record<Status, MarkerKind> = {
  ghost: "ghost",
  phantom: "phantom",
  imposter: "imposter",
  alive: "alive",
  uncalled: "keyhole",
  haunting: "keyhole",
};

export function markerKindFor(status: Status): MarkerKind {
  return KIND[status];
}

export const MARKER_LABEL: Record<MarkerKind, { one: string; many: string }> = {
  ghost: { one: "Ghost", many: "Ghosts" },
  phantom: { one: "Phantom", many: "Phantoms" },
  imposter: { one: "Imposter", many: "Imposters" },
  alive: { one: "Alive", many: "Alive" },
  keyhole: { one: "Not resolved yet", many: "Not resolved yet" },
};

/** Decorative glyphs for the cluster tally. Always paired with a text label for screen readers. */
export const MARKER_GLYPH: Record<MarkerKind, string> = {
  ghost: "👻",
  phantom: "🌫️",
  imposter: "🎭",
  alive: "🕯",
  keyhole: "🗝️",
};

export type Tally = Record<MarkerKind, number>;

export const emptyTally = (): Tally => ({ ghost: 0, phantom: 0, imposter: 0, alive: 0, keyhole: 0 });

/** Counts marker kinds. The counts always sum to `kinds.length`. */
export function clusterTally(kinds: readonly MarkerKind[]): Tally {
  const t = emptyTally();
  for (const k of kinds) t[k]++;
  return t;
}

export const tallyTotal = (t: Tally) => MARKER_KINDS.reduce((n, k) => n + t[k], 0);

/** "3 Ghosts, 1 Alive" in a fixed kind order, skipping zeros. */
export function tallyLabel(t: Tally): string {
  return MARKER_KINDS.filter((k) => t[k] > 0)
    .map((k) => `${t[k]} ${t[k] === 1 ? MARKER_LABEL[k].one : MARKER_LABEL[k].many}`)
    .join(", ");
}

export type ScreenPoint = { id: string; x: number; y: number; kind: MarkerKind };
export type Cluster = { ids: string[]; x: number; y: number; tally: Tally };

/**
 * Greedy, order-preserving screen-space clustering: each unassigned point (in input order) seeds a cluster
 * and takes every unassigned point within `radiusPx` of it. Every point ends up in exactly one cluster.
 * Points with non-finite positions get a cluster of their own, and a radius of 0 never groups anything.
 */
export function clusterPoints(points: readonly ScreenPoint[], radiusPx: number): Cluster[] {
  const r = Number.isFinite(radiusPx) ? Math.max(0, radiusPx) : 0;
  const r2 = r * r;
  const taken: boolean[] = Array.from({ length: points.length }, () => false);
  const out: Cluster[] = [];
  for (let i = 0; i < points.length; i++) {
    if (taken[i]) continue;
    const seed = points[i]!;
    taken[i] = true;
    const members: ScreenPoint[] = [seed];
    if (r > 0 && Number.isFinite(seed.x) && Number.isFinite(seed.y)) {
      for (let j = i + 1; j < points.length; j++) {
        if (taken[j]) continue;
        const p = points[j]!;
        const dx = p.x - seed.x;
        const dy = p.y - seed.y;
        if (dx * dx + dy * dy <= r2) {
          taken[j] = true;
          members.push(p);
        }
      }
    }
    const x = members.reduce((s, p) => s + p.x, 0) / members.length;
    const y = members.reduce((s, p) => s + p.y, 0) / members.length;
    out.push({ ids: members.map((p) => p.id), x, y, tally: clusterTally(members.map((p) => p.kind)) });
  }
  return out;
}
