import { describe, expect, it, vi } from "vitest";
import { GeocodeError, geocodeAddresses, geocodeZip } from "./geocode-client";

const addr = (i: number) => ({ id: `a${i}`, line1: `${i} Main St`, city: "Denver", state: "CO", zip: "80202" });

describe("geocode client (Haunted map Req 1, 5)", () => {
  it("splits big batches into requests of 50 and merges the results", async () => {
    const f = vi.fn(async (_url: string, init: RequestInit) => {
      const { addresses } = JSON.parse(String(init.body)) as { addresses: { id: string }[] };
      return new Response(JSON.stringify({ results: addresses.map((a) => ({ id: a.id, lat: 1, lng: 2, matched: true })) }));
    }) as unknown as typeof fetch;
    const out = await geocodeAddresses(Array.from({ length: 120 }, (_, i) => addr(i)), undefined, f);
    expect(out).toHaveLength(120);
    const sizes = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(
      ([, init]) => (JSON.parse(String(init.body)) as { addresses: unknown[] }).addresses.length,
    );
    expect(sizes).toEqual([50, 50, 20]);
  });

  it("returns a ZIP centroid, or null when the Census has none", async () => {
    const hit = vi.fn(async () => new Response(JSON.stringify({ results: [{ id: "zip", lat: 39.73, lng: -104.98, matched: true }] }))) as unknown as typeof fetch;
    expect(await geocodeZip("80203", undefined, hit)).toEqual({ lat: 39.73, lng: -104.98 });
    const miss = vi.fn(async () => new Response(JSON.stringify({ results: [{ id: "zip", lat: null, lng: null, matched: false }] }))) as unknown as typeof fetch;
    expect(await geocodeZip("00000", undefined, miss)).toBeNull();
  });

  it("turns proxy errors and network failures into plain-language errors", async () => {
    const bad = vi.fn(async () => new Response(JSON.stringify({ error: { code: "UPSTREAM_TIMEOUT", message: "Too slow." } }), { status: 504 })) as unknown as typeof fetch;
    await expect(geocodeZip("80203", undefined, bad)).rejects.toMatchObject({ code: "UPSTREAM_TIMEOUT", message: "Too slow." });
    const down = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    await expect(geocodeAddresses([addr(1)], undefined, down)).rejects.toBeInstanceOf(GeocodeError);
  });
});
