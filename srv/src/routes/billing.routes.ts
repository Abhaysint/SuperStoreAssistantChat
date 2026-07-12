import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import { getActiveCart, addToCart, removeFromCart, checkoutCart } from '../handlers/billingHandler';

export default async function billingRoutes(fastify: FastifyInstance) {
  fastify.get('/cart', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const cart = await getActiveCart(fastify.prisma, request.user!.id);
      return successResponse(cart);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to fetch cart'));
    }
  });

  fastify.post('/cart/items', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { productCode, quantity } = request.body as any;
      if (!productCode || !quantity) return reply.code(400).send(errorResponse('Product code and quantity required'));

      await addToCart(fastify.prisma, request.user!.id, productCode, quantity);
      const cart = await getActiveCart(fastify.prisma, request.user!.id);
      return successResponse(cart, 'Item added to cart');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse(err.message || 'Failed to add item'));
    }
  });

  fastify.delete('/cart/:cartId/items/:itemId', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { cartId, itemId } = request.params as any;
      await removeFromCart(fastify.prisma, cartId, itemId);
      return successResponse(null, 'Item removed from cart');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to remove item'));
    }
  });

  fastify.post('/checkout', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { cartId, paymentMethod } = request.body as any;
      if (!cartId || !paymentMethod) return reply.code(400).send(errorResponse('Cart ID and payment method required'));

      const bill = await checkoutCart(fastify.prisma, cartId, request.user!.id, paymentMethod);
      return successResponse(bill, 'Checkout successful');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse(err.message || 'Checkout failed'));
    }
  });

  // Get User Bills
  fastify.get('/bills', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const bills = await fastify.prisma.bill.findMany({
        where: { userId: request.user!.id },
        include: { items: true },
        orderBy: { createdAt: 'desc' }
      });
      return successResponse(bills);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to fetch bills'));
    }
  });

  fastify.get('/bills/:id', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const bill = await fastify.prisma.bill.findUnique({
        where: { id },
        include: { items: true }
      });
      if (!bill) return reply.code(404).send(errorResponse('Bill not found'));
      return successResponse(bill);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to fetch bill details'));
    }
  });
}
