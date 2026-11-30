import { afterEach, describe, expect, it, vi } from "vitest";
import handler, { BATCH_URL, TIMEOUT_MS, ZCTA_URL, geocode } from "./geocode.js";

type Call = [string, RequestInit];
const calls = (f: typeof fetch) => (f as unknown as { mock: { calls: Call[] } }).mock.calls;
const replyText = (text: string, status = 200) => vi.fn(async () => new Response(text, { status })) as unknown as typeof fetch;

const ADDR = { id: "1", line1: "1700 Bassett St", city: "Denver", state: "CO", zip: "80202" };
const DENVER_ROW =
  '"1","1700 Bassett St, Denver, CO, 80202","Match","Exact","1700 BASSETT ST, DENVER, CO, 80202","-105.003467274306,39.756607852296","647270959","R"';

afterEach(() => vi.useRealTimers());

describe("api/geocode proxy (Haunted map Req 1)", () => {
  it("posts a multipart CSV batch with the benchmark, and returns one result per id", async () => {
    const f = replyText(`${DENVER_ROW}\n`);
    const out = await geocode({ addresses: [ADDR, { ...ADDR, id: "2", line1: 'Suite "B", 1 Nowhere Rd' }] }, f);
    expect(out.status).toBe(200);
    expect(out.headers["Cache-Control"]).toBe("no-store");
    expect(out.body).toEqual({
      results: [
        { id: "1", lat: 39.756607852296, lng: -105.003467274306, matched: true },
        { id: "2", lat: null, lng: null, matched: false },
      ],
    });

    const [url, init] = calls(f)[0]!;
    expect(url).toBe(BATCH_URL);
    expect(init.method).toBe("POST");
    const form = init.body as FormData;
    expect(form.get("benchmark")).toBe("Public_AR_Current");
    const file = form.get("addressFile") as File;
    expect(file).toBeInstanceOf(Blob);
    expect(await file.text()).toBe(
      '"1","1700 Bassett St","Denver","CO","80202"\n"2","Suite ""B"", 1 Nowhere Rd","Denver","CO","80202"',
    );
  });

  it("ignores ids in the answer that weren't asked for", async () => {
    const f = replyText(`${DENVER_ROW.replace('"1"', '"999"')}\n`);
    const out = await geocode({ addresses: [ADDR] }, f);
    expect(out.body).toEqual({ results: [{ id: "1", lat: null, lng: null, matched: false }] });
  });

  it("looks up a ZIP centroid", async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ features: [{ attributes: { INTPTLAT: "+39.7314186", INTPTLON: "-104.9827641" } }] })),
    ) as unknown as typeof fetch;
    const out = await geocode({ zip: "80203" }, f);
    expect(out.body).toEqual({ results: [{ id: "zip", lat: 39.7314186, lng: -104.9827641, matched: true }] });
    const url = new URL(calls(f)[0]![0]);
    expect(url.origin + url.pathname).toBe(ZCTA_URL);
    expect(url.searchParams.get("where")).toBe("ZCTA5='80203'");
  });

  it("rejects bad input without calling upstream", async () => {
    const f = replyText("");
    expect((await geocode({ addresses: [] }, f)).status).toBe(400);
    expect((await geocode({ addresses: Array.from({ length: 51 }, (_, i) => ({ ...ADDR, id: `a${i}` })) }, f)).status).toBe(400);
    expect((await geocode({ zip: "80203' OR '1'='1" }, f)).body).toMatchObject({ error: { code: "BAD_INPUT" } });
    expect((await geocode("nope", f)).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it("maps upstream failures and timeouts", async () => {
    expect((await geocode({ addresses: [ADDR] }, replyText("down", 500))).status).toBe(502);
    const offline = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect((await geocode({ zip: "80203" }, offline)).body).toMatchObject({ error: { code: "UPSTREAM_ERROR" } });

    vi.useFakeTimers();
    const hang = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        }),
    ) as unknown as typeof fetch;
    const pending = geocode({ addresses: [ADDR] }, hang);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect((await pending).status).toBe(504);
  });

  it("never logs the addresses", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await geocode({ addresses: [ADDR] }, replyText(DENVER_ROW));
    await geocode({ addresses: [ADDR] }, replyText("", 500));
    for (const s of spies) {
      expect(s).not.toHaveBeenCalled();
      s.mockRestore();
    }
  });

  it("the handler only accepts POST", async () => {
    const res = { status: vi.fn(() => res), setHeader: vi.fn(() => res), json: vi.fn(() => res), send: vi.fn(() => res) };
    await handler({ method: "GET" } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(405);
    expect(res.setHeader).toHaveBeenCalledWith("Allow", "POST");
  });
});
