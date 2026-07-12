export interface UserPayload {
  id: string;
  email: string;
  role: string;
  storeId?: string | null;
}

// Extend FastifyRequest to include our parsed user payload
declare module 'fastify' {
  interface FastifyRequest {
    user?: UserPayload;
  }
}
