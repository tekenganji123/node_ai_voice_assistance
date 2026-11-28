import { createCanvas, loadImage } from "@napi-rs/canvas";

const MAX_DIMENSION = 1280;
const MAX_INPUT_BYTES = 12 * 1024 * 1024;

/** Accept raw base64 or a data URL and return { mime, base64 }. */
export function parseImageInput(input) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("Image data is required");
  }
  const value = input.trim();
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]+)$/i.exec(value);
  const mime = match?.[1] || "image/png";
  const base64 = (match ? match[3] : value)
    .replace(/\s+/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  if (!base64 || !/^[A-Za-z0-9+/=_-]+$/.test(base64)) {
    throw new Error("Invalid base64 image data");
  }
  const bytes = Buffer.byteLength(base64, "base64");
  if (bytes > MAX_INPUT_BYTES) {
    throw new Error("Image must be under 12MB");
  }
  return { mime, base64, bytes };
}

/**
 * Decode, flatten onto white, and downscale an image before vision analysis.
 * Large screenshots otherwise exceed the model's useful input size.
 */
export async function preprocessImage(input) {
  const parsed = parseImageInput(input);

  let img;
  try {
    img = await loadImage(Buffer.from(parsed.base64, "base64"));
  } catch {
    throw new Error("Could not decode image. Use PNG, JPEG, WebP, or GIF.");
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const buffer = canvas.toBuffer("image/jpeg");
  return {
    base64: buffer.toString("base64"),
    mime: "image/jpeg",
    width,
    height,
    bytes: buffer.length,
    sourceWidth: img.width,
    sourceHeight: img.height,
  };
}