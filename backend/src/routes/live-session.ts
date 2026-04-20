/**
 * Live Session WebSocket Proxy — BE holds the Gemini connection
 * FE only sends/receives audio. All tool dispatch happens internally.
 *
 * Protocol (FE ↔ BE):
 *   FE→BE: { type: "audio", data: base64PCM }
 *   FE→BE: { type: "text", text: "..." }
 *   BE→FE: { type: "audio", data: base64PCM }
 *   BE→FE: { type: "transcript", text: "..." }
 *   BE→FE: { type: "turn_complete" }
 *   BE→FE: { type: "interrupted" }
 *   BE→FE: { type: "lesson_update", nodeId, title, moduleName, progress }
 *   BE→FE: { type: "celebration" }
 *   BE→FE: { type: "error", message }
 */
import { createNodeWebSocket } from '@hono/node-ws';
import { Hono } from 'hono';
import { GoogleGenAI, Modality } from '@google/genai';
import { db } from '../lib/db.js';
import { buildLivePrompt } from '../services/prompt-builder.js';
import { ALL_TOOL_DECLARATIONS } from '../services/tool-declarations.js';
import { agentLog as log } from '../lib/logger.js';

// Tool handlers — direct DB calls, no HTTP
import { handleInitSession } from '../services/agent/memory.js';
import { handleCompleteLesson, handleLogObservation, handleSearchCurriculum } from '../services/agent/navigation.js';

export function createLiveSessionRoute(app: Hono) {
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app: app as any });

  app.get(
    '/api/live-session',
    upgradeWebSocket((c) => {
      const curriculumId = c.req.query('curriculumId') || '';
      const userId = c.req.query('userId') || '';
      let geminiSession: any = null;

      return {
        async onOpen(_evt, ws) {
          log('live_session', 'WS CONNECTED', { userId, curriculumId });

          try {
            // Build system prompt
            const curriculum = await db.curriculum.findUnique({
              where: { id: curriculumId },
              select: { id: true, title: true, ageGroup: true, scenario: true, aiRules: true,
                nodes: { select: { id: true, nodeType: true }, where: { nodeType: 'lesson' } } },
            });
            if (!curriculum) { ws.send(JSON.stringify({ type: 'error', message: 'Curriculum not found' })); ws.close(); return; }

            const child = await db.user.findUnique({ where: { id: userId } });
            if (!child) { ws.send(JSON.stringify({ type: 'error', message: 'User not found' })); ws.close(); return; }

            const systemPrompt = buildLivePrompt(curriculum, child.name);

            // Connect to Gemini Live
            const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: 'v1alpha' } });
            geminiSession = await ai.live.connect({
              model: 'gemini-3.1-flash-live-preview',
              config: {
                systemInstruction: { parts: [{ text: systemPrompt }] },
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } },
                contextWindowCompression: { slidingWindow: {} },
                tools: [{ functionDeclarations: ALL_TOOL_DECLARATIONS }],
              },
              callbacks: {
                onopen: () => log('live_session', 'GEMINI CONNECTED'),
                onmessage: async (msg: any) => {
                  // Forward audio + transcript to FE
                  if (msg.serverContent) {
                    if (msg.serverContent.modelTurn?.parts) {
                      for (const part of msg.serverContent.modelTurn.parts) {
                        if (part.inlineData?.data) {
                          ws.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
                        }
                      }
                    }
                    if (msg.serverContent.outputTranscription?.text) {
                      ws.send(JSON.stringify({ type: 'transcript', text: msg.serverContent.outputTranscription.text }));
                    }
                    if (msg.serverContent.turnComplete) {
                      ws.send(JSON.stringify({ type: 'turn_complete' }));
                    }
                    if (msg.serverContent.interrupted) {
                      ws.send(JSON.stringify({ type: 'interrupted' }));
                    }
                  }

                  // Handle tool calls — ALL dispatch happens HERE in BE
                  if (msg.toolCall) {
                    const functionResponses: any[] = [];

                    for (const fc of msg.toolCall.functionCalls) {
                      try {
                        let result: any = { status: 'ok' };
                        log('tool_dispatch', fc.name, fc.args);

                        switch (fc.name) {
                          case 'init_session':
                            result = await handleInitSession(userId, curriculumId);
                            if (result.currentLesson) {
                              ws.send(JSON.stringify({
                                type: 'lesson_update',
                                nodeId: result.currentLesson.nodeId,
                                title: result.currentLesson.title,
                                moduleName: result.currentLesson.moduleName,
                              }));
                            }
                            break;

                          case 'complete_lesson':
                            result = await handleCompleteLesson(userId, curriculumId, fc.args?.currentNodeId, fc.args?.notes);
                            if (result.nextLesson) {
                              ws.send(JSON.stringify({
                                type: 'lesson_update',
                                nodeId: result.nextLesson.nodeId,
                                title: result.nextLesson.title,
                                moduleName: result.nextLesson.moduleName,
                                progress: result.progress,
                              }));
                              ws.send(JSON.stringify({ type: 'celebration' }));
                            }
                            if (result.progress) {
                              ws.send(JSON.stringify({ type: 'progress_update', progress: result.progress }));
                            }
                            break;

                          case 'log_observation':
                            result = await handleLogObservation(userId, fc.args?.nodeId, fc.args?.notes, fc.args?.struggle);
                            if (result.redirect) {
                              ws.send(JSON.stringify({
                                type: 'lesson_update',
                                nodeId: result.redirect.nodeId,
                                title: result.redirect.title,
                              }));
                            }
                            break;

                          case 'update_child_profile': {
                            const { field, value } = fc.args || {};
                            if (field && value) {
                              const existing = await db.childProfile.findUnique({ where: { childId: userId } });
                              if (existing) {
                                const current = (existing as any)[field] || '';
                                await db.childProfile.update({ where: { childId: userId }, data: { [field]: current ? `${current}\n${value}` : value } });
                              } else {
                                await db.childProfile.create({ data: { childId: userId, [field]: value } });
                              }
                            }
                            break;
                          }

                          case 'save_session_summary': {
                            const { summary, mood, lessonTitle } = fc.args || {};
                            if (summary) {
                              await db.childMemoryEntry.create({
                                data: { childId: userId, type: 'session_summary', content: summary, mood: mood || null, lessonTitle: lessonTitle || null },
                              });
                            }
                            break;
                          }

                          case 'search_curriculum':
                            result = await handleSearchCurriculum(curriculumId, userId, fc.args?.query);
                            break;
                        }

                        functionResponses.push({ id: fc.id, name: fc.name, response: result });
                      } catch (e: any) {
                        log('tool_dispatch', `ERROR ${fc.name}`, e.message);
                        functionResponses.push({ id: fc.id, name: fc.name, response: { error: 'failed' } });
                      }
                    }

                    if (geminiSession && functionResponses.length > 0) {
                      geminiSession.sendToolResponse({ functionResponses });
                    }
                  }
                },
                onerror: (e: any) => {
                  log('live_session', 'GEMINI ERROR', e);
                  ws.send(JSON.stringify({ type: 'error', message: 'Gemini connection error' }));
                },
                onclose: () => {
                  log('live_session', 'GEMINI CLOSED');
                  ws.close();
                },
              },
            });

            log('live_session', 'GEMINI SESSION STARTED', { curriculum: curriculum.title, child: child.name });
          } catch (err: any) {
            log('live_session', 'INIT ERROR', err.message);
            ws.send(JSON.stringify({ type: 'error', message: err.message }));
            ws.close();
          }
        },

        onMessage(evt, ws) {
          if (!geminiSession) return;
          try {
            const msg = JSON.parse(typeof evt.data === 'string' ? evt.data : evt.data.toString());

            if (msg.type === 'audio') {
              geminiSession.sendRealtimeInput({
                audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
              });
            } else if (msg.type === 'text') {
              geminiSession.sendRealtimeInput({ text: msg.text });
            }
          } catch (e) {
            // Ignore parse errors
          }
        },

        onClose() {
          log('live_session', 'WS CLOSED', { userId, curriculumId });
          // Auto-save session on disconnect
          db.learningSession.updateMany({
            where: { childId: userId, curriculumId },
            data: { lastActive: new Date() },
          }).catch(() => {});

          if (geminiSession) {
            try { geminiSession.disconnect(); } catch {}
            geminiSession = null;
          }
        },
      };
    })
  );

  return injectWebSocket;
}
