import { readByokFromRequest } from "@/lib/byok/byok-headers";
import { byokCopy } from "@/content/zh-cn";
import { zhCN } from "@/content/zh-cn";
import { radarAmenities, radarNuisances, validRadarCoordinate, type PoiRadarResponse } from "@/lib/lbs/provider";
import { LbsProviderConfigurationError, resolveLbsProvider } from "@/lib/lbs/registry";
import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";

const maxBytes = 2048;
export async function POST(request: Request) {
  let override;
  try {
    override = readByokFromRequest(request, "amap");
  } catch {
    return Response.json({ message: byokCopy.invalid }, { status: 400 });
  }
  const quota = checkRateLimit(request, RATE_LIMIT_POLICIES.lbsPoiRadar);
  const headers = createRateLimitHeaders(quota);
  const error = (status: number, code: string) => Response.json({ error: code }, { status, headers });
  if (!quota.allowed) return Response.json({ error: "rate_limited", message: zhCN.rateLimited }, { status: 429, headers });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return error(415, "expected_json");
  if (Number(request.headers.get("content-length")) > maxBytes) return error(413, "body_too_large");
  const reader = request.body?.getReader();
  if (!reader) return error(400, "invalid_body");
  let body;
  try {
    const bytes = new Uint8Array(maxBytes);
    let offset = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > maxBytes) {
        await reader.cancel();
        return error(413, "body_too_large");
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch { return error(400, "invalid_body"); }
  if (!body || typeof body !== "object" || Object.keys(body).some(k => k !== "center" && k !== "radiusMeters")
    || !validRadarCoordinate(body.center) || Object.keys(body.center).length !== 2
    || (body.radiusMeters !== undefined && body.radiusMeters !== 500 && body.radiusMeters !== 1000)) return error(400, "invalid_body");
  try {
    const { provider } = resolveLbsProvider(override);
    const result = await provider.searchNearbyPoi({ center: body.center, radiusMeters: body.radiusMeters ?? 500,
      categories: [...radarAmenities, ...radarNuisances] });
    const rows = result.categories.map(({ category, count, nearestMeters, nearestName }) => ({ category, count, nearestMeters, nearestName }));
    const nuisances = new Set<string>(radarNuisances);
    const response: PoiRadarResponse = { provider: result.provider, isMock: result.isMock, radiusMeters: result.radiusMeters,
      amenities: rows.filter(row => !nuisances.has(row.category)), nuisances: rows.filter(row => nuisances.has(row.category)) };
    return Response.json(response, { headers });
  } catch (cause) {
    return cause instanceof LbsProviderConfigurationError ? error(503, "not_configured") : error(502, "provider_failed");
  }
}
