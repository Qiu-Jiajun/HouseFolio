import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { filterListings } = load("@/lib/algorithm/portfolio");
const { validatePhotoFile, photoSizePlan } = load("@/lib/storage/photo-compress");
const { withPhotoCategories, setPhotoCategory, removePhotoCategories, PHOTO_CATEGORIES_KEY } = load("@/lib/storage/photo-categories");
const { getLocalHouseFolioDataSnapshot, clearLocalHouseFolioData } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");

test("搜索、区域、整租、水电、电梯、状态和真实月预算可组合", () => {
  const a = { id: "a", title: "A座", rent: 4200, serviceFeeMonthly: 400, status: "watching", rentalType: "entire",
    district: "浦东新区", floorInfo: "中楼层", utilityType: "civil", hasElevator: "yes", addressHint: "金桥", layout: "一室" };
  const b = { ...a, id: "b", hasElevator: "no", rentalType: "shared", status: "draft", district: "徐汇区" };
  const c = { id: "c", title: "待补充" };
  const list = [a, b, c];
  const criteria = { status: "watching", district: "浦东新区", maxMonthlyCost: 4600, rentalType: "entire", civilUtilities: true, elevator: true };
  for (const keyword of [" a座 ", "浦东", "金桥", "一室", "中楼"]) {
    assert.deepEqual(filterListings(list, { ...criteria, keyword }), [a]);
  }
  assert.deepEqual(filterListings(list, { maxMonthlyCost: 4599 }), []);
  assert.deepEqual(filterListings(list, { district: "徐汇区", rentalType: "shared" }), [b]);
  assert.deepEqual(filterListings(list, {}), list);
});

test("压缩计划限定长边与文件大小，小图直通，HEIC 与非图片单独提示", () => {
  assert.throws(() => validatePhotoFile({ name: "live.HEIC", type: "" }), /HEIC/);
  assert.throws(() => validatePhotoFile({ name: "photo", type: "image/heif" }), /HEIC/);
  assert.throws(() => validatePhotoFile({ name: "file.txt", type: "text/plain" }), /JPG/);
  validatePhotoFile({ name: "room.webp", type: "image/webp" });
  assert.deepEqual(photoSizePlan(1280, 720, 3000), { width: 1280, height: 720, compress: false });
  assert.deepEqual(photoSizePlan(3000, 4000, 12 * 1024 * 1024), { width: 1440, height: 1920, compress: true });
  assert.equal(photoSizePlan(1920, 1440, 5 * 1024 * 1024 + 1).compress, true);
});

test("照片分类在服务端和损坏缓存下均可读取，混合数组保留合法分类", t => {
  const photos = [{ listingId: "L", id: "p" }];
  assert.deepEqual(withPhotoCategories(photos), photos);
  let raw = "{";
  globalThis.window = { localStorage: { getItem: () => raw } };
  t.after(() => { delete globalThis.window; });
  for (raw of ["{", "{}", "null"]) assert.deepEqual(withPhotoCategories(photos), photos);
  const row = { listingId: "L", photoId: "p", category: "kitchen" };
  raw = JSON.stringify([null, { ...row, category: "bad" }, row]);
  assert.equal(withPhotoCategories(photos)[0].category, "kitchen");
});

test("分类与旧照片兼容，设置备份可恢复分类并支持局部清除", async () => {
  const records = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: { getItem: k => records.get(k) ?? null,
    setItem: (k, v) => records.set(k, v), removeItem: k => records.delete(k) } });
  const photos = [{ listingId: "L", id: "p" }, { listingId: "L", id: "q" }];
  assert.deepEqual(withPhotoCategories(photos), photos);
  setPhotoCategory("L", "p", "defect");
  setPhotoCategory("L", "q", "kitchen");
  assert.deepEqual(withPhotoCategories(photos).map(photo => photo.category), ["defect", "kitchen"]);
  const snapshot = getLocalHouseFolioDataSnapshot();
  const item = snapshot.items.find(item => item.key === PHOTO_CATEGORIES_KEY);
  assert.equal(item.count, 2);
  assert.deepEqual(Object.keys(item.value[0]).sort(), ["category", "listingId", "photoId"]);
  clearLocalHouseFolioData();
  const result = parse(JSON.stringify(snapshot));
  assert.equal(result.ok, true);
  apply(result.payload);
  assert.equal(withPhotoCategories(photos)[0].category, "defect");
  assert.equal(parse(JSON.stringify({ [PHOTO_CATEGORIES_KEY]: [{ listingId: "L", photoId: "p", category: "bad" }] })).ok, false);
  removePhotoCategories({ photoId: "p" });
  assert.equal(withPhotoCategories(photos)[0].category, undefined);
  removePhotoCategories({ listingId: "L" });
  assert.equal(records.has(PHOTO_CATEGORIES_KEY), false);
  await Promise.resolve();
  delete globalThis.window;
});
