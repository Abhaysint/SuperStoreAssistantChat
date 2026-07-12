import { PrismaClient } from '@prisma/client';
import { generateEmbedding } from './embeddingHelper';

// ─── Types ──────────────────────────────────────────────────────

interface RagResult {
  id: string;
  title: string;
  content: string;
  sourceFile: string | null;
  chunkIndex: number;
  similarity: number;
}

interface ChunkedDocument {
  title: string;
  content: string;
  sourceFile: string;
  mimeType: string;
  chunkIndex: number;
}

// ─── Text Chunking ─────────────────────────────────────────────

/**
 * Splits text into chunks of approximately `chunkSize` characters,
 * breaking at paragraph or sentence boundaries when possible.
 */
export function chunkText(
  text: string,
  chunkSize: number = 1000,
  overlap: number = 200
): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);

    // Try to break at a paragraph boundary
    if (end < text.length) {
      const paragraphBreak = text.lastIndexOf('\n\n', end);
      if (paragraphBreak > start + chunkSize * 0.5) {
        end = paragraphBreak;
      } else {
        // Try to break at a sentence boundary
        const sentenceBreak = text.lastIndexOf('. ', end);
        if (sentenceBreak > start + chunkSize * 0.5) {
          end = sentenceBreak + 1; // include the period
        }
      }
    }

    const chunk = text.slice(start, end).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    start = end - overlap;
    if (start < 0) start = 0;
    // Avoid infinite loop on very small texts
    if (end >= text.length) break;
  }

  return chunks;
}

// ─── Upload & Embed ─────────────────────────────────────────────

/**
 * Chunks a document's text, generates embeddings for each chunk via Ollama,
 * and stores them in the DocumentData table with 768d vectors.
 */
export async function uploadAndEmbedDocument(
  prisma: PrismaClient,
  title: string,
  fullText: string,
  sourceFile: string,
  mimeType: string,
  productId?: string
): Promise<{ chunksCreated: number; documentIds: string[] }> {
  const chunks = chunkText(fullText);
  const documentIds: string[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const embedding = await generateEmbedding(chunks[i]);
    const embeddingStr = `[${embedding.join(',')}]`;

    // Use raw SQL to INSERT because Prisma can't handle Unsupported("vector(768)") directly
    const result = await prisma.$queryRaw<{ id: string }[]>`
      INSERT INTO "DocumentData" (id, title, content, "sourceFile", "mimeType", "chunkIndex", embedding, "createdAt", "updatedAt" ${productId ? `, "productId"` : ''})
      VALUES (
        gen_random_uuid(),
        ${title},
        ${chunks[i]},
        ${sourceFile},
        ${mimeType},
        ${i},
        ${embeddingStr}::vector,
        NOW(),
        NOW()
        ${productId ? `, ${productId}` : ''}
      )
      RETURNING id;
    `;

    documentIds.push(result[0].id);
  }

  return { chunksCreated: chunks.length, documentIds };
}

// ─── Semantic Search (Cosine Similarity) ────────────────────────

/**
 * Searches the DocumentData table for chunks semantically similar to the query.
 * Uses pgvector cosine distance operator (<=>).
 * Blueprint §4.4 — ragHandler.ts pattern
 */
export async function semanticSearch(
  prisma: PrismaClient,
  query: string,
  topK: number = 5,
  threshold: number = 0.6
): Promise<RagResult[]> {
  const queryEmbedding = await generateEmbedding(query);
  const embeddingStr = `[${queryEmbedding.join(',')}]`;

  const results = await prisma.$queryRaw<RagResult[]>`
    SELECT
      id,
      title,
      content,
      "sourceFile",
      "chunkIndex",
      1 - (embedding <=> ${embeddingStr}::vector) AS similarity
    FROM "DocumentData"
    WHERE (1 - (embedding <=> ${embeddingStr}::vector)) > ${threshold}
    ORDER BY embedding <=> ${embeddingStr}::vector
    LIMIT ${topK};
  `;

  return results;
}

// ─── List & Delete ──────────────────────────────────────────────

/**
 * Lists all distinct documents grouped by sourceFile.
 */
export async function listDocuments(prisma: PrismaClient) {
  const documents = await prisma.documentData.groupBy({
    by: ['sourceFile', 'title'],
    _count: { id: true },
    _min: { createdAt: true },
  });

  return documents.map((doc) => ({
    sourceFile: doc.sourceFile,
    title: doc.title,
    chunkCount: doc._count.id,
    uploadedAt: doc._min.createdAt,
  }));
}

/**
 * Deletes all chunks associated with a specific source file.
 */
export async function deleteDocumentBySource(
  prisma: PrismaClient,
  sourceFile: string
): Promise<number> {
  const result = await prisma.documentData.deleteMany({
    where: { sourceFile },
  });
  return result.count;
}

/**
 * Deletes a single document chunk by ID.
 */
export async function deleteDocumentById(
  prisma: PrismaClient,
  id: string
): Promise<boolean> {
  try {
    await prisma.documentData.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}
