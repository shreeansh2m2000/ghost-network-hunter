import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_AGENT, geocodeIntl, resetThrottle } from "./geocode-intl.js";

type Call = [string, RequestInit];
const calls = (f: typeof fetch) => (f as unknown as { mock: { calls: Call[] } }).mock.calls;
const replies = (...bodies: unknown[]) => {
  let i = 0;
  return vi.fn(async () => new Response(JSON.stringify(bodies[Math.min(i++, bodies.length - 1)]), { status: 200 })) as unknown as typeof fetch;
};

const ADDR = { line1: "MG Road", city: "Bengaluru", state: "Karnataka", postal: "560001" };
const HIT = [{ lat: "12.9757", lon: "77.6050" }];
const instant = { minIntervalMs: 1100, sleep: async () => {} };

beforeEach(() => resetThrottle());

describe("api/geocode-intl (Nominatim proxy)", () => {
  it("sends the identifying User-Agent and the country code, and returns the point", async () => {
    const f = replies(HIT);
    const out = await geocodeIntl({ countrycodes: "IN", address: ADDR }, f, instant);
    expect(out.status).toBe(200);
    expect(out.headers["Cache-Control"]).toBe("no-store");
    expect(out.body).toEqual({ result: { lat: 12.9757, lng: 77.605, matched: true } });
    const [url, init] = calls(f)[0]!;
    expect(new URL(url).searchParams.get("countrycodes")).toBe("in");
    expect(new URL(url).hostname).toBe("nominatim.openstreetmap.org");
    expect((init.headers as Record<string, string>)["User-Agent"]).toBe(USER_AGENT);
    expect(USER_AGENT).toContain("github.com");
  });

  it("falls back to the looser query when the full address finds nothing", async () => {
    const f = replies([], HIT);
    const out = await geocodeIntl({ countrycodes: "in", address: ADDR }, f, instant);
    expect(out.body).toEqual({ result: { lat: 12.9757, lng: 77.605, matched: true } });
    expect(calls(f)).toHaveLength(2);
    expect(new URL(calls(f)[1]![0]).searchParams.get("street")).toBeNull();
  });

  it("reports no match without coordinates", async () => {
    const out = await geocodeIntl({ countrycodes: "sg", postal: "000000" }, replies([]), instant);
    expect(out.body).toEqual({ result: { lat: null, lng: null, matched: false } });
  });

  it("serialises upstream calls and spaces their starts by the minimum interval", async () => {
    let clock = 0;
    const starts: number[] = [];
    let inFlight = 0;
    let overlap = false;
    const f = vi.fn(async () => {
      starts.push(clock);
      inFlight++;
      if (inFlight > 1) overlap = true;
      await new Promise((r) => setTimeout(r, 5));
      clock += 50;
      inFlight--;
      return new Response(JSON.stringify(HIT));
    }) as unknown as typeof fetch;
    const opts = { minIntervalMs: 1100, now: () => clock, sleep: async (ms: number) => void (clock += ms) };
    await Promise.all([
      geocodeIntl({ countrycodes: "in", postal: "560001" }, f, opts),
      geocodeIntl({ countrycodes: "in", postal: "400050" }, f, opts),
      geocodeIntl({ countrycodes: "in", postal: "560038" }, f, opts),
    ]);
    expect(overlap).toBe(false);
    expect(starts).toHaveLength(3);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(1100);
  });

  it("rejects bad input without calling upstream", async () => {
    const f = replies(HIT);
    for (const body of [null, {}, { countrycodes: "in" }, { countrycodes: "in", addresses: [ADDR] }, { countrycodes: "xyz", address: ADDR }]) {
      const out = await geocodeIntl(body, f, instant);
      expect(out.status).toBe(400);
      expect((out.body as { error: { code: string } }).error.code).toBe("BAD_INPUT");
    }
    expect(calls(f)).toHaveLength(0);
  });

  it("maps upstream failures to 502 and aborts to 504", async () => {
    const down = vi.fn(async () => new Response("oops", { status: 500 })) as unknown as typeof fetch;
    expect((await geocodeIntl({ countrycodes: "in", address: ADDR }, down, instant)).status).toBe(502);
    const offline = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect((await geocodeIntl({ countrycodes: "in", address: ADDR }, offline, instant)).status).toBe(502);
    const slow = vi.fn(async () => {
      throw new DOMException("Aborted", "AbortError");
    }) as unknown as typeof fetch;
    const out = await geocodeIntl({ countrycodes: "in", address: ADDR }, slow, instant);
    expect(out.status).toBe(504);
    expect(out.headers["Cache-Control"]).toBe("no-store");
  });
});
