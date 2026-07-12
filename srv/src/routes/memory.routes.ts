import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import { upsertMemory, searchMemory } from '../handlers/memoryHandler';
import { MemoryCategory } from '@prisma/client';

export default async function memoryRoutes(fastify: FastifyInstance) {
  fastify.post('/upsert', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { content, category, importanceScore } = request.body as any;
      if (!content || !category) {
        return reply.code(400).send(errorResponse('Content and category are required'));
      }

      const memory = await upsertMemory(fastify.prisma, request.user!.id, content, category as MemoryCategory, importanceScore);
      return successResponse(memory, 'Memory stored');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to upsert memory'));
    }
  });

  fastify.post('/search', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { query, topK, threshold } = request.body as any;
      if (!query) return reply.code(400).send(errorResponse('Query is required'));

      const results = await searchMemory(fastify.prisma, request.user!.id, query, topK, threshold);
      return successResponse(results);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to search memory'));
    }
  });
}
