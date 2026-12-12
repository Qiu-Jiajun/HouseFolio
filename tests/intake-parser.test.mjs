import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, {alias: {"@": fileURLToPath(new URL("../src", import.meta.url))}});
const {parseListingTextLocal: parse} = load("@/lib/intake/local-parser");
const {findPotentialDuplicateListings: duplicates} = load("@/lib/intake/duplicate-check");
const {rankPoiCandidates} = load("@/lib/lbs/rank-poi");

for (const [name, input, expected] of [
  ["贝壳", "【整租·望京西园 2室1厅 6800元】 朝阳区 78㎡ https://bj.zu.ke.com/a?utm_source=x。", { rent:6800, area:78, layout:"2室1厅", rentalType:"entire", communityQuery:"望京西园", district:"朝阳区", sourcePlatform:"beike", sourceUrl:"https://bj.zu.ke.com/a?utm_source=x" }],
  ["链家", "链家 海淀区 光大家园 两居 5000押一付三", {sourcePlatform:"lianjia", layout:"2室1厅", rent:5000}],
  ["我爱我家", "我爱我家 两室一厅 ￥6500", {sourcePlatform:"woaiwojia", layout:"2室1厅", rent:6500}],
  ["小红书", "78 🌿 昌平区 天通苑 一居室 4600元 45平米 😆 abc56 😆 复制本条信息 打开【小红书】 https://xhslink.com/a", {sourcePlatform:"xiaohongshu", communityQuery:"天通苑", rent:4600, area:45, layout:"1室1厅"}],
  ["微信", "中介门店\n海淀区 清河家园 3号楼2单元1201室\n4.5k/月 微信：wx_renter 138-0013-8000", {sourcePlatform:"local_agency_store", rent:4500, communityQuery:"清河家园"}],
  ["中文金额", "朝阳区 青年公寓 月租5千8", {rent:5800}],
  ["自如", "自如 合租 主卧独卫 10号线 300米 2026年12月 押金5000元 服务费200元 房租3200元", {sourcePlatform:"ziroom",layout:"单间", rentalType:"shared", rent:3200}],
  ["纯链接", "https://www.lianjia.com/example", {sourcePlatform:"lianjia",title:undefined,rent:undefined,area:undefined}],
  ["碎片", "78 10号线 300米 2026年12月 押金5000", {rent:undefined,area:undefined}],
]) test("本地录入 · "+name, () => {
  const parsed = parse(input);
  for (const [key,value] of Object.entries(expected)) assert.equal(parsed.draft[key],value,key);
  if (name === "碎片") { assert.equal(parsed.confidence,"low"); assert.equal(parsed.missingCoreFields.length,4); }
});
test("双方脱敏用同一规则，来源链接仅在本地保留参数", () => {
  const raw = "海淀区 清河家园 微信：renter001 QQ 99887766 138 0013 8000 aa@bb.cn 110101199003070123 3号楼2单元1201室 6栋1203房 2单元301室 https://example.org/a?token=secret";
  const r = parse(raw);
  assert.equal(r.redactedPiiTypes.length,5);
  assert.doesNotMatch(r.redactedText + r.draft.title,/renter001|99887766|0013|aa@|19900307|1201|1203|301室|secret/);
  assert.match(r.draft.sourceUrl,/token=secret/);
});
test("重复房源以链接或小区、租金、户型识别", () => {
  const a = parse("朝阳区 望京西园 两居 月租5000").draft;
  const existing = [{...a,id:"a",sourceUrl:"https://example.org/r/7/?utm_source=old"}];
  assert.equal(duplicates({...a,rent:4990},existing).length,1);
  assert.equal(duplicates({...a,rent:5500},existing).length,0);
  assert.equal(duplicates({sourceUrl:"https://example.org/r/7?from=new"},existing).length,1);
});
test("POI 唯一精确命中、分期歧义和同名跨区", () => {
  const item=(name,district)=>({name,district,poiId:name+district,address:name,provider:"mock",isMock:true});
  const first=item("清河家园","海淀区");
  const ranked=(others,districtHint)=>rankPoiCandidates({query:first.name,districtHint},others);
  assert.equal(ranked([first]).recommendedIndex,0);
  const phases=ranked([first,item("清河家园二期","海淀区")]);
  assert.equal(phases.recommendedIndex,null);
  assert.equal(phases.candidates[0].matchConfidence,"medium");
  assert.equal(ranked([first,item(first.name,"昌平区")],"昌平区").candidates[0].district,"昌平区");
});
const post = (data) => new Request("http://local.test/api",{method:"POST",body:JSON.stringify(data)});
test("坐标直通、旧地址请求、旧 tips 无坐标，resolve 回退一次",async t=>{
  t.mock.method(globalThis,"fetch",async url=>{
    const path = new URL(url).pathname;
    calls.push(path);
    if(path.includes("inputtips")) return Response.json({status:"1",tips:[{id:"p",name:"清河家园",district:"海淀区",location:hasPin?"116.3,39.9":""}]});
    if(path.includes("geocode")) return Response.json({status:"1",geocodes:[{level:"门牌号",location:"116.3,39.9",formatted_address:"清河家园"}]});
    return Response.json({status:"1",route:{transits:[{duration:"1800",distance:"8000"}]}});
  });
  process.env.LBS_PROVIDER="amap"; process.env.AMAP_API_KEY="synthetic-fixture";
  const calls=[]; let hasPin=true;
  const pin={provider:"amap",coordinateSystem:"GCJ-02",longitude:116.3,latitude:39.9,label:"测试地点"};
  const listing={id:"a",title:"A",addressHint:"清河家园",district:"海淀区",locationRef:pin};
  const work={id:"w",name:"工作",addressHint:"园区",locationRef:pin};
  const transit=load("@/app/api/lbs/commute/transit/route").POST;
  for(const count of [0,1,2]){
    if(count===1) delete work.locationRef;
    if(count===2) delete listing.locationRef;
    calls.length=0;
    const data=await (await transit(post({listing,workLocations:[work]}))).json();
    assert.equal(data.results[0].durationMinutes,30);
    assert.equal(calls.filter(p=>p.includes("geocode")).length,count);
    if(count===0) assert.equal(data.resolvedLocations[0].heuristicConfidence,1);
  }
  const tips=await (await load("@/app/api/lbs/poi/tips/route").POST(post({keywords:"清河家园"}))).json();
  assert.deepEqual(Object.keys(tips.suggestions[0]).sort(),["address","district","id","name"]);
  const resolve=load("@/app/api/lbs/poi/resolve/route").POST;
  const response=await resolve(post({query:"清河家园"})); assert.equal(response.headers.get("Cache-Control"),"no-store");
  assert.equal((await response.json()).candidates[0].locationRef.latitude,39.9);
  hasPin=false; calls.length=0; await resolve(post({query:"清河家园"}));
  assert.equal(calls.filter(p=>p.includes("geocode")).length,1);
  process.env.LBS_PROVIDER="not-configured";assert.equal((await resolve(post({query:"清河家园"}))).status,503);
  assert.equal((await resolve(post({query:"清河家园",city:"invalid"}))).status,400);
});
test("通勤增删触发刷新，出租方式备份双向兼容", async()=>{
  const data=new Map(); globalThis.window=Object.assign(new EventTarget(),{localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}});
  const store=load("@/lib/local-store/commute-results"); let count=0;
  const off=load("@/lib/local-store/change-events").subscribeToListingChanges(()=>count++);
  const input={listingId:"a",anchorId:"b",mode:"transit"};
  store.deleteCommuteResult(store.upsertCommuteResult(input).id); store.upsertCommuteResult(input);store.deleteCommuteResultsForListing("a");store.clearCommuteResults();
  await Promise.resolve();off();assert.equal(count,5);
  const normalize = type=>load("@/lib/privacy/backup-values").normalizeBackupValue("housefolio:listings",[{id:"a",title:"房源",rentalType:type}]);
  for(const value of [undefined,"entire","shared","unknown"])assert.equal(normalize(value)[0].rentalType,value);
  assert.throws(()=>normalize("other"));
});

test("通勤预览不落库、后台去重，改址后丢弃旧响应，503 停止自动重试", async t => {
  const data = new Map();
  globalThis.window = Object.assign(new EventTarget(), {localStorage:{
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),
  }});
  const {cacheOrStartCommute,commutePreviewKey,previewTransitCommute,ensureAutoTransitCommuteForListing:ensure} = load("@/lib/lbs/auto-commute");
  const {getCommuteResultsForListing,clearCommuteResults} = load("@/lib/local-store/commute-results");
  const {saveLocalListing,updateLocalListing,loadLocalListings} = load("@/lib/local-store/listings");
  const {saveWorkLocations} = load("@/lib/local-store/work-locations");
  const listing={id:"a",title:"房源",addressHint:"清河家园",district:"海淀区"};
  const anchors=[1,2,3,4].map(n=>({id:"w"+n,name:"工作"+n,addressHint:"园区"+n,note:"私人备注"}));
  let respond, calls=0;
  t.mock.method(globalThis,"fetch",async(path, options)=>{
    assert.equal(path,"/api/lbs/commute/transit");
    const body=JSON.parse(options.body);
    assert.equal(body.mode,"transit");assert.equal(body.workLocations.length,3);
    assert.doesNotMatch(options.body,/私人备注/);calls++;
    return new Promise(resolve=>{respond=(status=200)=>resolve(Response.json({results:body.workLocations.map(w=>({
      listingId:body.listing.id,anchorId:w.id,anchorName:w.name,mode:"transit",isMock:true,provider:"mock",durationMinutes:22,
    }))},{status}));});
  });
  saveLocalListing(listing);
  assert.equal((await ensure(listing)).status,"skipped");assert.equal(calls,0);
  saveWorkLocations(anchors);
  const preview=previewTransitCommute({...listing,workLocations:anchors});respond();assert.equal((await preview).length,3);
  assert.equal(getCommuteResultsForListing(listing.id).length,0);
  const pending=ensure(listing);assert.equal((await ensure(listing)).status,"skipped");
  respond();await pending;assert.equal(calls,2);assert.equal(getCommuteResultsForListing("a").length,3);
  assert.equal((await ensure(listing)).status,"skipped");assert.equal(calls,2);
  clearCommuteResults();const old=ensure(listing);updateLocalListing("a",{addressHint:"新地点"});respond();await old;
  assert.equal(getCommuteResultsForListing("a").length,0);
  const current=loadLocalListings()[0];const unavailable=ensure(current);respond(503);await unavailable;
  await ensure(current);assert.equal(calls,4);
  const cachedPreview={key:commutePreviewKey(current,anchors),results:[{listingId:"intake-preview",anchorId:"w1",mode:"transit"}]};
  window.localStorage.setItem=()=>{throw new Error("QuotaExceededError");};
  assert.equal(cacheOrStartCommute(current,cachedPreview),0);
  assert.equal(loadLocalListings()[0].id,listing.id);
});
