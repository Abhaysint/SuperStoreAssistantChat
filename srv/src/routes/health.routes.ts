import { FastifyInstance } from 'fastify';
import { successResponse } from '../utils/common';

export default async function healthRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    return successResponse({ status: 'ok', timestamp: new Date().toISOString() });
  });
}
