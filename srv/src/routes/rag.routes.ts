import { FastifyInstance } from 'fastify';
import multipart from '@fastify/multipart';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import {
  uploadAndEmbedDocument,
  semanticSearch,
  listDocuments,
  deleteDocumentBySource,
  deleteDocumentById,
} from '../handlers/ragHandler';

export default async function ragRoutes(fastify: FastifyInstance) {
  // Register multipart support for file uploads
  await fastify.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024, // 50 MB max
    },
  });

  // ─── POST /api/v1/rag/upload ──────────────────────────────────
  // Accepts a file (text/pdf), extracts text, chunks, embeds via Ollama,
  // and stores in DocumentData with 768d pgvector embeddings.
  fastify.post('/upload', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const data = await request.file();

      if (!data) {
        return reply.code(400).send(errorResponse('No file uploaded'));
      }

      const buffer = await data.toBuffer();
      const text = buffer.toString('utf-8'); // For now, assume text-based files
      const filename = data.filename;
      const mimeType = data.mimetype;

      if (!text || text.trim().length === 0) {
        return reply.code(400).send(errorResponse('Uploaded file is empty or unreadable'));
      }

      const result = await uploadAndEmbedDocument(
        fastify.prisma,
        filename,
        text,
        filename,
        mimeType
      );

      return successResponse(result, `Document "${filename}" uploaded and embedded`);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Document upload failed: ' + err.message));
    }
  });

  // ─── POST /api/v1/rag/search ──────────────────────────────────
  // Semantic search over embedded document chunks using cosine similarity.
  fastify.post('/search', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { query, topK, threshold } = request.body as {
        query: string;
        topK?: number;
        threshold?: number;
      };

      if (!query || query.trim().length === 0) {
        return reply.code(400).send(errorResponse('Search query is required'));
      }

      const results = await semanticSearch(
        fastify.prisma,
        query,
        topK || 5,
        threshold || 0.6
      );

      return successResponse(results);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('RAG search failed: ' + err.message));
    }
  });

  // ─── GET /api/v1/rag/documents ────────────────────────────────
  // Lists all uploaded documents grouped by source file.
  fastify.get('/documents', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const documents = await listDocuments(fastify.prisma);
      return successResponse(documents);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to list documents'));
    }
  });

  // ─── DELETE /api/v1/rag/documents/:id ─────────────────────────
  // Deletes a single document chunk by ID.
  fastify.delete('/documents/:id', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const deleted = await deleteDocumentById(fastify.prisma, id);

      if (!deleted) {
        return reply.code(404).send(errorResponse('Document chunk not found'));
      }

      return successResponse({ deleted: true }, 'Document chunk deleted');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to delete document'));
    }
  });

  // ─── DELETE /api/v1/rag/documents/source/:sourceFile ──────────
  // Deletes all chunks associated with a source file name.
  fastify.delete('/documents/source/:sourceFile', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { sourceFile } = request.params as { sourceFile: string };
      const count = await deleteDocumentBySource(fastify.prisma, sourceFile);

      return successResponse({ deletedChunks: count }, `Deleted ${count} chunks from "${sourceFile}"`);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to delete document'));
    }
  });
}
