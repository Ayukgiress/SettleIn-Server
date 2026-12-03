export interface Retriever {
  retrieve(query: string, language: string, packVersionId: string, limit: number): Promise<RetrievalResult[]>;
}

export interface RetrievalResult {
  chunkKey: string;
  itemKey: string;
  language: string;
  text: string;
  sourceUrl?: string;
  score: number;
}