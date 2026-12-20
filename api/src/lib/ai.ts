import { gateway } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { env } from "../env.js";

const lmstudio = createOpenAICompatible({
  name: "lmstudio",
  baseURL: env.LMSTUDIO_BASE_URL,
  // LM Studio supports JSON-schema structured output, which keeps small models on format
  supportsStructuredOutputs: true,
});

/** The model used for analysis. Switch with AI_PROVIDER in .env. */
export function getModel() {
  return env.AI_PROVIDER === "gateway"
    ? gateway(env.GATEWAY_MODEL)
    : lmstudio(env.LMSTUDIO_MODEL);
}

export function modelLabel() {
  return env.AI_PROVIDER === "gateway"
    ? `gateway:${env.GATEWAY_MODEL}`
    : `lmstudio:${env.LMSTUDIO_MODEL}`;
}
