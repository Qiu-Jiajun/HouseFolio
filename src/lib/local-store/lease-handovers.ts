import { handoverCopy as c } from "@/content/zh-cn";
import { validLeaseDate } from "@/lib/handover/lease-calendar";
import { notifyListingChange } from "./change-events";
import { loadLocalListings } from "./listings";

export const LEASE_HANDOVERS_STORAGE_KEY = "housefolio:lease-handovers";

export type LeaseHandoverRecord = {
  listingId: string;
  signedAt: string;
  leaseStartDate: string;
  leaseMonths: number;
  noticeDaysBeforeEnd: number;
  rentDueDay?: number;
  depositYuan?: number;
  meters: { water?: string; electricity?: string; gas?: string; recordedAt?: string };
  keyInventory?: string;
  existingDefectsNote?: string;
  evidencePhotoIds: string[];
  updatedAt: string;
};

function valid(condition: unknown): asserts condition {
  if (!condition) throw new Error(c.invalid);
}
function bounded(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
}
function timestamp(value: unknown): value is string {
  return typeof value === "string" && validLeaseDate(value.slice(0,10)) &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
}
function optionalText(value: unknown, max: number) {
  if (value === undefined) return;
  valid(typeof value === "string" && value.length <= max);
  return value;
}
function normalize(value: unknown): LeaseHandoverRecord {
  valid(value && typeof value === "object" && !Array.isArray(value));
  const row = value as Partial<LeaseHandoverRecord>;
  valid(typeof row.listingId === "string" && row.listingId.trim());
  valid(timestamp(row.signedAt) && timestamp(row.updatedAt) && validLeaseDate(row.leaseStartDate));
  valid(bounded(row.leaseMonths, 60));
  const notice = row.noticeDaysBeforeEnd === undefined ? 30 : row.noticeDaysBeforeEnd;
  valid(bounded(notice, 90));
  valid(row.rentDueDay === undefined || bounded(row.rentDueDay,31));
  valid(row.depositYuan === undefined || (Number.isFinite(row.depositYuan) && row.depositYuan >= 0));
  const m = row.meters;
  valid(m && typeof m === "object" && !Array.isArray(m));
  valid(m.recordedAt === undefined || timestamp(m.recordedAt));
  valid(Array.isArray(row.evidencePhotoIds) && row.evidencePhotoIds.every(id => typeof id === "string" && id.trim()));
  const ids = [...new Set(row.evidencePhotoIds.map(id => id.trim()))];
  valid(ids.length <= 20);
  return {
    listingId: row.listingId, signedAt: row.signedAt, leaseStartDate: row.leaseStartDate, leaseMonths: row.leaseMonths,
    noticeDaysBeforeEnd: notice, rentDueDay: row.rentDueDay, depositYuan: row.depositYuan,
    meters: { water: optionalText(m.water, 40), electricity: optionalText(m.electricity, 40),
      gas: optionalText(m.gas, 40), recordedAt: m.recordedAt },
    keyInventory: optionalText(row.keyInventory, 200), existingDefectsNote: optionalText(row.existingDefectsNote, 500),
    evidencePhotoIds: ids, updatedAt: row.updatedAt,
  };
}

export function normalizeLeaseHandovers(value: unknown): LeaseHandoverRecord[] {
  valid(Array.isArray(value));
  const rows = value.map(normalize);
  valid(new Set(rows.map(row => row.listingId)).size === rows.length);
  return rows;
}

function read() {
  return normalizeLeaseHandovers(JSON.parse(window.localStorage.getItem(LEASE_HANDOVERS_STORAGE_KEY) ?? "[]"));
}
export function getLeaseHandovers(): LeaseHandoverRecord[] {
  if (typeof window === "undefined") return [];
  try { return read(); } catch { return []; }
}
export function getLeaseHandover(listingId: string) {
  return getLeaseHandovers().find(row => row.listingId === listingId) ?? null;
}
function write(rows: LeaseHandoverRecord[]) {
  if (rows.length) window.localStorage.setItem(LEASE_HANDOVERS_STORAGE_KEY, JSON.stringify(rows));
  else window.localStorage.removeItem(LEASE_HANDOVERS_STORAGE_KEY);
  notifyListingChange();
}
export function saveLeaseHandover(record: LeaseHandoverRecord) {
  const clean = normalize(record);
  if (!loadLocalListings().some(item => item.id === clean.listingId)) throw new Error(c.missing);
  write([...read().filter(item => item.listingId !== clean.listingId), clean]);
  return clean;
}
export function deleteLeaseHandover(listingId: string) {
  const rows = read();
  if (rows.some(row => row.listingId === listingId)) write(rows.filter(row => row.listingId !== listingId));
}
export function clearLeaseHandovers() { write([]); }
