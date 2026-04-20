/**
 * Agent Memory Handlers v3
 * - init_session (replaces recall_memory + get_lesson_content)
 * - update_child_profile (kept)
 * - save_session_summary (kept)
 */
import { Hono } from 'hono';
import { db } from '../../lib/db.js';
import { agentLog as log } from '../../lib/logger.js';
import { generateEmbedding } from '../embedding.js';

export const memoryHandlers = new Hono();

/**
 * POST /init-session — ONE call at session start, returns everything
 */
memoryHandlers.post('/init-session', async (c) => {
  const { childId, curriculumId } = await c.req.json();
  if (!childId || !curriculumId) return c.json({ error: 'Missing childId or curriculumId' }, 400);
  const result = await handleInitSession(childId, curriculumId);
  return c.json(result);
});

// ====== Standalone function — used by both HTTP handler and WS proxy ======
export async function handleInitSession(childId: string, curriculumId: string) {
  log('init_session', 'CALLED', { childId, curriculumId });

  // 1. Profile
  const profile = await db.childProfile.findUnique({ where: { childId } });

  // 2. Journal (last 5)
  const journal = await db.childMemoryEntry.findMany({
    where: { childId },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { type: true, content: true, mood: true, lessonTitle: true, createdAt: true },
  });

  // 3. Current lesson
  let currentLesson: any = null;
  const session = await db.learningSession.findFirst({
    where: { childId, curriculumId },
    orderBy: { lastActive: 'desc' },
  });

  let targetNodeId = session?.currentNodeId;

  if (!targetNodeId) {
    // No session → find first available lesson
    const allLessons = await db.node.findMany({
      where: { curriculumId, nodeType: 'lesson' },
      orderBy: { sortOrder: 'asc' },
    });
    const progressList = await db.nodeProgress.findMany({
      where: { childId, nodeId: { in: allLessons.map(l => l.id) } },
    });
    const progressMap = new Map(progressList.map(p => [p.nodeId, p]));
    const nextLesson = allLessons.find(l => {
      const p = progressMap.get(l.id);
      return !p || p.status !== 'mastered';
    }) || allLessons[0];

    if (nextLesson) {
      targetNodeId = nextLesson.id;
      await db.learningSession.create({
        data: { id: `${childId}-${curriculumId}`, childId, curriculumId, currentNodeId: targetNodeId },
      }).catch(() => db.learningSession.updateMany({
        where: { childId, curriculumId },
        data: { currentNodeId: targetNodeId!, lastActive: new Date() },
      }));
      await db.nodeProgress.upsert({
        where: { childId_nodeId: { childId, nodeId: targetNodeId } },
        create: { childId, nodeId: targetNodeId, status: 'in_progress', attempts: 1 },
        update: { status: 'in_progress', attempts: { increment: 1 } },
      });
    }
  }

  if (targetNodeId) {
    const node = await db.node.findUnique({ where: { id: targetNodeId } });
    if (node) {
      const parent = node.parentId
        ? await db.node.findUnique({ where: { id: node.parentId }, select: { title: true, scenario: true } })
        : null;
      const progress = await db.nodeProgress.findUnique({
        where: { childId_nodeId: { childId, nodeId: targetNodeId } },
      });
      // Get curriculum scenario as fallback
      const curriculum = await db.curriculum.findUnique({
        where: { id: curriculumId },
        select: { scenario: true },
      });

      currentLesson = {
        nodeId: node.id,
        title: node.title,
        description: node.description,
        teachingGuide: node.teachingGuide,
        goal: node.goal || null,
        goalRubric: node.goalRubric ? JSON.parse(node.goalRubric) : null,
        maxAttempts: node.maxAttempts,
        remedialNodeId: node.remedialNodeId || null,
        moduleName: parent?.title || null,
        moduleScenario: parent?.scenario || curriculum?.scenario || null,
        attempts: progress?.attempts || 0,
        aiNotes: progress?.aiNotes || null,
        struggles: progress?.struggles ? JSON.parse(progress.struggles) : [],
        status: progress?.status || 'available',
      };
    }
  }

  // 4. Learning snapshot — auto-computed from progress
  const allProgress = await db.nodeProgress.findMany({
    where: { childId, node: { curriculumId } },
    include: { node: { select: { title: true, nodeType: true, parentId: true } } },
  });
  const moduleNodes = await db.node.findMany({
    where: { curriculumId, nodeType: 'module' },
    select: { id: true, title: true },
  });
  const moduleMap = new Map(moduleNodes.map(m => [m.id, m.title]));

  const learningSnapshot: Record<string, any[]> = {};
  for (const p of allProgress) {
    if (p.node.nodeType !== 'lesson') continue;
    const moduleName = p.node.parentId ? (moduleMap.get(p.node.parentId) || 'Other') : 'Other';
    if (!learningSnapshot[moduleName]) learningSnapshot[moduleName] = [];
    learningSnapshot[moduleName].push({
      title: p.node.title,
      status: p.status,
      aiNotes: p.aiNotes,
      struggles: p.struggles ? JSON.parse(p.struggles) : [],
      attempts: p.attempts,
      masteredAt: p.masteredAt?.toISOString() || null,
    });
  }

  const result = {
    profile: profile ? {
      personality: profile.personality || null,
      interests: profile.interests || null,
      learningStyle: profile.learningStyle || null,
      strengths: profile.strengths || null,
      weaknesses: profile.weaknesses || null,
      notableQuotes: profile.notableQuotes || null,
    } : null,
    recentJournal: journal.map(j => ({ ...j, createdAt: j.createdAt.toISOString() })),
    currentLesson,
    learningSnapshot,
  };

  log('init_session', 'RESULT', {
    hasProfile: !!profile,
    journalCount: journal.length,
    lesson: currentLesson?.title || 'none',
    snapshotModules: Object.keys(learningSnapshot).length,
    totalProgress: allProgress.length,
  });

  return result;
}

/**
 * POST /update-child-profile — AI ghi nhận tính cách/sở thích mới
 */
memoryHandlers.post('/update-child-profile', async (c) => {
  const { childId, field, value } = await c.req.json();
  if (!childId || !field || !value) return c.json({ error: 'Missing fields' }, 400);

  const validFields = ['personality', 'interests', 'learningStyle', 'strengths', 'weaknesses', 'notableQuotes'];
  if (!validFields.includes(field)) return c.json({ error: 'Invalid field' }, 400);

  log('update_child_profile', `WRITE ${field}`, value);

  const existing = await db.childProfile.findUnique({ where: { childId } });
  if (existing) {
    const current = (existing as any)[field] || '';
    const updated = current ? `${current}\n${value}` : value;
    await db.childProfile.update({ where: { childId }, data: { [field]: updated } });
  } else {
    await db.childProfile.create({ data: { childId, [field]: value } });
  }

  return c.json({ success: true });
});

/**
 * POST /save-session-summary — ghi nhật ký buổi học
 */
memoryHandlers.post('/save-session-summary', async (c) => {
  const { childId, summary, mood, lessonTitle } = await c.req.json();
  if (!childId || !summary) return c.json({ error: 'Missing fields' }, 400);

  log('save_session_summary', 'SAVING', { childId, mood, lessonTitle, len: summary.length });

  let embedding: number[] | null = null;
  try { embedding = await generateEmbedding(summary); } catch {}

  await db.childMemoryEntry.create({
    data: {
      childId,
      type: 'session_summary',
      content: summary,
      mood: mood || null,
      lessonTitle: lessonTitle || null,
      embedding: embedding ? JSON.stringify(embedding) : null,
    },
  });

  return c.json({ success: true });
});

/**
 * POST /auto-save-session — called by frontend on WebSocket close
 */
memoryHandlers.post('/auto-save-session', async (c) => {
  const { childId, curriculumId } = await c.req.json();
  if (!childId || !curriculumId) return c.json({ error: 'Missing fields' }, 400);

  log('auto_save_session', 'WS CLOSED', { childId, curriculumId });

  // Update session lastActive
  await db.learningSession.updateMany({
    where: { childId, curriculumId },
    data: { lastActive: new Date() },
  });

  return c.json({ success: true });
});
