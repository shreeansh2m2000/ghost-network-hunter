import type { Address, Provider } from "../types";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Ii|Iii|Iv)\b/g, (m) => m.toUpperCase())
    .replace(/\bMc([a-z])/g, (_m, c: string) => `Mc${c.toUpperCase()}`);
}

/** Formats a US phone number as (XXX) XXX-XXXX. Returns null for anything that isn't 10 digits (after dropping a leading 1). */
export function formatPhone(input: unknown): string | null {
  if (typeof input !== "string" && typeof input !== "number") return null;
  let digits = String(input).replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function formatZip(z: string): string {
  const d = z.replace(/\D/g, "");
  return d.length === 9 ? `${d.slice(0, 5)}-${d.slice(5)}` : d.slice(0, 5);
}

function pickAddress(addresses: unknown): Obj | null {
  if (!Array.isArray(addresses)) return null;
  const objs = addresses.filter(isObj);
  return (
    objs.find((a) => str(a.address_purpose).toUpperCase() === "LOCATION") ??
    objs.find((a) => str(a.address_purpose).toUpperCase() === "MAILING") ??
    objs[0] ??
    null
  );
}

function toAddress(a: Obj | null): Address | null {
  if (!a) return null;
  const line1 = str(a.address_1);
  const city = str(a.city);
  const state = str(a.state).toUpperCase();
  if (!line1 && !city) return null;
  const line2 = str(a.address_2);
  return {
    line1: titleCase(line1),
    line2: line2 ? titleCase(line2) : null,
    city: titleCase(city),
    state,
    zip: formatZip(str(a.postal_code)),
  };
}

function pickTaxonomy(taxonomies: unknown, match?: RegExp): Obj | null {
  if (!Array.isArray(taxonomies)) return null;
  const objs = taxonomies.filter(isObj);
  if (match) {
    const matching = objs.filter((t) => match.test(str(t.desc)));
    return matching.find((t) => t.primary === true) ?? matching[0] ?? null;
  }
  return objs.find((t) => t.primary === true) ?? objs[0] ?? null;
}

/** Normalises one registry result. Returns null if the result is unusable or doesn't match the specialty. Never throws. */
export function normaliseResult(raw: unknown, match?: RegExp): Provider | null {
  try {
    if (!isObj(raw)) return null;
    const npi = str(raw.number);
    if (!/^\d{10}$/.test(npi)) return null;
    const basic = isObj(raw.basic) ? raw.basic : {};
    const isOrg = str(raw.enumeration_type).toUpperCase() === "NPI-2";

    const taxonomy = pickTaxonomy(raw.taxonomies, match);
    if (match && !taxonomy) return null;

    let name: string;
    let credential: string | null = null;
    if (isOrg) {
      name = titleCase(str(basic.organization_name));
    } else {
      const parts = [str(basic.first_name), str(basic.middle_name), str(basic.last_name)].filter(Boolean);
      name = titleCase(parts.join(" "));
      const cred = str(basic.credential).replace(/\./g, "").replace(/\s+/g, " ").toUpperCase();
      credential = cred || null;
    }
    if (!name) return null;

    const addrObj = pickAddress(raw.addresses);
    return {
      npi,
      kind: isOrg ? "organization" : "individual",
      name,
      credential,
      specialty: taxonomy ? str(taxonomy.desc) || "Unknown specialty" : "Unknown specialty",
      address: toAddress(addrObj),
      phone: formatPhone(addrObj?.telephone_number),
      fax: formatPhone(addrObj?.fax_number),
    };
  } catch {
    return null;
  }
}

/** Removes later duplicates of the same NPI and keeps the order of first occurrences. */
export function dedupeByNpi(list: readonly Provider[]): Provider[] {
  const seen = new Set<string>();
  const out: Provider[] = [];
  for (const p of list) {
    if (seen.has(p.npi)) continue;
    seen.add(p.npi);
    out.push(p);
  }
  return out;
}

/** Normalises a whole registry response body. Never throws. */
export function normaliseResults(body: unknown, match?: RegExp): Provider[] {
  try {
    const results = isObj(body) && Array.isArray(body.results) ? body.results : Array.isArray(body) ? body : [];
    const out: Provider[] = [];
    for (const r of results) {
      const p = normaliseResult(r, match);
      if (p) out.push(p);
    }
    return dedupeByNpi(out);
  } catch {
    return [];
  }
}
