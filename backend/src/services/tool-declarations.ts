/**
 * Tool Declarations v3 — Consolidated from 10 → 6 tools
 * Optimized for Gemini Live: fewer round-trips, less latency
 */
import { Type, type FunctionDeclaration } from '@google/genai';

export const ALL_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  // ===== 1. init_session — replaces recall_memory + get_lesson_content =====
  {
    name: 'init_session',
    description: `MUST call at the very start of conversation. Returns everything needed to begin teaching:
- Child profile (personality, interests, learning style)
- Recent journal entries (last 5 sessions)  
- Learning snapshot grouped by module (mastered lessons, struggles, progress)
- Current lesson details (title, teachingGuide, goal, goalRubric, attempts)
Call this ONCE, then start teaching based on the returned data.`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        childId: { type: Type.STRING, description: 'Child user ID' },
        curriculumId: { type: Type.STRING, description: 'Curriculum ID' },
      },
      required: ['childId', 'curriculumId'],
    },
  },

  // ===== 2. complete_lesson — replaces mark_mastered + get_map + navigate =====
  {
    name: 'complete_lesson',
    description: `Call when the child has achieved ALL checkpoints in the lesson's goalRubric (or the free-text goal if no rubric).
This tool automatically:
1. Marks current lesson as mastered with your assessment notes
2. Finds the next available lesson in the curriculum
3. Navigates to it and returns its full content
Returns the next lesson's teachingGuide, goal, goalRubric, and module scenario.
Returns null for nextLesson if the entire curriculum is complete.`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        childId: { type: Type.STRING, description: 'Child user ID' },
        curriculumId: { type: Type.STRING, description: 'Curriculum ID' },
        currentNodeId: { type: Type.STRING, description: 'Node ID of the lesson just completed' },
        notes: { type: Type.STRING, description: 'Assessment notes about how the child did (struggles, strengths, pronunciation quality)' },
      },
      required: ['childId', 'curriculumId', 'currentNodeId', 'notes'],
    },
  },

  // ===== 3. log_observation — replaces update_ai_notes + report_struggle =====
  {
    name: 'log_observation',
    description: `Log observations about the child during the lesson. Use for:
- Progress notes (how the child is doing, what they said)
- Struggle reports (what specific thing is hard for the child)
Call every 2-3 turns or whenever you notice something noteworthy.
If the child has exceeded maxAttempts on the current lesson, this tool will auto-trigger remedial flow.`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        childId: { type: Type.STRING, description: 'Child user ID' },
        nodeId: { type: Type.STRING, description: 'Current lesson node ID' },
        notes: { type: Type.STRING, description: 'Observation notes about the child' },
        struggle: {
          type: Type.OBJECT,
          description: 'Optional: report a specific struggle',
          properties: {
            topic: { type: Type.STRING, description: 'What the child struggles with (e.g., "pronunciation of /æ/")' },
            severity: { type: Type.STRING, enum: ['mild', 'moderate', 'severe'], description: 'How much the child is struggling' },
          },
          required: ['topic', 'severity'],
        },
      },
      required: ['childId', 'nodeId', 'notes'],
    },
  },

  // ===== 4. update_child_profile (kept) =====
  {
    name: 'update_child_profile',
    description: `Update the child's long-term profile when you discover new information about their personality, interests, learning style, strengths, or weaknesses.
This persists across sessions — next time the child returns, you'll remember this.
Only call when you learn something genuinely new (not every turn).`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        childId: { type: Type.STRING, description: 'Child user ID' },
        field: { type: Type.STRING, enum: ['personality', 'interests', 'learningStyle', 'strengths', 'weaknesses', 'notableQuotes'], description: 'Profile field to update' },
        value: { type: Type.STRING, description: 'New observation to append' },
      },
      required: ['childId', 'field', 'value'],
    },
  },

  // ===== 5. save_session_summary (kept, but also auto-called on disconnect) =====
  {
    name: 'save_session_summary',
    description: `Save a summary of the current learning session. This is auto-saved when the child disconnects,
but you can also call it proactively when:
- The child says goodbye
- You've covered significant ground and want to checkpoint
Include: what was taught, child's mood, key moments.`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        childId: { type: Type.STRING, description: 'Child user ID' },
        summary: { type: Type.STRING, description: 'Session summary text' },
        mood: { type: Type.STRING, enum: ['happy', 'neutral', 'frustrated', 'tired', 'excited'], description: 'Child mood' },
        lessonTitle: { type: Type.STRING, description: 'Title of the lesson being studied' },
      },
      required: ['childId', 'summary', 'mood'],
    },
  },

  // ===== 6. search_curriculum (kept) =====
  {
    name: 'search_curriculum',
    description: `Search the curriculum for relevant lessons when the child asks about something they learned before,
or when you want to find related content. Uses semantic search (embeddings).`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        curriculumId: { type: Type.STRING, description: 'Curriculum ID' },
        childId: { type: Type.STRING, description: 'Child ID for progress context' },
        query: { type: Type.STRING, description: 'Natural language search query' },
      },
      required: ['curriculumId', 'query'],
    },
  },
];
