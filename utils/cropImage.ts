export type CropArea = { x: number; y: number; width: number; height: number };

/** Side length, in pixels, of the square photo that gets uploaded. */
export const PHOTO_OUTPUT_SIZE = 512;
/** Largest photo a person may pick from their device. */
export const PHOTO_PICK_MAX_BYTES = 15 * 1024 * 1024;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
/** Working canvases stay under this many pixels so phones do not run out of memory. */
const WORK_MAX_PIXELS = 12_000_000;

/** Size of the box that fully contains a width x height picture turned by `degrees`. */
export function rotatedSize(width: number, height: number, degrees: number) {
  const rad = (degrees * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(rad) * width) + Math.abs(Math.sin(rad) * height),
    height: Math.abs(Math.sin(rad) * width) + Math.abs(Math.cos(rad) * height),
  };
}

/** Shrink factor (1 or less) that keeps a width x height canvas under `maxPixels`. */
export function workScale(width: number, height: number, maxPixels = WORK_MAX_PIXELS) {
  const pixels = width * height;
  return pixels <= maxPixels ? 1 : Math.sqrt(maxPixels / pixels);
}

/** Adds 90° steps and keeps the result between -180 and 180. */
export function turn(rotation: number, by: number) {
  const next = (((rotation + by + 180) % 360) + 360) % 360 - 180;
  return next === -180 && by > 0 ? 180 : next;
}

/** Why a picked file cannot be used, or null when it is fine. */
export function pickError(file: { type: string; size: number }): string | null {
  if (!PHOTO_ACCEPT.split(",").includes(file.type)) return "Choose a JPEG, PNG or WebP picture.";
  if (file.size > PHOTO_PICK_MAX_BYTES) return "That picture is too large. Choose one under 15 MB.";
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This picture could not be opened."));
    image.src = src;
  });
}

/**
 * Cuts the chosen square out of the picture, after turning it, and returns it as a
 * 512px JPEG. `area` is in pixels of the turned picture, as react-easy-crop reports it.
 */
export async function cropToBlob(
  src: string,
  area: CropArea,
  rotation: number,
  size = PHOTO_OUTPUT_SIZE,
): Promise<Blob> {
  const image = await loadImage(src);
  const box = rotatedSize(image.naturalWidth, image.naturalHeight, rotation);
  const scale = workScale(box.width, box.height);

  const turned = document.createElement("canvas");
  turned.width = Math.max(1, Math.round(box.width * scale));
  turned.height = Math.max(1, Math.round(box.height * scale));
  const turnedCtx = turned.getContext("2d");
  if (!turnedCtx) throw new Error("This browser cannot edit pictures.");
  turnedCtx.translate(turned.width / 2, turned.height / 2);
  turnedCtx.rotate((rotation * Math.PI) / 180);
  turnedCtx.scale(scale, scale);
  turnedCtx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

  const out = document.createElement("canvas");
  out.width = size;
  out.height = size;
  const outCtx = out.getContext("2d");
  if (!outCtx) throw new Error("This browser cannot edit pictures.");
  outCtx.fillStyle = "#ffffff"; // see-through pictures get a white background
  outCtx.fillRect(0, 0, size, size);
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(
    turned,
    area.x * scale,
    area.y * scale,
    area.width * scale,
    area.height * scale,
    0,
    0,
    size,
    size,
  );

  return new Promise((resolve, reject) => {
    out.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be saved."))),
      "image/jpeg",
      0.9,
    );
  });
}
