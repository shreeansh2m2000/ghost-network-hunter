import { OUTCOMES, PLAN_TYPES, type Attempt, type HuntEntry, type HuntState, type Provider } from "./types";
import { isManualId, isRegionId } from "./regions/ids";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isStrOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";

export const emptyHunt = (): HuntState => ({
  version: 1,
  planName: "",
  planType: "unknown",
  stateCode: "",
  entries: {},
  order: [],
});

function isProvider(v: unknown): v is Provider {
  if (!isObj(v)) return false;
  const a = v.address;
  const addrOk =
    a === null ||
    (isObj(a) && isStr(a.line1) && isStrOrNull(a.line2) && isStr(a.city) && isStr(a.state) && isStr(a.zip));
  return (
    isStr(v.npi) &&
    (/^\d{10}$/.test(v.npi) || isManualId(v.npi)) &&
    (v.kind === "individual" || v.kind === "organization") &&
    isStr(v.name) &&
    isStrOrNull(v.credential) &&
    isStr(v.specialty) &&
    addrOk &&
    isStrOrNull(v.phone) &&
    isStrOrNull(v.fax)
  );
}

function isAttempt(v: unknown): v is Attempt {
  return (
    isObj(v) &&
    isStr(v.id) &&
    isStr(v.at) &&
    Number.isFinite(Date.parse(v.at)) &&
    isStr(v.note) &&
    (OUTCOMES as readonly unknown[]).includes(v.outcome)
  );
}

function isEntry(v: unknown): v is HuntEntry {
  return isObj(v) && isProvider(v.provider) && isStr(v.addedAt) && Array.isArray(v.attempts) && v.attempts.every(isAttempt);
}

export function serialiseHunt(state: HuntState): string {
  return JSON.stringify({ app: "ghost-network-hunter", ...state }, null, 2);
}

export type ParseResult = { ok: true; state: HuntState } | { ok: false; error: string };

/** Parses an exported hunt file and checks it. Never throws. */
export function parseHunt(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  if (!isObj(data) || data.version !== 1) return { ok: false, error: "That file isn't a Ghost Network Hunter export." };
  if (!isStr(data.planName) || !isStr(data.stateCode)) return { ok: false, error: "The plan details are missing." };
  if (!(PLAN_TYPES as readonly unknown[]).includes(data.planType)) return { ok: false, error: "Unknown plan type." };
  if (!isObj(data.entries) || !Array.isArray(data.order) || !data.order.every(isStr)) {
    return { ok: false, error: "The hunt list is damaged." };
  }
  const entries: Record<string, HuntEntry> = {};
  for (const npi of data.order as string[]) {
    const e = (data.entries as Obj)[npi];
    if (!isEntry(e) || e.provider.npi !== npi) return { ok: false, error: `Provider ${npi} is damaged.` };
    entries[npi] = e;
  }
  if (new Set(data.order as string[]).size !== (data.order as string[]).length) {
    return { ok: false, error: "The hunt list has duplicates." };
  }
  if (Object.keys(data.entries as Obj).length !== (data.order as string[]).length) {
    return { ok: false, error: "The hunt list is damaged." };
  }
  // Region fields are optional and additive: a file without them is a US hunt, and round-trips without them.
  const extra: Pick<HuntState, "region" | "country" | "intlPlanType" | "tpaName"> = {};
  if (data.region !== undefined) {
    if (!isRegionId(data.region)) return { ok: false, error: "Unknown region." };
    extra.region = data.region;
  }
  for (const k of ["country", "intlPlanType", "tpaName"] as const) {
    const v = data[k];
    if (v === undefined) continue;
    if (!isStr(v) || v.length > 120) return { ok: false, error: "The plan details are damaged." };
    extra[k] = v;
  }
  if (extra.country !== undefined && !/^([A-Z]{2})?$/.test(extra.country)) return { ok: false, error: "Unknown country." };
  return {
    ok: true,
    state: {
      version: 1,
      planName: data.planName,
      planType: data.planType as HuntState["planType"],
      stateCode: data.stateCode,
      entries,
      order: [...(data.order as string[])],
      ...extra,
    },
  };
}
