import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { amapLbsProvider } = load("@/lib/lbs/amap-provider");
const { resetAmapThrottleForTests } = load("@/lib/lbs/amap-throttle");
const { mockLbsProvider } = load("@/lib/lbs/mock-provider");
const { POST } = load("@/app/api/lbs/poi/radar/route");
const { computeDualAnchorCorridor, evaluateDualCommuteIntersection } = load("@/lib/rent-map/commute-intersection");
const { resolveSheetKeySnap, resolveSheetDragSnap } = load("@/lib/rent-map/sheet-state");
const center = { latitude: 31, longitude: 121 };

function env(t, key, value) {
  const old = process.env[key];
  t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  process.env[key] = value;
}

test("AMap around searches discard raw fields, deduplicate keyword matches and select closest within radius", async t => {
  t.after(resetAmapThrottleForTests);
  env(t, "AMAP_API_KEY", "test-fixture");
  const queries = [];
  t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    assert.equal(url.pathname, "/v3/place/around");
    const q = url.searchParams;
    assert.deepEqual(["extensions","offset","radius","sortrule"].map(k => q.get(k)), ["base","10","500","distance"]);
    assert.deepEqual(q.get("location").split(",").map(Number), [121,31]);
    queries.push([q.get("types"), q.get("keywords")]);
    return Response.json({ status: "1", pois: [
      { id: "p1", distance: "320", name: "sample1", tel: "private-fixture" },
      { id: "p2", distance: "105", name: "sample2" }, { id: "p3", distance: "850", name: "too far" },
    ] });
  });
  const result = await amapLbsProvider.searchNearbyPoi({ center, categories: ["subway", "railway"] });
  assert.deepEqual(queries, [["150500", null], ["150200|150500|190300", "铁路|车辆段"]]);
  for (const row of result.categories) assert.deepEqual(row, { category: row.category, count: 2, score: 2, nearestMeters: 105, nearestName: "sample2" });
  assert.doesNotMatch(JSON.stringify(result), /private-fixture|too far/);
});

test("mock covers all twelve categories and radar returns only measured fields", async t => {
  env(t, "LBS_PROVIDER", "mock");
  const categories = ["subway","bus_stop","convenience_store","restaurant","supermarket","hospital","park","school","railway","construction","elevated_road","nightlife_market"];
  const input = { center, radiusMeters: 1000, categories };
  const mock = await mockLbsProvider.searchNearbyPoi(input);
  assert.deepEqual(mock, await mockLbsProvider.searchNearbyPoi(input));
  assert.ok(mock.categories.length === 12 && mock.categories.every(row => row.nearestName && row.nearestMeters <= 1000));
  const post = (body, type = "application/json") => POST(new Request("http://fixture/radar", { method: "POST", headers: { "content-type": type }, body }));
  const response = await post(JSON.stringify({ center }));
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual([data.isMock, data.radiusMeters, data.amenities.length, data.nuisances.length], [true, 500, 7, 4]);
  assert.doesNotMatch(JSON.stringify(data), /score/i);
  for (const [body, type, status] of [
    ["{}", "text/plain", 415], [" ".repeat(2049), undefined, 413], ["[]", undefined, 400],
    [JSON.stringify({ center, raw: 2 }), undefined, 400], [JSON.stringify({ center, radiusMeters: 501 }), undefined, 400],
    [JSON.stringify({ center: { ...center, longitude: -181 } }), undefined, 400], [JSON.stringify({ center: { ...center, key: 1 } }), undefined, 400],
  ]) {
    const res = await post(body, type);
    assert.equal(res.status, status);
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
  process.env.LBS_PROVIDER = "";
  assert.equal((await post(JSON.stringify({ center }))).status, 503);
  process.env.LBS_PROVIDER = "amap";
  env(t, "AMAP_API_KEY", "test-fixture");
  t.mock.method(globalThis, "fetch", async () => Response.json({ status: "0" }));
  assert.equal((await post(JSON.stringify({ center }))).status, 502);
});

test("intersection distinguishes missing, per-anchor excess and balanced routes", () => {
  const corridor = computeDualAnchorCorridor(center, {latitude: 32, longitude: 121});
  assert.deepEqual(corridor.midpoint, {latitude:31.5, longitude:121});
  assert.equal(corridor.distanceKm,111.2);
  const pairs = [[0,22],[30,30],[20,20],[35,60],[42,61],[20,null]];
  const rows = evaluateDualCommuteIntersection(pairs.map(([a,b]) => ({minutesA:a, minutesB:b ?? undefined})), {limitA:35,limitB:40,hasAnchorB:true});
  assert.deepEqual(rows.map(r => r.status), ["intersection","intersection","intersection","single_only","outside","uncalculated"]);
  assert.deepEqual(rows.slice(0,3).map(r => r.totalMinutes), [40,60,22]);
  assert.deepEqual([rows[3].excessA, rows[3].excessB], [0,20]);
  assert.deepEqual(evaluateDualCommuteIntersection([{}, {minutesA:40}, {minutesA:0}], {limitA:30,hasAnchorB:false}).map(r=>r.status), ["intersection","outside","uncalculated"]);
});

test("sheet small tap, directional flick, nearest height and keyboard bounds", () => {
  const heights = { peek: 80, half: 400, full: 800 };
  assert.equal(resolveSheetDragSnap("full", 7, 2, 800, heights), "half");
  assert.equal(resolveSheetDragSnap("peek", -15, -1, 80, heights), "half");
  assert.equal(resolveSheetDragSnap("half", -280, -0.2, 400, heights), "full");
  for (const [key, snap] of [["Home","peek"],["End","full"],["ArrowDown","peek"],["ArrowUp","full"],[" ","peek"],["Enter","peek"]]) {
    assert.equal(resolveSheetKeySnap("half",key),snap);
  }
});
