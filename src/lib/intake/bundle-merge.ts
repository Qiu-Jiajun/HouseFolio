import { bundleCopy } from "@/content/zh-cn";
import { batchListingNotificationsAsync, notifyListingChange } from "@/lib/local-store/change-events";
import { loadLocalListings, saveLocalListing, writeLocalListingsSilently } from "@/lib/local-store/listings";
import { getListingResearchRecords, LISTING_RESEARCH_STORAGE_KEY, saveListingResearch } from "@/lib/local-store/listing-research";
import { getListingViewingRecord, LISTING_VIEWING_RECORDS_STORAGE_KEY, saveListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { loadListingNotes, saveListingNote } from "@/lib/local-store/listing-notes";
import { USER_PREFERENCES_KEY } from "@/lib/local-store/user-preferences";
import { prepareListingPhoto } from "@/lib/storage/photo-compress";
import { deleteListingPhoto, getListingPhotos, saveListingPhoto } from "@/lib/storage/photos";
import { PHOTO_CATEGORIES_KEY, setPhotoCategory } from "@/lib/storage/photo-categories";
import type { BundleListing, ImportBundleV1 } from "@/types/import-bundle";
import { listingRentalFieldValidators, type Listing } from "@/types/listing";
import { CLAIM_FIELDS, type ListingResearchRecord, type PriceAndClaimSnapshot } from "@/types/listing-research";
import { normalizeSourceUrl } from "./duplicate-check";

export type MergeAction = "merge" | "skip" | "new";
type Match = { kind: "strong" | "suspected_duplicate"; target: Listing };
export type ChannelSpread = { min: number; max: number; spread: number };
export const PHOTO_SOFT_LIMIT = 12;

function clean(value?: string) {
  return value?.normalize("NFKC").toLowerCase().replace(/[\s·,，。()（）-]/g, "") ?? "";
}

function community(value?: string) {
  return clean(value).replace(/小区$/, "");
}

function layout(value?: string) {
  return clean(value).replace(/室/g, "居").replace(/[一二三四五六七八九]/g, n => String("〇一二三四五六七八九".indexOf(n)));
}

function known(value: unknown) {
  return value !== undefined && value !== "" && value !== "unknown";
}

function floor(value?: string) {
  const label = clean(value);
  return /^(?:低|中|高|顶|底|\d+)/.test(label) ? label.replace(/楼层|楼|层/g, "") : "";
}

export function findBundleMatch(row: BundleListing, listings: Listing[],
  records: Map<string, ListingResearchRecord>): Match | undefined {
  const link = normalizeSourceUrl(row.sourceUrl);
  const stable = listings.find(item => (link && link === normalizeSourceUrl(item.sourceUrl)) ||
    (row.externalId?.trim() && row.externalId.trim() === records.get(item.id)?.externalId));
  if (stable) return { kind: "strong", target: stable };
  const address = community(row.addressHint), plan = layout(row.layout);
  if (!address || !plan || !row.area) return;
  const similar = listings.filter(item => community(item.addressHint) === address && layout(item.layout) === plan &&
    item.area && Math.abs(item.area - row.area!) <= 2 && !(row.district && item.district && clean(row.district) !== clean(item.district)));
  const level = floor(row.floorInfo);
  const matches = similar.filter(item => {
    if (!level || level !== floor(item.floorInfo) ||
      (row.orientation && item.orientation && row.orientation !== item.orientation)) return false;
    const other = records.get(item.id);
    if (row.externalId && other?.externalId && other.externalId !== row.externalId) return false;
    const sameChannel = row.sourceLabel && other?.sourceLabel ? row.sourceLabel === other.sourceLabel :
      row.sourcePlatform && !["manual", "other"].includes(row.sourcePlatform) && row.sourcePlatform === item.sourcePlatform;
    return clean(row.title) === clean(item.title) || sameChannel ||
      (row.orientation && row.orientation === item.orientation && known(row.ownershipType) && row.ownershipType === item.ownershipType);
  });
  if (matches.length === 1) return { kind: "strong", target: matches[0] };
  const uncertain = similar.find(item => !item.sourceUrl && !records.get(item.id)?.externalId && !floor(item.floorInfo));
  if (!row.sourceUrl && !row.externalId && !level && uncertain) {
    return { kind: "suspected_duplicate", target: uncertain };
  }
}

export function computeCommunityChannelSpreads(listings: Listing[], research = getListingResearchRecords()) {
  const channels = new Map(research.map(r => [r.listingId, r.sourceLabel]));
  const groups = new Map<string, Listing[]>();
  const result = new Map<string, ChannelSpread>();
  for (const item of listings) {
    const address = community(item.addressHint), plan = layout(item.layout);
    if (!address || !plan || !item.rent) continue;
    const key = address + "|" + plan;
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const links = new Set(group.map(item => normalizeSourceUrl(item.sourceUrl)).filter(Boolean));
    const labels = new Set(group.map(item => channels.get(item.id) ||
      (!["manual", "other"].includes(item.sourcePlatform) && item.sourcePlatform)).filter(Boolean));
    if (links.size < 2 && labels.size < 2) continue;
    const rents = group.map(item => item.rent!);
    const min = Math.min(...rents), max = Math.max(...rents);
    if (min < max) for (const item of group) result.set(item.id, { min, max, spread: max - min });
  }
  return result;
}

const fields = ["title", "sourcePlatform", "sourceUrl", "addressHint", "layout", "district", "rentalType",
  "area", "rent", "commuteMinutes", ...Object.keys(listingRentalFieldValidators)] as (keyof Listing & keyof BundleListing)[];

function project(row: BundleListing, base: Listing, previousAt: string, changedAt: string) {
  const listing = { ...base };
  const snapshot: PriceAndClaimSnapshot = { previousAt, changedAt, before: {}, after: {} };
  for (const key of fields) {
    const value = row[key];
    if (!known(value)) continue;
    const previous = base[key];
    if (!known(previous) || (key === "sourcePlatform" && previous === "manual")) {
      Object.assign(listing, { [key]: value });
    } else if (value !== previous && CLAIM_FIELDS.some(field => key === field)) {
      Object.assign(snapshot.before, { [key]: previous });
      Object.assign(snapshot.after, { [key]: value });
      Object.assign(listing, { [key]: value });
    }
  }
  return { listing, change: Object.keys(snapshot.after).length ? snapshot : undefined };
}

export function previewBundle(bundle: ImportBundleV1, actions: Partial<Record<number, MergeAction>> = {},
  existing = loadLocalListings(), research = getListingResearchRecords()) {
  const records = new Map(research.map(r => [r.listingId, r]));
  const listings = new Map(existing.map(item => [item.id, item]));
  const stamp = bundle.exportedAt ?? new Date().toISOString();
  const rows = bundle.listings.map((input, i) => {
    const match = findBundleMatch(input, [...listings.values()], records);
    const requested = actions[i] ?? (match?.kind === "strong" ? "merge" : "new");
    const action: MergeAction = requested === "merge" && !match ? "new" : requested;
    const target = action === "merge" ? match?.target : undefined;
    const base: Listing = target ?? { id: "incoming:" + i, title: input.title, addressHint: "", layout: "",
      district: "", sourcePlatform: "manual", status: "draft", createdAt: stamp };
    const prior = records.get(base.id);
    const { listing, change } = project(input, base, prior?.lastImportedAt || base.updatedAt || base.createdAt || stamp, stamp);
    if (action !== "skip") {
      listings.set(base.id, listing);
      records.set(base.id, { ...prior, listingId: base.id, externalId: prior?.externalId ?? input.externalId,
        sourceLabel: prior?.sourceLabel ?? input.sourceLabel, lastImportedAt: stamp });
    }
    return { input, action, listing, change, match, stamp };
  });
  const spreads = computeCommunityChannelSpreads([...listings.values()], [...records.values()]);
  return rows.map(row => ({ ...row, spread: spreads.get(row.listing.id) }));
}

export type ImportPreview = ReturnType<typeof previewBundle>;
export type ImportProgress = { completed: number; total: number; photos: number; warnings: number; limited: number };

function saveExtras(id: string, { input, change, stamp }: ImportPreview[number]) {
  const prior = getListingResearchRecords().find(row => row.listingId === id);
  const clues = [...(prior?.precheckAnnotations ?? [])];
  for (const note of input.precheckAnnotations ?? []) {
    if (!clues.some(n => n.title === note.title && n.detail === note.detail && n.severity === note.severity)) {
      clues.push({ ...note, id: crypto.randomUUID() });
    }
  }
  const routes = [...(input.externalCommute ?? [])];
  for (const route of prior?.externalCommute ?? []) {
    if (!routes.some(r => r.summary === route.summary && r.anchorName === route.anchorName)) routes.push(route);
  }
  saveListingResearch({ ...prior, listingId: id, externalId: prior?.externalId ?? input.externalId,
    sourceLabel: prior?.sourceLabel ?? input.sourceLabel, lastImportedAt: stamp,
    surroundingNotes: prior?.surroundingNotes ?? input.surroundingNotes,
    externalCommute: routes, precheckAnnotations: clues,
    priceAndClaimHistory: change ? [...(prior?.priceAndClaimHistory ?? []), change] : prior?.priceAndClaimHistory });
  const old = getListingViewingRecord(id);
  const contact = {
    ...(!old?.contactName && input.contactName && { contactName: input.contactName }),
    ...(!old?.contactChannel && input.contactPhoneOrWechat && { contactChannel: input.contactPhoneOrWechat }),
    ...(!old?.verbalPromises && input.verbalPromises && { verbalPromises: input.verbalPromises }),
  };
  if (Object.keys(contact).length) saveListingViewingRecord({ listingId: id, ...contact });
  if (input.notes && !loadListingNotes(id).length) {
    saveListingNote({ id: crypto.randomUUID(), content: input.notes, listingId: id, createdAt: stamp });
  }
}

async function addPhotos(row: ImportPreview[number], listingId: string, files: Map<string, File>,
  unlimited: boolean, added: string[], progress: ImportProgress, report: () => void) {
  if (!row.input.photos?.length) return;
  const current = row.action === "merge" ? await getListingPhotos(listingId) : [];
  const names = new Set(current.map(photo => photo.fileName));
  const batch = row.input.photos.filter(photo => !names.has(photo.path.split("/").pop()!));
  const limit = unlimited ? batch.length : Math.max(0, PHOTO_SOFT_LIMIT - current.length);
  progress.limited += Math.max(0, batch.length - limit);
  let cover = current.length === 0;
  const pending = batch.slice(0, limit);
  for (let i = 0; i < pending.length; i += 4) {
    const prepared = await Promise.all(pending.slice(i, i + 4).map(async photo => {
      const file = files.get(photo.path);
      if (!file) return;
      try { return { image: await prepareListingPhoto(file), category: photo.category }; }
      catch { return; }
    }));
    for (const entry of prepared) {
      if (!entry) { progress.warnings++; continue; }
      const saved = await saveListingPhoto({ ...entry.image, listingId, isCover: cover });
      added.push(saved.id);
      cover = false;
      setPhotoCategory(listingId, saved.id, entry.category ?? "other");
      progress.photos++;
    }
    report();
  }
}

export async function importBundleRows(rows: ImportPreview, files = new Map<string, File>(),
  unlimited = false, onProgress?: (state: ImportProgress) => void) {
  const selected = rows.filter(row => row.action !== "skip");
  const progress: ImportProgress = { completed: 0, total: selected.length, photos: 0, warnings: 0, limited: 0 };
  const report = () => onProgress?.({ ...progress });
  const keys = ["housefolio:listings", USER_PREFERENCES_KEY, LISTING_RESEARCH_STORAGE_KEY,
    LISTING_VIEWING_RECORDS_STORAGE_KEY, "housefolio:listing-notes", PHOTO_CATEGORIES_KEY];
  const storage = window.localStorage;
  const backup = keys.map(key => [key, storage.getItem(key)] as const);
  const ids = new Map<string, string>();
  const added: string[] = [];
  return batchListingNotificationsAsync(async () => {
    try {
      report();
      for (const row of selected) {
        const id = row.action === "new" ? crypto.randomUUID() : ids.get(row.listing.id) ?? row.listing.id;
        ids.set(row.listing.id, id);
        if (row.action === "new") {
          saveLocalListing({ ...row.listing, id });
        } else {
          const all = loadLocalListings();
          const index = all.findIndex(item => item.id === id);
          if (index === -1) throw new Error(bundleCopy.row);
          const next = project(row.input, all[index], row.change?.previousAt ?? row.stamp, row.stamp);
          all[index] = { ...next.listing, updatedAt: new Date().toISOString() };
          writeLocalListingsSilently(all);
        }
        saveExtras(id, row);
        await addPhotos(row, id, files, unlimited, added, progress, report);
        progress.completed++;
        report();
      }
      return { ...progress, listingIds: [...ids.values()] };
    } catch (error) {
      try {
        for (const id of added) await deleteListingPhoto(id);
      } finally {
        for (const [key, value] of backup) {
          if (value === null) storage.removeItem(key);
          else storage.setItem(key, value);
        }
        notifyListingChange();
      }
      throw error;
    }
  });
}
