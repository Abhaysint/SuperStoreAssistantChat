import { FastifyInstance } from 'fastify';
import { verifyJwt } from '../middleware/auth.middleware';
import { successResponse, errorResponse } from '../utils/common';
import { createTask, getTasks, getTaskById, updateTaskStatus, deleteTask } from '../handlers/taskHandler';
import { TaskStatus, TaskPriority } from '@prisma/client';

export default async function taskRoutes(fastify: FastifyInstance) {
  fastify.post('/', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { title, description, priority, assignedToId, dueDate, isAIGenerated, parentTaskId } = request.body as any;
      if (!title) return reply.code(400).send(errorResponse('Title is required'));

      const task = await createTask(
        fastify.prisma,
        title,
        description,
        priority as TaskPriority,
        assignedToId,
        dueDate ? new Date(dueDate) : undefined,
        isAIGenerated,
        parentTaskId
      );
      return successResponse(task, 'Task created successfully');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to create task'));
    }
  });

  fastify.get('/', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { assignedToId, status } = request.query as { assignedToId?: string, status?: string };
      const tasks = await getTasks(fastify.prisma, assignedToId, status as TaskStatus);
      return successResponse(tasks);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to list tasks'));
    }
  });

  fastify.get('/:id', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const task = await getTaskById(fastify.prisma, id);
      if (!task) return reply.code(404).send(errorResponse('Task not found'));
      return successResponse(task);
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to get task'));
    }
  });

  fastify.patch('/:id/status', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const { status } = request.body as { status: TaskStatus };
      if (!status) return reply.code(400).send(errorResponse('Status is required'));
      
      const task = await updateTaskStatus(fastify.prisma, id, status);
      return successResponse(task, 'Task status updated');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to update task status'));
    }
  });

  fastify.delete('/:id', { preHandler: [verifyJwt] }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      await deleteTask(fastify.prisma, id);
      return successResponse(null, 'Task deleted');
    } catch (err: any) {
      request.log.error(err);
      return reply.code(500).send(errorResponse('Failed to delete task'));
    }
  });
}
