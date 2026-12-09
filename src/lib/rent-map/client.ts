import { getSelectedCityCode } from "@/lib/local-store/user-preferences";
import type { MapLocationRef } from "@/types/map-location";
import type { MapTravelMode } from "@/types/rent-map";

export class RentMapRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function request(body: object, signal?: AbortSignal) {
  const response = await fetch("/api/lbs/rent-map", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, city: getSelectedCityCode() }), signal,
  });
  const result = await response.json();
  if (!response.ok) throw new RentMapRequestError(response.status, result.message || "位置服务暂时不可用。");
  return result;
}
export async function resolveMapAddress(addressHint: string, signal?: AbortSignal): Promise<MapLocationRef> {
  return (await request({ action: "locate", addressHint }, signal)).location;
}
export async function calculateMapCommute(origin: MapLocationRef, destination: MapLocationRef,
  mode: MapTravelMode, departureTime: string, signal?: AbortSignal) {
  return request({ action: "commute", origin, destination, mode, departureTime }, signal);
}
