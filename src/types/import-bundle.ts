import type { Listing, ListingRentalFields } from "./listing";
import type { PhotoCategory } from "./listing-photo";
import type { ExternalCommuteRoute, PrecheckAnnotation } from "./listing-research";

export type BundlePhoto = { path: string; category?: PhotoCategory; caption?: string };
export type BundleListing = ListingRentalFields &
  Pick<Listing, "title"> & Partial<Pick<Listing,
    "rent" | "area" | "layout" | "addressHint" | "district" | "rentalType" |
    "sourceUrl" | "sourcePlatform" | "commuteMinutes">> & {
    externalId?: string;
    sourceLabel?: string;
    contactName?: string;
    contactPhoneOrWechat?: string;
    verbalPromises?: string;
    surroundingNotes?: string;
    externalCommute?: ExternalCommuteRoute[];
    precheckAnnotations?: PrecheckAnnotation[];
    photos?: BundlePhoto[];
    notes?: string;
  };

export type ImportBundleV1 = {
  format: "housefolio-import-bundle";
  bundleVersion: 1;
  exportedAt?: string;
  sourceLabel?: string;
  listings: BundleListing[];
};

export type ImportTable = {
  headers: string[];
  rows: string[][];
  mapping: (keyof BundleListing | "")[];
};
