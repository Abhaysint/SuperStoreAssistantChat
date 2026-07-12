import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import { getStockLevels } from '../handlers/productHandler';

export default async function analyticsRoutes(fastify: FastifyInstance) {
  // Alias for getStockLevels for the analytics agent
  fastify.get('/inventory-alerts', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { storeCode, threshold } = request.query as {
        storeCode?: string;
        threshold?: string;
      };

      // Reuse the product handler logic for stock levels
      const results = await getStockLevels(
        fastify.prisma,
        storeCode,
        threshold ? parseInt(threshold, 10) : 10
      );
      
      // Filter only low stock items
      const alerts = results.filter(r => r.isLowStock);
      return successResponse(alerts);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Inventory alert lookup failed'));
    }
  });

  fastify.get('/sales-summary', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      // Mock data for sales summary
      const data = {
        date: new Date().toISOString().split('T')[0],
        totalSales: 15420.50,
        transactions: 342,
        topSellingProduct: 'PROD-CROIS'
      };
      return successResponse(data);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Sales summary lookup failed'));
    }
  });
}
