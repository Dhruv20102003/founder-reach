export interface LlmJsonCompletionInput {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LlmJsonCompletionResult {
  rawJsonText: string;
  model: string;
}

export class LlmProviderError extends Error {
  readonly status?: number;
  readonly isRateLimit: boolean;

  constructor(
    message: string,
    options: { status?: number; isRateLimit?: boolean } = {}
  ) {
    super(message);
    this.name = "LlmProviderError";
    this.status = options.status;
    this.isRateLimit = Boolean(options.isRateLimit || options.status === 429);
  }
}

export interface LlmProvider {
  readonly id: string;
  readonly modelName: string;
  isConfigured(): boolean;
  completeJson(input: LlmJsonCompletionInput): Promise<LlmJsonCompletionResult>;
}
