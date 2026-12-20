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

/**
 * Extra request settings. Qwen3.5 and similar models "think" before answering;
 * with thinking on, a small model can use its whole answer budget on the thinking
 * and return no answer. We ask LM Studio's chat template to switch it off.
 */
export function modelOptions() {
  return env.AI_PROVIDER === "lmstudio"
    ? { lmstudio: { chat_template_kwargs: { enable_thinking: false } } }
    : undefined;
}

/**
 * On AI Gateway, Qwen 3.7 thinks before answering unless told not to. That thinking
 * can use up the answer budget (the same problem we fixed for LM Studio), so turn it off.
 */
export function modelReasoning() {
  return env.AI_PROVIDER === "gateway" ? ("none" as const) : undefined;
}

export function modelLabel() {
  return env.AI_PROVIDER === "gateway"
    ? `gateway:${env.GATEWAY_MODEL}`
    : `lmstudio:${env.LMSTUDIO_MODEL}`;
}
