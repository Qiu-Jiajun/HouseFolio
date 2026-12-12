import { bundleCopy as copy, zhCN } from "@/content/zh-cn";
import { normalizeExternalCommute, normalizePrecheck } from "@/lib/core/research-values";
import type { BundleListing, BundlePhoto, ImportBundleV1 } from "@/types/import-bundle";
import { listingRentalFieldValidators, type ListingSourcePlatform } from "@/types/listing";
import { isPhotoCategory } from "@/types/listing-photo";
import { bundlePath } from "./open-zip-reader";
import { durationCell, numericCell } from "./tabular-import-parser";

type Raw = Record<string, unknown>;
function object(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function text(value: unknown) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}
function date(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : undefined;
}

function photos(value: unknown): BundlePhoto[] {
  const items = typeof value === "string" ? value.split(/[;；\n]/).filter(Boolean) : value;
  if (!Array.isArray(items)) return [];
  return items.map(item => {
    const path = text(item?.path ?? item);
    if (!path) throw new Error(copy.row);
    return { path: bundlePath(path), category: isPhotoCategory(item.category) ? item.category : "other",
      caption: text(item.caption) };
  });
}

const options: Record<string, Record<string, string>> = zhCN.rentalTerms.options;
function rentalValue(key: string, value: unknown) {
  if (options[key]) {
    const raw = text(value);
    if (key === "utilityType" && raw === "串电") return "submetered";
    return Object.entries(options[key]).find(([, label]) => label === raw)?.[0] ?? raw;
  }
  return key === "floorInfo" || key === "moveInDate" ? text(value) : numericCell(value);
}

function parseListing(row: unknown, stamp: string, label?: string): BundleListing {
  if (!object(row)) throw new Error(copy.row);
  const addressHint = text(row.addressHint) ?? text(row.community) ?? text(row.communityName);
  const title = text(row.title) ?? addressHint;
  if (!title) throw new Error(copy.row);
  const rent = numericCell(row.rent), area = numericCell(row.area);
  if ((rent !== undefined && rent <= 0) || (area !== undefined && area <= 0)) throw new Error(copy.row);
  const source = text(row.sourcePlatform);
  const known = Object.entries(zhCN.addListingForm.sourcePlatformOptions)
    .find(([key, name]) => source === key || source === name);
  const sourceUrl = text(row.sourceUrl);
  const rentalType = row.rentalType === "整租" ? "entire" : row.rentalType === "合租" ? "shared" : row.rentalType;
  const minutes = durationCell(row.commuteMinutes);
  const listing: BundleListing = {
    title, addressHint, rent, area, district: text(row.district), layout: text(row.layout),
    rentalType: rentalType === "entire" || rentalType === "shared" ? rentalType : undefined,
    sourcePlatform: known ? known[0] as ListingSourcePlatform : source ? "other" : undefined,
    sourceLabel: text(row.sourceLabel) ?? label ?? source,
    sourceUrl: sourceUrl && /^https?:\/\//i.test(sourceUrl) && URL.canParse(sourceUrl) ? sourceUrl : undefined,
    externalId: typeof row.externalId === "number" ? String(row.externalId) : text(row.externalId),
    commuteMinutes: minutes && minutes > 0 ? minutes : undefined,
    contactName: text(row.contactName), contactPhoneOrWechat: text(row.contactPhoneOrWechat ?? row.contactChannel),
    verbalPromises: text(row.verbalPromises), notes: text(row.notes),
    surroundingNotes: text(row.surroundingNotes)?.slice(0, 600), photos: photos(row.photos),
  };
  for (const [key, valid] of Object.entries(listingRentalFieldValidators)) {
    if (row[key] === undefined || row[key] === "") continue;
    const value = rentalValue(key, row[key]);
    if (valid(value)) Object.assign(listing, { [key]: value });
  }
  if (Array.isArray(row.externalCommute)) {
    listing.externalCommute = row.externalCommute.slice(0, 10).map(item => {
      if (!object(item)) throw new Error(copy.row);
      return normalizeExternalCommute({ ...item, durationMinutes: durationCell(item.durationMinutes) });
    });
  }
  if (Array.isArray(row.precheckAnnotations)) {
    listing.precheckAnnotations = row.precheckAnnotations.slice(0, 30).map((item, i) => {
      if (!object(item)) throw new Error(copy.row);
      return normalizePrecheck({ ...item, id: text(item.id) ?? "note-" + (i + 1),
        source: item.source === "external-ai" ? "external-ai" : "import",
        severity: item.severity ?? "info", createdAt: date(item.createdAt) ?? stamp });
    });
  }
  return listing;
}

export function parseImportBundle(value: unknown, fallbackStamp = "1970-01-01T00:00:00.000Z"): ImportBundleV1 {
  const bare = Array.isArray(value);
  const envelope = object(value) ? value : {};
  if (!bare && (envelope.format !== "housefolio-import-bundle" || envelope.bundleVersion !== 1)) {
    throw new Error(copy.invalid);
  }
  const rows = bare ? value : envelope.listings;
  if (!Array.isArray(rows) || !rows.length) throw new Error(copy.invalid);
  const exportedAt = date(envelope.exportedAt);
  const stamp = exportedAt ?? fallbackStamp;
  const sourceLabel = text(envelope.sourceLabel);
  return { format: "housefolio-import-bundle", bundleVersion: 1, sourceLabel, exportedAt,
    listings: rows.map((row, index) => {
      try { return parseListing(row, stamp, sourceLabel); }
      catch { throw new Error("#" + (index + 1) + " " + copy.row); }
    }) };
}
