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

export interface LlmProvider {
  readonly id: string;
  readonly modelName: string;
  isConfigured(): boolean;
  completeJson(input: LlmJsonCompletionInput): Promise<LlmJsonCompletionResult>;
}
