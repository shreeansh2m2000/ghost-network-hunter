import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { checkDataUrl, imageBudget, MAX_EDGE, MAX_IMAGE_BYTES, MAX_REQUEST_BYTES, nextEncodeAttempt } from "./image";

// Minimal valid file headers, base64-encoded with some padding bytes after them.
const b64 = (bytes: number[]) => btoa(String.fromCharCode(...bytes, ...Array.from({ length: 20 }, () => 0)));
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const JPEG = `data:image/jpeg;base64,${b64([0xff, 0xd8, 0xff, 0xe0])}`;
const PNG = `data:image/png;base64,${b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])}`;
const WEBP = `data:image/webp;base64,${b64([...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")])}`;

describe("imageBudget (Intake Req 3.3, Property 5)", () => {
  it("shrinks big photos to the max edge and keeps small ones", () => {
    expect(imageBudget(4032, 3024)).toMatchObject({ width: MAX_EDGE, height: 1536 });
    expect(imageBudget(800, 600)).toMatchObject({ width: 800, height: 600 });
    expect(imageBudget(800, 600).maxBytes).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  });

  it("property: fits the edge, keeps the aspect ratio, never upscales, and the request fits Vercel's limit", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20000 }), fc.integer({ min: 1, max: 20000 }), fc.integer({ min: 1, max: 3 }), (w, h, n) => {
        const b = imageBudget(w, h, n);
        const fits = b.width <= MAX_EDGE && b.height <= MAX_EDGE && b.width <= w && b.height <= h && b.width >= 1 && b.height >= 1;
        const ratioOk = Math.abs(b.width / b.height - w / h) <= (w / h) * (1 / Math.min(b.width, b.height)) + 1e-9 || Math.min(b.width, b.height) === 1;
        const bytesOk = b.maxBytes <= MAX_IMAGE_BYTES && Math.ceil((b.maxBytes * 4) / 3) * n + n * 2048 <= MAX_REQUEST_BYTES + 3 * n;
        return fits && ratioOk && bytesOk;
      }),
    );
  });

  it("property: total on junk input", () => {
    fc.assert(
      fc.property(fc.double(), fc.double(), fc.double(), (w, h, n) => {
        const b = imageBudget(w, h, n);
        return b.width >= 1 && b.height >= 1 && b.maxBytes > 0;
      }),
    );
  });

  it("each encode attempt is strictly smaller in quality or size", () => {
    let a = { width: 2000, height: 1500, quality: 0.85 };
    for (let i = 0; i < 10; i++) {
      const next = nextEncodeAttempt(a);
      expect(next.quality < a.quality || next.width < a.width).toBe(true);
      a = next;
    }
  });
});

describe("checkDataUrl (Intake Req 2.2)", () => {
  it("accepts jpeg, png and webp with matching bytes", () => {
    expect(checkDataUrl(JPEG)).toMatchObject({ ok: true, mime: "image/jpeg" });
    expect(checkDataUrl(PNG)).toMatchObject({ ok: true, mime: "image/png" });
    expect(checkDataUrl(WEBP)).toMatchObject({ ok: true, mime: "image/webp" });
  });

  it("rejects other types, mismatched bytes, damage and oversize", () => {
    expect(checkDataUrl("data:image/gif;base64,R0lGODlhAQABAAAAACw=")).toMatchObject({ ok: false, code: "UNSUPPORTED_TYPE" });
    expect(checkDataUrl(JPEG.replace("image/jpeg", "image/png"))).toMatchObject({ ok: false, code: "UNSUPPORTED_TYPE" });
    expect(checkDataUrl("data:image/jpeg;base64,@@@@")).toMatchObject({ ok: false, code: "BAD_IMAGE" });
    expect(checkDataUrl("https://example.com/a.jpg")).toMatchObject({ ok: false, code: "BAD_IMAGE" });
    expect(checkDataUrl(`data:image/jpeg;base64,${"A".repeat(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 8)}`)).toMatchObject({
      ok: false,
      code: "IMAGE_TOO_LARGE",
    });
  });

  it("property: never throws", () => {
    fc.assert(fc.property(fc.string(), (s) => typeof checkDataUrl(`data:${s}`).ok === "boolean" && typeof checkDataUrl(s).ok === "boolean"));
  });
});
