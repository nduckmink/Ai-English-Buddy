/**
 * Agent Navigation Handlers v3
 * - complete_lesson (replaces mark_mastered + get_map + navigate)
 * - log_observation (replaces update_ai_notes + report_struggle)
 * - search_curriculum (kept)
 * - search_memory (kept)
 */
import { Hono } from 'hono';
import { db } from '../../lib/db.js';
import { agentLog as log } from '../../lib/logger.js';
import { searchCurriculum, searchChildMemory } from '../curriculum-rag.js';

export const navigationHandlers = new Hono();

/**
 * POST /complete-lesson — mark mastered + auto-navigate to next
 */
navigationHandlers.post('/complete-lesson', async (c) => {
  const { childId, curriculumId, currentNodeId, notes } = await c.req.json();
  if (!childId || !curriculumId || !currentNodeId) return c.json({ error: 'Missing fields' }, 400);
  return c.json(await handleCompleteLesson(childId, curriculumId, currentNodeId, notes));
});

export async function handleCompleteLesson(childId: string, curriculumId: string, currentNodeId: string, notes?: string) {
  log('complete_lesson', 'CALLED', { currentNodeId, notes: notes?.slice(0, 60) });

  // 1. Mark current as mastered
  await db.nodeProgress.upsert({
    where: { childId_nodeId: { childId, nodeId: currentNodeId } },
    create: { childId, nodeId: currentNodeId, status: 'mastered', aiNotes: notes, masteredAt: new Date() },
    update: { status: 'mastered', aiNotes: notes, masteredAt: new Date() },
  });

  const masteredNode = await db.node.findUnique({
    where: { id: currentNodeId },
    select: { title: true, parentId: true },
  });

  log('complete_lesson', '✅ MASTERED', masteredNode?.title);

  // 2. Find next available lesson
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
  });

  let nextLessonData: any = null;
  if (nextLesson) {
    await db.learningSession.updateMany({
      where: { childId, curriculumId },
      data: { currentNodeId: nextLesson.id, lastActive: new Date() },
    });
    await db.nodeProgress.upsert({
      where: { childId_nodeId: { childId, nodeId: nextLesson.id } },
      create: { childId, nodeId: nextLesson.id, status: 'in_progress', attempts: 1 },
      update: { status: 'in_progress', attempts: { increment: 1 } },
    });

    const parent = nextLesson.parentId
      ? await db.node.findUnique({ where: { id: nextLesson.parentId }, select: { title: true, scenario: true } })
      : null;
    const curriculum = await db.curriculum.findUnique({
      where: { id: curriculumId },
      select: { scenario: true },
    });

    nextLessonData = {
      nodeId: nextLesson.id,
      title: nextLesson.title,
      description: nextLesson.description,
      teachingGuide: nextLesson.teachingGuide,
      goal: nextLesson.goal || null,
      goalRubric: nextLesson.goalRubric ? JSON.parse(nextLesson.goalRubric) : null,
      maxAttempts: nextLesson.maxAttempts,
      moduleName: parent?.title || null,
      moduleScenario: parent?.scenario || curriculum?.scenario || null,
    };

    log('complete_lesson', '→ NEXT', `${parent?.title || ''} / ${nextLesson.title}`);
  } else {
    log('complete_lesson', '🎉 CURRICULUM COMPLETE');
  }

  const masteredCount = progressList.filter(p => p.status === 'mastered').length + 1;
  const totalLessons = allLessons.length;

  return {
    mastered: { nodeId: currentNodeId, title: masteredNode?.title },
    nextLesson: nextLessonData,
    progress: { mastered: masteredCount, total: totalLessons },
  };
}

/**
 * POST /log-observation — notes + optional struggle tracking
 */
navigationHandlers.post('/log-observation', async (c) => {
  const { childId, nodeId, notes, struggle } = await c.req.json();
  if (!childId || !nodeId) return c.json({ error: 'Missing fields' }, 400);
  return c.json(await handleLogObservation(childId, nodeId, notes, struggle));
});

export async function handleLogObservation(childId: string, nodeId: string, notes?: string, struggle?: any) {
  log('log_observation', 'CALLED', { nodeId, notes: notes?.slice(0, 60), struggle });

  if (notes) {
    const existing = await db.nodeProgress.findUnique({
      where: { childId_nodeId: { childId, nodeId } },
    });
    const currentNotes = existing?.aiNotes || '';
    const timestamp = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const updatedNotes = currentNotes ? `${currentNotes}\n[${timestamp}] ${notes}` : `[${timestamp}] ${notes}`;

    await db.nodeProgress.upsert({
      where: { childId_nodeId: { childId, nodeId } },
      create: { childId, nodeId, status: 'in_progress', aiNotes: updatedNotes },
      update: { aiNotes: updatedNotes },
    });
  }

  if (struggle) {
    const existing = await db.nodeProgress.findUnique({
      where: { childId_nodeId: { childId, nodeId } },
    });
    const currentStruggles: string[] = existing?.struggles ? JSON.parse(existing.struggles) : [];
    if (!currentStruggles.includes(struggle.topic)) {
      currentStruggles.push(struggle.topic);
      await db.nodeProgress.update({
        where: { childId_nodeId: { childId, nodeId } },
        data: { struggles: JSON.stringify(currentStruggles) },
      });
    }

    if (struggle.severity === 'severe' || (existing && existing.attempts >= 5)) {
      const node = await db.node.findUnique({ where: { id: nodeId } });
      if (node && existing && existing.attempts >= node.maxAttempts) {
        let remedialData: any = null;

        if (node.remedialNodeId) {
          const remedial = await db.node.findUnique({ where: { id: node.remedialNodeId } });
          if (remedial) {
            await db.learningSession.updateMany({
              where: { childId, node: { curriculumId: node.curriculumId } } as any,
              data: { currentNodeId: remedial.id, lastActive: new Date() },
            });
            await db.nodeProgress.upsert({
              where: { childId_nodeId: { childId, nodeId: remedial.id } },
              create: { childId, nodeId: remedial.id, status: 'in_progress', attempts: 1 },
              update: { status: 'in_progress', attempts: { increment: 1 } },
            });

            remedialData = {
              type: 'remedial_redirect',
              nodeId: remedial.id,
              title: remedial.title,
              teachingGuide: remedial.teachingGuide,
              goal: remedial.goal,
            };
            log('log_observation', '⚠️ REMEDIAL REDIRECT', `→ ${remedial.title}`);
          }
        }

        if (!remedialData) {
          const allLessons = await db.node.findMany({
            where: { curriculumId: node.curriculumId, nodeType: 'lesson' },
            orderBy: { sortOrder: 'asc' },
          });
          const progressList = await db.nodeProgress.findMany({
            where: { childId, nodeId: { in: allLessons.map(l => l.id) } },
          });
          const pMap = new Map(progressList.map(p => [p.nodeId, p]));
          const nextLesson = allLessons.find(l => {
            if (l.id === nodeId) return false;
            const p = pMap.get(l.id);
            return !p || p.status !== 'mastered';
          });

          if (nextLesson) {
            await db.learningSession.updateMany({
              where: { childId, curriculumId: node.curriculumId },
              data: { currentNodeId: nextLesson.id, lastActive: new Date() },
            });
            remedialData = {
              type: 'skip_to_next',
              nodeId: nextLesson.id,
              title: nextLesson.title,
              teachingGuide: nextLesson.teachingGuide,
              goal: nextLesson.goal,
            };
            log('log_observation', '⚠️ SKIP (max attempts)', `→ ${nextLesson.title}`);
          }
        }

        await db.childMemoryEntry.create({
          data: {
            childId,
            type: 'observation',
            content: `⚠️ Bé gặp khó ở "${node.title}": ${struggle.topic} (${struggle.severity}). Đã thử ${existing.attempts} lần.`,
            lessonTitle: node.title,
          },
        });

        return { success: true, redirect: remedialData };
      }
    }
  }

  return { success: true, redirect: null };
}

/**
 * POST /search-curriculum — RAG search
 */
navigationHandlers.post('/search-curriculum', async (c) => {
  const { curriculumId, childId, query } = await c.req.json();
  if (!curriculumId || !query) return c.json({ error: 'Missing fields' }, 400);
  return c.json(await handleSearchCurriculum(curriculumId, childId, query));
});

export async function handleSearchCurriculum(curriculumId: string, childId: string, query: string) {
  log('search_curriculum', `QUERY: "${query}"`);
  const t0 = Date.now();
  const results = await searchCurriculum(curriculumId, query, childId || '', 3);
  log('search_curriculum', `${results.length} results in ${Date.now() - t0}ms`);
  return { results };
}

/**
 * POST /search-memory — RAG search memory
 */
navigationHandlers.post('/search-memory', async (c) => {
  const { childId, query } = await c.req.json();
  if (!childId || !query) return c.json({ error: 'Missing fields' }, 400);

  log('search_memory', `QUERY: "${query}"`);
  const t0 = Date.now();
  const results = await searchChildMemory(childId, query, 5);
  log('search_memory', `${results.length} results in ${Date.now() - t0}ms`);

  return c.json({ results });
});
