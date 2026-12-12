import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { buildMapRouteKey, hydrateMapRoutesFromStore, resolveDefaultAnchorLimit, resolveMapLimitOptions, MAP_MARKER_ZINDEX }
  = load("@/lib/rent-map/commute-hydration");

test("map restores matching listing and mode by anchor ID or name and skips unlocated listings", () => {
  const pin = longitude => ({ provider: "amap", coordinateSystem: "GCJ-02", latitude: 39.95, longitude, label: "test" });
  const listings = [{ id: "one", locationRef: pin(116.31) }, { id: "two", locationRef: pin(116.32) }, { id: "three" }];
  const workLocations = [{ id: "a", name: "office", locationRef: pin(116.4) }, { id: "b", name: "campus", locationRef: pin(116.5) }];
  const anchors = { A: { id: "a", mode: "transit", time: "07:45" }, B: { id: "b", mode: "driving", time: "08:00" } };
  const storedResults = [
    { listingId: "one", anchorId: "a", anchorName: "renamed", mode: "transit", durationMinutes: 37, isMock: false },
    { listingId: "two", anchorName: "campus", mode: "driving", durationMinutes: 52, isMock: true },
    { listingId: "one", anchorId: "b", mode: "transit", durationMinutes: 12 },
    { listingId: "two", anchorId: "other", mode: "transit", durationMinutes: 21 },
    { listingId: "three", anchorId: "a", mode: "transit", durationMinutes: 22 },
  ];
  const routes = hydrateMapRoutesFromStore({ city: "010", listings, workLocations, anchors, storedResults });
  const key = (i, mode, time, city = "010") => buildMapRouteKey(city, listings[i].locationRef, workLocations[i].locationRef, mode, time);
  assert.deepEqual(routes, {
    [key(0, "transit", "07:45")]: { state: "ready", durationMinutes: 37, isMock: false },
    [key(1, "driving", "08:00")]: { state: "ready", durationMinutes: 52, isMock: true },
  });
  assert.equal(routes[key(0, "transit", "08:00")], undefined);
  assert.equal(routes[key(0, "transit", "07:45", "021")], undefined);
  assert.equal(routes[key(1, "driving", "09:00")].durationMinutes, 52);
});

test("map preference limits stay selectable and fall back to 45 outside integer 1..240", () => {
  for (const n of [1, 75, 90, 240]) assert.equal(resolveDefaultAnchorLimit(n), n);
  for (const n of [undefined, 0, -1, 1.5, 241, NaN, "90"]) assert.equal(resolveDefaultAnchorLimit(n), 45);
  assert.deepEqual(resolveMapLimitOptions(75), [30, 45, 60, 75, 90]);
  for (const n of [90, undefined, 999]) assert.deepEqual(resolveMapLimitOptions(n), [30, 45, 60, 90]);
});

test("anchors and selected pins are above midpoint, intersection and ordinary listings", () => {
  const { listing, intersection, midpoint, selected, anchor } = MAP_MARKER_ZINDEX;
  assert.deepEqual([listing, intersection, midpoint, selected, anchor], [100, 120, 160, 200, 260]);
});

const { sortListings } = load("@/lib/algorithm/portfolio");
const { buildListingTagMap } = load("@/lib/keytag/tag-numbers");
const { prepareComparePickerListings, shouldCollapseUnscheduledBucket } = load("@/lib/portfolio/scale-helpers");

test("priority groups use effective monthly cost, shorter commute and newest first without changing legacy sorts", () => {
  const make = (id, rent, commuteMinutes, createdAt, status = "shortlisted") => ({ id, rent, commuteMinutes, createdAt, status });
  const rows = [
    make("regular", 1800, 8, "2026-08-01", "watching"),
    make("older", 4200, 30, "2026-03-01"), make("newer", 4200, 30, "2026-04-01"),
    { ...make("fees", 4000, 15, "2026-01-01"), serviceFeeMonthly: 300 },
    make("no-rent", undefined, 5, "2026-06-01"), make("fast", 4200, 20, "2026-02-01"),
    make("no-time", 4200, undefined, "2026-05-01"),
  ];
  const order = sort => sortListings(rows, sort).map(row => row.id);
  assert.deepEqual(order("priorityFirst"), ["fast", "newer", "older", "no-time", "fees", "no-rent", "regular"]);
  assert.deepEqual(order("createdAtDesc"), ["regular", "no-rent", "no-time", "newer", "older", "fast", "fees"]);
  assert.deepEqual(order("rentAsc"), ["regular", "fees", "older", "newer", "fast", "no-time", "no-rent"]);
  assert.deepEqual(order("rentDesc"), ["older", "newer", "fast", "no-time", "fees", "regular", "no-rent"]);
  assert.deepEqual(order("commuteAsc"), ["no-rent", "regular", "fees", "fast", "older", "newer", "no-time"]);
  assert.deepEqual(order("effectiveCostAsc"), ["regular", "older", "newer", "fast", "no-time", "fees", "no-rent"]);
  assert.equal(rows[0].id, "regular");
});

test("comparison picker filters rejected listings, searches local labels and sorts priorities by canonical tag number", () => {
  const rows = [
    { id: "a", tagNo: 12, status: "shortlisted", title: "Loft", district: "海淀" },
    { id: "b", tagNo: 1, status: "watching", addressHint: "榆园里" },
    { id: "c", tagNo: 3, status: "rejected", addressHint: "榆园里" },
    { id: "d", tagNo: 7, status: "shortlisted", locationRef: { label: "明湖小区" } },
  ];
  const tags = buildListingTagMap(rows);
  const find = (query = "", showRejected = false) =>
    prepareComparePickerListings(rows, tags, { query, showRejected }).map(row => row.id);
  assert.deepEqual(find(), ["d", "a", "b"]);
  assert.deepEqual(find("", true), ["d", "a", "b", "c"]);
  assert.deepEqual(find(" loft "), ["a"]);
  assert.deepEqual(find("海淀"), ["a"]);
  assert.deepEqual(find("榆园"), ["b"]);
  assert.deepEqual(find("明湖"), ["d"]);
  assert.deepEqual(find("#07"), ["d"]);
  assert.deepEqual(find("#1"), ["b"]);
  assert.deepEqual(find("#03"), []);
  assert.deepEqual(find("#03", true), ["c"]);
});

test("only the long unscheduled bucket collapses, starting at six", () => {
  assert.equal(shouldCollapseUnscheduledBucket(5), false);
  assert.equal(shouldCollapseUnscheduledBucket(6), true);
  assert.equal(shouldCollapseUnscheduledBucket(30), true);
});
