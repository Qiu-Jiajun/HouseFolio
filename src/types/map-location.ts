export type MapLocationRef = {
  provider: "amap";
  coordinateSystem: "GCJ-02";
  longitude: number;
  latitude: number;
  label: string;
  poiId?: string;
};

export function isMapLocationRef(value: unknown): value is MapLocationRef {
  if (!value || typeof value !== "object") return false;
  const location = value as MapLocationRef;
  return location.provider === "amap" && location.coordinateSystem === "GCJ-02" &&
    Number.isFinite(location.longitude) && Number.isFinite(location.latitude) &&
    location.longitude >= 73 && location.longitude <= 136 &&
    location.latitude >= 2 && location.latitude <= 54 && typeof location.label === "string";
}
