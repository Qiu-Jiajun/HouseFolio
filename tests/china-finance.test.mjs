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

const {calculateAreaScaledUtility: utility, calculateChinaNetCost: cost, simulateBargaining: simulate} = load("@/lib/algorithm/china-finance");
const policy = {housingFundMonthlyCap:1500,housingFundFullForPublicRental:true,iitDeductionTier:"1500",iitMarginalTaxRate:20};
const listing = {id:"a",title:"合租次卧",rent:5000,area:110,leaseMonths:6,freeRentDays:0,miscUpfrontFees:500,
  heatingType:"self_gas",utilityType:"commercial",registrationSupport:"no",paymentCycle:"deposit1_pay3",agencyFeeMonths:1,propertyFeeMonthly:100};

test("面积水电、自采暖与实际租期摊销",()=>{
  assert.deepEqual([18,45,110].map(a=>utility("commercial",a).scaledUtilityMonthly),[125,250,611]);
  assert.equal(utility("civil",45,"self_gas").selfHeatingMonthly,367);
  assert.equal(cost({}), undefined);
});

test("政策净现金流区分保租房、市场房和拒绝配合情形",()=>{
  const publicCost = cost({rent:5000,sourcePlatform:"public_rental_platform"},policy);
  assert.equal(publicCost.housingFundOffsetMonthly,5000);
  assert.equal(publicCost.iitTaxSavingMonthly,300);
  assert.equal(publicCost.netOutOfPocketMonthly,0);
  const market = cost(listing,policy,{monthlyTransitFare:100});
  assert.equal(market.housingFundOffsetMonthly,1500); assert.equal(market.iitTaxSavingMonthly,0);
  assert.deepEqual(market.policyFlags,["self_gas_heating","short_lease_amortization","registration_blocked"]);
  assert.equal(market.deepMonthlyCost,7440); assert.equal(market.allInNetMonthly,6040);
  assert.ok(cost({...listing,registrationSupport:"tax_pass_through"},policy).policyFlags.includes("tax_pass_through_risk"));
  assert.equal(cost({rent:5000}).fullInitialCashflow,undefined);
});

test("砍价、免租、五折中介费和押付方式分别影响整期与首笔",()=>{
  const before = structuredClone(listing);
  const result = simulate(listing,policy,{rentCutYuan:300,freeRentDays:10,waivePropertyFee:true,agencyFeeScale:.5,paymentCycleOverride:"deposit1_pay1"});
  assert.equal(result.before.agencyFeeAmortizedMonthly,833);
  assert.equal(cost({...listing,leaseMonths:12}).agencyFeeAmortizedMonthly,417);
  assert.equal(result.after.freeRentMonthlyDiscount,261);
  assert.equal(result.before.fullInitialCashflow,25500);
  assert.equal(result.after.fullInitialCashflow,12250);
  assert.deepEqual([result.monthlySavings,result.totalLeaseSavings,result.upfrontSavings],[1102,6617,13250]);
  assert.match(result.summaryText,/4700/); assert.deepEqual(listing,before);
});

test("对比基准切换保留零净支出，未知差额留空",()=>{
  const {computeBaselineComparison: compare}=load("@/lib/compare/decision-deltas");
  const models=[{listingId:"public",netOutOfPocketMonthly:0},{listingId:"market",netOutOfPocketMonthly:5940},{listingId:"unknown"}];
  assert.equal(compare(models,"public").get("market").netOutOfPocketDelta,5940);
  assert.equal(compare(models,"market").get("public").netOutOfPocketDelta,-5940);
  assert.equal(compare(models,"unknown").get("market").netOutOfPocketDelta,undefined);
});

test("五项财务条件与四项偏好经 JSON、ZIP 恢复，兼容旧备份并拒绝越界",async t=>{
  setupStorage(t);
  const key="housefolio:listings", pk="housefolio:user-preferences";
  assert.ok(parse(JSON.stringify({[key]:[{id:"old",title:"old"}]})).ok);
  for(const patch of [{heatingType:"gas"},{registrationSupport:"maybe"},{freeRentDays:91},{leaseMonths:0},{leaseMonths:1.5},{miscUpfrontFees:-1}])
    assert.throws(()=>normalize(key,[{...listing,...patch}]));
  for(const patch of [{housingFundMonthlyCap:20001},{housingFundFullForPublicRental:1},{iitMarginalTaxRate:7},{iitDeductionTier:"1200"}]) assert.throws(()=>normalize(pk,patch));
  const ls=load("@/lib/local-store/listings"), prefs=load("@/lib/local-store/user-preferences");
  ls.saveLocalListing(listing); prefs.saveUserPreferences(policy);
  const json=snapshot(), archive=await unzip(await zip()); assert.equal(json.schemaVersion,1);
  for(const restore of [()=>apply(parse(JSON.stringify(json)).payload),()=>restoreZip(archive)]){
    clear(); await restore();
    const saved=ls.loadLocalListings()[0]; for(const [k,v] of Object.entries(listing)) assert.equal(saved[k],v,k);
    for(const [k,v] of Object.entries(policy)) assert.equal(prefs.getUserPreferences()[k],v,k);
  }
});
