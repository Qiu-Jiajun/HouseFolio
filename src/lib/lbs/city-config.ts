const cityCodes: Record<string,string> = {
  北京: "010", 上海: "021", 深圳: "0755", 广州: "020", 杭州: "0571", 成都: "028", 南京: "025", 武汉: "027",
};
export function resolveCityCode(city: unknown = "北京") {
  if (typeof city !== "string") return;
  const value = city.trim().replace(/市$/, "");
  return cityCodes[value] ?? (Object.values(cityCodes).includes(value) ? value : undefined);
}
