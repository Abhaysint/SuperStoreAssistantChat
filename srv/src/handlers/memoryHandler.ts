import { PrismaClient, MemoryCategory } from '@prisma/client';
import { generateEmbedding } from './embeddingHelper';

interface MemoryResult {
  id: string;
  content: string;
  category: string;
  importanceScore: number;
  strength: number;
  similarity: number;
}

export async function upsertMemory(
  prisma: PrismaClient,
  userId: string,
  content: string,
  category: MemoryCategory,
  importanceScore: number = 0.5
) {
  // We need to run it in a transaction because the embedding insertion requires raw SQL.
  const embedding = await generateEmbedding(content);
  const embeddingStr = `[${embedding.join(',')}]`;

  // First, create the memory record
  const memory = await prisma.memory.create({
    data: {
      userId,
      content,
      category,
      importanceScore
    }
  });

  // Then insert the vector using raw SQL
  await prisma.$executeRaw`
    INSERT INTO "MemoryVector" (id, "memoryId", embedding, "createdAt")
    VALUES (gen_random_uuid(), ${memory.id}, ${embeddingStr}::vector, NOW());
  `;

  return memory;
}

export async function searchMemory(
  prisma: PrismaClient,
  userId: string,
  query: string,
  topK: number = 5,
  threshold: number = 0.5
): Promise<MemoryResult[]> {
  const queryEmbedding = await generateEmbedding(query);
  const embeddingStr = `[${queryEmbedding.join(',')}]`;

  // Apply decay to strength before returning? Or just read current strength.
  // The decay could be a background job, but for now we just return the cosine similarity.
  
  const memories = await prisma.$queryRaw<MemoryResult[]>`
    SELECT
      m.id,
      m.content,
      m.category,
      m."importanceScore",
      m.strength,
      1 - (mv.embedding <=> ${embeddingStr}::vector) AS similarity
    FROM "Memory" m
    JOIN "MemoryVector" mv ON mv."memoryId" = m.id
    WHERE m."userId" = ${userId}
      AND m."isArchived" = false
      AND (1 - (mv.embedding <=> ${embeddingStr}::vector)) > ${threshold}
    ORDER BY mv.embedding <=> ${embeddingStr}::vector
    LIMIT ${topK};
  `;

  return memories;
}
