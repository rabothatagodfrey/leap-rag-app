import { gateway } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { google } from "@ai-sdk/google";
import { env } from "../env.js";

const lmstudio = createOpenAICompatible({
  name: "lmstudio",
  baseURL: env.LMSTUDIO_BASE_URL,
  // LM Studio supports JSON-schema structured output, which keeps small models on format
  supportsStructuredOutputs: true,
});

/** The model used for analysis. Switch with AI_PROVIDER in .env. */
export function getModel() {
  if (env.AI_PROVIDER === "gateway") return gateway(env.GATEWAY_MODEL);
  if (env.AI_PROVIDER === "google") return google(env.GOOGLE_MODEL);
  return lmstudio(env.LMSTUDIO_MODEL);
}

/**
 * Extra request settings. Qwen3.5 and similar models "think" before answering;
 * with thinking on, a small model can use its whole answer budget on the thinking
 * and return no answer. We ask LM Studio's chat template to switch it off.
 */
export function modelOptions() {
  if (env.AI_PROVIDER === "lmstudio") return { lmstudio: { chat_template_kwargs: { enable_thinking: false } } };
  // Gemini: a thinking budget of 0 switches thinking off (the generic "none" setting maps to "low")
  if (env.AI_PROVIDER === "google") return { google: { thinkingConfig: { thinkingBudget: 0 } } };
  return undefined;
}

/**
 * Hosted models (Gemini, Qwen on AI Gateway) think before answering unless told not to.
 * That thinking can use up the answer budget (the same problem we fixed for LM Studio), so turn it off.
 */
export function modelReasoning() {
  return env.AI_PROVIDER === "gateway" ? ("none" as const) : undefined;
}

export function modelLabel() {
  if (env.AI_PROVIDER === "gateway") return `gateway:${env.GATEWAY_MODEL}`;
  if (env.AI_PROVIDER === "google") return `google:${env.GOOGLE_MODEL}`;
  return `lmstudio:${env.LMSTUDIO_MODEL}`;
}
