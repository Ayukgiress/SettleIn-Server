import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmProvider } from './llm-provider.interface';
import OpenAI from 'openai';

@Injectable()
export class OpenAiLlmProvider implements LlmProvider {
  private client: OpenAI | null = null;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('LLM_API_KEY');
    if (apiKey) {
      this.client = new OpenAI({ apiKey });
    }
  }

  async generate(prompt: string, maxTokens: number, temperature: number): Promise<string> {
    if (!this.client) {
      throw new Error('OpenAI client not configured');
    }

    const model = this.configService.get<string>('LLM_MODEL') || 'gpt-4';

    const response = await this.client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens,
      temperature,
      response_format: { type: 'json_object' },
    });

    return response.choices[0]?.message?.content || '{}';
  }
}