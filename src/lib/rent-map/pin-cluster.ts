type Coordinate = { longitude: number; latitude: number };
type Pixel = { x: number; y: number };
export type MapPinInput = { id: string; location: Coordinate; status: string };
export type ScreenCluster<T extends MapPinInput = MapPinInput> = Pixel & {
  kind: "single" | "cluster";
  id: string;
  points: T[];
  intersectionCount: number;
  center: Coordinate;
  bounds: { west: number; east: number; north: number; south: number };
};

export function clusterProjectedPins<T extends MapPinInput>(
  points: readonly T[],
  project: (location: Coordinate) => Pixel,
  { radiusPx, selectedId, hoveredId }: { radiusPx: number; selectedId?: string; hoveredId?: string },
): ScreenCluster<T>[] {
  const groups: ScreenCluster<T>[] = [], active: ScreenCluster<T>[] = [];
  for (const point of points) {
    const { longitude, latitude } = point.location;
    const { x, y } = project(point.location);
    const count = Number(point.status === "intersection");
    const separate = point.id === selectedId || point.id === hoveredId;
    const group = !separate && groups.find(g => Math.hypot(x - g.x, y - g.y) <= radiusPx);
    if (!group) {
      (separate ? active : groups).push({
        kind: "single", id: point.id, x, y, points: [point], intersectionCount: count,
        center: { longitude, latitude }, bounds: { west: longitude, east: longitude, north: latitude, south: latitude },
      });
      continue;
    }
    const n = group.points.push(point);
    group.kind = "cluster";
    group.intersectionCount += count;
    group.x += (x - group.x) / n;
    group.y += (y - group.y) / n;
    group.center.longitude += (longitude - group.center.longitude) / n;
    group.center.latitude += (latitude - group.center.latitude) / n;
    const b = group.bounds;
    b.west = Math.min(b.west, longitude);
    b.east = Math.max(b.east, longitude);
    b.north = Math.max(b.north, latitude);
    b.south = Math.min(b.south, latitude);
  }
  return groups.concat(active);
}
