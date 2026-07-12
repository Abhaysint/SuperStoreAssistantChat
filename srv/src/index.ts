import Fastify from 'fastify';
import prismaPlugin from './plugins/prisma.plugin';
import corsPlugin from './plugins/cors.plugin';
import jwtPlugin from './plugins/jwt.plugin';
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import productRoutes from './routes/product.routes';
import ragRoutes from './routes/rag.routes';
import taskRoutes from './routes/task.routes';
import billingRoutes from './routes/billing.routes';
import memoryRoutes from './routes/memory.routes';
import analyticsRoutes from './routes/analytics.routes';
import complaintRoutes from './routes/complaint.routes';
import sustainabilityRoutes from './routes/sustainability.routes';
import maintenanceRoutes from './routes/maintenance.routes';
import { logger } from './middleware/logger.middleware';

// Initialize Fastify
const fastify = Fastify({
  logger: false // We use Winston via custom middleware/logger instead of pino
});

// Attach winston to fastify log
fastify.log = logger as any;

const start = async () => {
  try {
    // Register Plugins
    await fastify.register(corsPlugin);
    await fastify.register(prismaPlugin);
    await fastify.register(jwtPlugin);

    // Register Routes
    await fastify.register(healthRoutes, { prefix: '/health' });
    await fastify.register(authRoutes, { prefix: '/api/v1/auth' });
    await fastify.register(productRoutes, { prefix: '/api/v1/products' });
    await fastify.register(ragRoutes, { prefix: '/api/v1/rag' });
    await fastify.register(taskRoutes, { prefix: '/api/v1/tasks' });
    await fastify.register(billingRoutes, { prefix: '/api/v1/billing' });
    await fastify.register(memoryRoutes, { prefix: '/api/v1/memory' });
    await fastify.register(analyticsRoutes, { prefix: '/api/v1/analytics' });
    await fastify.register(complaintRoutes, { prefix: '/api/v1/complaints' });
    await fastify.register(sustainabilityRoutes, { prefix: '/api/v1/sustainability' });
    await fastify.register(maintenanceRoutes, { prefix: '/api/v1/maintenance' });

    // Global Error Handler
    fastify.setErrorHandler((error, request, reply) => {
      request.log.error(error);
      reply.status(500).send({ success: false, error: 'Internal Server Error' });
    });

    // Start Server
    const port = parseInt(process.env.PORT || '3000', 10);
    const host = process.env.HOST || '0.0.0.0';

    await fastify.listen({ port, host });
    
    logger.info(`VSA Corp Store Assistant (srv) is listening on http://${host}:${port}`);

  } catch (err) {
    logger.error('Error starting server:', err);
    process.exit(1);
  }
};

start();
