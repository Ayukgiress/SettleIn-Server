import { Injectable } from '@nestjs/common';
import { LlmProvider } from './llm-provider.interface';

@Injectable()
export class MockLlmProvider implements LlmProvider {
  async generate(prompt: string, maxTokens: number, temperature: number): Promise<string> {
    if (prompt.includes('SIN')) {
      return JSON.stringify({
        answer:
          'To apply for a Social Insurance Number (SIN), you need to visit a Service Canada office with your original documents (passport, work/study permit). You can also apply online if eligible.',
        citations: ['apply_sin:en', 'documents_sin:en'],
      });
    }

    if (prompt.includes('health') || prompt.includes('healthcare')) {
      return JSON.stringify({
        answer:
          'In Newfoundland and Labrador, you need to apply for the MCP (Medical Care Plan) health card. You must be a resident and provide proof of residency and identity.',
        citations: ['health_card:en'],
      });
    }

    return JSON.stringify({
      answer:
        'I do not have verified information on that. Please check the official site.',
      citations: [],
    });
  }
}