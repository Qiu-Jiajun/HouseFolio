import { DEFAULT_COMMUTE_DEPARTURE_TIME, isValidDepartureTime, getNextWeekdayShanghaiDate } from "@/lib/lbs/commute-schedule";
import { DEFAULT_CITY_CODE } from "@/lib/lbs/city-config";
import { AmapProviderError, cachedAmapRadar, fetchAmapJsonWithRetry } from "./amap-throttle";
import { rankPoiCandidates } from "./rank-poi";
import { radarAmenities, radarNuisances, validRadarCoordinate, type PoiCategory, type PoiCategorySummary } from "./provider";
import type { ResolvedPoiCandidate } from "@/types/listing-intake";
import { isMapLocationRef } from "@/types/map-location";
import type {
  CalculateCommuteInput,
  CalculateCommuteResult,
  GeocodeAddressInput,
  GeocodeAddressResult,
  LbsAddressPrecision,
  LbsCoordinate,
  LbsProvider,
  LbsTravelMode,
  LocationSuggestion,
  SearchNearbyPoiInput,
  SearchNearbyPoiResult,
  SuggestLocationsInput,
  SuggestLocationsResult,
} from "./provider";

interface AmapGeocodeItem {
  formatted_address?: string;
  country?: string;
  province?: string;
  city?: string | string[];
  district?: string | string[];
  township?: string | string[];
  neighborhood?: {
    name?: string | string[];
    type?: string | string[];
  };
  building?: {
    name?: string | string[];
    type?: string | string[];
  };
  adcode?: string;
  street?: string | string[];
  number?: string | string[];
  location?: string;
  level?: string;
}

interface AmapGeocodeResponse {
  status?: string;
  count?: string;
  info?: string;
  infocode?: string;
  geocodes?: AmapGeocodeItem[];
}

interface AmapInputTip {
  id?: string | string[];
  name?: string | string[];
  district?: string | string[];
  address?: string | string[];
  location?: string | string[];
}

interface AmapInputTipsResponse {
  status?: string;
  count?: string;
  info?: string;
  infocode?: string;
  tips?: AmapInputTip[];
}

interface AmapTransitPlan {
  duration?: string;
  distance?: string;
  cost?: string;
  walking_distance?: string;
  segments?: { bus?: { buslines?: unknown[] }; railway?: { id?: string; name?: string } }[];
}

interface AmapTransitRoute {
  origin?: string;
  destination?: string;
  distance?: string;
  taxi_cost?: string;
  transits?: AmapTransitPlan[];
}

interface AmapTransitResponse {
  status?: string;
  count?: string;
  info?: string;
  infocode?: string;
  route?: AmapTransitRoute;
}

interface AmapWalkingPath {
  distance?: string;
  duration?: string;
}

interface AmapWalkingRoute {
  origin?: string;
  destination?: string;
  paths?: AmapWalkingPath[];
}

interface AmapWalkingResponse {
  status?: string;
  count?: string;
  info?: string;
  infocode?: string;
  route?: AmapWalkingRoute;
}

interface AmapCyclingPath {
  distance?: number | string;
  duration?: number | string;
}

interface AmapCyclingData {
  origin?: string;
  destination?: string;
  paths?: AmapCyclingPath[];
}

interface AmapCyclingResponse {
  data?: AmapCyclingData;
  errcode?: number;
  errdetail?: string | null;
  errmsg?: string;
  ext?: unknown;
}

interface AmapDrivingPath {
  distance?: string;
  duration?: string;
}

interface AmapDrivingRoute {
  origin?: string;
  destination?: string;
  paths?: AmapDrivingPath[];
}

interface AmapDrivingResponse {
  status?: string;
  count?: string;
  info?: string;
  infocode?: string;
  route?: AmapDrivingRoute;
}

export class AmapProviderNotImplementedError extends Error {
  constructor(methodName: string) {
    super(`Amap LBS provider method is not implemented yet: ${methodName}`);
    this.name = "AmapProviderNotImplementedError";
  }
}

export { AmapProviderError };

function getAmapApiKey(override?: string): string {
  const key = override ?? process.env.AMAP_API_KEY?.trim();

  if (!key) {
    throw new AmapProviderError("AMAP_API_KEY is not configured.");
  }

  return key;
}

function parseAmapLocation(location: string | undefined): LbsCoordinate | null {
  if (!location) {
    return null;
  }

  const [longitudeText, latitudeText] = location.split(",");
  const longitude = Number(longitudeText);
  const latitude = Number(latitudeText);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

function formatCoordinate(coordinate: LbsCoordinate): string {
  return `${coordinate.longitude},${coordinate.latitude}`;
}

function normalizeAmapText(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value.find((item) => item.trim().length > 0)?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function parsePositiveNumber(value: number | string | undefined): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function optionalNonnegative(value: unknown): number | undefined {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

function inferPrecision(level: string | undefined, fallback?: LbsAddressPrecision): LbsAddressPrecision {
  if (fallback && fallback !== "unknown") {
    return fallback;
  }

  const normalizedLevel = level?.trim();

  if (!normalizedLevel) {
    return "unknown";
  }

  if (normalizedLevel.includes("门牌号")) {
    return "exact";
  }

  if (normalizedLevel.includes("道路") || normalizedLevel.includes("兴趣点")) {
    return "poi";
  }

  if (normalizedLevel.includes("区县")) {
    return "district";
  }

  if (normalizedLevel.includes("开发区") || normalizedLevel.includes("乡镇")) {
    return "business_area";
  }

  return "unknown";
}

function calculateConfidence(item: AmapGeocodeItem): number {
  const level = item.level ?? "";
  const hasLocation = Boolean(item.location);

  if (!hasLocation) {
    return 0;
  }

  if (level.includes("门牌号")) {
    return 0.92;
  }

  if (level.includes("兴趣点")) {
    return 0.84;
  }

  if (level.includes("道路")) {
    return 0.76;
  }

  if (level.includes("区县")) {
    return 0.62;
  }

  return 0.7;
}

function createGeocodeUrl(input: GeocodeAddressInput, key?: string): string {
  const url = new URL("https://restapi.amap.com/v3/geocode/geo");

  url.searchParams.set("key", getAmapApiKey(key));
  url.searchParams.set("address", input.addressHint);
  url.searchParams.set("output", "JSON");

  if (input.city?.trim()) {
    url.searchParams.set("city", input.city.trim());
  }

  return url.toString();
}

function createInputTipsUrl(input: SuggestLocationsInput, key?: string): string {
  const url = new URL("https://restapi.amap.com/v3/assistant/inputtips");

  url.searchParams.set("key", getAmapApiKey(key));
  url.searchParams.set("keywords", input.keywords.trim());
  url.searchParams.set("datatype", "poi");
  url.searchParams.set("output", "JSON");

  if (input.city?.trim()) {
    url.searchParams.set("city", input.city.trim());
    url.searchParams.set(
      "citylimit",
      input.cityLimit === false ? "false" : "true",
    );
  }

  return url.toString();
}

function createTransitCommuteUrl(input: CalculateCommuteInput, key?: string, now?: Date): string {
  const url = new URL("https://restapi.amap.com/v3/direction/transit/integrated");
  const city = input.city?.trim() || DEFAULT_CITY_CODE;

  url.searchParams.set("key", getAmapApiKey(key));
  url.searchParams.set("origin", formatCoordinate(input.origin));
  url.searchParams.set("destination", formatCoordinate(input.destination));
  url.searchParams.set("city", city);
  url.searchParams.set("cityd", input.destinationCity?.trim() || city);
  url.searchParams.set("extensions", "base");
  url.searchParams.set("strategy", "0");
  url.searchParams.set("time", isValidDepartureTime(input.departureTime) ? input.departureTime : DEFAULT_COMMUTE_DEPARTURE_TIME);
  url.searchParams.set("date", getNextWeekdayShanghaiDate(now));
  url.searchParams.set("output", "JSON");

  return url.toString();
}

function createWalkingCommuteUrl(input: CalculateCommuteInput, key?: string): string {
  const url = new URL("https://restapi.amap.com/v3/direction/walking");

  url.searchParams.set("key", getAmapApiKey(key));
  url.searchParams.set("origin", formatCoordinate(input.origin));
  url.searchParams.set("destination", formatCoordinate(input.destination));
  url.searchParams.set("output", "JSON");

  return url.toString();
}

function createCyclingCommuteUrl(input: CalculateCommuteInput, key?: string): string {
  const url = new URL("https://restapi.amap.com/v4/direction/bicycling");

  url.searchParams.set("key", getAmapApiKey(key));
  url.searchParams.set("origin", formatCoordinate(input.origin));
  url.searchParams.set("destination", formatCoordinate(input.destination));
  url.searchParams.set("output", "JSON");

  return url.toString();
}

function createDrivingCommuteUrl(input: CalculateCommuteInput, key?: string): string {
  const url = new URL("https://restapi.amap.com/v3/direction/driving");

  url.searchParams.set("key", getAmapApiKey(key));
  url.searchParams.set("origin", formatCoordinate(input.origin));
  url.searchParams.set("destination", formatCoordinate(input.destination));
  url.searchParams.set("extensions", "base");
  url.searchParams.set("strategy", "0");
  url.searchParams.set("output", "JSON");

  return url.toString();
}

function fetchJson<T>(url: string): Promise<T> {
  return fetchAmapJsonWithRetry<T>(url);
}

function createCommuteSummary(
  mode: LbsTravelMode,
  input: CalculateCommuteInput,
  durationMinutes: number,
  distanceMeters: number,
): string {
  const anchorText = input.anchorName ? `到「${input.anchorName}」` : "该路线";

  const modeTextByMode: Record<LbsTravelMode, string> = {
    transit: "公共交通",
    walking: "步行",
    cycling: "骑行",
    driving: "驾车",
  };

  return `${anchorText}${modeTextByMode[mode]}约 ${durationMinutes} 分钟，路线距离约 ${(distanceMeters / 1000).toFixed(1)} 公里`;
}

const nearbyQueries: Record<PoiCategory, { types: string } | { keywords: string; types?: string }> = {
  subway: { types: "150500" }, bus_stop: { types: "150700" }, convenience_store: { types: "060200" },
  supermarket: { types: "060400" }, hospital: { types: "090100" }, restaurant: { types: "050000" },
  park: { types: "110101" }, school: { types: "141200" },
  elevated_road: { keywords: "高架|快速路|立交桥", types: "180200|180300|190302|190306|190307|190308" },
  railway: { keywords: "铁路|车辆段", types: "150200|150500|190300" },
  construction: { keywords: "工地|施工围挡" },
  nightlife_market: { keywords: "夜市|烧烤|酒吧|早市", types: "050118|050400|080304|060700" },
};

function matchesNearbyCategory(category: PoiCategory, typecode: string, name: string): boolean {
  if (!typecode) return true;
  switch (category) {
    case "elevated_road":
      return /^(1802|1803|1903)/.test(typecode);
    case "railway":
      if (/^(05|06|07|1507)/.test(typecode)) return false;
      return !typecode.startsWith("1505") || /铁路|火车|高铁|动车|车辆段|编组/.test(name);
    case "construction":
      return !/^(05|06|07|17)/.test(typecode) || /工地|施工|在建|改造项目/.test(name);
    case "nightlife_market":
      return !typecode.startsWith("0607") || /夜市|早市|市集|农贸|菜市场|大排档/.test(name);
    default:
      return true;
  }
}

async function searchNearbyCategory(center: LbsCoordinate, radius: number, category: PoiCategory, key?: string): Promise<PoiCategorySummary> {
  const url = new URL("https://restapi.amap.com/v3/place/around");
  url.search = new URLSearchParams({
    key: getAmapApiKey(key), location: [center.longitude.toFixed(6), center.latitude.toFixed(6)].join(","),
    radius: String(radius), offset: "10", extensions: "base", sortrule: "distance", ...nearbyQueries[category],
  }).toString();
  const result = await fetchJson<{ status?: string; pois?: {
    id?: string; location?: string; name?: string; distance?: string; typecode?: string;
  }[] }>(url.toString());
  if (result.status !== "1" || !Array.isArray(result.pois)) throw new AmapProviderError("Nearby POI search failed.");
  const ids = new Set<string>();
  let nearestMeters: number | undefined;
  let nearestName: string | undefined;
  for (const poi of result.pois) {
    const distance = optionalNonnegative(poi.distance);
    if (distance !== undefined && distance > radius) continue;
    const name = normalizeAmapText(poi.name);
    if (!poi.id && !name) continue;
    if (!matchesNearbyCategory(category, normalizeAmapText(poi.typecode), name)) continue;
    ids.add(poi.id || [name, poi.location].join(":"));
    if (distance !== undefined && (nearestMeters === undefined || distance < nearestMeters)) {
      nearestMeters = Math.round(distance);
      nearestName = name || undefined;
    }
  }
  return { category, count: ids.size, score: Math.min(10, ids.size), nearestMeters, nearestName };
}

export const createAmapLbsProvider = (amapKeyOverride?: string): LbsProvider => ({
  name: "amap",

  async geocodeAddress(input: GeocodeAddressInput): Promise<GeocodeAddressResult> {
    const data = await fetchJson<AmapGeocodeResponse>(createGeocodeUrl(input, amapKeyOverride));

    if (data.status !== "1") {
      throw new AmapProviderError(`Amap geocode request failed: ${data.info ?? "unknown error"}.`);
    }

    const firstCandidate = data.geocodes?.[0];

    if (!firstCandidate) {
      throw new AmapProviderError("Amap geocode returned no candidates.");
    }

    const coordinate = parseAmapLocation(firstCandidate.location);

    if (!coordinate) {
      throw new AmapProviderError("Amap geocode returned an invalid coordinate.");
    }

    return {
      provider: "amap",
      isMock: false,
      addressHint: input.addressHint,
      formattedAddress: firstCandidate.formatted_address ?? input.addressHint,
      precision: inferPrecision(firstCandidate.level, input.precision),
      coordinate,
      confidence: calculateConfidence(firstCandidate),
    };
  },

  async resolveLocationCandidates(input) {
    const data = await fetchJson<AmapInputTipsResponse>(createInputTipsUrl({
      keywords: input.query, city: input.city, cityLimit: true,
    }, amapKeyOverride));
    if (data.status !== "1") throw new AmapProviderError("POI lookup unavailable");
    const items: ResolvedPoiCandidate[] = [];
    for (const tip of data.tips ?? []) {
      const coordinate = parseAmapLocation(normalizeAmapText(tip.location));
      const name = normalizeAmapText(tip.name);
      const poiId = normalizeAmapText(tip.id);
      if (!coordinate || !name || !poiId || items.some(item => item.poiId === poiId)) continue;
      const locationRef = { provider: "amap", coordinateSystem: "GCJ-02", ...coordinate, label: name, poiId } as const;
      if (isMapLocationRef(locationRef)) items.push({ poiId, name, locationRef, district: normalizeAmapText(tip.district),
        address: normalizeAmapText(tip.address), provider: "amap", isMock: false, matchConfidence: "low" });
    }
    if (!items.length) {
      const geo = await this.geocodeAddress({ addressHint: (input.districtHint ?? "") + input.query, city: input.city });
      if (["poi", "exact", "community"].includes(geo.precision)) {
        const name = geo.formattedAddress;
        const locationRef = { provider: "amap", coordinateSystem: "GCJ-02", ...geo.coordinate, label: name } as const;
        if (isMapLocationRef(locationRef)) items.push({ poiId: "geo-" + name, name, district: "", address: name,
          locationRef, provider: "amap", isMock: false, matchConfidence: "low" });
      }
    }
    return { provider: "amap", isMock: false, ...rankPoiCandidates(input, items) };
  },

  async suggestLocations(input: SuggestLocationsInput): Promise<SuggestLocationsResult> {
    const data = await fetchJson<AmapInputTipsResponse>(createInputTipsUrl(input, amapKeyOverride));

    if (data.status !== "1") {
      throw new AmapProviderError(
        `Amap input tips request failed: ${data.info ?? "unknown error"}.`,
      );
    }

    const requestedMaxResults =
      typeof input.maxResults === "number" &&
      Number.isFinite(input.maxResults)
        ? Math.trunc(input.maxResults)
        : 8;
    const maxResults = Math.min(Math.max(requestedMaxResults, 1), 10);
    const suggestions: LocationSuggestion[] = [];
    const seenIds = new Set<string>();

    for (const tip of data.tips ?? []) {
      const id = normalizeAmapText(tip.id);
      const name = normalizeAmapText(tip.name);

      if (!id || !name || seenIds.has(id)) {
        continue;
      }

      seenIds.add(id);
      suggestions.push({
        id,
        name,
        district: normalizeAmapText(tip.district),
        address: normalizeAmapText(tip.address),
      });

      if (suggestions.length >= maxResults) {
        break;
      }
    }

    return {
      provider: "amap",
      isMock: false,
      suggestions,
    };
  },

  async calculateCommute(input: CalculateCommuteInput): Promise<CalculateCommuteResult> {
    if (input.mode === "transit") {
      const data = await fetchJson<AmapTransitResponse>(createTransitCommuteUrl(input, amapKeyOverride));

      if (data.status !== "1") {
        throw new AmapProviderError(
          `Amap transit request failed: ${data.info ?? "unknown error"} (${data.infocode ?? "no infocode"}).`,
        );
      }

      const firstTransit = data.route?.transits?.[0];

      if (!firstTransit) {
        throw new AmapProviderError("Amap transit route returned no candidate plans.");
      }

      const durationSeconds = parsePositiveNumber(firstTransit.duration);
      const distanceMeters =
        parsePositiveNumber(firstTransit.distance) ?? parsePositiveNumber(data.route?.distance);

      if (!durationSeconds || !distanceMeters) {
        throw new AmapProviderError("Amap transit route returned invalid duration or distance.");
      }

      const durationMinutes = Math.ceil(durationSeconds / 60);

      const rideCount = firstTransit.segments?.filter(segment =>
        segment.bus?.buslines?.length || segment.railway?.id || segment.railway?.name
      ).length;

      return {
        provider: "amap",
        isMock: false,
        mode: "transit",
        walkingDistanceMeters: optionalNonnegative(firstTransit.walking_distance),
        transitCostYuan: optionalNonnegative(firstTransit.cost),
        transferCount: rideCount ? rideCount - 1 : undefined,
        durationMinutes,
        distanceMeters: Math.round(distanceMeters),
        summary: createCommuteSummary("transit", input, durationMinutes, distanceMeters),
      };
    }

    if (input.mode === "walking") {
      const data = await fetchJson<AmapWalkingResponse>(createWalkingCommuteUrl(input, amapKeyOverride));

      if (data.status !== "1") {
        throw new AmapProviderError(
          `Amap walking request failed: ${data.info ?? "unknown error"} (${data.infocode ?? "no infocode"}).`,
        );
      }

      const firstPath = data.route?.paths?.[0];

      if (!firstPath) {
        throw new AmapProviderError("Amap walking route returned no candidate paths.");
      }

      const durationSeconds = parsePositiveNumber(firstPath.duration);
      const distanceMeters = parsePositiveNumber(firstPath.distance);

      if (!durationSeconds || !distanceMeters) {
        throw new AmapProviderError("Amap walking route returned invalid duration or distance.");
      }

      const durationMinutes = Math.ceil(durationSeconds / 60);

      return {
        provider: "amap",
        isMock: false,
        mode: "walking",
        durationMinutes,
        distanceMeters: Math.round(distanceMeters),
        summary: createCommuteSummary("walking", input, durationMinutes, distanceMeters),
      };
    }

    if (input.mode === "cycling") {
      const data = await fetchJson<AmapCyclingResponse>(createCyclingCommuteUrl(input, amapKeyOverride));

      if (data.errcode !== 0) {
        throw new AmapProviderError(
          `Amap cycling request failed: ${data.errmsg ?? "unknown error"} (${data.errcode ?? "no errcode"}).`,
        );
      }

      const firstPath = data.data?.paths?.[0];

      if (!firstPath) {
        throw new AmapProviderError("Amap cycling route returned no candidate paths.");
      }

      const durationSeconds = parsePositiveNumber(firstPath.duration);
      const distanceMeters = parsePositiveNumber(firstPath.distance);

      if (!durationSeconds || !distanceMeters) {
        throw new AmapProviderError("Amap cycling route returned invalid duration or distance.");
      }

      const durationMinutes = Math.ceil(durationSeconds / 60);

      return {
        provider: "amap",
        isMock: false,
        mode: "cycling",
        durationMinutes,
        distanceMeters: Math.round(distanceMeters),
        summary: createCommuteSummary("cycling", input, durationMinutes, distanceMeters),
      };
    }

    if (input.mode === "driving") {
      const data = await fetchJson<AmapDrivingResponse>(createDrivingCommuteUrl(input, amapKeyOverride));

      if (data.status !== "1") {
        throw new AmapProviderError(
          `Amap driving request failed: ${data.info ?? "unknown error"} (${data.infocode ?? "no infocode"}).`,
        );
      }

      const firstPath = data.route?.paths?.[0];

      if (!firstPath) {
        throw new AmapProviderError("Amap driving route returned no candidate paths.");
      }

      const durationSeconds = parsePositiveNumber(firstPath.duration);
      const distanceMeters = parsePositiveNumber(firstPath.distance);

      if (!durationSeconds || !distanceMeters) {
        throw new AmapProviderError("Amap driving route returned invalid duration or distance.");
      }

      const durationMinutes = Math.ceil(durationSeconds / 60);

      return {
        provider: "amap",
        isMock: false,
        mode: "driving",
        durationMinutes,
        distanceMeters: Math.round(distanceMeters),
        summary: createCommuteSummary("driving", input, durationMinutes, distanceMeters),
      };
    }

    throw new AmapProviderNotImplementedError(`calculateCommute:${input.mode}`);
  },

  async searchNearbyPoi(input: SearchNearbyPoiInput): Promise<SearchNearbyPoiResult> {
    if (!validRadarCoordinate(input.center)) throw new AmapProviderError("Invalid radar center.");
    const radius = input.radiusMeters ?? 500;
    if (!Number.isFinite(radius)) throw new AmapProviderError("Invalid radar radius.");
    const radiusMeters = Math.min(3000, Math.max(100, Math.round(radius)));
    const requested = input.categories?.length ? [...new Set(input.categories)] : [...radarAmenities, ...radarNuisances];
    const scan = async () => {
      const rows: PoiCategorySummary[] = [];
      for (let start = 0; start < requested.length; start += 3) {
        rows.push(...await Promise.all(requested.slice(start, start + 3).map(category =>
          searchNearbyCategory(input.center, radiusMeters, category, amapKeyOverride))));
      }
      return rows;
    };
    const categories = amapKeyOverride ? await scan() : await cachedAmapRadar(
      { center: input.center, radiusMeters, categories: requested }, scan,
    );
    return { provider: "amap", isMock: false, radiusMeters, categories,
      lifeCircleScore: categories.reduce((sum, item) => sum + item.score, 0) / categories.length };
  },
});

export const amapLbsProvider = createAmapLbsProvider();
