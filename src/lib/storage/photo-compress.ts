import { zhCN } from "@/content/zh-cn";

const maxBytes = 5 * 1024 * 1024;
const maxSide = 1920;
const errors = zhCN.listingPhotoPanel.errors;

export function validatePhotoFile(file: Pick<File, "name" | "type">) {
  if (/\.hei[cf]$/i.test(file.name) || /^image\/hei[cf](?:-sequence)?$/i.test(file.type)) throw new Error(errors.heic);
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error(errors.unsupportedType);
}

export function photoSizePlan(width: number, height: number, bytes: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)),
    compress: scale < 1 || bytes > maxBytes };
}

export async function prepareListingPhoto(file: File) {
  validatePhotoFile(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height, compress } = photoSizePlan(image.naturalWidth, image.naturalHeight, file.size);
    if (!compress) return { fileName: file.name, mimeType: file.type, sourceBlob: file, sizeBytes: file.size, width, height };
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(errors.saveFailed);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    for (const quality of [0.82, 0.65, 0.45]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= maxBytes) return { fileName: file.name.replace(/\.[^.]+$/, "") + ".jpg",
        mimeType: blob.type, sourceBlob: blob, sizeBytes: blob.size, width, height };
    }
    throw new Error(errors.fileTooLarge);
  } finally {
    URL.revokeObjectURL(url);
  }
}
