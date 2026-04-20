/**
 * NodeTree — Left panel: recursive tree view of curriculum nodes
 */
import { ChevronRight, ChevronDown, Plus, Trash2, Sparkles } from 'lucide-react';
import type { V2Node } from './types';

interface NodeTreeProps {
  nodes: V2Node[];
  selectedNodeId: string | null;
  expandedNodes: Set<string>;
  onSelectNode: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onAddNode: (parentId: string | null, type: V2Node['nodeType']) => void;
  onDeleteNode: (id: string) => void;
}

export function NodeTree({ nodes, selectedNodeId, expandedNodes, onSelectNode, onToggleExpand, onAddNode, onDeleteNode }: NodeTreeProps) {
  const renderTree = (parentId: string | null, level: number = 0) => {
    const children = nodes
      .filter(n => n.parentId === parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (children.length === 0) return null;

    return (
      <div className="space-y-0.5">
        {children.map(node => {
          const hasChildren = nodes.some(n => n.parentId === node.id);
          const isExpanded = expandedNodes.has(node.id);
          const isSelected = selectedNodeId === node.id;
          const childLessons = nodes.filter(n => n.parentId === node.id && n.nodeType === 'lesson');
          const hasGuide = node.nodeType === 'lesson' && node.teachingGuide.length > 0;

          return (
            <div key={node.id}>
              <div
                className={`flex items-center group py-1.5 px-2 rounded-lg cursor-pointer transition-colors ${isSelected ? 'bg-purple-100 text-purple-900' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                style={{ paddingLeft: `${level * 1.25 + 0.5}rem` }}
                onClick={() => onSelectNode(node.id)}
              >
                <div
                  className="w-5 h-5 flex items-center justify-center mr-1 shrink-0"
                  onClick={(e) => { e.stopPropagation(); onToggleExpand(node.id); }}
                >
                  {hasChildren ? (
                    isExpanded ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronRight size={14} className="text-slate-400" />
                  ) : <div className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 ml-0.5" />}
                </div>

                <span className={`text-sm flex-1 truncate ${node.nodeType === 'module' ? 'font-bold text-slate-800' : ''
                  }`}>
                  {node.title}
                </span>

                {/* Indicators */}
                {node.nodeType === 'module' && (
                  <span className="text-[10px] font-medium text-slate-400 mr-1">{childLessons.length}</span>
                )}
                {node.nodeType === 'lesson' && hasGuide && (
                  <Sparkles size={12} className="text-purple-400 mr-1" />
                )}

                <div className="hidden group-hover:flex items-center gap-0.5">
                  {node.nodeType === 'module' && (
                    <button onClick={(e) => { e.stopPropagation(); onAddNode(node.id, 'lesson'); }} className="p-1 hover:bg-slate-200 rounded text-slate-500" title="Thêm Lesson">
                      <Plus size={14} />
                    </button>
                  )}
                  <button onClick={(e) => { e.stopPropagation(); onDeleteNode(node.id); }} className="p-1 hover:bg-red-100 rounded text-slate-400 hover:text-red-500" title="Xóa">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {isExpanded && renderTree(node.id, level + 1)}
            </div>
          );
        })}
      </div>
    );
  };

  return <>{renderTree(null)}</>;
}
