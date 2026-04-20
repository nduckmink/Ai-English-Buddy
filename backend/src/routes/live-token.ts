/**
 * Live Token Router — generates ephemeral Gemini session tokens
 * Delegates prompt building and tool declarations to services
 */
import { Hono } from 'hono';
import { GoogleGenAI, Modality } from '@google/genai';
import { db } from '../lib/db.js';
import { buildLivePrompt } from '../services/prompt-builder.js';
import { ALL_TOOL_DECLARATIONS } from '../services/tool-declarations.js';

export const liveTokenRoutes = new Hono();

liveTokenRoutes.get('/', async (c) => {
  const curriculumId = c.req.query('curriculumId');
  const userId = c.req.query('userId');

  if (!curriculumId || !userId) {
    return c.json({ error: 'Missing parameters' }, 400);
  }

  console.log('\n🎙️ ═══════════════════════════════════════');
  console.log('🎙️  NEW LIVE SESSION REQUEST');
  console.log(`🎙️  User: ${userId}`);
  console.log(`🎙️  Curriculum: ${curriculumId}`);
  console.log('🎙️ ═══════════════════════════════════════');

  // Fetch curriculum metadata
  const curriculum = await db.curriculum.findUnique({
    where: { id: curriculumId },
    select: {
      id: true, title: true, ageGroup: true,
      scenario: true, aiRules: true,
      nodes: { select: { id: true, nodeType: true }, where: { nodeType: 'lesson' } },
    },
  });
  if (!curriculum) return c.json({ error: 'Curriculum not found' }, 404);

  const child = await db.user.findUnique({ where: { id: userId } });
  if (!child) return c.json({ error: 'User not found' }, 404);

  // Build prompt via service
  const systemPrompt = buildLivePrompt(curriculum, child.name);

  // Generate ephemeral token
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  try {
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        liveConnectConstraints: {
          model: 'gemini-3.1-flash-live-preview',
          config: {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } },
            contextWindowCompression: { slidingWindow: {} },
            tools: [{ functionDeclarations: ALL_TOOL_DECLARATIONS }],
          },
        },
        httpOptions: { apiVersion: 'v1alpha' },
      },
    });

    console.log(`🎙️  Curriculum: "${curriculum.title}"`);
    console.log(`🎙️  Child: ${child.name}`);
    console.log(`🎙️  Prompt size: ${systemPrompt.length} chars`);
    console.log(`🎙️  Tools: ${ALL_TOOL_DECLARATIONS.length} declared`);
    console.log(`🎙️  Compression: slidingWindow ✅`);
    console.log(`🎙️  Token generated ✅`);
    console.log('🎙️ ═══════════════════════════════════════\n');

    return c.json({
      token: token.name,
      curriculumId,
      userId,
      curriculumTitle: curriculum.title,
      totalLessons: curriculum.nodes.length,
    });
  } catch (err: any) {
    console.error('🎙️ ❌ TOKEN GENERATION FAILED:', err.message);
    return c.json({ error: err.message }, 500);
  }
});
