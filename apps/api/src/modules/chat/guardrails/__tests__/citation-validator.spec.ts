import { validateCitations, LlmOutput } from '../citation-validator';
import { RetrievalResult } from '../../retrieval/retriever.interface';

describe('Citation Validator', () => {
  const retrievedChunks: RetrievalResult[] = [
    { chunkKey: 'apply_sin:en', itemKey: 'apply_sin', language: 'en', text: '...', score: 1 },
    { chunkKey: 'health_card:en', itemKey: 'health_card', language: 'en', text: '...', score: 0.8 },
  ];

  describe('validateCitations', () => {
    it('should accept valid citations', () => {
      const output: LlmOutput = {
        answer: 'To apply for SIN, visit Service Canada.',
        citations: ['apply_sin:en'],
      };

      const result = validateCitations(output, retrievedChunks);
      expect(result.valid).toBe(true);
    });

    it('should accept multiple valid citations', () => {
      const output: LlmOutput = {
        answer: 'SIN and health card are different.',
        citations: ['apply_sin:en', 'health_card:en'],
      };

      const result = validateCitations(output, retrievedChunks);
      expect(result.valid).toBe(true);
    });

    it('should reject empty citations', () => {
      const output: LlmOutput = {
        answer: 'I do not know.',
        citations: [],
      };

      const result = validateCitations(output, retrievedChunks);
      expect(result.valid).toBe(false);
      expect(result.refusalReason).toBe('no_citations');
    });

    it('should reject missing citations property', () => {
      const output = {
        answer: 'I do not know.',
      } as LlmOutput;

      const result = validateCitations(output, retrievedChunks);
      expect(result.valid).toBe(false);
      expect(result.refusalReason).toBe('no_citations');
    });

    it('should reject citation not in retrieved set', () => {
      const output: LlmOutput = {
        answer: 'Some answer.',
        citations: ['apply_sin:en', 'nonexistent:en'],
      };

      const result = validateCitations(output, retrievedChunks);
      expect(result.valid).toBe(false);
      expect(result.refusalReason).toBe('invalid_citation');
    });

    it('should reject all invalid citations', () => {
      const output: LlmOutput = {
        answer: 'Some answer.',
        citations: ['fake:en', 'also_fake:fr'],
      };

      const result = validateCitations(output, retrievedChunks);
      expect(result.valid).toBe(false);
      expect(result.refusalReason).toBe('invalid_citation');
    });
  });
});