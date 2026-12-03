# ADR 003: Keyword Retrieval Before pgvector

## Status
Accepted

## Context
The chat module needs a retrieval system for RAG (Retrieval-Augmented Generation). We want to:
- Start simple and upgrade later
- Keep the retriever behind an interface for swapability
- Use PostgreSQL built-in capabilities initially
- Support pgvector when semantic search is needed

## Decision
Implement **PostgreSQL full-text search (tsvector + GIN index)** as the initial retriever, behind a `Retriever` interface.

### Current Implementation
- `pack_chunks` table has `search_vector tsvector` column with GIN index
- `KeywordRetriever` uses `plainto_tsquery` + `ts_rank_cd` for ranking
- Language-specific chunks (en/fr) stored separately
- Top-k results returned with chunk keys for citation

### Interface
```typescript
interface Retriever {
  retrieve(query: string, language: string, packVersionId: string, limit: number): Promise<RetrievalResult[]>;
}
```

### Future Migration to pgvector
1. Add `embedding vector(1536)` column to `pack_chunks`
2. Create `PgvectorRetriever` implementing same interface
3. Use cosine similarity (`<=>`) for ranking
4. Hybrid: combine keyword + vector scores
5. Switch via config (`RETRIEVER_PROVIDER=pgvector`)

## Rationale
- **Zero dependencies**: Uses PostgreSQL built-in `tsvector`/`tsquery`
- **Good enough for MVP**: Keyword matching works well for structured government content
- **No external services**: No embedding API calls, no vector DB
- **Interface isolation**: Swapping retriever doesn't touch chat pipeline
- **Incremental**: Can add pgvector later without rewriting chat logic
- **Cost**: No embedding generation cost at publish time

## Alternatives Considered
- **pgvector from day one**: Requires embedding generation at publish; adds OpenAI dependency; overkill for keyword-heavy queries
- **External vector DB (Pinecone, Weaviate)**: Extra infrastructure; not needed for single-tenant PG
- **Elasticsearch/Meilisearch**: Extra service; PG full-text is sufficient for this corpus size

## Consequences
- Retrieval quality depends on keyword overlap (may miss synonyms)
- French/English handled by separate chunks (no cross-lingual retrieval yet)
- Chunk size: one per item per language (title+summary+steps+documents+cost+where+source+verifiedDate)
- Re-ranking not implemented (could add cross-encoder later)