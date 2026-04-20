import { Hono } from 'hono';
import { db } from '../lib/db.js';
import { embedCurriculumNodes } from '../services/curriculum-rag.js';

export const curriculaRoutes = new Hono();

/**
 * GET /api/curricula — List curricula (optionally filter by teacherId)
 */
curriculaRoutes.get('/', async (c) => {
  const teacherId = c.req.query('teacherId');

  const curricula = await db.curriculum.findMany({
    where: teacherId ? { teacherId } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      nodes: { select: { id: true, nodeType: true } },
    },
  });

  return c.json({
    curricula: curricula.map((cur: any) => ({
      id: cur.id,
      title: cur.title,
      description: cur.description,
      ageGroup: cur.ageGroup,
      scenario: cur.scenario,
      createdAt: cur.createdAt,
      totalNodes: cur.nodes.length,
      totalLessons: cur.nodes.filter((n: any) => n.nodeType === 'lesson').length,
      totalModules: cur.nodes.filter((n: any) => n.nodeType === 'module').length,
    })),
  });
});

/**
 * GET /api/curricula/:id — Full curriculum with nodes tree
 */
curriculaRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');

  const curriculum = await db.curriculum.findUnique({
    where: { id },
    include: {
      nodes: { orderBy: { sortOrder: 'asc' } },
    },
  });

  if (!curriculum) return c.json({ error: 'Not found' }, 404);

  return c.json({ curriculum });
});

/**
 * POST /api/curricula — Create or Update a curriculum with all its nodes
 * Body: { id?, teacherId, title, description?, ageGroup?, scenario?, aiRules?, nodes: [...] }
 */
curriculaRoutes.post('/', async (c) => {
  const body = await c.req.json();
  const { id, teacherId, title, description, ageGroup, scenario, aiRules, nodes } = body;

  if (!teacherId || !title) {
    return c.json({ error: 'Missing teacherId or title' }, 400);
  }

  // Use transaction: upsert curriculum + replace all nodes
  const result = await db.$transaction(async (tx: any) => {
    // 1. Upsert curriculum
    let curriculum;
    if (id) {
      // Check if it exists first
      const existing = await tx.curriculum.findUnique({ where: { id } });
      if (existing) {
        curriculum = await tx.curriculum.update({
          where: { id },
          data: { title, description, ageGroup, scenario, aiRules },
        });
      } else {
        // ID not found (stale), create new
        curriculum = await tx.curriculum.create({
          data: { teacherId, title, description, ageGroup, scenario, aiRules },
        });
      }
    } else {
      curriculum = await tx.curriculum.create({
        data: { teacherId, title, description, ageGroup, scenario, aiRules },
      });
    }

    // 2. Replace all nodes: delete old → insert new
    // (Simple approach for MVP: full replace on save)
    await tx.node.deleteMany({ where: { curriculumId: curriculum.id } });

    if (nodes && nodes.length > 0) {
      // Build ID mapping: frontend temp IDs → real UUIDs
      const idMap = new Map<string, string>();

      // First pass: create all nodes with no parentId, collect ID mappings
      for (const node of nodes) {
        const created = await tx.node.create({
          data: {
            curriculumId: curriculum.id,
            parentId: null, // set in second pass
            title: node.title,
            description: node.description || null,
            teachingGuide: node.teachingGuide || null,
            goal: node.goal || null,
            goalRubric: node.goalRubric || null,
            maxAttempts: node.maxAttempts ?? 5,
            remedialNodeId: node.remedialNodeId || null,
            scenario: node.scenario || null,
            nodeType: node.nodeType,
            sortOrder: node.sortOrder ?? 0,
          },
        });
        idMap.set(node.id, created.id);
      }

      // Second pass: update parentId using the ID mapping
      for (const node of nodes) {
        if (node.parentId) {
          const realId = idMap.get(node.id);
          const realParentId = idMap.get(node.parentId);
          if (realId && realParentId) {
            await tx.node.update({
              where: { id: realId },
              data: { parentId: realParentId },
            });
          }
        }
      }
    }

    // Return with nodes
    const saved = await tx.curriculum.findUnique({
      where: { id: curriculum.id },
      include: { nodes: { orderBy: { sortOrder: 'asc' } } },
    });

    return saved;
  });

  // Background: generate embeddings (non-blocking)
  if (result?.id) {
    embedCurriculumNodes(result.id).catch(err =>
      console.error('Background embedding failed:', err)
    );
  }

  return c.json({ curriculum: result, status: 'saved' });
});
