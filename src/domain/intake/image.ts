// Pure: image size budgets and data-URL checks shared by the browser (downscaling) and api/extract.ts (validation).

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedMime = (typeof ALLOWED_MIME)[number];

/** Each decoded image may be at most 4 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGES = 3;
/** Vercel rejects request bodies over 4.5 MB, so the whole JSON body must stay under this. */
export const MAX_REQUEST_BYTES = 4_400_000;
/** Longer edges than this don't help the model read text and only cost bandwidth. */
export const MAX_EDGE = 2048;

export type ImageBudget = { width: number; height: number; maxBytes: number };

/**
 * The downscale target for one of `count` images: dimensions that fit inside `maxEdge` (keeping the aspect ratio,
 * never upscaling) and a decoded byte budget that keeps each image ≤ 4 MB and the whole base64 request under the limit.
 */
export function imageBudget(width: number, height: number, count = 1, maxEdge = MAX_EDGE): ImageBudget {
  const w = Number.isFinite(width) && width > 0 ? width : 1;
  const h = Number.isFinite(height) && height > 0 ? height : 1;
  const edge = Number.isFinite(maxEdge) && maxEdge >= 1 ? Math.floor(maxEdge) : MAX_EDGE;
  const n = Math.min(MAX_IMAGES, Math.max(1, Math.floor(Number.isFinite(count) ? count : 1)));
  const scale = Math.min(1, edge / Math.max(w, h));
  const outW = Math.max(1, Math.min(edge, Math.round(w * scale)));
  const outH = Math.max(1, Math.min(edge, Math.round(h * scale)));
  // base64 inflates by 4/3; leave 2 KB per image for the "data:image/jpeg;base64," prefix and JSON framing.
  const perImageBase64 = Math.floor(MAX_REQUEST_BYTES / n) - 2048;
  const maxBytes = Math.min(MAX_IMAGE_BYTES, Math.floor((perImageBase64 * 3) / 4));
  return { width: outW, height: outH, maxBytes };
}

/** The next, smaller attempt when an encoded image is still over budget: lower quality first, then shrink by 20 %. */
export function nextEncodeAttempt(prev: { width: number; height: number; quality: number }): { width: number; height: number; quality: number } {
  if (prev.quality > 0.55) return { ...prev, quality: Math.round((prev.quality - 0.1) * 100) / 100 };
  return { width: Math.max(1, Math.round(prev.width * 0.8)), height: Math.max(1, Math.round(prev.height * 0.8)), quality: 0.8 };
}

export type DataUrlCheck =
  | { ok: true; mime: AllowedMime; bytes: number; base64: string }
  | { ok: false; code: "BAD_IMAGE" | "UNSUPPORTED_TYPE" | "IMAGE_TOO_LARGE"; message: string };

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeHead(b64: string, nBytes: number): number[] {
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of b64) {
    const v = B64.indexOf(ch);
    if (v < 0) break;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
      if (out.length >= nBytes) break;
    }
  }
  return out;
}

function sniff(head: number[]): AllowedMime | null {
  const at = (i: number) => head[i] ?? -1;
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "image/jpeg";
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Checks a data URL: base64, an allowed image type whose bytes match the declared type, and ≤ 4 MB decoded. Never throws. */
export function checkDataUrl(input: unknown, maxBytes = MAX_IMAGE_BYTES): DataUrlCheck {
  if (typeof input !== "string" || !input.startsWith("data:")) {
    return { ok: false, code: "BAD_IMAGE", message: "Each image must be a data URL." };
  }
  const comma = input.indexOf(",");
  const header = comma > 0 ? input.slice(5, comma).toLowerCase() : "";
  const [mimeRaw = "", ...params] = header.split(";");
  const mime = mimeRaw === "image/jpg" ? "image/jpeg" : mimeRaw;
  if (!(ALLOWED_MIME as readonly string[]).includes(mime)) {
    return { ok: false, code: "UNSUPPORTED_TYPE", message: "Use a JPEG, PNG or WebP image." };
  }
  if (!params.includes("base64")) return { ok: false, code: "BAD_IMAGE", message: "Images must be base64 encoded." };
  const base64 = input.slice(comma + 1);
  const pad = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const bytes = Math.floor((base64.length * 3) / 4) - pad;
  if (bytes > maxBytes) {
    return { ok: false, code: "IMAGE_TOO_LARGE", message: "Each image must be 4 MB or smaller." };
  }
  if (base64.length < 16 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    return { ok: false, code: "BAD_IMAGE", message: "The image data is damaged." };
  }
  const actual = sniff(decodeHead(base64, 12));
  if (actual !== mime) return { ok: false, code: "UNSUPPORTED_TYPE", message: "The file isn't the image type it claims to be." };
  return { ok: true, mime, bytes, base64 };
}
