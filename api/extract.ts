// Vercel serverless function: reads an insurance card or a directory screenshot with NVIDIA's vision model.
// Privacy: images are forwarded once and never stored. Nothing about the images or the extracted values is logged.
// The API key lives only in the NVIDIA_API_KEY environment variable and never leaves the server.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { checkDataUrl, MAX_IMAGES } from "../src/domain/intake/image.js";
import { parseModelJson } from "../src/domain/intake/parse-json.js";
import { promptFor, type IntakeKind } from "../src/domain/intake/prompts.js";
import { validateCard, validateDirectory } from "../src/domain/intake/schema.js";

export const UPSTREAM = "https://integrate.api.nvidia.com/v1/chat/completions";
export const MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
export const TIMEOUT_MS = 25_000;
export const RATE_CAPACITY = 10;
export const RATE_WINDOW_MS = 10 * 60_000;

export type ExtractEnv = { NVIDIA_API_KEY?: string | undefined };
export type ExtractResult = { status: number; body: unknown; headers: Record<string, string> };

const HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const json = (status: number, body: unknown, extra: Record<string, string> = {}): ExtractResult => ({
  status,
  body,
  headers: { ...HEADERS, ...extra },
});
const error = (status: number, code: string, message: string, extra: Record<string, string> = {}) =>
  json(status, { error: { code, message } }, extra);

// ---------- Per-IP token bucket (in memory, per warm instance) ----------

export type RateLimiter = { take: (key: string) => { ok: true } | { ok: false; retryAfterSec: number } };

export function createRateLimiter(
  capacity = RATE_CAPACITY,
  windowMs = RATE_WINDOW_MS,
  now: () => number = Date.now,
): RateLimiter {
  const buckets = new Map<string, { tokens: number; at: number }>();
  const perMs = capacity / windowMs;
  return {
    take(key) {
      const t = now();
      if (buckets.size > 5000) {
        for (const [k, b] of buckets) if (b.tokens + (t - b.at) * perMs >= capacity) buckets.delete(k);
      }
      const b = buckets.get(key) ?? { tokens: capacity, at: t };
      const tokens = Math.min(capacity, b.tokens + Math.max(0, t - b.at) * perMs);
      if (tokens < 1) {
        buckets.set(key, { tokens, at: t });
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((1 - tokens) / perMs / 1000)) };
      }
      buckets.set(key, { tokens: tokens - 1, at: t });
      return { ok: true };
    },
  };
}

const defaultLimiter = createRateLimiter();

// ---------- The extraction logic (testable without Vercel) ----------

export type ExtractOptions = {
  env: ExtractEnv;
  ip: string;
  fetchImpl?: typeof fetch;
  limiter?: RateLimiter;
  timeoutMs?: number;
};

function readContent(body: unknown): string | null {
  const choice = (body as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((p) => (typeof p === "string" ? p : typeof p?.text === "string" ? p.text : "")).join("");
  }
  return null;
}

export async function extract(input: unknown, opts: ExtractOptions): Promise<ExtractResult> {
  const key = opts.env.NVIDIA_API_KEY?.trim();
  if (!key) return error(503, "NOT_CONFIGURED", "Image reading isn't set up on this server. Enter the details by hand, or try demo mode.");

  const limited = (opts.limiter ?? defaultLimiter).take(opts.ip || "unknown");
  if (!limited.ok) {
    return error(429, "RATE_LIMITED", `You've read a lot of images in a short time. Try again in ${Math.ceil(limited.retryAfterSec / 60)} minute(s).`, {
      "Retry-After": String(limited.retryAfterSec),
    });
  }

  const req = input as { kind?: unknown; images?: unknown } | null;
  if (typeof req !== "object" || req === null) return error(400, "BAD_REQUEST", "Send JSON with a kind and images.");
  if (req.kind !== "card" && req.kind !== "directory") return error(400, "BAD_REQUEST", 'kind must be "card" or "directory".');
  const kind: IntakeKind = req.kind;
  if (!Array.isArray(req.images) || req.images.length === 0) return error(400, "BAD_REQUEST", "Add at least one image.");
  if (req.images.length > MAX_IMAGES) return error(400, "TOO_MANY_IMAGES", `Send at most ${MAX_IMAGES} images at a time.`);
  for (const img of req.images) {
    const c = checkDataUrl(img);
    if (!c.ok) return error(c.code === "IMAGE_TOO_LARGE" ? 413 : c.code === "UNSUPPORTED_TYPE" ? 415 : 400, c.code, c.message);
  }

  const payload = {
    model: MODEL,
    temperature: 0,
    max_tokens: kind === "card" ? 800 : 6000,
    chat_template_kwargs: { enable_thinking: false },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: promptFor(kind) },
          ...(req.images as string[]).map((url) => ({ type: "image_url", image_url: { url } })),
        ],
      },
    ],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? TIMEOUT_MS);
  let upstream: unknown;
  try {
    const res = await (opts.fetchImpl ?? fetch)(UPSTREAM, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 429) return error(503, "UPSTREAM_BUSY", "The image reader is busy. Try again in a minute.");
    if (res.status === 401 || res.status === 403) return error(503, "NOT_CONFIGURED", "Image reading isn't set up correctly on this server.");
    if (res.status === 413) return error(413, "IMAGE_TOO_LARGE", "The image reader refused an image this large. Try a smaller one.");
    if (!res.ok) return error(502, "UPSTREAM_ERROR", "The image reader is having trouble. Try again, or enter the details by hand.");
    upstream = await res.json().catch(() => null);
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") {
      return error(504, "UPSTREAM_TIMEOUT", "The image reader took too long. Try again with a clearer, closer photo.");
    }
    return error(502, "UPSTREAM_ERROR", "Couldn't reach the image reader.");
  } finally {
    clearTimeout(timer);
  }

  const content = readContent(upstream);
  if (content === null) return error(502, "UPSTREAM_ERROR", "The image reader sent an unreadable response.");
  const parsed = parseModelJson(content);
  if (!parsed.ok) return error(502, "MODEL_BAD_OUTPUT", "The image couldn't be read clearly. Try a sharper photo, or enter the details by hand.");

  if (kind === "card") {
    const v = validateCard(parsed.value);
    if (!v.ok) return error(502, "MODEL_BAD_OUTPUT", "No card details were found. Try a sharper photo of the front of the card.");
    return json(200, { kind, card: v.value });
  }
  const v = validateDirectory(parsed.value);
  if (!v.ok) return error(502, "MODEL_BAD_OUTPUT", "No clinicians were found. Try a screenshot that shows the directory listings.");
  return json(200, { kind, directory: v.value });
}

/** The client IP for rate limiting. Vercel sets x-forwarded-for; the first entry is the client. */
export function clientIp(headers: Record<string, string | string[] | undefined>, fallback = ""): string {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(",")[0]?.trim();
  return first(headers["x-forwarded-for"]) || first(headers["x-real-ip"]) || fallback || "unknown";
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).setHeader("Allow", "POST").json({ error: { code: "METHOD", message: "Use POST." } });
    return;
  }
  let body: unknown = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  const out = await extract(body, {
    env: { NVIDIA_API_KEY: process.env.NVIDIA_API_KEY },
    ip: clientIp(req.headers, req.socket?.remoteAddress ?? ""),
  });
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status).send(JSON.stringify(out.body));
}

export const config = { maxDuration: 30 };
