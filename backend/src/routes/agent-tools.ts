import { Hono } from 'hono';
import { db } from '../lib/db.js';
import { generateEmbedding } from '../services/embedding.js';
import { searchCurriculum, searchChildMemory } from '../services/curriculum-rag.js';

export const agentToolRoutes = new Hono();

// ====== LOGGING ======
const log = (tool: string, action: string, data?: any) => {
  const ts = new Date().toLocaleTimeString('vi-VN');
  const icon: Record<string, string> = {
    'recall_memory': '🧠', 'update_child_profile': '📝', 'save_session_summary': '💾',
    'get_lesson_content': '📖', 'get_curriculum_map': '🗺️', 'navigate_to_lesson': '🧭',
    'search_curriculum': '🔍', 'search_memory': '🔎',
  };
  const prefix = `${icon[tool] || '🔧'} [${ts}] AGENT/${tool}`;
  if (data) {
    console.log(`${prefix} → ${action}`, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
  } else {
    console.log(`${prefix} → ${action}`);
  }
};

// ====== MEMORY TOOLS ======

/**
 * POST /api/agent/recall-memory — AI gọi đầu session để nhớ lại bé
 */
agentToolRoutes.post('/recall-memory', async (c) => {
  const { childId, curriculumId } = await c.req.json();
  if (!childId) return c.json({ error: 'Missing childId' }, 400);

  log('recall_memory', 'CALLED', { childId, curriculumId });

  const profile = await db.childProfile.findUnique({ where: { childId } });

  const journal = await db.childMemoryEntry.findMany({
    where: { childId },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { type: true, content: true, mood: true, lessonTitle: true, createdAt: true },
  });

  let currentLesson = null;
  if (curriculumId) {
    const session = await db.learningSession.findFirst({
      where: { childId, curriculumId },
      orderBy: { lastActive: 'desc' },
    });
    if (session?.currentNodeId) {
      const node = await db.node.findUnique({ where: { id: session.currentNodeId } });
      const progress = await db.nodeProgress.findUnique({
        where: { childId_nodeId: { childId, nodeId: session.currentNodeId } },
      });
      if (node) {
        currentLesson = {
          nodeId: node.id,
          title: node.title,
          status: progress?.status || 'available',
          attempts: progress?.attempts || 0,
          aiNotes: progress?.aiNotes || null,
        };
      }
    }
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
    recentJournal: journal.map(j => ({
      ...j,
      createdAt: j.createdAt.toISOString(),
    })),
    currentLesson,
  };

  log('recall_memory', 'RESULT', {
    hasProfile: !!profile,
    profileFields: profile ? Object.entries(profile).filter(([k, v]) => v && k !== 'id' && k !== 'childId' && k !== 'updatedAt').map(([k]) => k) : [],
    journalCount: journal.length,
    currentLesson: currentLesson?.title || 'none',
  });

  return c.json(result);
});

/**
 * POST /api/agent/update-child-profile
 */
agentToolRoutes.post('/update-child-profile', async (c) => {
  const { childId, field, value } = await c.req.json();
  if (!childId || !field || !value) return c.json({ error: 'Missing fields' }, 400);

  const validFields = ['personality', 'interests', 'learningStyle', 'strengths', 'weaknesses', 'notableQuotes'];
  if (!validFields.includes(field)) return c.json({ error: 'Invalid field' }, 400);

  log('update_child_profile', `WRITE ${field}`, value);

  const existing = await db.childProfile.findUnique({ where: { childId } });

  if (existing) {
    const current = (existing as any)[field] || '';
    const updated = current ? `${current}\n${value}` : value;
    await db.childProfile.update({
      where: { childId },
      data: { [field]: updated },
    });
    log('update_child_profile', `APPENDED to existing`, `"${updated.slice(-80)}"`);
  } else {
    await db.childProfile.create({
      data: { childId, [field]: value },
    });
    log('update_child_profile', 'CREATED new profile');
  }

  return c.json({ status: 'ok' });
});

/**
 * POST /api/agent/save-session-summary
 */
agentToolRoutes.post('/save-session-summary', async (c) => {
  const { childId, curriculumId, summary, mood, lessonTitle } = await c.req.json();
  if (!childId || !summary) return c.json({ error: 'Missing fields' }, 400);

  log('save_session_summary', 'SAVING', { mood, lessonTitle, summaryLen: summary.length });
  log('save_session_summary', 'CONTENT', `"${summary.slice(0, 150)}..."`);

  let embeddingJson: string | null = null;
  try {
    const t0 = Date.now();
    const embedding = await generateEmbedding(summary);
    embeddingJson = JSON.stringify(embedding);
    log('save_session_summary', `EMBEDDED in ${Date.now() - t0}ms`, `${embedding.length} dims`);
  } catch (err) {
    log('save_session_summary', 'EMBED FAILED', (err as Error).message);
  }

  await db.childMemoryEntry.create({
    data: {
      childId,
      type: 'session_summary',
      content: mood ? `[${mood}] ${summary}` : summary,
      mood,
      lessonTitle,
      embedding: embeddingJson,
    },
  });

  if (curriculumId) {
    await db.learningSession.updateMany({
      where: { childId, curriculumId },
      data: { sessionMemory: summary, lastActive: new Date() },
    });
  }

  log('save_session_summary', 'SAVED ✅');
  return c.json({ status: 'ok' });
});

// ====== NAVIGATION TOOLS ======

/**
 * POST /api/agent/get-lesson-content
 */
agentToolRoutes.post('/get-lesson-content', async (c) => {
  const { nodeId, childId, curriculumId } = await c.req.json();

  log('get_lesson_content', 'CALLED', { nodeId: nodeId || 'auto', childId, curriculumId });

  let targetNodeId = nodeId;

  if (!targetNodeId && childId && curriculumId) {
    const session = await db.learningSession.findFirst({
      where: { childId, curriculumId },
      orderBy: { lastActive: 'desc' },
    });
    targetNodeId = session?.currentNodeId;
    log('get_lesson_content', 'AUTO-RESOLVED from session', targetNodeId);
  }

  if (!targetNodeId) {
    log('get_lesson_content', '❌ NO LESSON FOUND');
    return c.json({ error: 'No lesson found' }, 404);
  }

  const node = await db.node.findUnique({ where: { id: targetNodeId } });
  if (!node) return c.json({ error: 'Node not found' }, 404);

  const parent = node.parentId
    ? await db.node.findUnique({ where: { id: node.parentId }, select: { title: true } })
    : null;

  const progress = childId
    ? await db.nodeProgress.findUnique({
        where: { childId_nodeId: { childId, nodeId: targetNodeId } },
      })
    : null;

  log('get_lesson_content', 'RETURNING', {
    title: node.title,
    module: parent?.title || 'root',
    hasGuide: !!node.teachingGuide,
    guideLen: node.teachingGuide?.length || 0,
    attempts: progress?.attempts || 0,
    status: progress?.status || 'available',
  });

  return c.json({
    nodeId: node.id,
    title: node.title,
    description: node.description,
    teachingGuide: node.teachingGuide,
    nodeType: node.nodeType,
    moduleName: parent?.title || null,
    attempts: progress?.attempts || 0,
    aiNotes: progress?.aiNotes || null,
    status: progress?.status || 'available',
  });
});

/**
 * POST /api/agent/get-curriculum-map
 */
agentToolRoutes.post('/get-curriculum-map', async (c) => {
  const { curriculumId, childId } = await c.req.json();
  if (!curriculumId) return c.json({ error: 'Missing curriculumId' }, 400);

  log('get_curriculum_map', 'CALLED', { curriculumId, childId });

  const curriculum = await db.curriculum.findUnique({
    where: { id: curriculumId },
    include: { nodes: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!curriculum) return c.json({ error: 'Curriculum not found' }, 404);

  const progressList = childId
    ? await db.nodeProgress.findMany({ where: { childId, node: { curriculumId } } })
    : [];
  const progressMap = new Map(progressList.map(p => [p.nodeId, p]));

  const modules = curriculum.nodes
    .filter((n: any) => n.nodeType === 'module')
    .map((mod: any) => {
      const lessons = curriculum.nodes
        .filter((n: any) => n.parentId === mod.id && n.nodeType === 'lesson')
        .sort((a: any, b: any) => a.sortOrder - b.sortOrder)
        .map((lesson: any) => {
          const p = progressMap.get(lesson.id);
          return { nodeId: lesson.id, title: lesson.title, status: p?.status || 'locked' };
        });
      return { title: mod.title, description: mod.description, lessons };
    });

  const masteredCount = progressList.filter(p => p.status === 'mastered').length;
  const totalLessons = modules.reduce((sum: number, m: any) => sum + m.lessons.length, 0);

  log('get_curriculum_map', 'RESULT', {
    curriculum: curriculum.title,
    modules: modules.length,
    totalLessons,
    mastered: masteredCount,
    progressPct: `${Math.round((masteredCount / totalLessons) * 100)}%`,
  });

  return c.json({
    title: curriculum.title,
    totalModules: modules.length,
    totalLessons,
    modules,
  });
});

/**
 * POST /api/agent/navigate-to-lesson
 */
agentToolRoutes.post('/navigate-to-lesson', async (c) => {
  const { nodeId, childId, curriculumId } = await c.req.json();
  if (!nodeId || !childId || !curriculumId) return c.json({ error: 'Missing fields' }, 400);

  log('navigate_to_lesson', 'NAVIGATING', { nodeId });

  const node = await db.node.findUnique({ where: { id: nodeId } });
  if (!node || node.curriculumId !== curriculumId) {
    log('navigate_to_lesson', '❌ INVALID NODE');
    return c.json({ error: 'Invalid node' }, 400);
  }

  await db.learningSession.updateMany({
    where: { childId, curriculumId },
    data: { currentNodeId: nodeId, lastActive: new Date() },
  });

  await db.nodeProgress.upsert({
    where: { childId_nodeId: { childId, nodeId } },
    create: { childId, nodeId, status: 'in_progress', attempts: 1 },
    update: { status: 'in_progress', attempts: { increment: 1 } },
  });

  const parent = node.parentId
    ? await db.node.findUnique({ where: { id: node.parentId }, select: { title: true } })
    : null;

  log('navigate_to_lesson', '✅ NAVIGATED', `→ ${parent?.title || ''} / ${node.title}`);

  return c.json({
    nodeId: node.id,
    title: node.title,
    description: node.description,
    teachingGuide: node.teachingGuide,
    moduleName: parent?.title || null,
    status: 'in_progress',
  });
});

/**
 * POST /api/agent/search-curriculum — RAG search
 */
agentToolRoutes.post('/search-curriculum', async (c) => {
  const { curriculumId, childId, query } = await c.req.json();
  if (!curriculumId || !query) return c.json({ error: 'Missing fields' }, 400);

  log('search_curriculum', `QUERY: "${query}"`);

  const t0 = Date.now();
  const results = await searchCurriculum(curriculumId, query, childId || '', 3);
  const elapsed = Date.now() - t0;

  log('search_curriculum', `${results.length} results in ${elapsed}ms`, results.map(r => `${r.title} (score: ${r.score}, ${r.status})`));

  return c.json({ results });
});

/**
 * POST /api/agent/search-memory — RAG search memory
 */
agentToolRoutes.post('/search-memory', async (c) => {
  const { childId, query } = await c.req.json();
  if (!childId || !query) return c.json({ error: 'Missing fields' }, 400);

  log('search_memory', `QUERY: "${query}"`);

  const t0 = Date.now();
  const results = await searchChildMemory(childId, query, 5);
  const elapsed = Date.now() - t0;

  log('search_memory', `${results.length} results in ${elapsed}ms`, results.map(r => `[${r.type}] ${r.content.slice(0, 60)}... (score: ${r.score})`));

  return c.json({ results });
});
