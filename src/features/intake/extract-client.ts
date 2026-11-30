import type { IntakeKind } from "../../domain/intake/prompts";
import { validateCard, validateDirectory, type ExtractedCard, type ExtractedDirectory } from "../../domain/intake/schema";
import { DEMO_CARD, DEMO_DIRECTORY } from "../../fixtures/intake/demo-results";

export class ExtractError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

async function post(kind: IntakeKind, images: string[], signal?: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, images }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ExtractError("Couldn't reach the image reader. Check your connection.", "NETWORK");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    if (res.status === 413 && !err) throw new ExtractError("That image is too large. Try a smaller screenshot.", "IMAGE_TOO_LARGE");
    throw new ExtractError(err?.message ?? "The image couldn't be read.", err?.code ?? "UNKNOWN");
  }
  return body;
}

/** Reads an insurance card. In demo mode, returns the fictional sample card without any network call. */
export async function readCard(images: string[], opts: { demo: boolean; signal?: AbortSignal }): Promise<ExtractedCard> {
  if (opts.demo) {
    await wait(1400, opts.signal);
    return { ...DEMO_CARD };
  }
  const body = (await post("card", images, opts.signal)) as { card?: unknown } | null;
  const v = validateCard(body?.card);
  if (!v.ok) throw new ExtractError(v.error, "MODEL_BAD_OUTPUT");
  return v.value;
}

/** Reads directory screenshots. In demo mode, returns the fictional sample directory without any network call. */
export async function readDirectory(images: string[], opts: { demo: boolean; signal?: AbortSignal }): Promise<ExtractedDirectory> {
  if (opts.demo) {
    await wait(1600, opts.signal);
    return { clinicians: DEMO_DIRECTORY.clinicians.map((c) => ({ ...c })) };
  }
  const body = (await post("directory", images, opts.signal)) as { directory?: unknown } | null;
  const v = validateDirectory(body?.directory);
  if (!v.ok) throw new ExtractError(v.error, "MODEL_BAD_OUTPUT");
  return v.value;
}
