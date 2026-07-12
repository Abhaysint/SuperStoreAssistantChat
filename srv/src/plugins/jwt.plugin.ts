import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';

// Note: We use passport-jwt via a custom verify middleware instead of a heavy fastify-jwt plugin to keep it simple,
// but we could register fastify-jwt here if desired. 
// For this stack, the blueprint specifies passport-jwt approach, so this plugin can just ensure the env vars are present.

const jwtPlugin: FastifyPluginAsync = async (fastify) => {
  if (!process.env.JWT_SECRET) {
    fastify.log.warn('JWT_SECRET environment variable is missing. Authentication may fail.');
  }
};

export default fp(jwtPlugin, {
  name: 'jwt-setup',
});
