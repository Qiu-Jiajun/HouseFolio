import { requestModel } from "@/lib/ai/deepseek-provider";
import { byokCopy } from "@/content/zh-cn";
import { visionCopy, zhCN } from "@/content/zh-cn";
import { getVisionAiConfig } from "@/lib/ai/vision-config";
import { mockVisionExtractProvider, openAiCompatibleVisionProvider, validateVisionRequestBody, VISION_EXTRACT_LIMITS } from "@/lib/ai/vision-extract-provider";
import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, RATE_LIMIT_POLICIES.aiVision);
  const headers = createRateLimitHeaders(rate);
  const fail = (status: number, error: string, message: string) => Response.json({ error, message }, { status, headers });
  if (!rate.allowed) return fail(429, "rate_limited", zhCN.rateLimited);
  let override;
  try {
    override = await requestModel(request, "vision");
  } catch {
    return fail(400, "invalid_input", byokCopy.invalid);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return fail(415, "unsupported_media_type", visionCopy.invalid);
  }
  const limit = VISION_EXTRACT_LIMITS.maxRequestBodyBytes;
  const tooLarge = () => fail(413, "payload_too_large", visionCopy.bodyLarge);
  if (Number(request.headers.get("content-length")) > limit) return tooLarge();
  let raw: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return fail(400, "invalid_request", visionCopy.invalid);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let body = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel(); return tooLarge(); }
      body += decoder.decode(value, { stream: true });
    }
    raw = JSON.parse(body + decoder.decode());
  } catch {
    return fail(400, "invalid_request", visionCopy.invalid);
  }
  const input = validateVisionRequestBody(raw);
  if (!input) return fail(400, "invalid_request", visionCopy.invalid);
  const config = override ? { ...override, provider: "openai-compatible" as const } : getVisionAiConfig();
  if (!config) return fail(503, "missing_provider_configuration", byokCopy.offline);
  try {
    const result = config.provider === "mock" ? mockVisionExtractProvider(input) : await openAiCompatibleVisionProvider(input, config, override?.fetcher);
    return Response.json(result, { headers: { ...headers, "X-HouseFolio-AI": result.isMock ? "mock" : "vision" } });
  } catch {
    return fail(502, "provider_unavailable", visionCopy.unavailable);
  }
}
