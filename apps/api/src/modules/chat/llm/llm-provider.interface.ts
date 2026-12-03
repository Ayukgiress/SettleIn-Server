export interface LlmProvider {
  generate(prompt: string, maxTokens: number, temperature: number): Promise<string>;
}