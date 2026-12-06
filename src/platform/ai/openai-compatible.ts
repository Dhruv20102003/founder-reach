import OpenAI from "openai";
import type { AiEnv } from "@/platform/config/env";
import { getAiConfig } from "@/platform/config/env";
import { logger } from "@/platform/logging/logger";
import {
  LlmProviderError,
  type LlmJsonCompletionInput,
  type LlmJsonCompletionResult,
  type LlmProvider,
} from "./provider";

function isLocalOllamaUrl(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1"
    );
  } catch {
    return false;
  }
}

export class NoopLlmProvider implements LlmProvider {
  readonly id = "none";
  readonly modelName = "none";

  isConfigured(): boolean {
    return false;
  }

  async completeJson(): Promise<LlmJsonCompletionResult> {
    throw new LlmProviderError("AI provider is not configured");
  }
}

export class OpenAiCompatibleLlmProvider implements LlmProvider {
  readonly id = "openai_compatible";
  readonly modelName: string;
  private readonly client: OpenAI;

  constructor(options: {
    baseUrl: string;
    apiKey: string;
    model: string;
    timeoutMs?: number;
  }) {
    this.modelName = options.model;
    this.client = new OpenAI({
      baseURL: options.baseUrl,
      apiKey: options.apiKey || "ollama",
      timeout: options.timeoutMs ?? 20_000,
      maxRetries: 1,
    });
  }

  isConfigured(): boolean {
    return true;
  }

  async completeJson(
    input: LlmJsonCompletionInput
  ): Promise<LlmJsonCompletionResult> {
    try {
      const completion = await this.client.chat.completions.create({
        model: this.modelName,
        temperature: input.temperature ?? 0.2,
        max_tokens: input.maxTokens ?? 2048,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.userPrompt },
        ],
      });

      const content = completion.choices[0]?.message?.content?.trim() ?? "";
      if (!content) {
        throw new LlmProviderError("AI provider returned an empty response");
      }
      return {
        rawJsonText: content,
        model: this.modelName,
      };
    } catch (error) {
      if (error instanceof LlmProviderError) {
        throw error;
      }
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? Number((error as { status?: unknown }).status)
          : undefined;
      const isRateLimit = status === 429;
      const message = isRateLimit
        ? "AI provider rate limit exceeded (429)."
        : error instanceof Error
          ? error.message
          : "AI provider call failed";
      throw new LlmProviderError(message, { status, isRateLimit });
    }
  }
}

export function createLlmProvider(config: AiEnv = getAiConfig()): LlmProvider {
  if (config.AI_PROVIDER === "none") {
    return new NoopLlmProvider();
  }

  const hasKey = Boolean(config.AI_API_KEY.trim());
  const localOllama = isLocalOllamaUrl(config.AI_BASE_URL);
  if (!hasKey && !localOllama) {
    logger.warn("AI_PROVIDER enabled without AI_API_KEY; falling back to none");
    return new NoopLlmProvider();
  }

  return new OpenAiCompatibleLlmProvider({
    baseUrl: config.AI_BASE_URL,
    apiKey: config.AI_API_KEY.trim(),
    model: config.AI_MODEL,
  });
}
