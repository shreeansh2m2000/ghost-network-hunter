// Browser-only: shrinks a photo or screenshot to a JPEG data URL that fits the upload budget.
import { imageBudget, nextEncodeAttempt } from "../../domain/intake/image";

export class ImageReadError extends Error {}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // fall through to <img>, which some browsers decode more formats with
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageReadError("This image format can't be opened here. Try a JPEG or PNG screenshot.");
  }
}

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new ImageReadError("Couldn't read the image."));
    r.readAsDataURL(blob);
  });

/** Downscales to the budget for one of `count` images and re-encodes as JPEG. Strips EXIF (including location). */
export async function downscaleToDataUrl(file: Blob, count = 1): Promise<string> {
  if (!file.type.startsWith("image/")) throw new ImageReadError("Choose an image file (a photo or a screenshot).");
  const img = await decode(file);
  try {
    const budget = imageBudget(img.width, img.height, count);
    let attempt = { width: budget.width, height: budget.height, quality: 0.85 };
    const canvas = document.createElement("canvas");
    for (let i = 0; i < 12; i++) {
      canvas.width = attempt.width;
      canvas.height = attempt.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ImageReadError("Your browser couldn't process the image.");
      ctx.fillStyle = "#ffffff"; // transparent screenshots become white, not black
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
      const blob = await toBlob(canvas, attempt.quality);
      if (blob && blob.size <= budget.maxBytes) return blobToDataUrl(blob);
      attempt = nextEncodeAttempt(attempt);
    }
    throw new ImageReadError("This image is too detailed to send. Try cropping it.");
  } finally {
    img.close();
  }
}

/** Loads a bundled sample image (demo mode) as a data URL so it goes through the same path as a user's photo. */
export async function sampleToDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  return blobToDataUrl(await res.blob());
}
