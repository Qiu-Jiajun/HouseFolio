import { redactContractClauseExcerpt } from "./ai-safe-input";

export function safeQuestion(text: string) {
  return redactContractClauseExcerpt(text).replace(/https?:\/\/\S+/gi, "").trim().slice(0, 140);
}
