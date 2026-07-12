import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import { ComplaintSeverity, ComplaintStatus } from '@prisma/client';

export default async function complaintRoutes(fastify: FastifyInstance) {
  fastify.post('/', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { category, severity, description } = request.body as any;
      if (!category || !description) return reply.code(400).send(errorResponse('Category and description required'));

      const complaint = await fastify.prisma.complaint.create({
        data: {
          userId: request.user!.id,
          category,
          severity: severity || ComplaintSeverity.LOW,
          description,
          status: ComplaintStatus.OPEN
        }
      });
      return successResponse(complaint, 'Complaint registered');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to create complaint'));
    }
  });

  fastify.patch('/:id/escalate', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const complaint = await fastify.prisma.complaint.update({
        where: { id },
        data: { severity: ComplaintSeverity.HIGH, status: ComplaintStatus.IN_PROGRESS }
      });
      return successResponse(complaint, 'Complaint escalated');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to escalate complaint'));
    }
  });

  fastify.patch('/:id/resolve', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const { resolution } = request.body as { resolution: string };
      
      const complaint = await fastify.prisma.complaint.update({
        where: { id },
        data: { status: ComplaintStatus.RESOLVED, resolution }
      });
      return successResponse(complaint, 'Complaint resolved');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to resolve complaint'));
    }
  });
}
