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
import { createLiveSessionRoute } from './routes/live-session.js';

const app = new Hono();

// Middleware
app.use('*', cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use('*', logger());

// WebSocket route (must be registered before basePath)
const injectWebSocket = createLiveSessionRoute(app);

// REST routes
const api = new Hono();
api.route('/progress', progressRoutes);
api.route('/users', userRoutes);
api.route('/live-token', liveTokenRoutes);
api.route('/curricula', curriculaRoutes);
api.route('/agent', agentToolRoutes);
api.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }));

app.route('/api', api);

// Start server
const port = parseInt(process.env.PORT || '3001');

console.log(`\n🤖 Mochi API Server v3`);
console.log(`   http://localhost:${port}/api`);
console.log(`   WebSocket: ws://localhost:${port}/api/live-session`);
console.log(`   Health: http://localhost:${port}/api/health\n`);

const server = serve({ fetch: app.fetch, port });
injectWebSocket(server);
