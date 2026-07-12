import { FastifyRequest, FastifyReply } from 'fastify';
import { errorResponse } from '../utils/common';
import { UserPayload } from '../types';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'local-dev-secret-minimum-32-characters-long!!';

export const verifyJwt = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const authHeader = request.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send(errorResponse('Missing or invalid Authorization header', 401));
      return;
    }

    const token = authHeader.split(' ')[1];
    
    const decoded = jwt.verify(token, JWT_SECRET) as UserPayload;
    
    // Attach decoded user payload to request
    request.user = decoded;
    
  } catch (error) {
    request.log.error(`JWT Verification failed: ${error}`);
    reply.code(401).send(errorResponse('Invalid or expired token', 401));
  }
};
