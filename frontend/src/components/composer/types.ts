/**
 * Shared types for Composer components
 */

export interface V2Node {
  id: string;
  parentId: string | null;
  title: string;
  description: string;
  teachingGuide: string;
  goal: string;
  goalRubric: string;
  maxAttempts: number;
  remedialNodeId: string;
  scenario: string;
  nodeType: 'module' | 'topic' | 'lesson';
  sortOrder: number;
}

let nodeCounter = 0;
export function genNodeId() { return `n_${++nodeCounter}_${Date.now()}`; }

export function createNode(parentId: string | null, type: V2Node['nodeType'], siblingCount: number): V2Node {
  return {
    id: genNodeId(),
    parentId,
    title: `New ${type}`,
    description: '',
    teachingGuide: '',
    goal: '',
    goalRubric: '',
    maxAttempts: 5,
    remedialNodeId: '',
    scenario: '',
    nodeType: type,
    sortOrder: siblingCount,
  };
}

export function mapNodeFromApi(n: any): V2Node {
  return {
    id: n.id,
    parentId: n.parentId,
    title: n.title,
    description: n.description || '',
    teachingGuide: n.teachingGuide || '',
    goal: n.goal || '',
    goalRubric: n.goalRubric || '',
    maxAttempts: n.maxAttempts || 5,
    remedialNodeId: n.remedialNodeId || '',
    scenario: n.scenario || '',
    nodeType: n.nodeType,
    sortOrder: n.sortOrder,
  };
}

export function mapNodeToApi(n: V2Node) {
  return {
    id: n.id,
    parentId: n.parentId,
    title: n.title,
    description: n.description || null,
    teachingGuide: n.teachingGuide || null,
    goal: n.goal || null,
    goalRubric: n.goalRubric || null,
    maxAttempts: n.maxAttempts || 5,
    remedialNodeId: n.remedialNodeId || null,
    scenario: n.scenario || null,
    nodeType: n.nodeType,
    sortOrder: n.sortOrder,
  };
}
