import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { normalizeBackupValue: normalize } = load("@/lib/privacy/backup-values");
const { getLocalHouseFolioDataSnapshot: snapshot, clearLocalHouseFolioData: clear } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");
const { buildFullHouseFolioArchiveBytes: zip, parseFullHouseFolioArchive: unzip, applyFullHouseFolioArchive: restoreZip } = load("@/lib/privacy/full-archive");
function setupStorage(t) {
  const rows = new Map();
  globalThis.window = Object.assign(new EventTarget(), {localStorage:{
    getItem:k=>rows.get(k)??null, setItem:(k,v)=>rows.set(k,String(v)), removeItem:k=>rows.delete(k)}});
  const photos = load("@/lib/storage/photos");
  t.mock.method(photos,"getAllPhotos",async()=>[]); t.mock.method(photos,"clearAllListingPhotos",async()=>{});
}

const {evaluateFormaldehydeRisk: assess, evaluateSharedHousingRisks: sharedRisks} = load("@/lib/viewing/china-safety");
const {getListingViewingRecord: read, saveListingViewingRecord: save} = load("@/lib/local-store/listing-viewing-records");
const {buildComparisonInput} = load("@/lib/algorithm/comparison");
const {buildCompareExplanationInput} = load("@/lib/ai/compare-explanation-input");
const {buildComparisonShareText} = load("@/lib/compare/share-export");
const privateText="室友小王深夜打游戏 13800138000";
const shared = {bathroomSharing:"3_plus", separateAcMeter:"no", utilitySplitRule:"unclear",
  contractCounterparty:"sublet_roommate", roommateProfile:privateText};
const formal = {firstLeaseAfterReno:"yes", ventilationMonths:"under_3"};
const key="housefolio:listing-viewing-records";

test("四问分级与合租雷点只根据已核实的回答",()=>{
  for(const [input,level,count] of [[{},"unchecked",0],[{firstLeaseAfterReno:"unknown",odorOrCheapBoard:"unknown"},"unchecked",0],
    [{firstLeaseAfterReno:"no"},"unchecked",1],[{firstLeaseAfterReno:"no",odorOrCheapBoard:"none"},"low",2],
    [{odorOrCheapBoard:"slight"},"watch",1],[{firstLeaseAfterReno:"yes"},"watch",1],
    [{ventilationMonths:"3_to_6"},"watch",1],[{odorOrCheapBoard:"obvious"},"high",1],
    [{cmaReportOrClause:"refused"},"high",1],[formal,"high",2]]){
    const result=assess(input); assert.equal(result.level,level); assert.equal(result.answeredCount,count);
    assert.equal(result.reasons.length>0,level==="high"||level==="watch");
  }
  assert.equal(sharedRisks(shared).length,4);
  assert.ok(sharedRisks(shared).every(s=>!s.includes(privateText)));
});

test("本机数据合并、清空与导入拒绝不合法的对象、字段和备注",t=>{
  setupStorage(t); save({listingId:"a",formaldehydeChecks:formal,sharedHousingChecks:shared});
  save({listingId:"a",formaldehydeChecks:{cmaReportOrClause:"has_cma"}});
  assert.deepEqual(read("a").formaldehydeChecks,{...formal,cmaReportOrClause:"has_cma"});
  save({listingId:"a",formaldehydeChecks:undefined,sharedHousingChecks:{roommateProfile:""}});
  assert.equal(read("a").formaldehydeChecks,undefined); assert.equal(read("a").sharedHousingChecks.roommateProfile,undefined);
  assert.equal(read("a").sharedHousingChecks.bathroomSharing,"3_plus");
  assert.ok(parse(JSON.stringify({[key]:[{listingId:"a",overallRating:4}]})).ok);
  for(const patch of [{formaldehydeChecks:false},{formaldehydeChecks:{ventilationMonths:"never"}},
    {sharedHousingChecks:{unexpected:true}},{sharedHousingChecks:{roommateProfile:"字".repeat(121)}}])
    assert.throws(()=>normalize(key,[{listingId:"a",...patch}]));
});

test("JSON 与 ZIP 还原现场卡，室友备注不进入对比、AI 或微信",async t=>{
  setupStorage(t);
  save({listingId:"a",sharedHousingChecks:shared,formaldehydeChecks:formal});
  const json=snapshot(), archive=await unzip(await zip());
  for(const restore of [()=>apply(parse(JSON.stringify(json)).payload),()=>restoreZip(archive)]){
    clear(); await restore(); assert.deepEqual(read("a").sharedHousingChecks,shared); assert.deepEqual(read("a").formaldehydeChecks,formal);
  }
  const model=buildComparisonInput({listing:{id:"a",title:"测试",district:"",layout:"",addressHint:"",rent:5000,status:"draft",
    sourcePlatform:"manual",paymentCycle:"deposit1_pay1",miscUpfrontFees:300,registrationSupport:"yes"},
    preferences:{housingFundMonthlyCap:1500},viewing:read("a")});
  assert.deepEqual([model.netOutOfPocketMonthly,model.fullInitialCashflow,model.formaldehydeRisk,model.registrationSupport],[3500,10300,"high","yes"]);
  const ai=buildCompareExplanationInput([model]);
  assert.doesNotMatch(JSON.stringify(ai),/netOutOfPocketMonthly|fullInitialCashflow|formaldehydeRisk|registrationSupport/);
  for(const text of [JSON.stringify(model),JSON.stringify(ai),buildComparisonShareText([model],new Map())])
    assert.doesNotMatch(text,/roommateProfile|室友小王|13800138000/);
});
