import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

const openrouter = createOpenAICompatible({
  name: "openrouter",

  baseURL: "https://openrouter.ai/api/v1",

  apiKey: process.env.OPENROUTER_API_KEY,

  includeUsage: true,
});

export const examPilotModel = openrouter(
  "nvidia/nemotron-3.5-super-vl:free"
);

export const MODEL_CONTEXT_WINDOW = 64_000;