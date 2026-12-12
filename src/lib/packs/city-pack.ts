import { RAW_CITY_PACKS } from "@/data/packs/cities";
import { assertPackCompliance, isPackDate, isPackObject, isPackText } from "./compliance-guard";

export type CityPack = {
  packVersion: 1;
  code: string;
  name: string;
  center: [number, number];
  districts: string[];
  policy: {
    housingFundHint: string;
    publicRentalFullFundHint: string;
    heatingSeason: { centralHeating: boolean; monthsLabel: string; feeReference: string };
    registrationHint: string;
    pitfalls: string[];
    lastVerifiedAt: string;
    sourceNote: string;
  };
};

export function validateCityPack(input: unknown): CityPack {
  if (!isPackObject(input) || input.packVersion !== 1 || !isPackText(input.code) || !/^0\d{2,3}$/.test(input.code)
    || !isPackText(input.name) || !Array.isArray(input.center) || input.center.length !== 2
    || !input.center.every(Number.isFinite) || input.center[0] < 70 || input.center[0] > 140
    || input.center[1] < 15 || input.center[1] > 56 || !Array.isArray(input.districts)
    || !input.districts.length || !input.districts.every(isPackText)) {
    throw new Error("请核对城市编号、名称、坐标与行政区。");
  }
  const p = input.policy;
  if (!isPackObject(p) || ![p.housingFundHint, p.publicRentalFullFundHint, p.registrationHint, p.sourceNote].every(isPackText)
    || !isPackObject(p.heatingSeason) || typeof p.heatingSeason.centralHeating !== "boolean"
    || !isPackText(p.heatingSeason.monthsLabel) || !isPackText(p.heatingSeason.feeReference)
    || !Array.isArray(p.pitfalls) || p.pitfalls.length < 2 || p.pitfalls.length > 4
    || !p.pitfalls.every(isPackText) || !isPackDate(p.lastVerifiedAt)) {
    throw new Error("请核对城市政策提示、供暖信息与核对日期。");
  }
  assertPackCompliance(input, { checkLegalWording: true });
  return input as CityPack;
}

export const CITY_PACKS: readonly CityPack[] = RAW_CITY_PACKS.map(validateCityPack);

export function findCityPack(codeOrName?: string) {
  const value = codeOrName?.trim().replace(/市$/, "");
  return CITY_PACKS.find(pack => pack.code === value || pack.name === value);
}

export function getCityPack(codeOrName?: string) {
  return findCityPack(codeOrName) ?? CITY_PACKS[0];
}
