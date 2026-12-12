import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const archive = load("@/lib/local-store/listing-contract-reviews");
const {saveLocalListing} = load("@/lib/local-store/listings");
const {deleteListingCompletely} = load("@/lib/local-store/listing-deletion");
const {getLocalHouseFolioDataSnapshot: snapshot, clearLocalHouseFolioData: clear} = load("@/lib/privacy/local-data");
const {parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply} = load("@/lib/privacy/local-data-import");
const {buildFullHouseFolioArchiveBytes, parseFullHouseFolioArchive, applyFullHouseFolioArchive} = load("@/lib/privacy/full-archive");
const {createZipArchive} = load("@/lib/privacy/zip-archive");
const photos = load("@/lib/storage/photos");
const key = archive.CONTRACT_REVIEWS_STORAGE_KEY;
const secret = "合同正文标记_绝不归档";
const summary = { listingId:"a", reviewedAt:"2026-12-09T10:00:00.000Z", clauseCount:2, highCount:0, mediumCount:1, lowCount:0,
  findings:[{riskId:"fee_splitting_trap", priority:"medium", clauseIndex:0, matchedPhrases:["管理费不退，联络13912345678"], rawContract:secret}],
  missingClauseIds:["handover_list"], reconciliationSummary:[{topic:"水电", status:"conflict", detail:"号码 110101199001011234，微信号：secret_contact"}],
  rawContract:secret, contractText:secret, aiOutput:secret };
test.beforeEach(() => {
  const db = new Map();
  globalThis.window = Object.assign(new EventTarget(), {localStorage:{getItem:k=>db.get(k)??null,
    setItem:(k,v)=>db.set(k,v), removeItem:k=>db.delete(k)}});
});
test("archive upsert strips raw text and contact details; deleting a listing cascades", async t => {
  assert.throws(()=>archive.saveListingContractReview(summary));
  saveLocalListing({id:"a",title:"test"});
  const clean = archive.saveListingContractReview(summary);
  assert.deepEqual(archive.getListingContractReview("a"), clean);
  assert.doesNotMatch(window.localStorage.getItem(key), /rawContract|contractText|aiOutput|13912345678|110101199001011234|secret_contact|绝不归档/);
  archive.saveListingContractReview({...summary, clauseCount:3});
  assert.equal(archive.getListingContractReviews().length,1);
  t.mock.method(photos, "clearListingPhotos", async()=>{});
  await deleteListingCompletely("a");
  assert.equal(archive.getListingContractReview("a"),null);
  assert.equal(window.localStorage.getItem(key),null);
});
test("invalid risk IDs, field types and unknown missing clauses fail import", () => {
  for (const patch of [{clauseCount:-1}, {lowCount:"1"}, {missingClauseIds:["invented"]},
    {findings:[{...summary.findings[0],riskId:"not-a-rule"}]}, {reconciliationSummary:[{status:"yes"}]}]) {
    assert.equal(parse(JSON.stringify({[key]:[{...summary,...patch}]})).ok,false);
  }
  window.localStorage.setItem(key, "{broken");
  assert.deepEqual(archive.getListingContractReviews(),[]);
});
test("version 1 JSON and full ZIP round trip the sanitized summary, including legacy empty archives", async t => {
  t.mock.method(photos,"getAllPhotos",async()=>[]);
  t.mock.method(photos,"clearAllListingPhotos",async()=>{});
  const old = snapshot();
  old.items = old.items.filter(item=>item.key !== key);
  const manifest = {app:"HouseFolio", format:"housefolio-archive",archiveVersion:1,localData:old,photos:[]};
  const legacyZip = createZipArchive([{name:"manifest.json",data:new TextEncoder().encode(JSON.stringify(manifest))}]);
  assert.deepEqual((await parseFullHouseFolioArchive(legacyZip)).payload,{});
  saveLocalListing({id:"a", title:"test"});
  const clean = archive.saveListingContractReview(summary);
  const json = snapshot(), bytes = await buildFullHouseFolioArchiveBytes();
  assert.equal(json.schemaVersion,1);
  assert.doesNotMatch(JSON.stringify(json),/13912345678|110101199001011234|secret_contact|绝不归档/);
  for (const restore of [()=>apply(parse(JSON.stringify(json)).payload),async()=>applyFullHouseFolioArchive(await parseFullHouseFolioArchive(bytes))]) {
    clear(); assert.equal(archive.getListingContractReview("a"),null);
    await restore(); assert.deepEqual(archive.getListingContractReview("a"),clean);
  }
  const legacy = {...json,items:json.items.filter(item=>item.key!==key)};
  clear();
  const older = parse(JSON.stringify(legacy));
  assert.equal(older.ok,true); apply(older.payload);
  assert.equal(archive.getListingContractReview("a"),null);
});
