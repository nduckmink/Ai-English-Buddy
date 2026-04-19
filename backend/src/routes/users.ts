import { Hono } from 'hono';
import { db } from '../lib/db.js';

export const userRoutes = new Hono();

/**
 * GET /api/users — Lấy tất cả users, nhóm theo role
 */
userRoutes.get('/', async (c) => {
  const users = await db.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, email: true, role: true, parentId: true },
  });

  return c.json({ users });
});

/**
 * GET /api/users/:id/curricula — Lấy danh sách giáo trình được gán cho child
 */
userRoutes.get('/:id/curricula', async (c) => {
  const id = c.req.param('id');

  const assignments = await db.curriculumAssignment.findMany({
    where: { childId: id },
    include: {
      curriculum: {
        include: {
          nodes: {
            // Force IDE to refresh type definitions
            select: { id: true, nodeType: true },
          },
        },
      },
    },
  });

  const curricula = assignments.map((a: any) => ({
    id: a.curriculum.id,
    title: a.curriculum.title,
    description: a.curriculum.description,
    ageGroup: a.curriculum.ageGroup,
    scenario: a.curriculum.scenario,
    totalLessons: a.curriculum.nodes.filter((n: any) => n.nodeType === 'lesson').length,
    totalModules: a.curriculum.nodes.filter((n: any) => n.nodeType === 'module').length,
  }));

  return c.json({ curricula });
});
