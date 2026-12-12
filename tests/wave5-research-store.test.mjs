import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const store = load("@/lib/local-store/listing-research");
const key = store.LISTING_RESEARCH_STORAGE_KEY;
const { saveLocalListing } = load("@/lib/local-store/listings");
const { deleteListingCompletely } = load("@/lib/local-store/listing-deletion");
const { clearLocalHouseFolioData: clear, getLocalHouseFolioDataSnapshot: snapshot } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");
const { buildFullHouseFolioArchiveBytes, parseFullHouseFolioArchive, applyFullHouseFolioArchive } = load("@/lib/privacy/full-archive");
const { encryptArchiveBytes, decryptArchiveBytes, generateSyncSecret } = load("@/lib/sync/e2ee-crypto");
const photos = load("@/lib/storage/photos");
const stamp = "2026-12-01T00:00:00Z";
const row = {
  listingId: "paper", externalId: "A", surroundingNotes: "虚构的花园",
  externalCommute: [{ summary: "步行换乘", durationMinutes: 27, transitCostYuan: 4 }],
  precheckAnnotations: [{ id: "x", source: "import", severity: "warn", title: "采光", detail: "待核", createdAt: stamp }],
  fieldEvidence: { area: { level: "L2", updatedAt: stamp } },
  priceAndClaimHistory: [{ previousAt: stamp, changedAt: stamp, before: { rent: 2700 }, after: { rent: 2500 } }],
};
test.beforeEach(() => {
  const data = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  } });
});

test("pre-research version 1 snapshots accept both absent and populated historical sections", () => {
  const old = snapshot();
  old.items = old.items.filter(item => item.key !== key);
  assert.deepEqual(parse(JSON.stringify(old)).payload, {});
  old.items = old.items.filter(item => !["housefolio:listing-contract-reviews", "housefolio:lease-handovers"].includes(item.key));
  assert.deepEqual(parse(JSON.stringify(old)).payload, {});
  old.items.pop();
  assert.equal(parse(JSON.stringify(old)).ok, false);
  saveLocalListing({ id: "paper", title: "纸间小院" });
  assert.equal(parse(JSON.stringify({ ...snapshot(), items: snapshot().items.filter(item => item.key !== key) })).ok, true);
});

test("research is unique, bounded, tied to a listing and removed with it", async t => {
  t.mock.method(photos, "clearListingPhotos", async () => {});
  assert.throws(() => store.saveListingResearch(row));
  saveLocalListing({ id: "paper", title: "纸间小院" });
  store.saveListingResearch(row);
  const record = store.saveListingResearch({ ...row, surroundingNotes: "景".repeat(620),
    externalCommute: Array(12).fill(row.externalCommute[0]), precheckAnnotations: Array(35).fill(row.precheckAnnotations[0]) });
  assert.equal(record.surroundingNotes.length, 600);
  assert.equal(record.externalCommute.length, 10);
  assert.equal(record.precheckAnnotations.length, 30);
  assert.equal(snapshot().items.find(item => item.key === key).count, 1);
  await deleteListingCompletely("paper");
  assert.equal(window.localStorage.getItem(key), null);
});

test("JSON, full archive and encrypted transfer restore the same research", async t => {
  t.mock.method(photos, "getAllPhotos", async () => []);
  t.mock.method(photos, "clearAllListingPhotos", async () => {});
  saveLocalListing({ id: "paper", title: "纸间小院" });
  const expected = store.saveListingResearch(row);
  const backup = snapshot();
  clear();
  assert.equal(store.getListingResearch("paper"), null);
  apply(parse(JSON.stringify(backup)).payload);
  assert.deepEqual(store.getListingResearch("paper"), expected);
  const secret = generateSyncSecret();
  const encrypted = await encryptArchiveBytes(await buildFullHouseFolioArchiveBytes(), secret);
  clear();
  await applyFullHouseFolioArchive(await parseFullHouseFolioArchive(await decryptArchiveBytes(encrypted, secret)));
  assert.deepEqual(store.getListingResearch("paper"), expected);
});

test("bad research values and duplicated relationships fail backup validation", () => {
  for (const records of [[row, row], [{ ...row, fieldEvidence: { area: { level: "L9", updatedAt: stamp } } }],
    [{ ...row, externalCommute: [{ durationMinutes: -5, summary: "无效" }] }]]) {
    assert.equal(parse(JSON.stringify({ [key]: records })).ok, false);
  }
});
