import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { inspectionItemIds, normalizeInspectionChecks, summarizeInspection } = load("@/lib/viewing/inspection-checklist");
const { getListingViewingRecord, saveListingViewingRecord, deleteListingViewingRecord, LISTING_VIEWING_RECORDS_STORAGE_KEY: key } =
  load("@/lib/local-store/listing-viewing-records");
const { subscribeToListingChanges } = load("@/lib/local-store/change-events");
const { getLocalHouseFolioDataSnapshot, clearLocalHouseFolioData } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson, applyHouseFolioLocalDataImportPayload } = load("@/lib/privacy/local-data-import");

function useTestStorage() {
  const entries = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: key => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: key => entries.delete(key),
    },
  });
}

test("现场验房仅识别十个固定项目及三态，并按模板顺序汇总隐患", () => {
  assert.equal(new Set(inspectionItemIds).size, 10);
  const checks = normalizeInspectionChecks({
    mobile_signal: "issue", water_pressure: "issue", bathroom_odor: "pass",
    mold_leak: "na", kitchen_gas: false, extra: "pass",
  });
  assert.deepEqual(checks, { water_pressure: "issue", bathroom_odor: "pass", mold_leak: "na", mobile_signal: "issue" });
  assert.deepEqual(summarizeInspection(checks), { checked: 3, passed: 1, issueIds: ["water_pressure", "mobile_signal"] });
  for (const source of [null, [], "pass", {}, { bad: "pass" }]) assert.equal(normalizeInspectionChecks(source), undefined);
});

test("两端编辑共享记录，单项更新与普通看房编辑保留其余检查项和独立评分", async () => {
  useTestStorage();
  let latest;
  const unsubscribe = subscribeToListingChanges(() => { latest = getListingViewingRecord("r"); });
  saveListingViewingRecord({ listingId: "r", expectedRating: 3, inspectionChecks: { mold_leak: "issue", water_pressure: "pass" } });
  await Promise.resolve();
  assert.deepEqual(latest.inspectionChecks, { water_pressure: "pass", mold_leak: "issue" });
  saveListingViewingRecord({ listingId: "r", inspectionChecks: { mold_leak: "na", unknown: "pass", water_pressure: "bad" } });
  saveListingViewingRecord({ listingId: "r", preVisitMemo: "周末再看", overallRating: 4 });
  await Promise.resolve();
  assert.deepEqual(latest.inspectionChecks, { water_pressure: "pass", mold_leak: "na" });
  assert.equal(latest.expectedRating, 3);
  assert.equal(latest.overallRating, 4);
  assert.equal(latest.viewedAt, undefined);
  unsubscribe();
});

test("验房记录经过设置导出清空导入完整还原，旧版记录可继续编辑与按房源删除", () => {
  useTestStorage();
  saveListingViewingRecord({ listingId: "r", inspectionChecks: { water_pressure: "issue", soundproofing: "pass" } });
  saveListingViewingRecord({ listingId: "other", expectedRating: 3 });
  const snapshot = getLocalHouseFolioDataSnapshot();
  const saved = snapshot.items.find(item => item.key === key).value.find(row => row.listingId === "r");
  assert.deepEqual(saved.inspectionChecks, { water_pressure: "issue", soundproofing: "pass" });
  clearLocalHouseFolioData();
  assert.equal(getListingViewingRecord("r"), null);
  const parsed = parseHouseFolioLocalDataImportJson(JSON.stringify(snapshot));
  assert.equal(parsed.ok, true);
  applyHouseFolioLocalDataImportPayload(parsed.payload);
  assert.deepEqual(getListingViewingRecord("r").inspectionChecks, saved.inspectionChecks);
  assert.equal(getListingViewingRecord("other").inspectionChecks, undefined);
  deleteListingViewingRecord("r");
  assert.equal(getListingViewingRecord("r"), null);
  assert.equal(getListingViewingRecord("other").expectedRating, 3);
});

test("比较模型汇总现场隐患，旧备份可省略检查表", () => {
  const {buildComparisonInput} = load("@/lib/algorithm/comparison");
  const listing = {id:"r", title:"待看", status:"draft", layout:"", district:"", addressHint:""};
  const model = buildComparisonInput({listing,viewing:{inspectionChecks:{mold_leak:"issue",kitchen_gas:"pass"}}});
  assert.deepEqual(model.inspectionSummary, {checked:2,passed:1,issueIds:["mold_leak"]});
  const imported = parseHouseFolioLocalDataImportJson(JSON.stringify({[key]:[{listingId:"r",updatedAt:"",inspectionChecks:{mold_leak:"issue",unrecognized:"issue",kitchen_gas:"wrong"}}]}));
  assert.deepEqual(imported.payload[key][0].inspectionChecks,{mold_leak:"issue"});
});
