import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

// Resolve both store-relative and project imports to a single event bus on Windows.
const src = fileURLToPath(new URL("../src", import.meta.url));
const bus = fileURLToPath(new URL("../src/lib/local-store/change-events.ts", import.meta.url));
const load = createJiti(import.meta.url, { alias: {
  "@": src, "./change-events": bus, "@/lib/local-store/change-events": bus,
} });
const { previewBundle, importBundleRows, computeCommunityChannelSpreads } = load("@/lib/intake/bundle-merge");
const { parseImportBundle } = load("@/lib/intake/import-bundle-parser");
const { loadLocalListings } = load("@/lib/local-store/listings");
const { saveListingViewingRecord, getListingViewingRecord } = load("@/lib/local-store/listing-viewing-records");
const { saveListingRatings, loadListingRatings, saveListingNote, loadListingNotes } = load("@/lib/local-store/listing-notes");
const { getListingResearch, getListingResearchRecords } = load("@/lib/local-store/listing-research");
const photos = load("@/lib/storage/photos");
const compress = load("@/lib/storage/photo-compress");
const flat = { title: "纸鸢公馆", addressHint: "纸鸢小区", layout: "一室一厅", rent: 2600, area: 42 };
const stable = { ...flat, externalId: "C1", sourceUrl: "https://example.invalid/c1?utm_medium=first", utilityType: "civil" };
const plan = (items, actions) => previewBundle(parseImportBundle(items), actions);
test.beforeEach(() => {
  const data = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  } });
});

test("similar rooms without identifiers or floors stay independent unless explicitly combined", async () => {
  await importBundleRows(plan([flat]));
  const other = { ...flat, layout: "1室1厅", area: 44, rent: 2400 };
  const [row] = plan([other]);
  assert.equal(row.match.kind, "suspected_duplicate");
  assert.equal(row.action, "new");
  assert.equal(plan([other], { 0: "merge" })[0].action, "merge");
  await importBundleRows([row]);
  assert.equal(loadLocalListings().length, 2);
});

test("strong structural matches need a compatible floor and orientation; channels show ranges", async () => {
  const a = { ...flat, floorInfo: "5层", orientation: "south", sourceLabel: "甲" };
  await importBundleRows(plan([a]));
  assert.equal(plan([{ ...a, floorInfo: "5楼", rent: 2200 }])[0].action, "merge");
  for (const patch of [{ floorInfo: "6层" }, { orientation: "east" }, { area: 45 }]) {
    assert.equal(plan([{ ...a, ...patch }])[0].action, "new");
  }
  const rows = plan([{ ...a, sourceLabel: "乙", floorInfo: "8层", rent: 2250 }]);
  assert.deepEqual(rows[0].spread, { min: 2250, max: 2600, spread: 350 });
  await importBundleRows(rows);
  assert.equal(computeCommunityChannelSpreads(loadLocalListings()).size, 2);
});

test("normalized links and stable IDs match, one change per round, no overwriting human fields", async () => {
  await importBundleRows(plan([{ ...stable, contactName: "甲" }]));
  const [{ id }] = loadLocalListings();
  saveListingViewingRecord({ listingId: id, expectedRating: 5, preVisitMemo: "实地看", contactChannel: "纸条" });
  saveListingNote({ id: "one", listingId: id, content: "保留", createdAt: "" });
  saveListingRatings({ listingId: id, quiet: 3, updatedAt: "" });
  const next = { ...stable, externalId: undefined, sourceUrl: "https://example.invalid/c1/?from=second",
    notes: "新", rent: 2350, contactPhoneOrWechat: "乙", contactName: "丙", verbalPromises: "修门",
    utilityType: "commercial" };
  const rows = plan([next]);
  assert.equal(rows[0].action, "merge");
  assert.deepEqual(rows[0].change.after, { rent: 2350, utilityType: "commercial" });
  await importBundleRows(rows);
  await importBundleRows(plan([next]));
  assert.equal(getListingResearch(id).priceAndClaimHistory.length, 1);
  assert.equal(loadListingNotes(id)[0].content, "保留");
  assert.equal(loadListingRatings(id).quiet, 3);
  const viewing = getListingViewingRecord(id);
  assert.deepEqual([viewing.expectedRating, viewing.contactName, viewing.contactChannel, viewing.verbalPromises],
    [5, "甲", "纸条", "修门"]);
  for (let i = 0; i < 23; i++) await importBundleRows(plan([{ ...stable, sourceUrl: undefined, rent: 2000 + i }]));
  const history = getListingResearch(id).priceAndClaimHistory;
  assert.equal(history.length, 20);
  assert.deepEqual([history[0].after.rent, history.at(-1).after.rent], [2003, 2022]);
  assert.equal(loadLocalListings().length, 1);
});

test("a single notification, sequential tags, default photo limit, cover, missing and bad images", async t => {
  const saved = [];
  t.mock.method(compress, "prepareListingPhoto", async file => {
    if (file.name === "1.jpg") throw Error("bad");
    return { fileName: file.name };
  });
  t.mock.method(photos, "saveListingPhoto", async input => { saved.push(input); return { id: String(saved.length) }; });
  const refs = Array.from({ length: 15 }, (_, i) => ({ path: i + ".jpg", category: "living" }));
  const files = new Map(refs.slice(1).map(p => [p.path, { name: p.path }]));
  let events = 0;
  window.addEventListener("housefolio-updated", () => events++);
  const first = await importBundleRows(plan([{ ...flat, photos: refs }, { title: "白鹿楼" }]), files);
  assert.deepEqual([first.photos, first.limited, first.warnings, events], [10, 3, 2, 1]);
  assert.deepEqual(loadLocalListings().map(l => l.tagNo), [2,1]);
  assert.equal(saved[0].isCover, true);
  assert.equal(saved[1].isCover, false);
  const second = await importBundleRows(plan([{ ...flat, photos: refs }]), files, true);
  assert.equal(second.photos, 13);
});

test("storage failure removes staged photos and rolls back the batch", async t => {
  const deleted = [];
  t.mock.method(compress, "prepareListingPhoto", async file => file);
  t.mock.method(photos, "deleteListingPhoto", async id => deleted.push(id));
  let count = 0;
  t.mock.method(photos, "saveListingPhoto", async () => {
    if (++count === 2) throw Error("quota");
    return { id: "temp" };
  });
  await assert.rejects(importBundleRows(plan([{ ...flat, photos: [{ path: "a" }, { path: "b" }] }]),
    new Map([["a", {}], ["b", {}]])), /quota/);
  assert.deepEqual(deleted, ["temp"]);
  assert.deepEqual(loadLocalListings(), []);
  assert.deepEqual(getListingResearchRecords(), []);
});
