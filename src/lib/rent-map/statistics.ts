import { getCityConfig } from "@/lib/lbs/city-config";
import type { RentGrid, RentPoint } from "@/types/rent-map";

export const RENT_COLORS = ["#527f78", "#83a474", "#d0b363", "#cd8556", "#b75751"];
export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
export function rentColor(rent: number, bounds: [number, number]) {
  const ratio = bounds[0] === bounds[1] ? 0.5 : (rent - bounds[0]) / (bounds[1] - bounds[0]);
  return RENT_COLORS[Math.max(0, Math.min(4, Math.floor(ratio * 5)))];
}
export function createRentGrid(points: RentPoint[], gridRefLatitude = getCityConfig().gridRefLatitude): RentGrid[] {
  const longitudeStep = 0.5 / (111.32 * Math.cos(gridRefLatitude * Math.PI / 180));
  const latitudeStep = 0.5 / 111.32;
  const groups = new Map<string, RentPoint[]>();
  for (const point of points) {
    if (!point.locationRef) continue;
    const x = Math.floor(point.locationRef.longitude / longitudeStep);
    const y = Math.floor(point.locationRef.latitude / latitudeStep);
    const id = x + ":" + y;
    groups.set(id, [...(groups.get(id) ?? []), point]);
  }
  return [...groups].filter(([, samples]) => samples.length >= 3).map(([id, samples]) => {
    const [x, y] = id.split(":").map(Number);
    const west = x * longitudeStep, south = y * latitudeStep;
    const east = west + longitudeStep, north = south + latitudeStep;
    return { id, points: samples, median: median(samples.map((point) => point.rent)),
      path: [[west, south], [east, south], [east, north], [west, north]] };
  });
}
