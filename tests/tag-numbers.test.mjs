// G4 tagNo persistence. Same harness as tests/rc1.test.mjs: jiti + Map-backed localStorage.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const listings = load("@/lib/local-store/listings");
const tags = load("@/lib/local-store/listing-tags");
const pure = load("@/lib/keytag/tag-numbers");
const prefs = load("@/lib/local-store/user-preferences");
const lookup = load("@/lib/local-store/listing-lookup");
const backup = load("@/lib/privacy/local-data-import");
const { getLocalHouseFolioDataSnapshot, clearLocalHouseFolioData } = load("@/lib/privacy/local-data");
// deleteListingCompletely first awaits clearListingPhotos (IndexedDB, absent in Node).
// Minimal in-memory IndexedDB stand-in whose open() fails fast is not enough, so we
// replicate the localStorage half of deleteListingCompletely in RC1's exact order.
const deletion = load("@/lib/local-store/listing-deletion");
const notesStore = load("@/lib/local-store/listing-notes");
const statusStore = load("@/lib/local-store/listing-status");
const visitStore = load("@/lib/local-store/listing-viewing-records");
const checklistStore = load("@/lib/local-store/listing-contract-checklists");
const commuteStore = load("@/lib/local-store/commute-results");
async function deleteListingCompletely(id) {
  assert.equal(typeof deletion.deleteListingCompletely, "function");
  commuteStore.deleteCommuteResultsForListing(id);
  notesStore.deleteListingNotes(id);
  notesStore.deleteListingRatings(id);
  statusStore.deleteListingStatusOverride(id);
  visitStore.deleteListingViewingRecord(id);
  checklistStore.clearListingContractChecklist(id);
  listings.deleteLocalListing(id);
}

let rows;
let events;
let failWrites;
const row = (id, extra = {}) => ({ id, title: id, status: "watching", layout: "", district: "", addressHint: "", sourcePlatform: "manual", createdAt: "2026-12-0" + (extra.day ?? 1), ...extra });
beforeEach(() => {
  rows = new Map();
  events = 0;
  failWrites = false;
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: k => rows.get(k) ?? null,
      setItem: (k, v) => { if (failWrites) throw new Error("QuotaExceededError"); rows.set(k, String(v)); },
      removeItem: k => rows.delete(k),
    },
  });
  window.addEventListener("housefolio-updated", () => { events += 1; });
});
const flush = () => new Promise(r => setTimeout(r, 0));
const stored = () => listings.loadLocalListings();
const tagOf = id => stored().find(l => l.id === id)?.tagNo;
const counter = () => prefs.getUserPreferences().tagCounter;
const importPayload = async (record) => {
  const parsed = backup.parseHouseFolioLocalDataImportJson(JSON.stringify(record));
  assert.equal(parsed.ok, true, parsed.message);
  return backup.applyHouseFolioLocalDataImportPayload(parsed.payload);
};

// ---- allocation & deletion ----
test("补丁 2：计数器写入失败不影响保存结果", () => {
  listings.saveLocalListing(row("a"));
  const realSet = window.localStorage.setItem;
  window.localStorage.setItem = (k, v) => { if (k === "housefolio:user-preferences") throw new Error("QuotaExceededError"); realSet(k, v); };
  const saved = listings.saveLocalListing(row("b"));
  window.localStorage.setItem = realSet;
  assert.equal(saved.tagNo, 2);
  assert.equal(tagOf("b"), 2);
  assert.equal(listings.saveLocalListing(row("c")).tagNo, 3, "max(existing) still protects uniqueness");
});
test("T1 空库新建 3 套 → 1、2、3，计数器 3", () => {
  for (const id of ["a", "b", "c"]) listings.saveLocalListing(row(id));
  assert.deepEqual(["a", "b", "c"].map(tagOf), [1, 2, 3]);
  assert.equal(counter(), 3);
});
test("T2/T3 删除最大号后不复用；其余编号不漂移", async () => {
  for (const id of ["a", "b", "c"]) listings.saveLocalListing(row(id));
  await deleteListingCompletely("c");
  await deleteListingCompletely("a");
  listings.saveLocalListing(row("d"));
  assert.equal(tagOf("d"), 4);
  assert.equal(tagOf("b"), 2);
});
test("T4 编辑不改编号", () => {
  listings.saveLocalListing(row("a"));
  listings.updateLocalListing("a", { title: "新标题", rent: 4000, addressHint: "别处" });
  assert.equal(tagOf("a"), 1);
});
test("T5 租金地图收藏（collectRentPoint）也走 saveLocalListing，自动得号", () => {
  const { collectRentPoint } = load("@/lib/rent-map/data");
  listings.saveLocalListing(row("a"));
  globalThis.crypto ??= { randomUUID: () => "uuid-1" };
  const id = collectRentPoint({ title: "地图房", rent: 5000, district: "朝阳", addressHint: "x", layout: "" }, 40);
  assert.equal(tagOf(id), 2);
});
test("T6/T7 颜色与显示", () => {
  assert.deepEqual([1, 8, 9, 16].map(pure.tagColor), [1, 8, 1, 8]);
  assert.deepEqual([7, 99, 128].map(pure.tagLabel), ["07", "99", "128"]);
});
test("patch 2：saveLocalListing 返回带编号的记录，且只通知一次", async () => {
  const saved = listings.saveLocalListing(row("a"));
  assert.equal(saved.tagNo, 1);
  await flush();
  assert.equal(events, 1);
});

// ---- backfill & idempotence ----
test("T8/T9 补号按 createdAt 升序；空日期最前；同日按 id", () => {
  const input = [row("e", { day: 5 }), row("z", { createdAt: "" }), row("c", { day: 3 }), row("b", { day: 3 }), row("y", { createdAt: "" })];
  const out = pure.backfillTagNumbers(input).listings;
  assert.deepEqual(Object.fromEntries(out.map(l => [l.id, l.tagNo])), { y: 1, z: 2, b: 3, c: 4, e: 5 });
  assert.deepEqual(out.map(l => l.id), input.map(l => l.id), "array order preserved");
});
test("T10 已有 2、5 号保持；缺号从 6 开始，不填空号", () => {
  const out = pure.backfillTagNumbers([row("a", { tagNo: 2 }), row("b"), row("c", { tagNo: 5 }), row("d", { day: 2 })]);
  assert.deepEqual(out.listings.map(l => l.tagNo), [2, 6, 5, 7]);
  assert.equal(out.counter, 7);
});
test("T11 重号：较早的保留，较晚的改号", () => {
  const out = pure.backfillTagNumbers([row("late", { tagNo: 3, day: 4 }), row("early", { tagNo: 3, day: 1 })]);
  assert.deepEqual(out.listings.map(l => l.tagNo), [4, 3]);
});
test("T12 编号齐全时 ensureListingTags 不写入", async () => {
  listings.saveLocalListing(row("a"));
  await flush(); events = 0;
  const before = rows.get("housefolio:listings");
  assert.deepEqual(tags.ensureListingTags(), { changed: false, ok: true });
  await flush();
  assert.equal(rows.get("housefolio:listings"), before);
  assert.equal(events, 0);
});
test("T13 读取函数无副作用（getAllClientListings / getListingTagMap）", () => {
  rows.set("housefolio:listings", JSON.stringify([row("a"), row("b", { day: 2 })]));
  const snapshot = new Map(rows);
  lookup.getAllClientListings();
  const map = tags.getListingTagMap();
  assert.deepEqual(new Map(rows), snapshot);
  assert.equal(map.get("a").provisional, true);
});

// ---- patch 1: every page agrees before the shell backfill persisted anything ----
test("patch 1：未补号前，任何读取顺序得到同一编号与颜色", () => {
  const data = [row("c", { day: 3 }), row("a", { day: 1 }), row("b", { day: 2 })];
  const m1 = pure.buildListingTagMap(data);
  const m2 = pure.buildListingTagMap([...data].reverse());
  for (const id of ["a", "b", "c"]) assert.deepEqual(m1.get(id), m2.get(id));
  rows.set("housefolio:listings", JSON.stringify(data));
  tags.ensureListingTags();
  for (const id of ["a", "b", "c"]) assert.equal(tagOf(id), m1.get(id).no, "persisted = provisional");
});

// ---- import compatibility ----
const legacyListings = [row("old2", { day: 2 }), row("old1", { day: 1 })];
for (const [name, record] of [
  ["T14 phase-1 items 快照", { version: "phase-1-local-demo", items: [{ key: "housefolio:listings", exists: true, value: legacyListings }] }],
  ["T15 data 封装", { data: { "housefolio:listings": legacyListings } }],
  ["T16 裸键值", { "housefolio:listings": legacyListings }],
  ["T17 RC1 快照", { app: "HouseFolio", version: "rc1", schemaVersion: 1, items: [{ key: "housefolio:listings", exists: true, value: legacyListings }] }],
]) {
  test(name + "：导入成功并按 createdAt 补号", async () => {
    await importPayload(record);
    assert.equal(tagOf("old1"), 1);
    assert.equal(tagOf("old2"), 2);
  });
}
test("T18 带编号的备份原样保留；下一套 13", async () => {
  await importPayload({ app: "HouseFolio", version: "rc1", schemaVersion: 1, items: [
    { key: "housefolio:listings", exists: true, value: [row("a", { tagNo: 3 }), row("b", { tagNo: 7 }), row("c", { tagNo: 12 })] },
    { key: "housefolio:user-preferences", exists: true, value: { tagCounter: 12 } },
  ] });
  assert.deepEqual(["a", "b", "c"].map(tagOf), [3, 7, 12]);
  assert.equal(listings.saveLocalListing(row("d")).tagNo, 13);
});
test("T19 非法 tagNo（0、-1、1.5、\"3\"、10000）不拒导，补号", async () => {
  const bad = [0, -1, 1.5, "3", 10000].map((tagNo, i) => row("x" + i, { tagNo, day: i + 1 }));
  await importPayload({ "housefolio:listings": bad });
  assert.deepEqual(bad.map(l => tagOf(l.id)), [1, 2, 3, 4, 5]);
});
test("T20 备份内重号按 T11 修正", async () => {
  await importPayload({ "housefolio:listings": [row("a", { tagNo: 4, day: 1 }), row("b", { tagNo: 4, day: 2 })] });
  assert.deepEqual([tagOf("a"), tagOf("b")], [4, 5]);
});
test("T21 备份 tagCounter 50、最大编号 12 → 下一套 51", async () => {
  await importPayload({ "housefolio:listings": [row("a", { tagNo: 12 })], "housefolio:user-preferences": { tagCounter: 50 } });
  assert.equal(listings.saveLocalListing(row("b")).tagNo, 51);
});
test("T21b（patch 3）只导入 listings、不含偏好：本机旧计数器 50 不污染，补号为 1/2/3", async () => {
  prefs.saveUserPreferences({ tagCounter: 50, maxMonthlyCost: 6000 });
  await importPayload({ "housefolio:listings": [row("a", { day: 1 }), row("b", { day: 2 }), row("c", { day: 3 })] });
  assert.deepEqual(["a", "b", "c"].map(tagOf), [1, 2, 3]);
  assert.equal(counter(), 3);
  assert.equal(prefs.getUserPreferences().maxMonthlyCost, 6000, "other preferences untouched");
});
test("T21c（patch 3）tagCounter 超上限（99999）被丢弃，不产出非法编号", async () => {
  await importPayload({ "housefolio:listings": [row("a", { tagNo: 2 })], "housefolio:user-preferences": { tagCounter: 99999 } });
  assert.equal(counter(), 2);
  assert.equal(listings.saveLocalListing(row("b")).tagNo, 3);
});
test("T22 schemaVersion 99 仍被拒绝", () => {
  const parsed = backup.parseHouseFolioLocalDataImportJson(JSON.stringify({ app: "HouseFolio", version: "rc1", schemaVersion: 99, items: [] }));
  assert.equal(parsed.ok, false);
});
test("T22b 偏好中 tagCounter 为 -3 或 \"x\"：不拒导，丢弃后重建", async () => {
  for (const bad of [-3, "x"]) {
    rows.clear();
    await importPayload({ "housefolio:listings": [row("a", { tagNo: 5 })], "housefolio:user-preferences": { tagCounter: bad, selectedCityCode: "010" } });
    assert.equal(counter(), 5);
    assert.equal(prefs.getUserPreferences().selectedCityCode, "010");
  }
});
test("T23 补号写回失败：导入数据保留，显示临时编号，下次加载补齐", async () => {
  const parsed = backup.parseHouseFolioLocalDataImportJson(JSON.stringify({ "housefolio:listings": [row("a")] }));
  const realSet = window.localStorage.setItem;
  let writes = 0;
  window.localStorage.setItem = (k, v) => { writes += 1; if (writes > 1) throw new Error("QuotaExceededError"); realSet(k, v); };
  backup.applyHouseFolioLocalDataImportPayload(parsed.payload);
  window.localStorage.setItem = realSet;
  assert.equal(stored().length, 1, "import kept");
  assert.equal(tagOf("a"), undefined);
  assert.equal(tags.getListingTagMap().get("a").no, 1);
  assert.equal(tags.getTagSummary().pending, 1);
  tags.ensureListingTags();
  assert.equal(tagOf("a"), 1);
});

// ---- export, clear, settings ----
test("T24/T25 导出带 tagNo，schemaVersion 仍为 1；往返一致", async () => {
  for (const id of ["a", "b"]) listings.saveLocalListing(row(id));
  const snap = getLocalHouseFolioDataSnapshot();
  assert.equal(snap.schemaVersion, 1);
  const before = stored().map(l => [l.id, l.tagNo]);
  rows.clear();
  await importPayload(snap);
  assert.deepEqual(stored().map(l => [l.id, l.tagNo]), before);
});
test("T26 清除本机数据后从 1 开始", () => {
  for (const id of ["a", "b"]) listings.saveLocalListing(row(id));
  clearLocalHouseFolioData();
  assert.equal(listings.saveLocalListing(row("c")).tagNo, 1);
});
test("T27 设置页概览数字", () => {
  for (const id of ["a", "b", "c"]) listings.saveLocalListing(row(id));
  listings.deleteLocalListing("c");
  assert.deepEqual(tags.getTagSummary(), { assigned: 2, pending: 0, next: 4 });
});
test("T28 清空示例后无真实房源 → 下一套为 1", () => {
  for (const id of ["d1", "d2"]) listings.saveLocalListing(row(id, { isDemo: true }));
  for (const id of ["d1", "d2"]) listings.deleteLocalListing(id);
  assert.equal(tags.resetTagCounterIfNoListings(), true);
  assert.equal(listings.saveLocalListing(row("real")).tagNo, 1);
});
test("T29 清空示例后仍有真实房源 → 计数器不变", () => {
  listings.saveLocalListing(row("d1", { isDemo: true }));
  listings.saveLocalListing(row("real"));
  listings.deleteLocalListing("d1");
  assert.equal(tags.resetTagCounterIfNoListings(), false);
  assert.equal(listings.saveLocalListing(row("next")).tagNo, 3);
});
test("T30（patch 4）手动删光全部真实房源后刷新：计数器不归零", async () => {
  for (const id of ["a", "b"]) listings.saveLocalListing(row(id));
  for (const id of ["a", "b"]) await deleteListingCompletely(id);
  tags.ensureListingTags(); // simulated reload
  assert.equal(counter(), 2);
  assert.equal(listings.saveLocalListing(row("c")).tagNo, 3);
});
test("T30b（patch 4）清空示例归零且偏好无其他字段 → removeItem，不留 {}", () => {
  listings.saveLocalListing(row("d1", { isDemo: true }));
  listings.deleteLocalListing("d1");
  tags.resetTagCounterIfNoListings();
  assert.equal(rows.has("housefolio:user-preferences"), false);
});
