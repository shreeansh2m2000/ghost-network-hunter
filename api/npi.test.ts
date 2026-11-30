import { describe, expect, it, vi } from "vitest";
import { proxyNpi } from "./npi.js";

const ok = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;

describe("api/npi proxy (Summon Req 1)", () => {
  it("forwards only whitelisted params and caches success", async () => {
    const f = ok({ result_count: 0, results: [] });
    const out = await proxyNpi({ city: "Denver", state: "co", secret: "x", limit: "999" }, f);
    expect(out.status).toBe(200);
    expect(out.headers["Cache-Control"]).toContain("s-maxage=3600");
    const url = new URL((f as unknown as { mock: { calls: [string][] } }).mock.calls[0]![0]);
    expect(Object.fromEntries(url.searchParams)).toEqual({ version: "2.1", city: "Denver", state: "CO", limit: "50" });
  });

  it("rejects bad input without calling upstream", async () => {
    const f = ok({});
    expect((await proxyNpi({ state: "ZZ", city: "x" }, f)).status).toBe(400);
    expect((await proxyNpi({}, f)).body).toMatchObject({ error: { code: "NO_CRITERIA" } });
    expect(f).not.toHaveBeenCalled();
  });

  it("maps upstream Errors, failures and timeouts", async () => {
    expect((await proxyNpi({ city: "x" }, ok({ Errors: [{ description: "No taxonomy codes found" }] }))).body).toMatchObject({
      error: { code: "UPSTREAM_REJECTED", message: "No taxonomy codes found" },
    });
    const boom = vi.fn(async () => new Response("nope", { status: 500 })) as unknown as typeof fetch;
    expect((await proxyNpi({ city: "x" }, boom)).status).toBe(502);
    const abort = vi.fn(async () => {
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    }) as unknown as typeof fetch;
    expect((await proxyNpi({ city: "x" }, abort)).status).toBe(504);
  });
});
