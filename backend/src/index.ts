import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import 'dotenv/config';

import { progressRoutes } from './routes/progress.js';
import { userRoutes } from './routes/users.js';
import { liveTokenRoutes } from './routes/live-token.js';
import { curriculaRoutes } from './routes/curricula.js';
import { agentToolRoutes } from './routes/agent-tools.js';

const app = new Hono().basePath('/api');

// Middleware
app.use('*', cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use('*', logger());

// Routes (v2 — mind map architecture)
app.route('/progress', progressRoutes);
app.route('/users', userRoutes);
app.route('/live-token', liveTokenRoutes);
app.route('/curricula', curriculaRoutes);
app.route('/agent', agentToolRoutes);

// Health check
app.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }));

// Start server
const port = parseInt(process.env.PORT || '3001');

console.log(`\n🤖 Mochi API Server v2`);
console.log(`   http://localhost:${port}/api`);
console.log(`   Health: http://localhost:${port}/api/health\n`);

serve({ fetch: app.fetch, port });
