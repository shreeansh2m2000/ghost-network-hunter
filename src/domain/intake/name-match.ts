// Pure: fuzzy matching of clinician names read from a directory screenshot against NPI Registry results.
import type { Provider } from "../types";
import type { ExtractedClinician } from "./schema";

// Credentials, honorifics and suffixes that say nothing about who the person is.
const NOISE = new Set([
  "dr", "mr", "mrs", "ms", "mx", "miss", "prof",
  "md", "phd", "psyd", "edd", "dsw", "dnp", "np", "aprn", "apn", "rn", "pa", "pac",
  "pmhnp", "pmhnpbc", "fnp", "fnpbc", "bc", "cns",
  "lcsw", "lcswr", "licsw", "lisw", "lmsw", "msw", "csw", "acsw",
  "lpc", "lpcc", "lmhc", "lcpc", "lpca", "ncc", "cadc", "lac", "ladc",
  "lmft", "mft", "lmfta", "amft",
  "ma", "ms", "med", "mft", "mph", "mba", "bcba", "abpp",
  "jr", "sr", "ii", "iii", "iv",
]);

/** Lowercase, accent-free, punctuation-free name tokens, with credentials and honorifics removed, sorted. */
export function nameTokens(name: unknown): string[] {
  if (typeof name !== "string") return [];
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['`.\p{Pi}\p{Pf}]/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t !== "" && !NOISE.has(t))
    .sort();
}

/** The canonical comparison key for a name: its sorted tokens joined by single spaces. */
export const normaliseName = (name: unknown): string => nameTokens(name).join(" ");

const tokensMatch = (s: string, t: string) =>
  s === t || (s.length === 1 && t.startsWith(s)) || (t.length === 1 && s.startsWith(t));

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const compact = s.replace(/ /g, "");
  for (let i = 0; i < compact.length - 1; i++) {
    const g = compact.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

function dice(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  let sizeA = 0;
  let sizeB = 0;
  let overlap = 0;
  for (const n of A.values()) sizeA += n;
  for (const [g, n] of B) {
    sizeB += n;
    overlap += Math.min(n, A.get(g) ?? 0);
  }
  return sizeA + sizeB === 0 ? 0 : (2 * overlap) / (sizeA + sizeB);
}

/**
 * How alike two person names are, in [0, 1]. Symmetric. Exactly 1 when the normalised names are identical
 * (ignoring case, accents, punctuation, word order, credentials and honorifics); below 1 otherwise. 0 if either is empty.
 */
export function nameMatchScore(a: unknown, b: unknown): number {
  const A = nameTokens(a);
  const B = nameTokens(b);
  if (A.length === 0 || B.length === 0) return 0;
  const ka = A.join(" ");
  const kb = B.join(" ");
  if (ka === kb) return 1;
  const hitsA = A.filter((s) => B.some((t) => tokensMatch(s, t))).length;
  const hitsB = B.filter((t) => A.some((s) => tokensMatch(s, t))).length;
  const tokenScore = (hitsA + hitsB) / (A.length + B.length);
  const charScore = dice(ka, kb);
  const score = Math.max(tokenScore, charScore);
  return Math.min(0.99, Math.max(0, Math.round(score * 1000) / 1000));
}

/** The family name to search the registry with. Handles "Last, First" and trailing credentials. */
export function lastNameOf(name: unknown): string {
  if (typeof name !== "string") return "";
  const clean = (s: string) =>
    s
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}'-]/gu, ""))
      .filter((t) => t !== "" && !NOISE.has(t.toLowerCase().replace(/[.'-]/g, "")));
  const parts = name.split(",").map((p) => p.trim()).filter(Boolean);
  const first = parts[0] ?? "";
  // "Thornfield, Amelia J., PhD": the part before the first comma is the family name, unless it's the whole name.
  if (parts.length > 1 && clean(first).length === 1 && clean(parts[1] ?? "").length > 0) return clean(first)[0] ?? "";
  const tokens = clean(first);
  return tokens[tokens.length - 1] ?? "";
}

export type MatchCandidate = { provider: Provider; score: number; nameScore: number };
export type MatchResult = { best: MatchCandidate | null; candidates: MatchCandidate[] };

const digits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
const same = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Ranks registry providers against one clinician from a directory. Confidence = 75 % name, 15 % city, 10 % phone or ZIP.
 * Candidates are sorted by confidence (highest first, ties by NPI). `best` is the top one if it reaches `threshold`.
 */
export function matchClinicianToProviders(
  clinician: ExtractedClinician,
  providers: readonly Provider[],
  threshold = 0.5,
): MatchResult {
  const candidates = providers
    .map((p) => {
      const nameScore = nameMatchScore(clinician.name, p.name);
      const city = same(clinician.city, p.address?.city) ? 1 : 0;
      const phoneHit = digits(clinician.phone).length === 10 && digits(clinician.phone) === digits(p.phone);
      const zipHit = clinician.zip.length >= 5 && clinician.zip.slice(0, 5) === (p.address?.zip ?? "").slice(0, 5);
      const score = Math.round((0.75 * nameScore + 0.15 * city + 0.1 * (phoneHit || zipHit ? 1 : 0)) * 1000) / 1000;
      return { provider: p, score: Math.min(1, Math.max(0, score)), nameScore };
    })
    .sort((x, y) => y.score - x.score || (x.provider.npi < y.provider.npi ? -1 : x.provider.npi > y.provider.npi ? 1 : 0));
  const top = candidates[0];
  return { best: top && top.score >= threshold && top.nameScore > 0 ? top : null, candidates };
}

/** A plain-language label for a match confidence. */
export function confidenceLabel(score: number): "Strong match" | "Likely match" | "Weak match" {
  return score >= 0.85 ? "Strong match" : score >= 0.6 ? "Likely match" : "Weak match";
}
