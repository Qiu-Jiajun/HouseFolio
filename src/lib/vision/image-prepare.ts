import { visionCopy } from "@/content/zh-cn";

export type VisionMaskRect = { x: number; y: number; width: number; height: number };

export function visionImageSizePlan(width: number, height: number, maxSide = 1600) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function validateVisionImageFile(file: Pick<File, "name" | "type">) {
  return !/\.hei[cf]$/i.test(file.name) && ["image/jpeg", "image/png", "image/webp"].includes(file.type);
}

export function clampMaskRect(rect: VisionMaskRect): VisionMaskRect | null {
  const clip = (n: number) => Math.max(0, Math.min(1, n));
  const x = clip(Math.min(rect.x, rect.x + rect.width));
  const y = clip(Math.min(rect.y, rect.y + rect.height));
  const width = clip(Math.max(rect.x, rect.x + rect.width)) - x;
  const height = clip(Math.max(rect.y, rect.y + rect.height)) - y;
  return width >= 0.01 && height >= 0.01 ? { x, y, width, height } : null;
}

export function estimateDataUrlBytes(dataUrl: string) {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor(base64.length * 3 / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
}

export async function renderMaskedVisionImage(file: File, masks: readonly VisionMaskRect[]) {
  if (!validateVisionImageFile(file)) throw new Error(visionCopy.fileType);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error(visionCopy.unreadable); });
    const { width, height } = visionImageSizePlan(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(visionCopy.unreadable);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    ctx.fillStyle = "#181a14";
    for (const mask of masks) {
      const x = Math.floor(mask.x * width), y = Math.floor(mask.y * height);
      ctx.fillRect(x, y, Math.ceil((mask.x + mask.width) * width) - x, Math.ceil((mask.y + mask.height) * height) - y);
    }
    for (const quality of [0.82, 0.68, 0.52]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      const sizeBytes = estimateDataUrlBytes(dataUrl);
      if (sizeBytes <= 1.8 * 1024 ** 2) return { dataUrl, sizeBytes, width, height };
    }
    throw new Error(visionCopy.tooLarge);
  } finally {
    URL.revokeObjectURL(url);
  }
}
