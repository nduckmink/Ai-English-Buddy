import React from 'react';
import { Card } from '@/components/ui/Card';
import { Play, CheckCircle2, Lock, Star } from 'lucide-react';
import type { CurriculumMindMap, MindMapNode } from '@/lib/api';

interface MindMapViewProps {
  curriculum: CurriculumMindMap;
  onPlayNode: (nodeId: string) => void;
  onBack: () => void;
}

export const MindMapView: React.FC<MindMapViewProps> = ({ curriculum, onPlayNode, onBack }) => {
  const renderNode = (node: MindMapNode, level: number = 0) => {
    const isAvailable = node.status === 'available' || node.status === 'in_progress' || node.status === 'mastered';
    
    return (
      <div key={node.id} className="relative">
        <div className="flex items-center gap-4 py-3 relative z-10" style={{ paddingLeft: `${level * 2}rem` }}>
          {/* Connector Line */}
          {level > 0 && (
            <div className="absolute left-0 top-1/2 -mt-px h-0.5 bg-slate-200" style={{ width: '1.5rem', marginLeft: `${(level - 1) * 2 + 1}rem` }} />
          )}

          {/* Node Bubble */}
          <div 
            onClick={() => node.nodeType === 'lesson' && isAvailable && onPlayNode(node.id)}
            className={`
              flex items-center gap-3 p-3 rounded-2xl border-2 transition-all w-full max-w-md
              ${node.nodeType === 'lesson' && isAvailable ? 'cursor-pointer hover:-translate-y-1 hover:shadow-md' : ''}
              ${node.status === 'locked' ? 'opacity-50 grayscale bg-slate-50 border-slate-200' : 'bg-white'}
              ${node.status === 'mastered' ? 'border-emerald-400 bg-emerald-50' : ''}
              ${node.status === 'in_progress' ? 'border-purple-400 ring-4 ring-purple-100' : ''}
              ${node.status === 'available' && node.nodeType === 'lesson' ? 'border-blue-400 hover:border-blue-500' : ''}
              ${node.nodeType !== 'lesson' ? 'border-transparent bg-slate-50 shadow-none' : ''}
            `}
          >
            <div 
              className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${
                node.status === 'locked' ? 'bg-slate-200' :
                node.nodeType === 'module' ? 'bg-indigo-100' :
                node.nodeType === 'topic' ? 'bg-emerald-100' : 'bg-purple-100'
              }`}
            >
              {node.status === 'mastered' ? <CheckCircle2 className="text-emerald-500" size={28} /> :
               node.nodeType === 'module' ? '📚' : node.nodeType === 'topic' ? '📖' : '✏️'}
            </div>
            
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${
                  node.nodeType === 'module' ? 'text-indigo-500' : 
                  node.nodeType === 'topic' ? 'text-teal-500' : 'text-purple-500'
                }`}>
                  {node.nodeType}
                </span>
                {node.status === 'mastered' && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">XONG</span>}
              </div>
              <h4 className="font-bold text-slate-800 leading-tight mt-0.5">{node.title}</h4>
              {node.description && <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{node.description}</p>}
            </div>

            {node.nodeType === 'lesson' && (
              <div className="shrink-0 pl-2">
                {node.status === 'locked' ? <Lock className="text-slate-300" size={20} /> :
                 node.status === 'mastered' ? <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center"><Star className="fill-emerald-500 text-emerald-500" size={16} /></div> :
                 <button className="w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-sm hover:scale-110 transition"><Play className="ml-1" size={18} fill="currentColor" /></button>
                }
              </div>
            )}
          </div>
        </div>

        {/* Children */}
        {node.children && node.children.length > 0 && (
          <div className="relative">
            {/* Vertical connector */}
            <div className="absolute left-0 top-0 bottom-6 w-0.5 bg-slate-200" style={{ marginLeft: `${level * 2 + 1}rem` }} />
            {node.children.map((child: MindMapNode) => renderNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-3xl mx-auto pb-20 animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <button onClick={onBack} className="text-slate-500 hover:text-slate-800 font-medium px-4 py-2 bg-white rounded-lg border border-slate-200 shadow-sm">
          ← Quay lại
        </button>
        <div className="text-right">
          <h2 className="text-2xl font-extrabold text-slate-800">{curriculum.title}</h2>
          <div className="flex items-center gap-4 justify-end mt-2">
            <span className="text-sm font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md">{curriculum.stats.masteredLessons}/{curriculum.stats.totalLessons} bài đã học</span>
            <span className="text-sm font-medium text-purple-600 bg-purple-50 px-2.5 py-1 rounded-md">{curriculum.stats.totalModules} Chặng</span>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
        <div className="py-2">
          {curriculum.nodes.map((node: MindMapNode) => renderNode(node, 0))}
        </div>
      </div>
    </div>
  );
};
