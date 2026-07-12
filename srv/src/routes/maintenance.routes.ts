import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';

// Dummy endpoints for the maintenance agent
export default async function maintenanceRoutes(fastify: FastifyInstance) {
  fastify.get('/equipment', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const data = [
        { equipmentId: 'OVEN-1', status: 'OPERATIONAL', lastServiced: '2025-01-10' },
        { equipmentId: 'MIXER-2', status: 'NEEDS_REPAIR', lastServiced: '2024-11-15' },
        { equipmentId: 'FRIDGE-1', status: 'OPERATIONAL', lastServiced: '2025-05-20' }
      ];
      return successResponse(data);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to fetch equipment data'));
    }
  });

  fastify.post('/service-request', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { equipmentId, issue } = request.body as any;
      if (!equipmentId || !issue) return reply.code(400).send(errorResponse('Equipment ID and issue required'));

      // Just returning mock success
      return successResponse({ ticketId: `SRV-${Math.floor(Math.random() * 10000)}`, equipmentId, status: 'SCHEDULED' }, 'Service request created');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to create service request'));
    }
  });
}
