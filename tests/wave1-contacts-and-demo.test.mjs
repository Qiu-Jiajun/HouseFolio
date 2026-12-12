import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const draft = { id: "a", title: "北京候选", status: "draft", layout: "", district: "", addressHint: "", sourcePlatform: "manual", createdAt: "2026-12-01" };

beforeEach(() => {
  const rows = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: k => rows.get(k) ?? null, setItem: (k,v) => rows.set(k,String(v)), removeItem: k => rows.delete(k),
    },
  });
});

const { saveListingViewingRecord, getListingViewingRecord, extractTelHref } = load("@/lib/local-store/listing-viewing-records");
const { parseHouseFolioLocalDataImportJson } = load("@/lib/privacy/local-data-import");
const { buildComparisonInput } = load("@/lib/algorithm/comparison");
const { buildCompareExplanationInput } = load("@/lib/ai/compare-explanation-input");
const { loadDemoBoard, clearDemoBoard, countDemoListings } = load("@/lib/local-store/demo-board");
const { loadLocalListings, saveLocalListing } = load("@/lib/local-store/listings");
const { getUserPreferences } = load("@/lib/local-store/user-preferences");
const { loadWorkLocations, saveWorkLocations } = load("@/lib/local-store/work-locations");
const { batchListingNotifications, batchListingNotificationsAsync, notifyListingChange } = load("@/lib/local-store/change-events");

test("联系方式长度、空值、电话与历史 JSON 导入", () => {
  const fields = {contactName:"名".repeat(61), contactChannel:"1".repeat(81), verbalPromises:"诺".repeat(501)};
  saveListingViewingRecord({listingId:"a", ...fields});
  const stored = getListingViewingRecord("a");
  assert.deepEqual(Object.keys(fields).map(k => stored[k].length), [60,80,500]);
  const parse = row => parseHouseFolioLocalDataImportJson(JSON.stringify({"housefolio:listing-viewing-records":[row]})).ok;
  assert.equal(parse({listingId:"a", expectedRating:4}),true);
  assert.equal(parse(stored),true);
  for (const k of Object.keys(fields)) assert.equal(parse({...stored,[k]:fields[k]}),false);
  saveListingViewingRecord({listingId:"a",contactName:"  "});
  assert.equal(getListingViewingRecord("a").contactName, undefined);
  assert.equal(extractTelHref("138-0013-8000"), "tel:13800138000");
  assert.equal(extractTelHref("010 12345678"), "tel:01012345678");
  assert.equal(extractTelHref("wx_13800138000"), null);
});
test("比较模型和 AI 解释都不包含联系字段、电话、微信或承诺", () => {
  for (const channel of ["13800138000", "wx_private_9898"]) {
    const contacts = {contactName:"邵女士独特名",contactChannel:channel,verbalPromises:"允许养两只特定宠物"};
    saveListingViewingRecord({listingId:"a",...contacts});
    const models = [draft, {...draft,id:"b"}].map(listing => buildComparisonInput({listing,viewing:getListingViewingRecord("a")}));
    for (const output of [models,buildCompareExplanationInput(models)]) {
      const text = JSON.stringify(output);
      for (const key of [...Object.keys(contacts),...Object.values(contacts)]) assert.equal(text.includes(key),false,key);
    }
  }
});
test("示例写入幂等，完整清空只通知一次，编号重新从 01 开始", async t => {
  t.mock.method(load("@/lib/storage/photos"),"clearListingPhotos",async () => {});
  let count = 0;
  window.addEventListener("housefolio-updated",() => count++);
  loadDemoBoard(); await Promise.resolve();
  assert.equal(count,1);
  assert.equal(countDemoListings(loadLocalListings()),4);
  assert.deepEqual(loadLocalListings().map(l=>l.tagNo).sort(),[1,2,3,4]);
  loadDemoBoard(); await Promise.resolve(); assert.equal(count,1);
  await clearDemoBoard(); await Promise.resolve(); assert.equal(count,2);
  assert.equal(loadLocalListings().length,0); assert.equal(loadWorkLocations().length,0);
  assert.equal(saveLocalListing(draft).tagNo,1);
});
test("示例清除保留真实房源、原有工作点及已有编号",async t => {
  t.mock.method(load("@/lib/storage/photos"),"clearListingPhotos",async () => {});
  saveLocalListing(draft); saveWorkLocations([{id:"work-1",name:"真实工作点"}]);
  loadDemoBoard(); const counter = getUserPreferences().tagCounter;
  await clearDemoBoard();
  assert.deepEqual(loadLocalListings().map(l=>l.id),["a"]);
  assert.deepEqual(loadWorkLocations().map(a=>a.id),["work-1"]);
  assert.equal(getUserPreferences().tagCounter,counter);
});
test("嵌套同步/异步批量退出及普通通知保持独立计数",async () => {
  let events=0; window.addEventListener("housefolio-updated",()=>events++);
  notifyListingChange(); notifyListingChange(); await Promise.resolve(); assert.equal(events,2);
  await assert.rejects(batchListingNotificationsAsync(async () => {
    notifyListingChange(); await Promise.resolve(); assert.equal(events,2);
    batchListingNotifications(notifyListingChange); throw Error("rollback");
  }));
  await Promise.resolve(); assert.equal(events,3);
});
