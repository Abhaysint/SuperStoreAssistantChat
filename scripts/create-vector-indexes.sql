-- scripts/create-vector-indexes.sql
-- HNSW indexes for sub-millisecond approximate nearest-neighbor search.
-- m=16, ef_construction=64 are safe defaults for < 1M rows.

-- RAG Document embeddings
CREATE INDEX IF NOT EXISTS idx_document_embedding_hnsw
  ON "DocumentData" USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Long-term Memory embeddings
CREATE INDEX IF NOT EXISTS idx_memory_vector_embedding_hnsw
  ON "MemoryVector" USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Trigram index for fast fuzzy product name search
CREATE INDEX IF NOT EXISTS idx_product_name_trgm
  ON "Product" USING gin (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_product_description_trgm
  ON "Product" USING gin (description gin_trgm_ops);
