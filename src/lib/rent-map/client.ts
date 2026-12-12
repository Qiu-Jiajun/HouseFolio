import { byokHeaders } from "@/lib/local-store/byok-credentials";
import { getSelectedCityCode } from "@/lib/local-store/user-preferences";
import type { MapLocationRef } from "@/types/map-location";
import type { LbsCoordinate, PoiRadarResponse } from "@/lib/lbs/provider";
import { radarCopy } from "@/content/zh-cn";
import type { MapTravelMode } from "@/types/rent-map";

export class RentMapRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function request(body: object, signal?: AbortSignal) {
  const response = await fetch("/api/lbs/rent-map", {
    method: "POST", mode: "same-origin", redirect: "error", headers: byokHeaders("amap"),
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

const radarCache = new Map<string, PoiRadarResponse>();
export async function fetchPoiRadar(center: LbsCoordinate, radiusMeters: 500 | 1000 = 500, signal?: AbortSignal): Promise<PoiRadarResponse> {
  const key = [center.longitude, center.latitude, radiusMeters].join(",");
  const cached = radarCache.get(key);
  if (cached) return cached;
  const response = await fetch("/api/lbs/poi/radar", {
    method: "POST", mode: "same-origin", redirect: "error", headers: byokHeaders("amap"), signal,
    body: JSON.stringify({ center: { longitude: center.longitude, latitude: center.latitude }, radiusMeters }),
  });
  if (!response.ok) throw new RentMapRequestError(response.status,
    response.status === 429 ? radarCopy.limit : response.status === 503 ? radarCopy.disabled : radarCopy.error);
  const result: PoiRadarResponse = await response.json();
  radarCache.set(key, result);
  return result;
}
