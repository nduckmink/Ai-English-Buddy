// ========== v2 Types — Mind Map Curriculum ==========

// Node types in the mind map tree
export type NodeType = 'module' | 'topic' | 'lesson';
export type ProgressStatus = 'locked' | 'available' | 'in_progress' | 'mastered';

// API response: Mind map tree node (with progress)
export interface MindMapNode {
  id: string;
  title: string;
  description: string | null;
  teachingGuide: string | null;
  nodeType: NodeType;
  sortOrder: number;
  parentId: string | null;
  status: ProgressStatus;
  attempts: number;
  aiNotes: string | null;
  masteredAt: string | null;
  children: MindMapNode[];
}

// API response: Full curriculum mind map
export interface CurriculumMindMap {
  id: string;
  title: string;
  description: string | null;
  ageGroup: string | null;
  scenario: string | null;
  tree: MindMapNode[];           // root-level nodes (modules)
  stats: {
    totalLessons: number;
    masteredLessons: number;
    inProgressLessons: number;
  };
}

// API request/response for chat
export interface ChatRequest {
  sessionId: string;
  text: string;
}

export interface ChatResponse {
  text: string;
  audio?: string;
  status: 'continue' | 'node_mastered' | 'lesson_complete';
  nextNodeId?: string;
  nodeTitle?: string;
}

// Progress API
export interface ProgressResponse {
  curriculum: CurriculumMindMap;
  recentSessions: SessionSummary[];
}

export interface SessionSummary {
  id: string;
  startedAt: string;
  lastActive: string;
  currentNodeId: string;
}

// Composer
export interface ComposerGenerateRequest {
  prompt: string;
  ageGroup: string;
}

export interface ComposerNodeInput {
  title: string;
  description?: string;
  teachingGuide?: string;
  nodeType: NodeType;
  parentId?: string;
  sortOrder: number;
}

export interface ComposerPublishRequest {
  title: string;
  description: string;
  ageGroup: string;
  scenario?: string;
  nodes: ComposerNodeInput[];
}
