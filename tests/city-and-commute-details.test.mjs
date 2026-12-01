import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { CITY_CONFIGS, getCityConfig, resolveCityCode } = load("@/lib/lbs/city-config");
const { parseListingTextLocal } = load("@/lib/intake/local-parser");
const prefs = load("@/lib/local-store/user-preferences");
const { normalizeBackupValue } = load("@/lib/privacy/backup-values");
const { getLocalHouseFolioDataSnapshot, clearLocalHouseFolioData } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson: parseBackup, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");

test("城市目录按代码和市名识别，跨城文案保留实际区名与小区", () => {
  assert.ok(CITY_CONFIGS.length >= 12);
  for (const city of CITY_CONFIGS) {
    assert.equal(resolveCityCode(city.name + "市"), city.code);
    assert.equal(getCityConfig(city.code), city);
    assert.equal(city.center.length, 2);
    assert.equal(city.gridRefLatitude, city.center[1]);
  }
  assert.equal(getCityConfig().name, "北京");
  assert.equal(resolveCityCode("未知城市"), undefined);
  for (const [city, text, district, community] of [
    ["010", "海淀区 清河家园", "海淀区", "清河家园"], ["021", "上海市浦东新区阳光家园", "浦东新区"],
    ["0755", "深圳南山 阳光家园", "南山区"], ["010", "余杭区 阳光家园", "余杭区"],
    ["028", "高楼层 阳光家园", undefined],
    ["0755", "南山区 南山花园 整租 月租4500元", "南山区", "南山花园"],
    ["0755", "南山花园", undefined, "南山花园"],
  ]) {
    const draft = parseListingTextLocal(text, city).draft;
    assert.equal(draft.district, district);
    assert.equal(draft.communityQuery, community ?? "阳光家园");
  }
});

test("找房偏好本地通知、导出导入、清空、旧版备份与写入失败回滚", async () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
  globalThis.window = Object.assign(new EventTarget(), { localStorage: storage });
  let changed = 0;
  window.addEventListener("housefolio-updated", () => changed++);
  assert.equal(prefs.getSelectedCityCode(), "010");
  prefs.saveUserPreferences({ selectedCityCode: "021" });
  await Promise.resolve();
  assert.equal(changed, 1);
  const snapshot = getLocalHouseFolioDataSnapshot();
  const key = prefs.USER_PREFERENCES_KEY;
  assert.deepEqual(snapshot.items.find(item => item.key === key).value, { selectedCityCode: "021" });
  clearLocalHouseFolioData();
  assert.equal(prefs.getSelectedCityCode(), "010");
  const parsed = parseBackup(JSON.stringify(snapshot));
  assert.equal(parsed.ok, true);
  apply(parsed.payload);
  assert.equal(prefs.getSelectedCityCode(), "021");

  for (const value of [{ selectedCityCode: "上海" }, { selectedCityCode: "999" }, { selectedCityCode: 21 }, []]) {
    assert.equal(parseBackup(JSON.stringify({ [key]: value })).ok, false);
  }
  const legacy = parseBackup(JSON.stringify({ version: "phase-1-local-demo", items: [{ key: "housefolio:listings", exists: true, value: [] }] }));
  assert.ok(legacy.ok);
  apply(legacy.payload);
  assert.equal(prefs.getSelectedCityCode(), "021");
  storage.setItem = (key, value) => {
    if (key === "housefolio:listings") throw new Error("QuotaExceededError");
    data.set(key, value);
  };
  assert.throws(() => apply({ [key]: { selectedCityCode: "0755" }, "housefolio:listings": [] }), /QuotaExceededError/);
  assert.equal(prefs.getSelectedCityCode(), "021");
  prefs.clearUserPreferences();
  assert.equal(data.has(key), false);
});

test("通勤缓存向后兼容，拒绝非法步行、换乘和票价", () => {
  const key = "housefolio:commute-results";
  const base = { id: "r", listingId: "l", anchorName: "工作地点", summary: "", calculatedAt: "", mode: "transit",
    provider: "mock", isMock: true, durationMinutes: 20, distanceMeters: 5000 };
  assert.deepEqual(normalizeBackupValue(key, [base]), [base]);
  for (const field of ["walkingDistanceMeters", "transferCount", "transitCostYuan"]) {
    assert.equal(normalizeBackupValue(key, [{ ...base, [field]: 0 }])[0][field], 0);
    for (const value of [-1, "2", Infinity]) assert.throws(() => normalizeBackupValue(key, [{ ...base, [field]: value }]));
  }
});
test("公交步行、换乘与票价来自同一方案，缺失明细保持缺省", async () => {
  const { createJiti } = await import("jiti");
  const { fileURLToPath } = await import("node:url");
  const read = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
  const { amapLbsProvider } = read("../src/lib/lbs/amap-provider.ts");
  const { mockLbsProvider } = read("../src/lib/lbs/mock-provider.ts");
  const input = { city: "021", mode: "transit", origin: { longitude: 121.47, latitude: 31.23 }, destination: { longitude: 121.51, latitude: 31.28 } };
  const previousFetch = globalThis.fetch;
  const previousKey = process.env.AMAP_API_KEY;
  process.env.AMAP_API_KEY = "fixture";
  let plan;
  globalThis.fetch = async url => {
    assert.equal(new URL(url).searchParams.get("city"), "021");
    return Response.json({status:"1", route:{transits:[{duration:"2280",distance:"8600", ...plan}]}});
  };
  try {
    plan = { walking_distance:"450", cost:"4", segments:[{walking:{}},{bus:{buslines:[{name:"公交1号"},{name:"同段备选"}]}},{bus:{buslines:[{name:"地铁2号"}]}}] };
    let result = await amapLbsProvider.calculateCommute(input);
    assert.deepEqual([result.durationMinutes,result.walkingDistanceMeters,result.transferCount,result.transitCostYuan], [38,450,1,4]);
    plan = { walking_distance:"0", cost:"0", segments:[{bus:{buslines:[{name:"直达"}]}}] };
    result = await amapLbsProvider.calculateCommute(input);
    assert.deepEqual([result.walkingDistanceMeters,result.transferCount,result.transitCostYuan],[0,0,0]);
    plan = {walking_distance:[],cost:"",segments:[]};
    result = await amapLbsProvider.calculateCommute(input);
    assert.deepEqual([result.walkingDistanceMeters,result.transferCount,result.transitCostYuan],[undefined,undefined,undefined]);
    const mock = await mockLbsProvider.calculateCommute(input);
    assert.deepEqual(mock,await mockLbsProvider.calculateCommute(input));
    assert.ok([mock.walkingDistanceMeters,mock.transferCount,mock.transitCostYuan].every(v=>Number.isFinite(v) && v >= 0));
    assert.equal((await mockLbsProvider.calculateCommute({...input,mode:"walking"})).transferCount,undefined);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.AMAP_API_KEY;
    else process.env.AMAP_API_KEY = previousKey;
  }
});


test("城市别名传入地点服务；预览缓存与租金路线请求使用当前城市", async t => {
  const previous = process.env.LBS_PROVIDER;
  process.env.LBS_PROVIDER = "mock";
  t.after(() => { if (previous === undefined) delete process.env.LBS_PROVIDER; else process.env.LBS_PROVIDER = previous; });
  const { POST: tips } = load("@/app/api/lbs/poi/tips/route");
  const { POST: resolve } = load("@/app/api/lbs/poi/resolve/route");
  const request = data => new Request("http://localhost/", { method: "POST", body: JSON.stringify(data) });
  const suggestion = await (await tips(request({ keywords: "阳光小区", city: "深圳市" }))).json();
  assert.match(suggestion.suggestions[0].id, /0755/);
  const place = await (await resolve(request({ query: "阳光小区", city: "上海" }))).json();
  assert.match(place.candidates[0].poiId, /021/);
  const fallback = await (await resolve(request({ query: "阳光小区" }))).json();
  assert.match(fallback.candidates[0].poiId, /010/);

  const { commutePreviewKey, previewTransitCommute } = load("@/lib/lbs/auto-commute");
  const { calculateMapCommute, resolveMapAddress } = load("@/lib/rent-map/client");
  const origin = { addressHint: "阳光小区", district: "浦东新区" };
  assert.notEqual(commutePreviewKey(origin, [], "010"), commutePreviewKey(origin, [], "021"));
  const selected = JSON.stringify({ selectedCityCode: "021" });
  const priorWindow = globalThis.window;
  globalThis.window = { localStorage: { getItem: () => selected } };
  t.after(() => { globalThis.window = priorWindow; });
  const sent = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    sent.push([path, JSON.parse(options.body).city]);
    return Response.json({ results: [] });
  });
  await previewTransitCommute({ ...origin, workLocations: [{ id: "w", name: "办公点", addressHint: "园区" }] });
  await resolveMapAddress(origin.addressHint);
  await calculateMapCommute({}, {}, "transit", "08:00");
  assert.deepEqual(sent, [
    ["/api/lbs/commute/transit", "021"], ["/api/lbs/rent-map", "021"], ["/api/lbs/rent-map", "021"],
  ]);
});
