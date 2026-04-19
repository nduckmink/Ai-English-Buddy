import { db } from '../lib/db.js';
import { generateEmbedding, cosineSimilarity } from './embedding.js';

/**
 * Embed all lesson nodes of a curriculum. Call after saving curriculum.
 */
export async function embedCurriculumNodes(curriculumId: string): Promise<number> {
  const nodes = await db.node.findMany({
    where: { curriculumId },
  });

  let count = 0;
  for (const node of nodes) {
    const text = [node.title, node.description, node.teachingGuide]
      .filter(Boolean)
      .join('. ');

    if (!text.trim()) continue;

    try {
      const embedding = await generateEmbedding(text);

      await db.nodeEmbedding.upsert({
        where: { nodeId: node.id },
        create: {
          nodeId: node.id,
          text,
          embedding: JSON.stringify(embedding),
        },
        update: {
          text,
          embedding: JSON.stringify(embedding),
        },
      });
      count++;
    } catch (err) {
      console.error(`Failed to embed node ${node.id}:`, err);
    }
  }

  console.log(`📐 Embedded ${count}/${nodes.length} nodes for curriculum ${curriculumId}`);
  return count;
}

/**
 * Search curriculum nodes by semantic similarity.
 * Returns top N results with similarity score.
 */
export async function searchCurriculum(
  curriculumId: string,
  query: string,
  childId: string,
  limit = 3,
) {
  // 1. Embed query
  const queryEmbedding = await generateEmbedding(query, 'RETRIEVAL_QUERY');

  // 2. Load all node embeddings for this curriculum
  const nodeEmbeddings = await db.nodeEmbedding.findMany({
    where: { node: { curriculumId } },
    include: {
      node: {
        select: {
          id: true,
          title: true,
          description: true,
          teachingGuide: true,
          nodeType: true,
          parentId: true,
        },
      },
    },
  });

  // 3. Cosine similarity ranking
  const scored = nodeEmbeddings.map(ne => ({
    node: ne.node,
    score: cosineSimilarity(queryEmbedding, JSON.parse(ne.embedding)),
  }));
  scored.sort((a, b) => b.score - a.score);

  // 4. Get progress for top results
  const topResults = scored.slice(0, limit);
  const results = [];

  for (const item of topResults) {
    if (item.score < 0.3) continue; // threshold: ignore low relevance

    const progress = await db.nodeProgress.findUnique({
      where: { childId_nodeId: { childId, nodeId: item.node.id } },
    });

    results.push({
      nodeId: item.node.id,
      title: item.node.title,
      description: item.node.description,
      teachingGuide: item.node.teachingGuide,
      nodeType: item.node.nodeType,
      status: progress?.status || 'locked',
      aiNotes: progress?.aiNotes || null,
      score: Math.round(item.score * 100) / 100,
    });
  }

  return results;
}

/**
 * Search child memory entries by semantic similarity.
 */
export async function searchChildMemory(
  childId: string,
  query: string,
  limit = 5,
) {
  const queryEmbedding = await generateEmbedding(query, 'RETRIEVAL_QUERY');

  const entries = await db.childMemoryEntry.findMany({
    where: { childId, embedding: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: 50, // max pool to search from
  });

  const scored = entries
    .filter(e => e.embedding)
    .map(e => ({
      entry: e,
      score: cosineSimilarity(queryEmbedding, JSON.parse(e.embedding!)),
    }));

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(s => ({
    id: s.entry.id,
    type: s.entry.type,
    content: s.entry.content,
    mood: s.entry.mood,
    lessonTitle: s.entry.lessonTitle,
    createdAt: s.entry.createdAt.toISOString(),
    score: Math.round(s.score * 100) / 100,
  }));
}
