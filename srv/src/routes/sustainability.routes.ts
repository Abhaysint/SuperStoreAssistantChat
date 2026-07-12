import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';

// Dummy endpoints for the sustainability agent
export default async function sustainabilityRoutes(fastify: FastifyInstance) {
  fastify.get('/energy', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      // Mock data representing energy consumption
      const data = {
        storeId: request.user!.storeId,
        currentUsageKwh: 450.5,
        targetUsageKwh: 400.0,
        status: 'WARNING',
        recommendations: [
          'Dim lights in bakery section by 20%',
          'Check oven insulation'
        ]
      };
      return successResponse(data);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to fetch energy data'));
    }
  });

  fastify.get('/waste', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      // Mock data representing food waste
      const data = {
        storeId: request.user!.storeId,
        dailyWasteKg: 12.5,
        topWastedItems: ['PROD-CROIS', 'PROD-BAGUETTE'],
        trend: '-5% vs last week'
      };
      return successResponse(data);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to fetch waste data'));
    }
  });
}
