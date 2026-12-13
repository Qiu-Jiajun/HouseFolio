import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { clusterProjectedPins } = load("@/lib/rent-map/pin-cluster");
const pins = Array.from({ length: 38 }, (_, i) => ({
  id: String(i), location: { longitude: i % 8, latitude: Math.floor(i / 8) },
  status: i % 2 ? "intersection" : "outside",
}));
const project = scale => ({ longitude, latitude }) => ({ x: 90 + longitude * scale, y: 80 + latitude * scale });
const config = { radiusPx: 52 };

test("dense 390px projection retains every listing once and counts intersections", () => {
  const groups = clusterProjectedPins(pins, project(24), config);
  assert.ok(groups.length < 12);
  assert.equal(new Set(groups.map(g => [g.x, g.y].join(","))).size, groups.length);
  assert.equal(new Set(groups.flatMap(g => g.points)).size, 38);
  assert.equal(groups.reduce((n, g) => n + g.intersectionCount, 0), 19);
  assert.deepEqual(clusterProjectedPins([], project(24), config), []);
});

test("hovered and selected pins remain independent above coincident neighbours", () => {
  const groups = clusterProjectedPins(pins, project(0), { ...config, selectedId: "4", hoveredId: "8" });
  assert.deepEqual(groups.map(g => [g.kind, g.points.length]), [["cluster", 36], ["single", 1], ["single", 1]]);
  assert.deepEqual(groups.slice(1).map(g => g.id), ["4", "8"]);
});

test("radius is inclusive, centers and bounds are geographic, zoom separates pins", () => {
  const pair = pins.slice(0, 2);
  const [group] = clusterProjectedPins(pair, project(52), config);
  assert.equal(group.kind, "cluster");
  assert.deepEqual(group.center, { longitude: .5, latitude: 0 });
  assert.deepEqual(group.bounds, { west: 0, east: 1, north: 0, south: 0 });
  assert.equal(group.intersectionCount, 1);
  assert.equal(clusterProjectedPins(pins, project(24 * 2.2), config).length, 38);
});
