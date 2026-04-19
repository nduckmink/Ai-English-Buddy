import { Hono } from 'hono';
import { db } from '../lib/db.js';
import type { MindMapNode, ProgressStatus, CurriculumMindMap } from '../types/index.js';

export const progressRoutes = new Hono();

/**
 * GET /api/progress/:childId — Mind map + progress cho parent dashboard
 */
progressRoutes.get('/:childId', async (c) => {
  const childId = c.req.param('childId');
  const curriculumId = c.req.query('curriculumId');

  // Lấy curriculum (theo param hoặc assignment mới nhất)
  let curriculum;
  if (curriculumId) {
    curriculum = await db.curriculum.findUnique({
      where: { id: curriculumId },
      include: { nodes: { orderBy: { sortOrder: 'asc' } } },
    });
  } else {
    const assignment = await db.curriculumAssignment.findFirst({
      where: { childId },
      orderBy: { assignedAt: 'desc' },
      include: {
        curriculum: {
          include: { nodes: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    curriculum = assignment?.curriculum;
  }

  if (!curriculum) {
    return c.json({ error: 'No curriculum found' }, 404);
  }

  // Lấy tất cả progress của child trong curriculum này
  const progressList = await db.nodeProgress.findMany({
    where: { childId, node: { curriculumId: curriculum.id } },
  });
  const progressMap = new Map(progressList.map(p => [p.nodeId, p]));

  // Build tree structure
  const nodeMap = new Map(curriculum.nodes.map(n => [n.id, n]));
  
  function buildTree(parentId: string | null): MindMapNode[] {
    return curriculum!.nodes
      .filter((n: any) => n.parentId === parentId)
      .sort((a: any, b: any) => a.sortOrder - b.sortOrder)
      .map((n: any) => {
        const progress = progressMap.get(n.id);
        const children = buildTree(n.id);
        
        // Determine status
        let status: ProgressStatus = progress?.status as ProgressStatus || 'locked';
        
        // Module/topic status is derived from children
        if (n.nodeType !== 'lesson' && children.length > 0) {
          const allMastered = children.every(c => c.status === 'mastered');
          const anyInProgress = children.some(c => c.status === 'in_progress' || c.status === 'mastered');
          if (allMastered) status = 'mastered';
          else if (anyInProgress) status = 'in_progress';
          else status = 'available';
        }

        // If no progress record yet, first lesson nodes should be "available"
        if (!progress && n.nodeType === 'lesson') {
          // Check if sibling order 0 or if previous siblings are mastered
          const siblings = curriculum!.nodes
            .filter((s: any) => s.parentId === n.parentId && s.nodeType === 'lesson')
            .sort((a: any, b: any) => a.sortOrder - b.sortOrder);
          const idx = siblings.findIndex((s: any) => s.id === n.id);
          if (idx === 0) {
            status = 'available';
          } else {
            const prevSibling = siblings[idx - 1];
            const prevProgress = progressMap.get(prevSibling.id);
            if (prevProgress?.status === 'mastered') {
              status = 'available';
            }
          }
        }

        return {
          id: n.id,
          title: n.title,
          description: n.description,
          teachingGuide: n.teachingGuide,
          nodeType: n.nodeType as any,
          sortOrder: n.sortOrder,
          parentId: n.parentId,
          status,
          attempts: progress?.attempts || 0,
          aiNotes: progress?.aiNotes || null,
          masteredAt: progress?.masteredAt?.toISOString() || null,
          children,
        };
      });
  }

  const tree = buildTree(null);

  // Stats
  const lessons = curriculum.nodes.filter((n: any) => n.nodeType === 'lesson');
  const masteredLessons = lessons.filter((n: any) => progressMap.get(n.id)?.status === 'mastered');
  const inProgressLessons = lessons.filter((n: any) => progressMap.get(n.id)?.status === 'in_progress');

  const mindMap: CurriculumMindMap = {
    id: curriculum.id,
    title: curriculum.title,
    description: curriculum.description,
    ageGroup: curriculum.ageGroup,
    scenario: curriculum.scenario,
    tree,
    stats: {
      totalLessons: lessons.length,
      masteredLessons: masteredLessons.length,
      inProgressLessons: inProgressLessons.length,
    },
  };

  // Recent sessions
  const recentSessions = await db.learningSession.findMany({
    where: { childId, curriculumId: curriculum.id },
    orderBy: { lastActive: 'desc' },
    take: 5,
  });

  return c.json({
    curriculum: mindMap,
    recentSessions: recentSessions.map((s: any) => ({
      id: s.id,
      startedAt: s.startedAt.toISOString(),
      lastActive: s.lastActive.toISOString(),
      currentNodeId: s.currentNodeId,
    })),
  });
});

/**
 * POST /api/progress/assign — Phụ huynh gán giáo trình cho con
 */
progressRoutes.post('/assign', async (c) => {
  const { childId, curriculumId } = await c.req.json();

  const assignment = await db.curriculumAssignment.upsert({
    where: { childId_curriculumId: { childId, curriculumId } },
    create: { childId, curriculumId },
    update: {},
  });

  return c.json({ assignment }, 201);
});

/**
 * POST /api/progress/mark-mastered — AI gọi khi bé master một node
 */
progressRoutes.post('/mark-mastered', async (c) => {
  const { nodeId, userId, notes } = await c.req.json();

  console.log(`\n⭐ [AGENT/mark_node_mastered] nodeId=${nodeId}`);
  console.log(`   notes: "${notes?.slice(0, 100) || ''}"`);

  if (!nodeId || !userId) {
    return c.json({ error: 'Missing nodeId or userId' }, 400);
  }

  // Update progress
  const progress = await db.nodeProgress.upsert({
    where: { childId_nodeId: { childId: userId, nodeId } },
    create: {
      childId: userId,
      nodeId,
      status: 'mastered',
      aiNotes: notes || null,
      masteredAt: new Date(),
    },
    update: {
      status: 'mastered',
      aiNotes: notes || null,
      masteredAt: new Date(),
    },
  });

  // Find next available lesson in the same module
  const currentNode = await db.node.findUnique({ where: { id: nodeId } });
  if (!currentNode) return c.json({ status: 'mastered', progress });

  const siblings = await db.node.findMany({
    where: {
      parentId: currentNode.parentId,
      curriculumId: currentNode.curriculumId,
      nodeType: 'lesson',
      sortOrder: { gt: currentNode.sortOrder },
    },
    orderBy: { sortOrder: 'asc' },
    take: 1,
  });

  const nextNode = siblings[0];
  if (nextNode) {
    await db.nodeProgress.upsert({
      where: { childId_nodeId: { childId: userId, nodeId: nextNode.id } },
      create: { childId: userId, nodeId: nextNode.id, status: 'available' },
      update: { status: 'available' },
    });

    console.log(`⭐ RESULT: advanced → next: "${nextNode.title}" (${nextNode.id})`);

    return c.json({
      status: 'advanced',
      nextNodeId: nextNode.id,
      nextNodeTitle: nextNode.title,
    });
  }

  // Check if all lessons in this module are mastered → module complete
  const allSiblings = await db.node.findMany({
    where: { parentId: currentNode.parentId, nodeType: 'lesson' },
  });
  const allProgress = await db.nodeProgress.findMany({
    where: {
      childId: userId,
      nodeId: { in: allSiblings.map(s => s.id) },
      status: 'mastered',
    },
  });

  if (allProgress.length >= allSiblings.length) {
    return c.json({ status: 'module_complete', moduleName: currentNode.parentId });
  }

  return c.json({ status: 'mastered' });
});

/**
 * POST /api/progress/update-notes — AI cập nhật ghi chú tiến trình
 */
progressRoutes.post('/update-notes', async (c) => {
  const { nodeId, userId, notes } = await c.req.json();

  console.log(`\n📝 [AGENT/update_ai_notes] nodeId=${nodeId}`);
  console.log(`   notes: "${notes?.slice(0, 100) || ''}"`);

  if (!nodeId || !userId || !notes) {
    return c.json({ error: 'Missing fields' }, 400);
  }

  await db.nodeProgress.upsert({
    where: { childId_nodeId: { childId: userId, nodeId } },
    create: { childId: userId, nodeId, status: 'in_progress', aiNotes: notes },
    update: { aiNotes: notes },
  });

  console.log(`📝 SAVED ✅`);
  return c.json({ status: 'ok' });
});

/**
 * POST /api/progress/save-memory — AI lưu tóm tắt buổi học để nhớ lần sau
 */
progressRoutes.post('/save-memory', async (c) => {
  const { curriculumId, userId, summary, mood } = await c.req.json();

  if (!curriculumId || !userId || !summary) {
    return c.json({ error: 'Missing fields' }, 400);
  }

  const memoryText = mood ? `[Mood: ${mood}] ${summary}` : summary;

  await db.learningSession.upsert({
    where: { id: `${userId}-${curriculumId}` },
    create: {
      id: `${userId}-${curriculumId}`,
      childId: userId,
      curriculumId,
      currentNodeId: '',
      sessionMemory: memoryText,
    },
    update: {
      sessionMemory: memoryText,
      lastActive: new Date(),
    },
  });

  return c.json({ status: 'ok' });
});

/**
 * POST /api/progress/report-struggle — AI báo cáo bé gặp khó khăn
 */
progressRoutes.post('/report-struggle', async (c) => {
  const { nodeId, userId, topic, details, severity } = await c.req.json();

  console.log(`\n⚠️ [AGENT/report_struggle] nodeId=${nodeId}`);
  console.log(`   topic: "${topic}"`);
  console.log(`   severity: ${severity}`);
  console.log(`   details: "${details?.slice(0, 100) || ''}"`);

  if (!nodeId || !userId || !topic) {
    return c.json({ error: 'Missing fields' }, 400);
  }

  const existing = await db.nodeProgress.findUnique({
    where: { childId_nodeId: { childId: userId, nodeId } },
  });

  const struggleNote = `⚠️ [${severity?.toUpperCase() || 'MODERATE'}] ${topic}: ${details || 'Không có chi tiết'}`;
  const updatedNotes = existing?.aiNotes
    ? `${existing.aiNotes}\n${struggleNote}`
    : struggleNote;

  await db.nodeProgress.upsert({
    where: { childId_nodeId: { childId: userId, nodeId } },
    create: { childId: userId, nodeId, status: 'in_progress', aiNotes: updatedNotes },
    update: { aiNotes: updatedNotes },
  });

  console.log(`⚠️ REPORTED ✅`);
  return c.json({ status: 'ok' });
});
