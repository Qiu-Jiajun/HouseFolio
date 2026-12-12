export const BYOK_PRESETS = {
  deepseek: { baseUrl: "https://api.deepseek.com", model: "deepseek-flash" },
  kimi: { baseUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  doubao: { baseUrl: "https://ark.cn-beijing.volces.com/api/v3", model: "" },
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  ollama: { baseUrl: "http://127.0.0.1:11434/v1", model: "qwen3:8b" },
  custom: { baseUrl: "", model: "" },
} as const;

export type ModelCredentials = { baseUrl: string; apiKey: string; model: string };
export type ByokCredentials = {
  textModel?: ModelCredentials & { preset?: keyof typeof BYOK_PRESETS };
  visionModel?: ModelCredentials;
  amapWebKey?: string;
};
export type ByokScope = "text" | "vision" | "amap";
