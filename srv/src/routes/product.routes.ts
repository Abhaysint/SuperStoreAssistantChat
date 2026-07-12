import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import {
  fuzzySearchProducts,
  getPlanogram,
  getActivePromotions,
  getStockLevels,
} from '../handlers/productHandler';

export default async function productRoutes(fastify: FastifyInstance) {
  // ─── POST /api/v1/products/fuzzy-search ──────────────────────────
  // Used by: article_lookup_assistant tool `product_details`
  fastify.post('/fuzzy-search', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { query, storeId, top } = request.body as {
        query: string;
        storeId?: string;
        top?: number;
      };

      if (!query || query.trim().length === 0) {
        return reply.code(400).send(errorResponse('Search query is required'));
      }

      const results = await fuzzySearchProducts(fastify.prisma, query, storeId, top);
      return successResponse(results);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Product search failed'));
    }
  });

  // ─── GET /api/v1/products/planogram ──────────────────────────────
  // Used by: article_lookup_assistant tool `get_planogram`
  fastify.get('/planogram', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { productCode, storeCode } = request.query as {
        productCode: string;
        storeCode?: string;
      };

      if (!productCode) {
        return reply.code(400).send(errorResponse('productCode query parameter is required'));
      }

      const results = await getPlanogram(fastify.prisma, productCode, storeCode);
      return successResponse(results);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Planogram lookup failed'));
    }
  });

  // ─── GET /api/v1/products/promotions ─────────────────────────────
  // Used by: article_lookup_assistant tool `get_active_promotions`
  fastify.get('/promotions', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { storeCode, productCode } = request.query as {
        storeCode?: string;
        productCode?: string;
      };

      const results = await getActivePromotions(fastify.prisma, storeCode, productCode);
      return successResponse(results);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Promotion lookup failed'));
    }
  });

  // ─── GET /api/v1/products/stock-levels ───────────────────────────
  // Used by: analytics_assistant tool `get_stock_levels`
  fastify.get('/stock-levels', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { storeCode, threshold } = request.query as {
        storeCode?: string;
        threshold?: string;
      };

      const results = await getStockLevels(
        fastify.prisma,
        storeCode,
        threshold ? parseInt(threshold, 10) : 10
      );
      return successResponse(results);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Stock level lookup failed'));
    }
  });
}
