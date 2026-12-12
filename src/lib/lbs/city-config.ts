import { CITY_PACKS } from "@/lib/packs/city-pack";

export type CityConfig = {
  code: string;
  name: string;
  center: [number, number];
  gridRefLatitude: number;
  districts: string[];
};

export const CITY_CONFIGS: readonly CityConfig[] = CITY_PACKS.map(({ code, name, center, districts }) => ({
  code, name, center, districts, gridRefLatitude: center[1],
}));

export const DEFAULT_CITY_CODE = CITY_CONFIGS[0].code;

export function findCityConfig(codeOrName?: string) {
  const value = codeOrName?.trim().replace(/市$/, "");
  return CITY_CONFIGS.find(city => city.code === value || city.name === value);
}

export function getCityConfig(codeOrName?: string) {
  return findCityConfig(codeOrName) ?? CITY_CONFIGS[0];
}

export function resolveCityCode(city: unknown = DEFAULT_CITY_CODE) {
  return typeof city === "string" ? findCityConfig(city)?.code : undefined;
}
