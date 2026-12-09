import { isPhotoCategory, type ListingPhoto, type PhotoCategory } from "@/types/listing-photo";
import { notifyListingChange } from "@/lib/local-store/change-events";

export const PHOTO_CATEGORIES_KEY = "housefolio:photo-categories";
type Row = { listingId: string; photoId: string; category: PhotoCategory };

function read(): Row[] {
  if (typeof window === "undefined") return [];
  try {
    const rows: unknown = JSON.parse(window.localStorage.getItem(PHOTO_CATEGORIES_KEY) ?? "[]");
    if (!Array.isArray(rows)) return [];
    return rows.filter((row): row is Row =>
      row !== null && typeof row === "object" &&
      typeof row.listingId === "string" && row.listingId.trim().length > 0 &&
      typeof row.photoId === "string" && row.photoId.trim().length > 0 &&
      isPhotoCategory(row.category));
  } catch {
    return [];
  }
}

function write(rows: Row[]) {
  if (rows.length) window.localStorage.setItem(PHOTO_CATEGORIES_KEY, JSON.stringify(rows));
  else window.localStorage.removeItem(PHOTO_CATEGORIES_KEY);
  notifyListingChange();
}

export function withPhotoCategories(photos: readonly ListingPhoto[]): ListingPhoto[] {
  const rows = read();
  return photos.map(photo => {
    const row = rows.find(row => row.listingId === photo.listingId && row.photoId === photo.id);
    return row ? { ...photo, category: row.category } : photo;
  });
}

export function setPhotoCategory(listingId: string, photoId: string, category?: PhotoCategory) {
  const rows = read().filter(row => row.photoId !== photoId);
  if (category) rows.push({ listingId, photoId, category });
  write(rows);
}

export function removePhotoCategories(where: { photoId?: string; listingId?: string }) {
  const rows = read();
  const kept = rows.filter(row => where.photoId ? row.photoId !== where.photoId :
    where.listingId ? row.listingId !== where.listingId : false);
  if (kept.length !== rows.length) write(kept);
}

export function replacePhotoCategories(rows: Row[]) { write(rows); }
