import { getCityConfig } from "@/lib/lbs/city-config";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { loadLocalListings, saveLocalListing } from "@/lib/local-store/listings";
import { isMapLocationRef } from "@/types/map-location";
import type { RentPoint, RentSample } from "@/types/rent-map";

const STORAGE_KEY = "housefolio:rent-map-samples";

export function loadRentSamples(): RentSample[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((sample) => isMapLocationRef(sample.locationRef)) : [];
  } catch { return []; }
}

export function getRentPoints(): RentPoint[] {
  const personal = getAllClientListings().filter((listing): listing is typeof listing & { rent: number } => listing.status !== "rejected" && typeof listing.rent === "number" && listing.rent > 0).map((listing): RentPoint => ({
    id: "listing:" + listing.id, listingId: listing.id, title: listing.title,
    rent: listing.rent, area: listing.area, areaBasis: listing.rentalType === "shared" ? "unknown" : "whole",
    rentalType: listing.rentalType ?? "unknown", layout: listing.layout,
    district: listing.district, addressHint: listing.addressHint, sourceUrl: listing.sourceUrl ?? "",
    observedAt: listing.createdAt, locationRef: isMapLocationRef(listing.locationRef) ? listing.locationRef : undefined,
    isDemo: listing.isDemo,
  }));
  const personalUrls = new Set(personal.map((point) => point.sourceUrl).filter(Boolean));
  return [...personal, ...loadRentSamples().filter((sample) => !personalUrls.has(sample.sourceUrl))
    .map((sample) => ({ ...sample, id: "sample:" + sample.sourceUrl }))];
}

export function parseRentSamples(text: string): RentSample[] {
  const input = JSON.parse(text);
  const rows = Array.isArray(input) ? input : input.samples;
  if (!Array.isArray(rows) || !rows.length || rows.length > 2000)
    throw new Error("请提供含 1–2000 条样本的 samples 数组。");
  return rows.map((row, index): RentSample => {
    if (!row || typeof row !== "object" || typeof row.id !== "string" || !row.id.trim() ||
      !Number.isFinite(row.rent) || row.rent <= 0 ||
      !["entire", "shared", "unknown"].includes(row.rentalType) ||
      !isMapLocationRef(row.locationRef) || typeof row.observedAt !== "string" || !Number.isFinite(Date.parse(row.observedAt)) ||
      typeof row.sourceUrl !== "string" || !/^https?:\/\//.test(row.sourceUrl))
      throw new Error("第 " + (index + 1) + " 条样本缺少有效的租金、出租方式、来源、日期或 GCJ-02 位置。");
    return {
      id: row.id.trim(), rent: row.rent, rentalType: row.rentalType,
      title: String(row.title || row.locationRef.label), layout: String(row.layout ?? ""),
      district: String(row.district ?? ""), addressHint: String(row.addressHint || row.locationRef.label),
      area: Number.isFinite(row.area) && row.area > 0 ? row.area : undefined,
      areaBasis: ["whole", "room", "unknown"].includes(row.areaBasis) ? row.areaBasis : "unknown",
      sourceUrl: new URL(row.sourceUrl).href, observedAt: new Date(row.observedAt).toISOString(),
      locationRef: row.locationRef, isDemo: row.isDemo === true || input.isDemo === true,
    };
  });
}

export function appendRentSamples(samples: RentSample[]) {
  const merged = new Map(loadRentSamples().map((sample) => [sample.sourceUrl, sample]));
  for (const sample of samples) merged.set(sample.sourceUrl, sample);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...merged.values()]));
}

export function collectRentPoint(point: RentPoint, area: number): string {
  if (!Number.isFinite(area) || area <= 0) throw new Error("请先补充有效面积。");
  if (point.listingId) return point.listingId;
  const existing = loadLocalListings().find((listing) => point.sourceUrl && listing.sourceUrl === point.sourceUrl);
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  saveLocalListing({
    id, title: point.title, rent: point.rent, area, layout: point.layout || "待补充",
    district: point.district, addressHint: point.addressHint, locationRef: point.locationRef,
    rentalType: point.rentalType, isDemo: point.isDemo, sourcePlatform: "other", sourceUrl: point.sourceUrl,
    status: "watching", createdAt: new Date().toISOString(),
  });
  return id;
}

export function downloadSampleFormat(city?: string) {
  const { center, districts } = getCityConfig(city);
  const example = { isDemo: true, samples: [{
    id: "example-1", title: "格式示例（演示数据）", rent: 5000, rentalType: "entire",
    layout: "2室1厅", area: 60, areaBasis: "whole", district: districts[0], addressHint: "示例位置",
    sourceUrl: "https://example.com/example-1", observedAt: new Date().toISOString(),
    locationRef: { provider: "amap", coordinateSystem: "GCJ-02", longitude: center[0], latitude: center[1], label: "示例位置" },
  }] };
  const url = URL.createObjectURL(new Blob([JSON.stringify(example, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url; link.download = "housefolio-rent-samples-example.json"; link.click();
  URL.revokeObjectURL(url);
}
