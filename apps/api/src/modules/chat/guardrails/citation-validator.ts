import { RetrievalResult } from '../retrieval/retriever.interface';

export interface LlmOutput {
  answer: string;
  citations: string[];
}

export function validateCitations(
  output: LlmOutput,
  retrievedChunks: RetrievalResult[],
): { valid: boolean; refusalReason?: string } {
  const retrievedKeys = new Set(retrievedChunks.map((c) => c.chunkKey));

  if (!output.citations || output.citations.length === 0) {
    return { valid: false, refusalReason: 'no_citations' };
  }

  for (const citation of output.citations) {
    if (!retrievedKeys.has(citation)) {
      return { valid: false, refusalReason: 'invalid_citation' };
    }
  }

  return { valid: true };
}