export function getOpenRouterImageConfig(env = process.env) {
  return {
    apiKey: env.OPENROUTER_IMAGE_API_KEY || env.OPENROUTER_API_KEY || "",
    baseURL: env.OPENROUTER_IMAGE_BASE_URL || env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1"
  };
}
