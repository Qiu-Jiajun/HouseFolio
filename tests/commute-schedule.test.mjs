import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { getNextWeekdayShanghaiDate, isValidDepartureTime } = load("@/lib/lbs/commute-schedule");
const prefs = load("@/lib/local-store/user-preferences");
const { commutePreviewKey, previewTransitCommute } = load("@/lib/lbs/auto-commute");

test("上海日历严格取下一个工作日，支持周末与跨年", () => {
  for (const [instant, expected] of [
    ["2026-12-07T02:00Z", "2026-12-08"], ["2026-12-10T15:30Z", "2026-12-11"],
    ["2026-12-11T10:00Z", "2026-12-14"], ["2026-12-11T16:30Z", "2026-12-14"],
    ["2026-12-13T14:00Z", "2026-12-14"], ["2026-12-13T16:30Z", "2026-12-15"],
    ["2026-12-31T15:59Z", "2027-01-01"],
  ]) assert.equal(getNextWeekdayShanghaiDate(new Date(instant)), expected);
  for (const value of ["00:00", "23:59", "08:30"]) assert.ok(isValidDepartureTime(value));
  for (const value of ["8:00", "25:00", "08:60", null, 800]) assert.ok(!isValidDepartureTime(value));
});

test("两个服务端入口为公交指定未来工作日和时间，驾车不带日期或时间", async t => {
  const keys = { LBS_PROVIDER: "amap", AMAP_API_KEY: "fixture" };
  for (const [key, value] of Object.entries(keys)) {
    const old = process.env[key];
    process.env[key] = value;
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  }
  const urls = [];
  t.mock.method(globalThis, "fetch", async url => {
    urls.push(new URL(url));
    const plan = { duration: "1800", distance: "8000" };
    return Response.json({ status: "1", route: { transits: [plan], paths: [plan] } });
  });
  const pin = { provider: "amap", coordinateSystem: "GCJ-02", label: "测试点", longitude: 116.45, latitude: 39.93 };
  const endpoint = { addressHint: pin.label, locationRef: pin };
  const request = body => new Request("http://local.test", { method: "POST", body: JSON.stringify(body) });
  for (const [path, base] of [
    ["commute/transit", { listing: { ...endpoint, id: "a", district: "", title: "A" },
      workLocations: [{ ...endpoint, id: "b", name: "B" }] }],
    ["rent-map", { action: "commute", origin: pin, destination: pin }],
  ]) {
    const { POST } = load("@/app/api/lbs/" + path + "/route");
    const call = (mode, departureTime) => POST(request({ ...base, city: "010", mode, departureTime }));
    for (const invalid of ["25:00", "8:00"]) assert.equal((await call("transit", invalid)).status, 400);
    for (const departureTime of [undefined, "08:30"]) {
      const count = urls.length;
      assert.equal((await call("transit", departureTime)).status, 200);
      assert.equal(urls.length, count + 1);
      const params = urls.at(-1).searchParams;
      assert.equal(params.get("time"), departureTime ?? "08:00");
      assert.equal(params.get("date"), getNextWeekdayShanghaiDate());
    }
    assert.equal((await call("driving", "08:30")).status, 200);
    assert.ok(urls.at(-1).pathname.endsWith("/driving"));
    assert.ok(!urls.at(-1).searchParams.has("time") && !urls.at(-1).searchParams.has("date"));
  }
  const { amapLbsProvider } = load("@/lib/lbs/amap-provider");
  await amapLbsProvider.calculateCommute({ origin: pin, destination: pin, mode: "transit" });
  assert.equal(urls.at(-1).searchParams.get("time"), "08:00");
});

test("出发时间经备份往返，预览缓存及请求跟随偏好，旧备份采用默认值", async t => {
  const { getLocalHouseFolioDataSnapshot } = load("@/lib/privacy/local-data");
  const { parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");
  const data = new Map();
  const oldWindow = globalThis.window;
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
  } });
  t.after(() => { globalThis.window = oldWindow; });
  const origin = { addressHint: "测试小区", district: "朝阳区" };
  const anchors = [{ id: "b", name: "工作", addressHint: "测试点" }];
  const key = prefs.USER_PREFERENCES_KEY;
  const old = parse(JSON.stringify({ [key]: { selectedCityCode: "010" } }));
  assert.ok(old.ok);
  apply(old.payload);
  assert.equal(prefs.getDefaultCommuteDepartureTime(), "08:00");
  const before = commutePreviewKey(origin, anchors);
  prefs.saveUserPreferences({ defaultCommuteDepartureTime: "08:30" });
  const exported = getLocalHouseFolioDataSnapshot();
  prefs.clearUserPreferences();
  const restored = parse(JSON.stringify(exported));
  assert.ok(restored.ok);
  apply(restored.payload);
  assert.equal(prefs.getDefaultCommuteDepartureTime(), "08:30");
  assert.notEqual(commutePreviewKey(origin, anchors), before);
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    assert.equal(JSON.parse(init.body).departureTime, "08:30");
    return Response.json({ results: [] });
  });
  await previewTransitCommute({ ...origin, workLocations: anchors });
  assert.equal(parse(JSON.stringify({ [key]: { defaultCommuteDepartureTime: "8:30" } })).ok, false);
});
