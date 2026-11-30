import { beforeEach, describe, expect, it, vi } from "vitest";
import { IntlGeocodeError, configureIntlGeocodeQueue, geocodeIntlAddress, geocodeIntlPostal } from "./geocode-intl-client";

const ADDR = { line1: "MG Road", city: "Bengaluru", state: "Karnataka", postal: "560001" };
const ok = (result: unknown) => new Response(JSON.stringify({ result }));

describe("geocode-intl client", () => {
  const waits: number[] = [];
  beforeEach(() => {
    waits.length = 0;
    configureIntlGeocodeQueue({ delay: async (ms) => void waits.push(ms) });
  });

  it("posts one address with a lowercased country code", async () => {
    const f = vi.fn(async () => ok({ lat: 12.97, lng: 77.6, matched: true })) as unknown as typeof fetch;
    expect(await geocodeIntlAddress("IN", ADDR, undefined, f)).toEqual({ lat: 12.97, lng: 77.6 });
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe("/api/geocode-intl");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ countrycodes: "in", address: ADDR });
  });

  it("returns null when unmatched, and posts postal lookups", async () => {
    const f = vi.fn(async () => ok({ lat: null, lng: null, matched: false })) as unknown as typeof fetch;
    expect(await geocodeIntlPostal("sg", "018989", undefined, f)).toBeNull();
    expect(JSON.parse(String((f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]![1].body))).toEqual({ countrycodes: "sg", postal: "018989" });
  });

  it("runs one request at a time and waits between request starts", async () => {
    let inFlight = 0;
    let max = 0;
    const f = vi.fn(async () => {
      inFlight++;
      max = Math.max(max, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return ok({ lat: 1, lng: 2, matched: true });
    }) as unknown as typeof fetch;
    await Promise.all([1, 2, 3].map((i) => geocodeIntlPostal("in", `56000${i}`, undefined, f)));
    expect(max).toBe(1);
    expect(waits).toHaveLength(2); // the first starts at once; the next two wait their turn
    expect(waits.every((ms) => ms > 1000 && ms <= 1100)).toBe(true);
  });

  it("an aborted queued call rejects and never fires", async () => {
    const f = vi.fn(async () => ok({ lat: 1, lng: 2, matched: true })) as unknown as typeof fetch;
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(geocodeIntlAddress("in", ADDR, ctrl.signal, f)).rejects.toMatchObject({ name: "AbortError" });
    expect(f).not.toHaveBeenCalled();
  });

  it("turns server errors into IntlGeocodeError with the server's code", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: { code: "UPSTREAM_ERROR", message: "Down." } }), { status: 502 })) as unknown as typeof fetch;
    const err = await geocodeIntlAddress("in", ADDR, undefined, f).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(IntlGeocodeError);
    expect((err as IntlGeocodeError).code).toBe("UPSTREAM_ERROR");
  });
});
