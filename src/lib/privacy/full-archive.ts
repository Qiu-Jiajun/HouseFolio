import { archiveCopy } from "@/content/zh-cn";
import { batchListingNotificationsAsync, notifyListingChange } from "@/lib/local-store/change-events";
import { getAllPhotos, getListingPhotoBlob, getListingPhotoThumbnailBlob, clearAllListingPhotos, restorePhoto } from "@/lib/storage/photos";
import { PHOTO_CATEGORIES_KEY, replacePhotoCategories } from "@/lib/storage/photo-categories";
import { isPhotoCategory, type RestoreListingPhotoInput } from "@/types/listing-photo";
import { getLocalHouseFolioDataSnapshot, HOUSEFOLIO_LOCAL_STORAGE_KEYS } from "./local-data";
import { applyHouseFolioLocalDataImportPayload, parseHouseFolioLocalDataImportJson, type HouseFolioLocalDataImportParseSuccess } from "./local-data-import";
import { createZipArchive, parseZipArchive } from "./zip-archive";

const MiB = 1024 * 1024;
const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
type Mime = keyof typeof extensions;
type ArchivePhotoEntry = Omit<RestoreListingPhotoInput, "sourceBlob" | "thumbnailBlob"> & {
  path: string; thumbnailPath?: string; thumbnailMimeType?: string;
};
function valid(value: unknown): asserts value { if (!value) throw new Error(archiveCopy.invalid); }
function imageMime(type: unknown): type is Mime { return typeof type === "string" && Object.hasOwn(extensions, type); }
function checkSizes(bytes: number, total: number) {
  if (!bytes || bytes > 5 * MiB || total > 100 * MiB) throw new Error(archiveCopy.limit);
}
async function readStoredPhotos() {
  const saved: RestoreListingPhotoInput[] = [];
  for (const photo of await getAllPhotos()) {
    const source = await getListingPhotoBlob(photo.id);
    const thumb = photo.thumbnailObjectKey ? await getListingPhotoThumbnailBlob(photo.id) : null;
    valid(source && (!photo.thumbnailObjectKey || thumb));
    const { id, listingId, fileName, mimeType, sizeBytes, width, height, createdAt, updatedAt, isCover, category } = photo;
    saved.push({ id, listingId, fileName, mimeType, sizeBytes, width, height, createdAt, updatedAt, isCover, category,
      sourceBlob: source.blob, thumbnailBlob: thumb?.blob });
  }
  return saved;
}

export async function buildFullHouseFolioArchiveBytes() {
  const localData = getLocalHouseFolioDataSnapshot();
  const entries: { name: string; data: Uint8Array }[] = [];
  const photos: ArchivePhotoEntry[] = [];
  let total = 0;
  for (const { sourceBlob, thumbnailBlob, ...metadata } of await readStoredPhotos()) {
    valid(imageMime(metadata.mimeType) && metadata.sizeBytes === sourceBlob.size);
    const path = "photos/" + metadata.id + "." + extensions[metadata.mimeType];
    total += sourceBlob.size; checkSizes(sourceBlob.size, total);
    entries.push({name: path, data: new Uint8Array(await sourceBlob.arrayBuffer())});
    const photo: ArchivePhotoEntry = { ...metadata, path };
    if (thumbnailBlob) {
      const mime = thumbnailBlob.type || metadata.mimeType;
      valid(imageMime(mime));
      total += thumbnailBlob.size; checkSizes(thumbnailBlob.size, total);
      photo.thumbnailPath = "thumbnails/" + metadata.id + "." + extensions[mime];
      photo.thumbnailMimeType = mime;
      entries.push({name: photo.thumbnailPath, data: new Uint8Array(await thumbnailBlob.arrayBuffer())});
    }
    photos.push(photo);
  }
  const manifest = { app: "HouseFolio", format: "housefolio-archive", archiveVersion: 1, exportedAt: localData.exportedAt, localData, photos };
  entries.unshift({name: "manifest.json", data: new TextEncoder().encode(JSON.stringify(manifest))});
  return createZipArchive(entries);
}

export async function downloadFullHouseFolioArchive() {
  const blob = new Blob([await buildFullHouseFolioArchiveBytes()], {type:"application/zip"});
  const now = new Date();
  const stamp = new Date(now.getTime() - now.getTimezoneOffset()*60_000).toISOString().slice(0,16).replace(/[-:]/g, "").replace("T","-");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = "housefolio-full-backup-" + stamp + ".housefolio.zip"; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseFullHouseFolioArchive(bytes: Uint8Array) {
  const zip = await parseZipArchive(bytes);
  valid(zip.has("manifest.json"));
  const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")));
  valid(manifest?.app === "HouseFolio" && manifest.format === "housefolio-archive" && manifest.archiveVersion === 1 &&
    manifest.localData?.schemaVersion === 1 && Array.isArray(manifest.localData.items) && Array.isArray(manifest.photos));
  let parsed = parseHouseFolioLocalDataImportJson(JSON.stringify(manifest.localData));
  // A freshly installed device can export an empty snapshot with every known key marked absent.
  if (!parsed.ok && parsed.reason === "no-importable-keys" && manifest.localData.items.length === HOUSEFOLIO_LOCAL_STORAGE_KEYS.length &&
    HOUSEFOLIO_LOCAL_STORAGE_KEYS.every(({key}) => manifest.localData.items.some((item: {key?: string; exists?: boolean}) => item?.key === key && item.exists === false))) {
    parsed = { ok: true, payload: {}, importableKeys: [], ignoredKeys: [] };
  }
  if (!parsed.ok) throw new Error(parsed.message);
  const photos: RestoreListingPhotoInput[] = [];
  const ids = new Set<string>();
  let photoTotalBytes = 0;
  for (const entry of manifest.photos as ArchivePhotoEntry[]) {
    valid(entry && typeof entry.id === "string" && entry.id && !/[\\/]/.test(entry.id) && !ids.has(entry.id));
    ids.add(entry.id);
    valid([entry.listingId, entry.fileName, entry.createdAt, entry.updatedAt].every(s => typeof s === "string" && s.trim()) &&
      typeof entry.isCover === "boolean" && imageMime(entry.mimeType) && (entry.category === undefined || isPhotoCategory(entry.category)) &&
      [entry.width,entry.height].every(n => n === undefined || (Number.isInteger(n) && n > 0)));
    const {id, listingId, fileName, mimeType, sizeBytes, width, height, createdAt, updatedAt, isCover, category} = entry;
    valid(entry.path === "photos/" + id + "." + extensions[mimeType as Mime]);
    const binary = zip.get(entry.path);
    valid(binary && binary.length === sizeBytes);
    photoTotalBytes += binary.length; checkSizes(binary.length, photoTotalBytes);
    let thumbnailBlob: Blob | undefined;
    if (entry.thumbnailPath !== undefined) {
      const mime = entry.thumbnailMimeType ?? mimeType;
      valid(imageMime(mime) && entry.thumbnailPath === "thumbnails/" + id + "." + extensions[mime]);
      const thumb = zip.get(entry.thumbnailPath);
      valid(thumb);
      photoTotalBytes += thumb.length; checkSizes(thumb.length, photoTotalBytes);
      thumbnailBlob = new Blob([thumb.slice()], {type: mime});
    }
    photos.push({ id, listingId, fileName, mimeType, sizeBytes, width, height, createdAt, updatedAt, isCover, category,
      sourceBlob: new Blob([binary.slice()], {type: mimeType}), thumbnailBlob });
  }
  return { ...parsed as HouseFolioLocalDataImportParseSuccess, photos, photoCount: photos.length, photoTotalBytes };
}

export async function applyFullHouseFolioArchive(parsed: Awaited<ReturnType<typeof parseFullHouseFolioArchive>>) {
  const storage = window.localStorage;
  const snapshot = HOUSEFOLIO_LOCAL_STORAGE_KEYS.map(({key}) => ({ key, value: storage.getItem(key) }));
  const oldPhotos = await readStoredPhotos();
  return batchListingNotificationsAsync(async () => {
    let replacingPhotos = false;
    try {
      for (const { key } of snapshot) if (!(key in parsed.payload)) storage.removeItem(key);
      const applied = applyHouseFolioLocalDataImportPayload(parsed.payload);
      const categories = new Map<string, Parameters<typeof replacePhotoCategories>[0][number]>();
      for (const row of (parsed.payload[PHOTO_CATEGORIES_KEY] ?? []) as Parameters<typeof replacePhotoCategories>[0]) categories.set(row.photoId, row);
      replacingPhotos = true;
      await clearAllListingPhotos();
      for (const photo of parsed.photos) {
        await restorePhoto(photo);
        if (photo.category) categories.set(photo.id, { listingId: photo.listingId, photoId: photo.id, category: photo.category });
      }
      replacePhotoCategories([...categories.values()]);
      notifyListingChange();
      return applied;
    } catch (error) {
      try {
        if (replacingPhotos) {
          await clearAllListingPhotos();
          for (const photo of oldPhotos) await restorePhoto(photo);
        }
      } finally {
        for (const {key, value} of snapshot) {
          if (value === null) storage.removeItem(key); else storage.setItem(key, value);
        }
        notifyListingChange();
      }
      throw error;
    }
  });
}
