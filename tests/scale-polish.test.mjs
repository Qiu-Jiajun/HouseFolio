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
