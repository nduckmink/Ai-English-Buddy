const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'API request failed');
  }
  return res.json();
}

// ---- Chat API ----

export interface ChatStartResponse {
  sessionId: string;
  node: { id: string; title: string; order: number | null };
  opener: string;
  audio?: string;
  progress: { completed: number; total: number };
}

export interface ChatResponse {
  text: string;
  audio?: string;
  status: 'continue' | 'node_passed' | 'go_remedial' | 'grace_pass' | 'lesson_complete';
  nextNodeId?: string;
  nodeTitle?: string;
}

export function chatStart(childId: string, curriculumId: string) {
  return request<ChatStartResponse>('/api/chat/start', {
    method: 'POST',
    body: JSON.stringify({ childId, curriculumId }),
  });
}

export function chatSend(sessionId: string, text: string) {
  return request<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ sessionId, text }),
  });
}

// ---- Composer API ----

export interface ComposerNode {
  id: string;
  order: number | null;
  title: string;
  config: {
    context: string;
    ai_opener: string;
    goal: string;
    pass_criteria: { type: string; required_keywords?: string[]; match_mode?: string };
    tutor_guidelines: { on_pass: string; on_fail: string; max_attempts: number };
    age_group: string;
  };
  is_remedial: boolean;
  next_node_id: string | null;
  remedial_node_id: string | null;
  is_last: boolean;
}

export interface AgentFunctionCall {
  name: string;
  args: Record<string, any>;
}

export interface ComposerAgentResponse {
  text: string;
  functionCalls?: AgentFunctionCall[];
}

export function composerChat(
  message: string,
  chatHistory: Array<{ role: string; text: string }>,
  currentNodes: ComposerNode[],
) {
  return request<ComposerAgentResponse>('/api/composer/chat', {
    method: 'POST',
    body: JSON.stringify({ message, chatHistory, currentNodes }),
  });
}

export function composerPublish(data: {
  teacherId: string;
  title: string;
  description: string;
  ageGroup: string;
  nodes: ComposerNode[];
}) {
  return request<{ id: string; title: string }>('/api/composer/publish', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getCurricula(teacherId?: string) {
  const q = teacherId ? `?teacherId=${teacherId}` : '';
  return request<{ curricula: any[] }>(`/api/composer/curricula${q}`);
}

export function getCurriculum(id: string) {
  return request<{ curriculum: any }>(`/api/composer/curricula/${id}`);
}

// ---- Mind Map Types (v2) ----

export interface MindMapNode {
  id: string;
  title: string;
  description?: string;
  nodeType: 'module' | 'topic' | 'lesson';
  status: 'locked' | 'available' | 'in_progress' | 'mastered';
  attempts: number;
  aiNotes: string | null;
  masteredAt: string | null;
  children: MindMapNode[];
}

export interface CurriculumMindMap {
  id: string;
  title: string;
  nodes: MindMapNode[];
  stats: {
    totalLessons: number;
    masteredLessons: number;
    inProgressLessons: number;
    totalModules: number;
  };
}

// ---- Progress API ----

export interface NodeProgress {
  id: string;
  title: string;
  order: number | null;
  isRemedial: boolean;
  status: 'completed' | 'current' | 'pending';
  attempts?: number;
  wentRemedial?: boolean;
}

export interface ProgressData {
  curriculum: { id: string; title: string; totalNodes: number; completedNodes: number };
  nodes: NodeProgress[];
  insights: { type: string; message: string; keyword?: string }[];
  recentSessions: { id: string; startedAt: string; lastActive: string; nodesCompleted: number }[];
}

export function getProgress(childId: string) {
  return request<ProgressData>(`/api/progress/${childId}`);
}

export function assignCurriculum(childId: string, curriculumId: string) {
  return request<any>('/api/progress/assign', {
    method: 'POST',
    body: JSON.stringify({ childId, curriculumId }),
  });
}

// ---- Users API ----

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: 'teacher' | 'parent' | 'child';
  parentId?: string;
}

export interface ChildCurriculum {
  id: string;
  title: string;
  description: string;
  ageGroup: string;
  totalLessons: number;
  totalModules: number;
}

export function getUsers() {
  return request<{ users: AppUser[] }>('/api/users');
}

export function getChildCurricula(childId: string) {
  return request<{ curricula: ChildCurriculum[] }>(`/api/users/${childId}/curricula`);
}
