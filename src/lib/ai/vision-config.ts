export function getVisionAiConfig() {
  const provider = process.env.VISION_AI_PROVIDER?.trim();
  if (provider === "mock") return { provider } as const;
  const apiKey = process.env.VISION_AI_API_KEY?.trim();
  if (provider !== "openai-compatible" || !apiKey) return null;
  try {
    const url = new URL(process.env.VISION_AI_BASE_URL?.trim() || "https://api.openai.com/v1");
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    if ((!local && url.protocol !== "https:") || url.username || url.password || url.search || url.hash) return null;
    return { provider, baseUrl: url.href.replace(/\/+$/, ""), apiKey, model: process.env.VISION_AI_MODEL?.trim() || "gpt-4o-mini" } as const;
  } catch {
    return null;
  }
}
