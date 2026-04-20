'use client';

import { MindMapNode } from '@/lib/api';
import { CheckCircle2, Circle, Star, AlertTriangle, ChevronRight, ChevronDown } from 'lucide-react';

interface Props {
  tree: MindMapNode[];
  expandedModules: Set<string>;
  onToggle: (id: string) => void;
}

const statusIcon = (status: string) => {
  if (status === 'mastered') return <CheckCircle2 size={18} className="text-emerald-500" />;
  if (status === 'in_progress') return <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />;
  if (status === 'available') return <Circle size={18} className="text-blue-400" />;
  return <Circle size={18} className="text-slate-300" />;
};

function LessonNode({ node }: { node: MindMapNode }) {
  const hasNotes = node.aiNotes && node.aiNotes.length > 0;
  const hasStruggle = node.aiNotes?.includes('⚠️');

  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg transition-all ${
      node.status === 'mastered' ? 'bg-emerald-50/50' :
      node.status === 'in_progress' ? 'bg-blue-50/50' :
      node.status === 'available' ? 'bg-white' : 'opacity-50'
    }`}>
      <div className="mt-0.5 shrink-0">{statusIcon(node.status)}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-semibold ${
            node.status === 'mastered' ? 'text-emerald-800' :
            node.status === 'in_progress' ? 'text-blue-800' : 'text-slate-600'
          }`}>{node.title}</span>
          {node.status === 'mastered' && <Star size={14} className="text-yellow-400 fill-yellow-400" />}
          {hasStruggle && <AlertTriangle size={14} className="text-amber-500" />}
        </div>
        {hasNotes && node.status !== 'locked' && (
          <p className={`text-xs mt-1 leading-relaxed ${hasStruggle ? 'text-amber-700' : 'text-slate-500'}`}>
            {node.aiNotes}
          </p>
        )}
        <div className="flex gap-2 mt-1">
          {node.attempts > 0 && (
            <span className="text-[10px] font-medium bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">{node.attempts} lần</span>
          )}
          {node.masteredAt && (
            <span className="text-[10px] font-medium bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded">
              {new Date(node.masteredAt).toLocaleDateString('vi-VN')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function ModuleNode({ node, expanded, onToggle, expandedModules }: { node: MindMapNode; expanded: boolean; onToggle: (id: string) => void; expandedModules: Set<string> }) {
  const totalChildren = node.children.length;
  const masteredChildren = node.children.filter(c => c.status === 'mastered').length;

  return (
    <div className="mb-4">
      <button onClick={() => onToggle(node.id)} className="w-full flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 transition-all shadow-sm">
        {expanded ? <ChevronDown size={20} className="text-slate-400" /> : <ChevronRight size={20} className="text-slate-400" />}
        <div className="flex-1 text-left">
          <h4 className="font-bold text-slate-800">{node.title}</h4>
          {node.description && <p className="text-xs text-slate-500 mt-0.5">{node.description}</p>}
        </div>
        <span className={`text-sm font-bold px-2.5 py-1 rounded-lg ${
          masteredChildren === totalChildren ? 'bg-emerald-100 text-emerald-700' :
          masteredChildren > 0 ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {masteredChildren}/{totalChildren}
        </span>
      </button>
      {expanded && (
        <div className="ml-6 mt-2 space-y-2 border-l-2 border-slate-200 pl-4">
          {node.children.map(child =>
            child.nodeType === 'module'
              ? <ModuleNode key={child.id} node={child} expanded={expandedModules.has(child.id)} onToggle={onToggle} expandedModules={expandedModules} />
              : <LessonNode key={child.id} node={child} />
          )}
        </div>
      )}
    </div>
  );
}

export function ProgressTree({ tree, expandedModules, onToggle }: Props) {
  return (
    <div className="space-y-2">
      {tree.map(node =>
        node.nodeType === 'module'
          ? <ModuleNode key={node.id} node={node} expanded={expandedModules.has(node.id)} onToggle={onToggle} expandedModules={expandedModules} />
          : <LessonNode key={node.id} node={node} />
      )}
    </div>
  );
}
