import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { successResponse, errorResponse } from '../utils/common';

const JWT_SECRET = process.env.JWT_SECRET || 'local-dev-secret-minimum-32-characters-long!!';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '24h';

export default async function authRoutes(fastify: FastifyInstance) {
  // Simple login route — for this $0 stack, we do minimal password comparison
  // The seed data will create users where passwordHash is the hashed email.
  fastify.post('/login', async (request, reply) => {
    const { email, password } = request.body as any;

    if (!email || !password) {
      return reply.code(400).send(errorResponse('Email and password are required'));
    }

    const user = await fastify.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true, storeId: true, passwordHash: true }
    });

    if (!user) {
      return reply.code(401).send(errorResponse('Invalid credentials'));
    }

    // Use bcrypt to verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);

    if (!isValid) {
      return reply.code(401).send(errorResponse('Invalid credentials'));
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      storeId: user.storeId,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY as any });

    return successResponse({ token, user: payload }, 'Login successful');
  });

  fastify.post('/refresh', async (request, reply) => {
    // Implement refresh token logic if needed
    return successResponse({}, 'Token refreshed');
  });
}
