import type { RequestModel } from "./deepseek-provider";
import { getConfiguredDeepSeekModel } from "./deepseek-config";
import { zhCN } from "@/content/zh-cn";
import { parseListingTextLocal } from "@/lib/intake/local-parser";
import { redactIntakeText } from "@/lib/intake/redact-intake-text";
import { listingRentalFieldValidators } from "@/types/listing";
import type { ListingIntakeDraft } from "@/types/listing-intake";
import { buildListingIntakePrompt, listingIntakeInstruction } from "./listing-intake-prompt";

function safeIntakeText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && Boolean(value.trim()) && value.length <= maxLength &&
    !/[<>\r\n]|https?:|〔已隐去〕/i.test(value) && !redactIntakeText(value).redactedPiiTypes.length;
}

export function validateIntakeFields(value: unknown): Partial<ListingIntakeDraft> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const fields: Partial<ListingIntakeDraft> = {};
  for (const [key,min,max] of [["rent",300,100000],["area",5,500]] as const) {
    const n = raw[key];
    if (typeof n === "number" && Number.isFinite(n) && n >= min && n <= max) fields[key] = key === "rent" ? Math.round(n) : n;
  }
  for (const key of ["layout","communityQuery","district"] as const) {
    const v = raw[key];
    if (safeIntakeText(v, key === "communityQuery" ? 80 : 32)) fields[key] = v.trim();
  }
  for (const [key, valid] of Object.entries(listingRentalFieldValidators)) {
    const field = raw[key];
    if (!valid(field)) continue;
    if (key === "floorInfo") {
      if (safeIntakeText(field, 40) && /楼|层/.test(field)) fields.floorInfo = field.trim();
    } else {
      Object.assign(fields, { [key]: field });
    }
  }
  if (raw.rentalType === "entire" || raw.rentalType === "shared" || raw.rentalType === "unknown") fields.rentalType = raw.rentalType;
  if (typeof raw.sourcePlatform === "string" && Object.hasOwn(zhCN.addListingForm.sourcePlatformOptions, raw.sourcePlatform)) {
    fields.sourcePlatform = raw.sourcePlatform as ListingIntakeDraft["sourcePlatform"];
  }
  return fields;
}
export async function mockListingIntakeProvider(text: string) {
  const {draft} = parseListingTextLocal(text.replace(/每月付|一个月收/g, "月租").replace(/建筑面积约\s*(\d+)\s*个平方/g, "$1平方米"));
  return validateIntakeFields(draft);
}
export async function deepSeekListingIntakeProvider(text: string, override?: RequestModel) {
  const send = override?.fetcher ?? fetch;
  const response = await send((override?.baseUrl ?? "https://api.deepseek.com") + "/chat/completions", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(15000),
    headers: {"Content-Type":"application/json", Authorization: "Bearer " + (override?.apiKey ?? process.env.DEEPSEEK_API_KEY?.trim())},
    body: JSON.stringify({
      model: override?.model ?? getConfiguredDeepSeekModel("intake"),
      messages: [{role:"system", content:listingIntakeInstruction}, {role:"user", content:buildListingIntakePrompt(text)}],
      response_format:{type:"json_object"}, ...(!override && {thinking:{type:"disabled"}}), temperature:0.1,
    }),
  });
  if (!response.ok) throw new Error("intake_provider_unavailable");
  const data = await response.json();
  return validateIntakeFields(JSON.parse(data.choices[0].message.content));
}
