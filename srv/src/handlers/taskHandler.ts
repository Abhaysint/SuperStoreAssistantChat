import { PrismaClient, TaskStatus, TaskPriority } from '@prisma/client';

export async function createTask(
  prisma: PrismaClient,
  title: string,
  description?: string,
  priority?: TaskPriority,
  assignedToId?: string,
  dueDate?: Date,
  isAIGenerated?: boolean,
  parentTaskId?: string
) {
  return prisma.taskList.create({
    data: {
      title,
      description,
      priority: priority || TaskPriority.MEDIUM,
      assignedToId,
      dueDate,
      isAIGenerated: isAIGenerated || false,
      parentTaskId,
    },
    include: {
      assignedTo: { select: { email: true, firstname: true, lastname: true } }
    }
  });
}

export async function getTasks(prisma: PrismaClient, assignedToId?: string, status?: TaskStatus) {
  const where: any = {};
  if (assignedToId) where.assignedToId = assignedToId;
  if (status) where.status = status;

  return prisma.taskList.findMany({
    where,
    include: {
      assignedTo: { select: { email: true, firstname: true, lastname: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
}

export async function getTaskById(prisma: PrismaClient, id: string) {
  return prisma.taskList.findUnique({
    where: { id },
    include: {
      assignedTo: { select: { email: true, firstname: true, lastname: true } },
      subTasks: true
    }
  });
}

export async function updateTaskStatus(prisma: PrismaClient, id: string, status: TaskStatus) {
  return prisma.taskList.update({
    where: { id },
    data: { status },
  });
}

export async function deleteTask(prisma: PrismaClient, id: string) {
  return prisma.taskList.delete({
    where: { id },
  });
}
