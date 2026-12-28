/**
 * The host rejects request bodies over 4.5 MB before our code runs, and base64
 * adds a third on top of the file size. Five photos at this cap come to about
 * 3.7 MB on the wire, which leaves room for the rest of the order.
 */
export const MAX_PHOTO_BYTES = 550 * 1024;

/** Longest side, in pixels, of a photo sent for an instant estimate. */
export const ESTIMATE_PHOTO_SIDE = 1024;

/** Longest side and JPEG quality to try, best first. */
const ATTEMPTS: [maxDim: number, quality: number][] = [
  [1600, 0.8],
  [1600, 0.65],
  [1280, 0.65],
  [1024, 0.6],
  [800, 0.5],
];

/**
 * Re-encodes a photo as a JPEG under MAX_PHOTO_BYTES. Rejects when the browser
 * can't decode the file, so a broken photo is reported when it is added and not
 * after the customer has pressed Send.
 */
export async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [maxDim, quality] of ATTEMPTS) {
      const blob = await encode(bitmap, maxDim, quality);
      if (blob.size <= MAX_PHOTO_BYTES) return blob;
    }
  } finally {
    bitmap.close();
  }
  throw new Error("Photo could not be made small enough.");
}

/** A smaller copy for the instant estimate: enough to recognise the job, cheap to send. */
export async function shrinkForEstimate(photo: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(photo);
  try {
    return await encode(bitmap, ESTIMATE_PHOTO_SIDE, 0.7);
  } finally {
    bitmap.close();
  }
}

function encode(bitmap: ImageBitmap, maxDim: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas is unavailable."));
  // JPEG has no transparency: without this, clear areas of a PNG turn black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Encoding failed."))),
      "image/jpeg",
      quality,
    );
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
