import { requestModel } from "@/lib/ai/deepseek-provider";
import { byokCopy } from "@/content/zh-cn";
import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { zhCN } from "@/content/zh-cn";
import { mockListingIntakeProvider, deepSeekListingIntakeProvider } from "@/lib/ai/listing-intake-provider";
import { redactIntakeText } from "@/lib/intake/redact-intake-text";

const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  const limit = checkRateLimit(request, RATE_LIMIT_POLICIES.aiIntake);
  if (!limit.allowed) {
    return Response.json(
      { error: "rate_limited", message: zhCN.rateLimited },
      { status: 429, headers: createRateLimitHeaders(limit) },
    );
  }

  let override;
  try {
    override = await requestModel(request, "text");
  } catch {
    return reply({error:"invalid_input", message:byokCopy.invalid}, 400);
  }
  const raw = await request.text();
  if (raw.length > 6000) return reply({error:"request_too_large"}, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return reply({error:"invalid_json"}, 400); }
  if (!body || Object.keys(body).length !== 1 || typeof body.redactedText !== "string" ||
      body.redactedText.trim().length < 4 || body.redactedText.length > 3000) return reply({error:"invalid_input"}, 400);
  const text = redactIntakeText(body.redactedText).redactedText;
  const provider = override ? "custom" : process.env.LISTING_INTAKE_AI_PROVIDER?.trim();
  if (!override && provider !== "mock" && !(provider === "deepseek" && process.env.DEEPSEEK_API_KEY?.trim()))
    return reply({error:"missing_provider_configuration", message:byokCopy.offline}, 503);
  try {
    const fields = provider === "mock" ? await mockListingIntakeProvider(text) : await deepSeekListingIntakeProvider(text, override);
    return reply({provider, isMock: provider === "mock", fields});
  } catch {
    return reply({error:"provider_unavailable"}, 502);
  }
}
