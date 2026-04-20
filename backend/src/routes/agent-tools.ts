/**
 * Agent Tools Router v3 — thin router, delegates to memory + navigation handlers
 */
import { Hono } from 'hono';
import { memoryHandlers } from '../services/agent/memory.js';
import { navigationHandlers } from '../services/agent/navigation.js';

export const agentToolRoutes = new Hono();

// Memory: /api/agent/init-session, /api/agent/update-child-profile, /api/agent/save-session-summary, /api/agent/auto-save-session
agentToolRoutes.route('/', memoryHandlers);

// Navigation: /api/agent/complete-lesson, /api/agent/log-observation, /api/agent/search-*
agentToolRoutes.route('/', navigationHandlers);
