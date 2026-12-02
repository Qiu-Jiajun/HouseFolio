import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const listings = load("@/lib/local-store/listings");
const lookup = load("@/lib/local-store/listing-lookup");
const visits = load("@/lib/local-store/listing-viewing-records");
const notes = load("@/lib/local-store/listing-notes");
const commute = load("@/lib/local-store/commute-results");
const { isListingViewed, updateViewingState } = load("@/lib/local-store/viewing-state");
const { sortListings } = load("@/lib/algorithm/portfolio");
const { getRentPoints } = load("@/lib/rent-map/data");
const backup = load("@/lib/privacy/local-data-import");
const { getLocalHouseFolioDataSnapshot } = load("@/lib/privacy/local-data");
const { buildCompareExplanationInput } = load("@/lib/ai/compare-explanation-input");
const draft = { id: "a", title: "北京候选", status: "draft", layout: "", district: "", addressHint: "", sourcePlatform: "manual", createdAt: "2026-12-01" };
const trip = { listingId: "a", anchorName: "测试办公点", mode: "transit", provider: "mock", isMock: true, durationMinutes: 28, distanceMeters: 3000, summary: "模拟" };
beforeEach(() => {
  const rows = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: k => rows.get(k) ?? null, setItem: (k,v) => rows.set(k,String(v)), removeItem: k => rows.delete(k),
    },
  });
});
test("已看、排除和回退保留独立的用户评分及计划", () => {
  visits.saveListingViewingRecord({ listingId:"a", expectedRating:4, overallRating:2, plannedViewingAt:"2026-11-28T10:00" });
  updateViewingState(draft,"rejected");
  assert.equal(visits.getListingViewingRecord("a").viewedAt,undefined);
  updateViewingState({id:"a",status:"rejected"},"visited");
  const record = visits.getListingViewingRecord("a");
  assert.match(record.viewedAt,/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  updateViewingState({id:"a",status:"visited"},"watching");
  updateViewingState({id:"a",status:"watching"},"rejected");
  assert.deepEqual(visits.getListingViewingRecord("a"),record);
  updateViewingState({id:"a",status:"rejected"},"watching",{},true);
  const reset = visits.getListingViewingRecord("a");
  assert.deepEqual([reset.viewedAt,reset.expectedRating,reset.overallRating,reset.plannedViewingAt],[undefined,4,2,record.plannedViewingAt]);
});
test("无时间的历史已看记录可以排除、恢复和撤销", () => {
  assert(isListingViewed("visited",null));
  updateViewingState({id:"a",status:"visited"},"rejected");
  const history = visits.getListingViewingRecord("a");
  assert.equal(history.viewedAt,undefined);
  assert(isListingViewed("rejected",history));
  updateViewingState({id:"a",status:"rejected"},"watching",{},true);
  assert.equal(isListingViewed("watching",visits.getListingViewingRecord("a")),false);
});
test("链接草稿排序置后，有价格才入图，改价保留通勤，换址清理通勤", () => {
  listings.saveLocalListing(draft); listings.saveLocalListing({...draft,id:"b",rent:5000,area:40});
  const rows=lookup.getAllClientListings();
  for(const key of ["rentAsc","rentDesc"])assert.equal(sortListings(rows,key).at(-1).id,"a");
  assert.equal(lookup.findClientListingScoreById("a"),undefined);
  assert.deepEqual(getRentPoints().map(p=>p.listingId),["b"]);
  listings.updateLocalListing("a",{rent:4950,area:45});
  assert.equal(typeof lookup.findClientListingScoreById("a")?.totalScore,"number");
  commute.upsertCommuteResult(trip);
  listings.updateLocalListing("a",{rent:4900});
  assert.equal(commute.getCommuteResultsForListing("a").length,1);
  listings.updateLocalListing("a",{addressHint:"北京市新位置"});
  assert.equal(commute.getCommuteResultsForListing("a").length,0);
  assert.equal(listings.loadLocalListings().length,2);
});
test("比较和 AI 使用 5/2/4、通勤、笔记及评分拆解，期待值不能代替三维评分",async()=>{
  listings.saveLocalListing({...draft,rent:4950,area:45});
  listings.saveLocalListing({...draft,id:"b"});
  notes.saveListingRatings({listingId:"a",light:5,quiet:2,decoration:4,updatedAt:"2026-12-01"});
  notes.saveListingNote({id:"n",listingId:"a",content:"私人笔记",createdAt:"2026-12-01"});
  commute.upsertCommuteResult(trip);
  visits.saveListingViewingRecord({listingId:"b",expectedRating:5});
  const models=await lookup.getComparisonModels(lookup.getAllClientListings());
  const a=models.find(m=>m.listingId==="a"),b=models.find(m=>m.listingId==="b");
  assert.deepEqual(a.subjectiveSummary,{light:5,quiet:2,decoration:4});
  assert(!a.missingFields.includes("subjectiveSummary")); assert(!a.riskFlags.includes("missingSubjectiveRating"));
  assert(b.riskFlags.includes("missingSubjectiveRating"));assert.equal(a.commuteSummaries.length,1);assert(a.hasNotes);
  const ai=buildCompareExplanationInput([a,b]);assert.equal(typeof ai.listings[0].scoreSummary.rent,"number");
  assert(!JSON.stringify(ai).includes("私人笔记"));
});
test("旧快照、裸值、旧笔记和新版备份可往返，缺键原样保留",()=>{
  const local=window.localStorage;
  local.setItem("housefolio:rent-map-samples","[]");
  const parse=v=>backup.parseHouseFolioLocalDataImportJson(JSON.stringify(v));
  const old=parse({version:"phase-1-local-demo",items:[{key:"housefolio:listings",exists:true,value:[{id:"a",title:"A",sourceUrl:"旧平台的分享文本"}]}]});
  assert(old.ok); backup.applyHouseFolioLocalDataImportPayload(old.payload);
  assert.equal(listings.loadLocalListings()[0].sourceUrl, undefined);
  assert(!parse({schemaVersion:1,data:{"housefolio:listings":[{...draft,sourceUrl:"ftp://example.org/a"}]}}).ok);
  const webUrl = "https://example.org/listings/a";
  assert.equal(parse({"housefolio:listings":[{...draft,sourceUrl:webUrl}]}).payload["housefolio:listings"][0].sourceUrl, webUrl);
  const wrapped=parse({data:{"housefolio:listing-notes":{"a":"旧笔记"}}});assert(wrapped.ok);backup.applyHouseFolioLocalDataImportPayload(wrapped.payload);
  assert.equal(notes.loadListingNotes("a")[0].content,"旧笔记");
  assert.equal(local.getItem("housefolio:rent-map-samples"),"[]");
  const snap=getLocalHouseFolioDataSnapshot();assert.equal(snap.schemaVersion,1);
  const again=parse(snap);assert(again.ok);backup.applyHouseFolioLocalDataImportPayload(again.payload);
  assert.equal(listings.loadLocalListings()[0].status,"draft");
  assert(parse({"housefolio:listings":JSON.stringify([draft])}).ok);
  assert(!parse({...snap,schemaVersion:99}).ok);
  assert(!parse({"housefolio:listings":[{...draft,rent:"4900"}]}).ok);
  assert(!parse({"housefolio:listing-ratings":[{listingId:"a",light:false}]}).ok);
});
test("模拟容量不足，已写入项回滚并保留既有数据",()=>{
  const storage=window.localStorage;
  storage.setItem("housefolio:listings",JSON.stringify([draft]));
  const original=storage.setItem; const before=storage.getItem("housefolio:listings");
  storage.setItem=(key,value)=>{if(key==="housefolio:listing-notes")throw new DOMException("Quota","QuotaExceededError"); original(key,value);};
  assert.throws(()=>backup.applyHouseFolioLocalDataImportPayload({"housefolio:rent-map-samples":[],"housefolio:listings":[],"housefolio:listing-notes":[]}),{name:"QuotaExceededError"});
  assert.equal(storage.getItem("housefolio:listings"),before);assert.equal(storage.getItem("housefolio:rent-map-samples"),null);
});

test("既有看房记录与通勤存储契约执行并校验其返回结果", () => {
  const viewing = load("@/lib/local-store/listing-viewing-records-contract-check").runListingViewingRecordsLocalStoreContractCheck();
  assert.equal(viewing.allRecords.length, 1);
  assert.equal(viewing.matchedRecord.overallRating, 5);
  assert.equal(viewing.matchedRecord.expectedRating, 4);
  assert.equal(viewing.matchedRecord.plannedViewingAt, undefined);
  const commute = load("@/lib/local-store/commute-results-contract-check").runCommuteResultsLocalStoreContractCheck();
  assert.equal(commute.listingResults.length, 1);
  assert.equal(commute.matchedResult.id, commute.result.id);
});

test("直接填写第一次看房时间会更新详情状态，已排除则保留排除状态", () => {
  const viewedAt = "2026-12-01T16:00";
  assert.equal(updateViewingState(draft, "draft", { viewedAt }), "visited");
  assert.equal(updateViewingState({id:"b", status:"rejected"}, "rejected", { viewedAt }), "rejected");
  assert.equal(visits.getListingViewingRecord("b").viewedAt, viewedAt);
});

test("独立评分与看房编辑版本分别响应其数据变化", () => {
  listings.saveLocalListing({ ...draft, rent: 5000, area: 45 });
  listings.saveLocalListing({ ...draft, id: "b", rent: 6000, area: 45 });
  const before = lookup.getViewingDrawerVersion("a");
  const score = lookup.findClientListingById("a").compositeScore;

  listings.updateLocalListing("b", { rent: 4000 });
  assert.equal(lookup.findClientListingById("a").compositeScore, score);
  assert.equal(lookup.getViewingDrawerVersion("a"), before);
  commute.upsertCommuteResult(trip);
  assert.notEqual(lookup.findClientListingById("a").compositeScore, score);
  assert.equal(lookup.getViewingDrawerVersion("a"), before);

  updateViewingState(draft, "watching");
  const changedStatus = lookup.getViewingDrawerVersion("a");
  assert.notEqual(changedStatus, before);
  visits.saveListingViewingRecord({ listingId: "a", preVisitMemo: "检查窗户" });
  assert.notEqual(lookup.getViewingDrawerVersion("a"), changedStatus);
});

test("工作地点写入、备份导入和本机清空会通知两个设置视图读取最新数据", async () => {
  const { subscribeToListingChanges } = load("@/lib/local-store/change-events");
  const { addWorkLocation, loadWorkLocations } = load("@/lib/local-store/work-locations");
  const { clearLocalHouseFolioData } = load("@/lib/privacy/local-data");
  const key = "housefolio:work-locations";
  const names = [];
  const counts = [];
  const stopList = subscribeToListingChanges(() => names.push(loadWorkLocations().map(row => row.name)));
  const stopOverview = subscribeToListingChanges(() => {
    const item = getLocalHouseFolioDataSnapshot().items.find(item => item.key === key);
    counts.push(item.count);
  });

  try {
    const location = addWorkLocation({ name: "北京工作地点", addressHint: "中关村" });
    await Promise.resolve();
    backup.applyHouseFolioLocalDataImportPayload({ [key]: [{ ...location, name: "导入地点" }] });
    await Promise.resolve();
    clearLocalHouseFolioData();
    await Promise.resolve();
    assert.deepEqual(names, [["北京工作地点"], ["导入地点"], []]);
    assert.deepEqual(counts, [1, 1, 0]);
  } finally {
    stopList();
    stopOverview();
  }
});
test("B5：deleteLocalListing 自身发出通知，且通知时房源已删除", async () => {
  listings.saveLocalListing(draft);
  await new Promise(r => setTimeout(r, 0));
  let fired = 0, stillThere;
  window.addEventListener("housefolio-updated", () => { fired += 1; stillThere = listings.loadLocalListings().some(l => l.id === draft.id); });
  listings.deleteLocalListing(draft.id);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(fired, 1);
  assert.equal(stillThere, false);
});
