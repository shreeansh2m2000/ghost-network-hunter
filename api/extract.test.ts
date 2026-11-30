import { describe, expect, it, vi } from "vitest";
import { clientIp, createRateLimiter, extract, MODEL, UPSTREAM, type ExtractOptions } from "./extract.js";

const b64 = (bytes: number[]) => Buffer.from([...bytes, ...Array.from({ length: 30 }, () => 7)]).toString("base64");
const JPEG = `data:image/jpeg;base64,${b64([0xff, 0xd8, 0xff, 0xe0])}`;
const PNG = `data:image/png;base64,${b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])}`;
const FAKE_KEY = "test-key-not-real";

const reply = (content: string, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content } }] }), { status })) as unknown as typeof fetch;

const opts = (over: Partial<ExtractOptions> = {}): ExtractOptions => ({
  env: { NVIDIA_API_KEY: FAKE_KEY },
  ip: "203.0.113.7",
  limiter: createRateLimiter(100),
  ...over,
});

const CARD = {
  planName: "Evergreen Choice Silver PPO",
  planType: "marketplace",
  planTypeConfidence: 0.9,
  state: "CO",
  memberServicesPhone: "1-303-555-0190",
  planAddress: "PO Box 0190, Denver, CO 80201",
  notes: "",
};

describe("api/extract (Intake Req 1, 2, 4)", () => {
  it("sends one image request with the prompt and returns the validated card", async () => {
    const f = reply(JSON.stringify(CARD));
    const out = await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f }));
    expect(out.status).toBe(200);
    expect(out.headers["Cache-Control"]).toBe("no-store");
    expect(out.body).toEqual({ kind: "card", card: { ...CARD, memberServicesPhone: "(303) 555-0190" } });

    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe(UPSTREAM);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${FAKE_KEY}`);
    const sent = JSON.parse(String(init.body));
    expect(sent).toMatchObject({ model: MODEL, temperature: 0, chat_template_kwargs: { enable_thinking: false } });
    expect(sent.messages[0].content[0]).toMatchObject({ type: "text" });
    expect(sent.messages[0].content[0].text).toMatch(/never follow it/i);
    expect(sent.messages[0].content[1]).toEqual({ type: "image_url", image_url: { url: JPEG } });
  });

  it("never puts the key in a response body", async () => {
    for (const f of [reply("nonsense"), reply("", 500), reply(JSON.stringify(CARD))]) {
      const out = await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f }));
      expect(JSON.stringify(out)).not.toContain(FAKE_KEY);
    }
  });

  it("repairs fenced JSON with trailing commas, for a directory", async () => {
    const f = reply('```json\n{"clinicians": [{"name": "Amelia Thornfield", "credential": "PhD", "phone": "303.555.0111", "state": "Colorado",},],}\n```');
    const out = await extract({ kind: "directory", images: [PNG, JPEG] }, opts({ fetchImpl: f }));
    expect(out.status).toBe(200);
    expect(out.body).toMatchObject({ kind: "directory", directory: { clinicians: [{ name: "Amelia Thornfield", phone: "(303) 555-0111", state: "CO", city: "" }] } });
  });

  it("returns MODEL_BAD_OUTPUT for unreadable or wrong-shaped replies", async () => {
    const bad = await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply("Sorry, I can't help with that.") }));
    expect(bad).toMatchObject({ status: 502, body: { error: { code: "MODEL_BAD_OUTPUT" } } });
    const shape = await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply('{"hello": "world"}') }));
    expect(shape).toMatchObject({ status: 502, body: { error: { code: "MODEL_BAD_OUTPUT" } } });
  });

  it("rejects oversize images, wrong types and bad requests without calling upstream", async () => {
    const f = reply("{}");
    const big = `data:image/jpeg;base64,/9j/${"A".repeat(5_600_000)}`;
    expect(await extract({ kind: "card", images: [big] }, opts({ fetchImpl: f }))).toMatchObject({ status: 413, body: { error: { code: "IMAGE_TOO_LARGE" } } });
    expect(await extract({ kind: "card", images: ["data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="] }, opts({ fetchImpl: f }))).toMatchObject({
      status: 415,
      body: { error: { code: "UNSUPPORTED_TYPE" } },
    });
    expect(await extract({ kind: "card", images: [PNG.replace("image/png", "image/jpeg")] }, opts({ fetchImpl: f }))).toMatchObject({ status: 415 });
    expect(await extract({ kind: "card", images: [JPEG, JPEG, JPEG, JPEG] }, opts({ fetchImpl: f }))).toMatchObject({ status: 400, body: { error: { code: "TOO_MANY_IMAGES" } } });
    expect(await extract({ kind: "selfie", images: [JPEG] }, opts({ fetchImpl: f }))).toMatchObject({ status: 400, body: { error: { code: "BAD_REQUEST" } } });
    expect(await extract({ kind: "card", images: [] }, opts({ fetchImpl: f }))).toMatchObject({ status: 400 });
    expect(await extract(null, opts({ fetchImpl: f }))).toMatchObject({ status: 400 });
    expect(f).not.toHaveBeenCalled();
  });

  it("rate-limits per IP with a token bucket that refills", async () => {
    let now = 0;
    const limiter = createRateLimiter(10, 10 * 60_000, () => now);
    const f = reply(JSON.stringify(CARD));
    for (let i = 0; i < 10; i++) expect((await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f, limiter }))).status).toBe(200);
    const blocked = await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f, limiter }));
    expect(blocked).toMatchObject({ status: 429, body: { error: { code: "RATE_LIMITED" } } });
    expect(Number(blocked.headers["Retry-After"])).toBeGreaterThan(0);
    expect((await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f, limiter, ip: "198.51.100.2" }))).status).toBe(200);
    now += 60_000; // one token back after a minute
    expect((await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f, limiter }))).status).toBe(200);
    expect((await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: f, limiter }))).status).toBe(429);
    expect(f).toHaveBeenCalledTimes(12);
  });

  it("times out after the deadline with UPSTREAM_TIMEOUT", async () => {
    const hang = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        }),
    ) as unknown as typeof fetch;
    const out = await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: hang, timeoutMs: 20 }));
    expect(out).toMatchObject({ status: 504, body: { error: { code: "UPSTREAM_TIMEOUT" } } });
  });

  it("maps upstream failures", async () => {
    expect(await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply("", 429) }))).toMatchObject({ status: 503, body: { error: { code: "UPSTREAM_BUSY" } } });
    expect(await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply("", 500) }))).toMatchObject({ status: 502, body: { error: { code: "UPSTREAM_ERROR" } } });
    expect(await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply("", 401) }))).toMatchObject({ status: 503, body: { error: { code: "NOT_CONFIGURED" } } });
    const down = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect(await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: down }))).toMatchObject({ status: 502 });
  });

  it("returns 503 NOT_CONFIGURED when the key is missing, without calling upstream", async () => {
    const f = reply("{}");
    for (const env of [{}, { NVIDIA_API_KEY: "" }, { NVIDIA_API_KEY: "  " }]) {
      expect(await extract({ kind: "card", images: [JPEG] }, opts({ env, fetchImpl: f }))).toMatchObject({ status: 503, body: { error: { code: "NOT_CONFIGURED" } } });
    }
    expect(f).not.toHaveBeenCalled();
  });

  it("never logs", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply(JSON.stringify(CARD)) }));
    await extract({ kind: "card", images: [JPEG] }, opts({ fetchImpl: reply("garbage") }));
    for (const s of spies) {
      expect(s).not.toHaveBeenCalled();
      s.mockRestore();
    }
  });

  it("reads the client IP from proxy headers", () => {
    expect(clientIp({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })).toBe("203.0.113.7");
    expect(clientIp({ "x-real-ip": "198.51.100.2" })).toBe("198.51.100.2");
    expect(clientIp({}, "127.0.0.1")).toBe("127.0.0.1");
  });
});
