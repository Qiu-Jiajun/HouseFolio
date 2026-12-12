import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { resolveLocationCandidates, LbsProviderConfigurationError } from "@/lib/lbs/service";
import { resolveCityCode } from "@/lib/lbs/city-config";
import { redactIntakeText } from "@/lib/intake/redact-intake-text";

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  const limit = checkRateLimit(request, RATE_LIMIT_POLICIES.lbsPoiResolve);
  if (!limit.allowed) {
    return Response.json(
      { message: "rate_limited" },
      { status: 429, headers: createRateLimitHeaders(limit) },
    );
  }

  const raw = await request.text();
  if (raw.length > 2000) return reply({ message: "request_too_large" }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return reply({message: "invalid_json"}, 400); }
  const city = resolveCityCode(body?.city);
  const clean = (value: string) => redactIntakeText(value).redactedText.replaceAll("〔已隐去〕", "").trim();
  const query = typeof body?.query === "string" ? clean(body.query) : "";
  if (!city || query.length < 2 || query.length > 80 || (body.districtHint !== undefined &&
    (typeof body.districtHint !== "string" || body.districtHint.length > 80))) return reply({message: "invalid_query"}, 400);
  try {
    return reply(await resolveLocationCandidates({query, city, districtHint: clean(body.districtHint ?? "")}));
  } catch (error) {
    return reply({message: "location_service_unavailable"}, error instanceof LbsProviderConfigurationError ? 503 : 502);
  }
}
