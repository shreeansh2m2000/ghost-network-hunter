// Vercel serverless proxy for the NPPES NPI Registry. The registry sends no CORS headers.
// Privacy: forwards only whitelisted search params, and logs nothing about the query.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sanitiseParams } from "../src/domain/npi/params.js";

export const UPSTREAM = "https://npiregistry.cms.hhs.gov/api/";
export const TIMEOUT_MS = 8000;

type ProxyResult = { status: number; body: unknown; headers: Record<string, string> };

const json = (status: number, body: unknown, headers: Record<string, string> = {}): ProxyResult => ({
  status,
  body,
  headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
});

const error = (status: number, code: string, message: string) =>
  json(status, { error: { code, message } }, { "Cache-Control": "no-store" });

/** The proxy logic, separated from Vercel's req/res so it can be tested with a fake fetch. */
export async function proxyNpi(query: Record<string, unknown>, fetchImpl: typeof fetch = fetch): Promise<ProxyResult> {
  const sane = sanitiseParams(query);
  if (!sane.ok) return error(400, sane.code, sane.message);

  const url = `${UPSTREAM}?${new URLSearchParams(sane.params).toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!res.ok) return error(502, "UPSTREAM_ERROR", "The NPI Registry is having trouble. Try again in a minute.");
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return error(502, "UPSTREAM_ERROR", "The NPI Registry sent an unreadable response.");
    }
    const errs = (body as { Errors?: { description?: string }[] } | null)?.Errors;
    if (Array.isArray(errs) && errs.length > 0) {
      return error(400, "UPSTREAM_REJECTED", errs[0]?.description ?? "The NPI Registry rejected this search.");
    }
    return json(200, body, { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") {
      return error(504, "UPSTREAM_TIMEOUT", "The NPI Registry took too long to answer. Try again.");
    }
    return error(502, "UPSTREAM_ERROR", "Couldn't reach the NPI Registry.");
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.status(405).setHeader("Allow", "GET").json({ error: { code: "METHOD", message: "Use GET." } });
    return;
  }
  const out = await proxyNpi(req.query as Record<string, unknown>);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status).send(JSON.stringify(out.body));
}
