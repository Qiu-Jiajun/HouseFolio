import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { amapLbsProvider: amap, AmapProviderError } = load("@/lib/lbs/amap-provider");
const { acquireAmapSlot, configureAmapThrottleForTests, resetAmapThrottleForTests } = load("@/lib/lbs/amap-throttle");
const { POST } = load("@/app/api/lbs/poi/radar/route");
const center = { latitude: 31, longitude: 121 };
const commute = { origin: center, destination: { latitude: 31.1, longitude: 121.1 } };
const path = { distance: "850", duration: "300" };

function setup(t) {
  for (const [key, value] of Object.entries({ AMAP_API_KEY: "fixture", AMAP_QPS_LIMIT: "", LBS_PROVIDER: "amap" })) {
    const old = process.env[key];
    process.env[key] = value;
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  }
  const clock = { time: 0, waits: [] };
  configureAmapThrottleForTests({
    now: () => clock.time,
    sleep: async ms => { clock.waits.push(ms); clock.time += ms; },
  });
  t.after(() => configureAmapThrottleForTests(null));
  return clock;
}

test("full radar issues seven type searches and four pipe-merged keyword searches, returning only public fields", async t => {
  setup(t);
  const queries = [];
  t.mock.method(globalThis, "fetch", async input => {
    const { pathname, searchParams } = new URL(input);
    assert.equal(pathname, "/v3/place/around");
    queries.push([searchParams.get("types"), searchParams.get("keywords")]);
    return Response.json({ status: "1", pois: [
      { id: "1", name: "nearest", distance: "20", tel: "private" },
      { id: "1", name: "duplicate", distance: "30" },
      { id: "2", name: "outside", distance: "501" },
    ] });
  });
  const response = await POST(new Request("http://fixture/radar", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ center }),
  }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.deepEqual(queries, [
    ...["150500", "150700", "060200", "060400", "050000", "090100", "110101"].map(type => [type, null]),
    ["180200|180300|190302|190306|190307|190308", "高架|快速路|立交桥"],
    ["150200|150500|190300", "铁路|车辆段"], [null, "工地|施工围挡"],
    ["050118|050400|080304|060700", "夜市|烧烤|酒吧|早市"],
  ]);
  assert.deepEqual([body.amenities.length, body.nuisances.length], [7, 4]);
  for (const row of [...body.amenities, ...body.nuisances]) {
    assert.deepEqual(row, { category: row.category, count: 1, nearestName: "nearest", nearestMeters: 20 });
  }
  assert.doesNotMatch(JSON.stringify(body), /score|private/i);
});

test("nuisance radar filters venues before counting and choosing the nearest POI without exposing upstream fields", async t => {
  setup(t);
  const unrelated = [["麦当劳小月河餐厅", "050301"], ["北沙滩桥北(公交站)", "150700"]];
  const fixtures = {
    "高架|快速路|立交桥": [...unrelated, ["北沙滩桥", "190306"]],
    "铁路|车辆段": [...unrelated, ["地铁站A口", "150501"], ["车辆段", "150500"]],
    "工地|施工围挡": [["今朝装饰旗舰店", "170201"], ["在建改造项目", "170201"]],
    "夜市|烧烤|酒吧|早市": [["胖胖生鲜超市", "060703"], ["特色烧烤", "050118"], ["社区早市", "060703"]],
  };
  t.mock.method(globalThis, "fetch", async url => {
    const rows = fixtures[new URL(url).searchParams.get("keywords")];
    return Response.json({ status: "1", pois: rows.map(([name, typecode], i) => ({
      name, typecode, distance: String(10 + i), tel: "private",
    })) });
  });
  const result = await amap.searchNearbyPoi({ center, categories: ["elevated_road", "railway", "construction", "nightlife_market"] });
  assert.deepEqual(result.categories.map(row => [row.count, row.nearestName, row.nearestMeters]), [
    [1, "北沙滩桥", 12], [1, "车辆段", 13], [1, "在建改造项目", 11], [2, "特色烧烤", 11],
  ]);
  assert.doesNotMatch(JSON.stringify(result), /typecode|private|麦当劳|公交站|旗舰店|生鲜超市|地铁站A口/);
});

test("mixed AMap calls share FIFO slots, start timeouts at dispatch and respect the sliding window and env cap", async t => {
  const clock = setup(t);
  const starts = [], timeouts = [], endpoints = [];
  t.mock.method(AbortSignal, "timeout", ms => {
    assert.equal(ms, 8000);
    timeouts.push(clock.time);
    return new AbortController().signal;
  });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    starts.push(clock.time);
    endpoints.push(new URL(url).pathname.split("/").at(-1));
    assert.equal(init.cache, "no-store");
    assert.ok(init.signal instanceof AbortSignal);
    return Response.json({ status: "1", tips: [], geocodes: [{ location: "121,31" }], pois: [],
      route: { paths: [path], transits: [path] }, errcode: 0, data: { paths: [path] } });
  });
  await Promise.all([
    amap.suggestLocations({ keywords: "test" }), amap.geocodeAddress({ addressHint: "test" }),
    ...["walking", "cycling", "transit", "driving"].map(mode => amap.calculateCommute({ ...commute, mode })),
    amap.searchNearbyPoi({ center, categories: ["subway"] }),
  ]);
  assert.deepEqual(endpoints, ["inputtips", "geo", "walking", "bicycling", "integrated", "driving", "around"]);
  assert.deepEqual(starts, [0, 0, 0, 1050, 1050, 1050, 2100]);
  assert.deepEqual(timeouts, starts);

  for (const [value, limit] of [["0", 1], ["2", 2], ["bad", 3], ["51", 50]]) {
    resetAmapThrottleForTests();
    process.env.AMAP_QPS_LIMIT = value;
    clock.time = 0;
    for (let i = 0; i < limit; i++) {
      await acquireAmapSlot();
      assert.equal(clock.time, i * 10);
      clock.time += 10;
    }
    await acquireAmapSlot();
    assert.equal(clock.time, 1050);
    await acquireAmapSlot();
    assert.equal(clock.time, limit === 1 ? 2100 : 1060);
  }
});

test("only QPS errors retry twice, with backoff and a fresh slot for each attempt, including v4 cycling", async t => {
  const clock = setup(t);
  const limited = { status: "0", infocode: "10021" };
  const success = { status: "1", route: { paths: [path] } };
  let replies;
  const starts = [];
  t.mock.method(globalThis, "fetch", async () => {
    starts.push(clock.time);
    const reply = replies.shift();
    return typeof reply === "number" ? new Response("busy", { status: reply }) : Response.json(reply);
  });
  const route = (mode = "walking") => amap.calculateCommute({ ...commute, mode });
  replies = [limited, 429, success];
  assert.equal((await route()).durationMinutes, 5);
  assert.deepEqual(clock.waits, [550, 1150]);
  assert.deepEqual(starts, [0, 550, 1700]);

  resetAmapThrottleForTests();
  process.env.AMAP_QPS_LIMIT = "1";
  replies = [{ errcode: 10021 }, { errcode: 0, data: { paths: [path] } }];
  await route("cycling");
  assert.equal(starts.at(-1) - starts.at(-2), 1050);
  process.env.AMAP_QPS_LIMIT = "3";
  for (const error of [429, { status: "0", info: "CUQPS_HAS_EXCEEDED_THE_LIMIT" }]) {
    resetAmapThrottleForTests();
    replies = [error, error, error, success];
    await assert.rejects(route(), AmapProviderError);
    assert.equal(replies.length, 1);
  }
  for (const error of [400, 503, { status: "0" }, { status: "0", infocode: "10001" }, { status: "0", infocode: "10003" }]) {
    resetAmapThrottleForTests();
    replies = [error, success];
    await assert.rejects(route(), AmapProviderError);
    assert.equal(replies.length, 1);
  }
});

test("radar coalesces scans, isolates callers and expires 15 minutes after success without caching failures", async t => {
  const clock = setup(t);
  let failed = true, calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(failed ? { status: "0" } : { status: "1", pois: [{ name: "sample", distance: "20" }] });
  });
  const scan = (options = {}) => amap.searchNearbyPoi({ center, ...options });
  await assert.rejects(scan(), AmapProviderError);
  assert.equal(calls, 3);
  failed = false;
  const [first, second] = await Promise.all([scan(), scan({ center: { ...center, longitude: 121.00001 } })]);
  assert.equal(calls, 14);
  first.categories[0].count = 99;
  assert.equal(second.categories[0].count, 1);
  clock.time += 15 * 60_000 - 1;
  assert.deepEqual(await scan(), second);
  assert.equal(calls, 14);
  clock.time++;
  await scan();
  assert.equal(calls, 25);
  await scan({ categories: ["park", "subway"] });
  const reversed = await scan({ categories: ["subway", "park"] });
  assert.deepEqual(reversed.categories.map(row => row.category), ["subway", "park"]);
  assert.equal(calls, 27);
  await scan({ categories: ["subway", "park"], radiusMeters: 1000 });
  assert.equal(calls, 29);
});

test("radar cache evicts the oldest of 200 entries", async t => {
  setup(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ status: "1", pois: [] }));
  const scan = i => amap.searchNearbyPoi({ center: { ...center, latitude: 31 + i / 1000 }, categories: ["park"] });
  for (let i = 0; i <= 200; i++) await scan(i);
  await scan(1);
  assert.equal(fetch.mock.callCount(), 201);
  await scan(0);
  assert.equal(fetch.mock.callCount(), 202);
});
