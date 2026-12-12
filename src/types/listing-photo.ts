export type ListingPhotoStorageProviderKind = "localIndexedDb";

export const PHOTO_CATEGORIES = ["living", "bedroom", "bathroom", "kitchen", "view", "meter", "defect", "other"] as const;
export type PhotoCategory = typeof PHOTO_CATEGORIES[number];
export function isPhotoCategory(value: unknown): value is PhotoCategory {
  return PHOTO_CATEGORIES.some(category => category === value);
}

export type ListingPhoto = Readonly<{
  id: string;
  listingId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  createdAt: string;
  updatedAt: string;
  isCover: boolean;
  category?: PhotoCategory;
  storageProvider: ListingPhotoStorageProviderKind;
  localObjectKey: string;
  thumbnailObjectKey?: string;
}>;

export type SaveListingPhotoInput = Readonly<{
  listingId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sourceBlob: Blob;
  thumbnailBlob?: Blob;
  width?: number;
  height?: number;
  isCover?: boolean;
}>;

export type ListingPhotoStorageSummary = Readonly<{
  provider: ListingPhotoStorageProviderKind;
  photoCount: number;
  totalSizeBytes: number;
}>;

export type ListingPhotoBinary = Readonly<{
  photo: ListingPhoto;
  blob: Blob;
}>;

export type RestoreListingPhotoInput = Omit<ListingPhoto, "storageProvider" | "localObjectKey" | "thumbnailObjectKey"> & {
  sourceBlob: Blob;
  thumbnailBlob?: Blob;
};
