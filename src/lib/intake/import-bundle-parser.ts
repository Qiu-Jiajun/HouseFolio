import { bundleCopy as copy, zhCN } from "@/content/zh-cn";
import { normalizeExternalCommute, normalizePrecheck } from "@/lib/local-store/listing-research";
import type { BundleListing, BundlePhoto, ImportBundleV1, ImportTable } from "@/types/import-bundle";
import { listingRentalFieldValidators, type ListingSourcePlatform } from "@/types/listing";
import { isPhotoCategory } from "@/types/listing-photo";
import { bundlePath, MAX_BUNDLE_BYTES, normalizeBundleFiles, readOpenZip } from "./open-zip-reader";
import { durationCell, mapTableRows, numericCell, parseImportTables } from "./tabular-import-parser";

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

export function parseImportBundle(value: unknown): ImportBundleV1 {
  const bare = Array.isArray(value);
  const envelope = object(value) ? value : {};
  if (!bare && (envelope.format !== "housefolio-import-bundle" || envelope.bundleVersion !== 1)) {
    throw new Error(copy.invalid);
  }
  const rows = bare ? value : envelope.listings;
  if (!Array.isArray(rows) || !rows.length) throw new Error(copy.invalid);
  const exportedAt = date(envelope.exportedAt);
  const stamp = exportedAt ?? new Date().toISOString();
  const sourceLabel = text(envelope.sourceLabel);
  return { format: "housefolio-import-bundle", bundleVersion: 1, sourceLabel, exportedAt,
    listings: rows.map((row, index) => {
      try { return parseListing(row, stamp, sourceLabel); }
      catch { throw new Error("#" + (index + 1) + " " + copy.row); }
    }) };
}

export function parseImportText(input: string): { bundle?: ImportBundleV1; tables: ImportTable[] } {
  const text = input.trim().replace(/^\x60{3}(?:json|markdown|csv)?\s*([\s\S]*?)\x60{3}$/i, "$1").trim();
  if (text.startsWith("[") || text.startsWith("{")) {
    let raw;
    try { raw = JSON.parse(text); } catch { throw new Error(copy.invalid); }
    return { bundle: parseImportBundle(raw), tables: [] };
  }
  const tables = parseImportTables(text);
  return { tables, bundle: tables.every(t => t.mapping.includes("title") || t.mapping.includes("addressHint"))
    ? parseImportBundle(mapTableRows(tables)) : undefined };
}

export async function readImportFiles(input: File[]) {
  if (!input.length || input.reduce((sum, file) => sum + file.size, 0) > MAX_BUNDLE_BYTES) {
    throw new Error(copy.size);
  }
  let files: Map<string, File>;
  if (input.length === 1 && /\.zip$/i.test(input[0].name)) {
    const archive = await readOpenZip(new Uint8Array(await input[0].arrayBuffer()));
    files = new Map();
    for (const [path, bytes] of archive) {
      const type = /\.jpe?g$/i.test(path) ? "image/jpeg" : /\.png$/i.test(path) ? "image/png" :
        /\.webp$/i.test(path) ? "image/webp" : "";
      files.set(path, new File([bytes], path.split("/").pop()!, { type }));
    }
  } else {
    files = normalizeBundleFiles(input.map(file => [file.webkitRelativePath || file.name, file]));
  }
  const main = files.get("listings.json") ?? (files.size === 1 ? [...files.values()][0] : undefined);
  if (!main) throw new Error(copy.missing);
  return { ...parseImportText(await main.text()), files };
}

// Directory drops expose entries in pages. Drain each reader before moving on.
export async function droppedBundleFiles(transfer: DataTransfer) {
  const roots = Array.from(transfer.items, item => item.webkitGetAsEntry?.()).filter(
    (entry): entry is FileSystemEntry => Boolean(entry));
  if (!roots.some(entry => entry.isDirectory)) return Array.from(transfer.files);
  const files: File[] = [];
  async function visit(entry: FileSystemEntry) {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      Object.defineProperty(file, "webkitRelativePath", { value: entry.fullPath.slice(1) });
      files.push(file);
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch.length) break;
      for (const child of batch) await visit(child);
    }
  }
  for (const root of roots) await visit(root);
  return files;
}
