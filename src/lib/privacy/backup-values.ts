import { LISTING_RESEARCH_STORAGE_KEY, normalizeListingResearchRecords } from "@/lib/local-store/listing-research";
import { LEASE_HANDOVERS_STORAGE_KEY, normalizeLeaseHandovers } from "@/lib/local-store/lease-handovers";
import { CONTRACT_REVIEWS_STORAGE_KEY, normalizeContractReviews } from "@/lib/local-store/listing-contract-reviews";
import { contactLimits } from "@/lib/local-store/listing-viewing-records";
import { CONTRACT_CHECKLIST_KEY, normalizeContractChecklists } from "@/lib/local-store/listing-contract-checklists";
import { normalizeFormaldehydeChecks, normalizeSharedHousingChecks, validateFormaldehydeChecks, validateSharedHousingChecks, normalizeSoloSafetyChecks, validateSoloSafetyChecks } from "@/lib/viewing/china-safety";
import { normalizeInspectionChecks } from "@/lib/viewing/inspection-checklist";
import { isPhotoCategory } from "@/types/listing-photo";
import { normalizeUserPreferences } from "@/lib/local-store/user-preferences";
import { isMapLocationRef } from "@/types/map-location";
import { listingRentalFieldValidators } from "@/types/listing";
import { isTagNo } from "@/lib/keytag/tag-numbers";
import { parseRentSamples } from "@/lib/rent-map/data";
import type { ImportableHouseFolioLocalStorageKey } from "./local-data-import";

const statuses = ["draft", "watching", "visited", "shortlisted", "rejected"];
const rating = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;
const positive = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n > 0;
const text = (v: unknown) => typeof v === "string";
const id = (v: unknown) => typeof v === "string" && Boolean(v.trim());
const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function isWebUrl(value: string) {
  try {
    return /^https?:\/\//i.test(value) && Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function normalizeBackupValue(key: ImportableHouseFolioLocalStorageKey, raw: unknown, legacy = false) {
  let value: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
  function invalid(): never { throw new Error(key + " 数据格式无效。"); }
  if (key === LISTING_RESEARCH_STORAGE_KEY) return normalizeListingResearchRecords(value);
  if (key === LEASE_HANDOVERS_STORAGE_KEY) return normalizeLeaseHandovers(value);
  if (key === CONTRACT_REVIEWS_STORAGE_KEY) return normalizeContractReviews(value);
  if (key === CONTRACT_CHECKLIST_KEY) return normalizeContractChecklists(value);
  if (key === "housefolio:user-preferences") return normalizeUserPreferences(value);
  if (key === "housefolio:legacy-mock-listings-cleaned-v1") {
    return typeof value === "boolean" ? value : invalid();
  }
  if (key === "housefolio:listing-notes" && object(value)) {
    value = Object.entries(value).map(([listingId, content]) => ({
      listingId, content, id: "legacy-note-" + listingId, createdAt: "",
    }));
  }
  if (!Array.isArray(value)) return invalid();
  if (key === "housefolio:rent-map-samples") return value.length ? parseRentSamples(JSON.stringify(value)) : [];
  return value.map((row: unknown) => {
    if (!object(row)) return invalid();
    const strings = (...fields: string[]) => fields.every(f => row[f] === undefined || text(row[f]));
    switch (key) {
      case "housefolio:photo-categories":
        if (!id(row.listingId) || !id(row.photoId) || !isPhotoCategory(row.category)) return invalid();
        return { listingId: row.listingId, photoId: row.photoId, category: row.category };
      case "housefolio:listings": {
        if (!id(row.id) || !id(row.title) || (row.isDemo !== undefined && typeof row.isDemo !== "boolean") ||
          (row.rentalType !== undefined && (typeof row.rentalType !== "string" || !["entire", "shared", "unknown"].includes(row.rentalType))) ||
          !strings("layout", "addressHint", "district", "createdAt", "updatedAt", "sourcePlatform", "sourceUrl") ||
          (row.status !== undefined && !statuses.includes(String(row.status))) ||
          ["area", "rent"].some(f => row[f] !== undefined && !positive(row[f])) ||
          Object.entries(listingRentalFieldValidators).some(([key, valid]) => row[key] !== undefined && !valid(row[key])) ||
          ["commuteMinutes", "lifeCircleScore", "compositeScore"].some(f => row[f] !== undefined && !Number.isFinite(row[f])) ||
          (row.locationRef !== undefined && !isMapLocationRef(row.locationRef))) return invalid();
        const listing = { ...row };
        // G4 §4.2: an invalid tagNo never fails the import; drop it and backfill later.
        if (listing.tagNo !== undefined && !isTagNo(listing.tagNo)) delete listing.tagNo;
        if (typeof row.sourceUrl === "string" && row.sourceUrl) {
          if (!isWebUrl(row.sourceUrl)) {
            if (!legacy) return invalid();
            delete listing.sourceUrl;
          }
        }
        return { status: "draft", sourcePlatform: "manual", layout: "", addressHint: "", district: "", createdAt: "", ...listing };
      }
      case "housefolio:work-locations":
        if (!id(row.id) || !id(row.name) || !strings("addressHint", "createdAt", "updatedAt", "note") ||
          (row.locationRef !== undefined && !isMapLocationRef(row.locationRef))) return invalid();
        return { addressHint: "", createdAt: "", updatedAt: "", ...row };
      case "housefolio:listing-notes":
        if (!id(row.listingId) || !id(row.id) || !text(row.content) || !strings("createdAt")) return invalid();
        return { createdAt: "", ...row };
      case "housefolio:listing-ratings": {
        const values = [row.light, row.quiet, row.decoration];
        if (!id(row.listingId) || !strings("updatedAt") ||
          !values.some(value => value !== undefined) || !values.every(value => value === undefined || rating(value))) return invalid();
        break;
      }
      case "housefolio:listing-status-overrides":
        if (!id(row.listingId) || !statuses.includes(String(row.status)) || !strings("updatedAt")) return invalid();
        break;
      case "housefolio:listing-viewing-records":
        if (!id(row.listingId) || !strings("plannedViewingAt", "viewedAt", "updatedAt", "preVisitMemo", "postVisitImpression", ...Object.keys(contactLimits)) ||
          Object.entries(contactLimits).some(([field, limit]) => typeof row[field] === "string" && row[field].length > limit) ||
          ["expectedRating", "overallRating"].some(f => row[f] !== undefined && !rating(row[f])) ||
          (row.viewedWithoutTime !== undefined && row.viewedWithoutTime !== true)) return invalid();
        if (row.formaldehydeChecks !== undefined) {
          if (!validateFormaldehydeChecks(row.formaldehydeChecks)) return invalid();
          row.formaldehydeChecks = normalizeFormaldehydeChecks(row.formaldehydeChecks);
        }
        if (row.soloSafetyChecks !== undefined) {
          if (!validateSoloSafetyChecks(row.soloSafetyChecks)) return invalid();
          row.soloSafetyChecks = normalizeSoloSafetyChecks(row.soloSafetyChecks);
        }
        if (row.sharedHousingChecks !== undefined) {
          if (!validateSharedHousingChecks(row.sharedHousingChecks)) return invalid();
          row.sharedHousingChecks = normalizeSharedHousingChecks(row.sharedHousingChecks);
        }
        if (row.inspectionChecks !== undefined) {
          if (!object(row.inspectionChecks)) return invalid();
          return { ...row, inspectionChecks: normalizeInspectionChecks(row.inspectionChecks) };
        }
        break;
      case "housefolio:commute-results":
        if (![row.id, row.listingId, row.anchorName].every(id) || !text(row.summary) || !text(row.calculatedAt) ||
          !["transit", "driving", "walking", "cycling"].includes(String(row.mode)) ||
          !["amap", "mock"].includes(String(row.provider)) || typeof row.isMock !== "boolean" ||
          ["walkingDistanceMeters", "transferCount", "transitCostYuan"].some(field => {
            const number = row[field];
            return number !== undefined && !(typeof number === "number" && Number.isFinite(number) && number >= 0);
          }) ||
          ![row.durationMinutes, row.distanceMeters].every(v => typeof v === "number" && Number.isFinite(v) && v >= 0)) return invalid();
        break;
    }
    return row;
  });
}
