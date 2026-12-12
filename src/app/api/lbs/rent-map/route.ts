import { readByokFromRequest } from "@/lib/byok/byok-headers";
import { byokCopy } from "@/content/zh-cn";
import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { rentMapCopy } from "@/content/zh-cn";
import { DEFAULT_COMMUTE_DEPARTURE_TIME, isValidDepartureTime } from "@/lib/lbs/commute-schedule";
import { resolveCityCode } from "@/lib/lbs/city-config";
import { LbsProviderConfigurationError, resolveLbsProvider } from "@/lib/lbs/registry";
import { isMapLocationRef } from "@/types/map-location";

export async function POST(request: Request) {
  let override;
  try {
    override = readByokFromRequest(request, "amap");
  } catch {
    return Response.json({ message: byokCopy.invalid }, { status: 400 });
  }
  const limit = checkRateLimit(request, RATE_LIMIT_POLICIES.lbsRentMap);
  if (!limit.allowed) {
    return Response.json(
      { message: rentMapCopy.rateLimited },
      { status: 429, headers: createRateLimitHeaders(limit) },
    );
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 3000) return Response.json({ message: "请求内容过大。" }, { status: 413 });
    body = JSON.parse(raw);
  } catch { return Response.json({ message: "请求格式无效。" }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ message: "请求格式无效。" }, { status: 400 });
  const city = resolveCityCode(body.city);
  if (!city) return Response.json({ message: "invalid_city" }, { status: 400 });
  try {
    if (body.action === "locate") {
      if (typeof body.addressHint !== "string" || body.addressHint.trim().length < 2 || body.addressHint.length > 150)
        return Response.json({ message: "请填写 2–150 字的位置。" }, { status: 400 });
      const result = await resolveLbsProvider(override).provider.geocodeAddress({ addressHint: body.addressHint.trim(), city });
      if (result.isMock) return Response.json({ message: "演示位置不能用作真实地图定位。" }, { status: 503 });
      return Response.json({ location: {
        ...result.coordinate, provider: "amap", coordinateSystem: "GCJ-02",
        label: result.formattedAddress,
      }, precision: result.precision }, { headers: { "Cache-Control": "no-store" } });
    }
    if (body.action !== "commute" || !isMapLocationRef(body.origin) || !isMapLocationRef(body.destination) ||
      !["transit", "driving"].includes(body.mode) ||
      (body.departureTime !== undefined && !isValidDepartureTime(body.departureTime)))
      return Response.json({ message: "路线参数无效。" }, { status: 400 });
    const result = await resolveLbsProvider(override).provider.calculateCommute({
      origin: body.origin, destination: body.destination, mode: body.mode,
      city, destinationCity: city,
      departureTime: body.mode === "transit" ? body.departureTime ?? DEFAULT_COMMUTE_DEPARTURE_TIME : undefined,
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ message: error instanceof LbsProviderConfigurationError
      ? "地图路线服务尚未配置。" : "未能查询到路线或位置，请稍后重试或重新确认位置。" },
    { status: error instanceof LbsProviderConfigurationError ? 503 : 502 });
  }
}
