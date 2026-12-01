export const DEFAULT_DEEPSEEK_MODEL = "deepseek-flash";
export const DEEPSEEK_DISPLAY_NAME = "DeepSeek Flash";

export function getConfiguredDeepSeekModel(scene: "compare" | "contract" | "intake") {
  const specific = {
    compare: process.env.AI_COMPARE_MODEL,
    contract: process.env.CONTRACT_REVIEW_AI_MODEL,
    intake: process.env.LISTING_INTAKE_AI_MODEL,
  }[scene];
  return specific?.trim() || process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_DEEPSEEK_MODEL;
}
