/**
 * NodeEditor — Center panel: edit selected node details
 */
import { Plus, AlignLeft, Target, Sparkles, ShieldCheck, Theater } from 'lucide-react';
import type { V2Node } from './types';
import { RubricBuilder } from './RubricBuilder';

interface NodeEditorProps {
  node: V2Node | undefined;
  onUpdate: (id: string, updates: Partial<V2Node>) => void;
  onAddLesson: (parentId: string) => void;
}

export function NodeEditor({ node, onUpdate, onAddLesson }: NodeEditorProps) {
  if (!node) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-slate-400">
        <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center mb-3 shadow-sm">
          <Target size={28} className="text-slate-300" />
        </div>
        <p className="text-base font-medium text-slate-500">Chọn node bên trái</p>
        <p className="mt-1 text-sm text-center max-w-xs">Bấm vào Module hoặc Lesson để chỉnh sửa nội dung và hướng dẫn AI.</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-5 py-4 border-b border-slate-100 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-2 mb-3">
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
            node.nodeType === 'module' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
          }`}>
            {node.nodeType}
          </span>
        </div>
        <input
          value={node.title}
          onChange={e => onUpdate(node.id, { title: e.target.value })}
          className="w-full text-xl font-bold border-none focus:ring-0 outline-none text-slate-800 bg-transparent"
          placeholder="Tên node..."
        />
      </div>

      <div className="p-5 space-y-5">
        {/* Description */}
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
            <AlignLeft size={12} className="text-slate-400" />
            Mô tả
          </label>
          <textarea
            value={node.description}
            onChange={e => onUpdate(node.id, { description: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px] focus:border-purple-400 focus:ring-1 focus:ring-purple-200 outline-none resize-y"
            placeholder={node.nodeType === 'module' ? 'Mô tả chặng học này...' : 'Mô tả ngắn cho phụ huynh xem...'}
          />
        </div>

        {/* Module: Scenario + Add lesson */}
        {node.nodeType === 'module' && (
          <>
            <div className="bg-amber-50 p-4 rounded-xl border border-amber-100">
              <label className="text-xs font-bold text-amber-800 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                <Theater size={14} className="text-amber-600" />
                Bối cảnh module
              </label>
              <input
                value={node.scenario}
                onChange={e => onUpdate(node.id, { scenario: e.target.value })}
                className="w-full border border-amber-200 rounded-lg px-3 py-2 text-sm bg-white text-amber-900 focus:border-amber-400 focus:ring-1 focus:ring-amber-200 outline-none"
                placeholder="VD: Đi siêu thị cùng Mochi, Tham quan sở thú..."
              />
              <p className="text-[11px] text-amber-500 mt-1.5">AI sẽ dùng bối cảnh này khi dạy các bài trong module. Để trống = dùng bối cảnh chung.</p>
            </div>
            <button
              onClick={() => onAddLesson(node.id)}
              className="w-full border-2 border-dashed border-slate-200 rounded-lg py-3 text-sm text-slate-400 hover:border-purple-300 hover:text-purple-500 transition-colors flex items-center justify-center gap-2"
            >
              <Plus size={16} /> Thêm Lesson vào module này
            </button>
          </>
        )}

        {/* Lesson fields */}
        {node.nodeType === 'lesson' && (
          <>
            {/* Teaching Guide */}
            <div className="bg-purple-50 p-4 rounded-xl border border-purple-100">
              <label className="text-xs font-bold text-purple-800 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                <Sparkles size={14} className="text-purple-600" />
                Hướng dẫn cho AI
              </label>
              <textarea
                value={node.teachingGuide}
                onChange={e => onUpdate(node.id, { teachingGuide: e.target.value })}
                className="w-full border border-purple-200 rounded-lg px-3 py-2 text-sm min-h-[120px] bg-white text-purple-900 focus:border-purple-400 focus:ring-1 focus:ring-purple-200 outline-none resize-y"
                placeholder="Mochi hãy dạy bé học từ 'Apple'. Bắt đầu bằng cách hỏi: 'Đố bé quả táo tiếng Anh là gì?'..."
              />
              <p className="text-[11px] text-purple-500 mt-1.5">AI sẽ dựa vào hướng dẫn này để tự dẫn dắt buổi học với bé.</p>
            </div>

            {/* Goal */}
            <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
              <label className="text-xs font-bold text-emerald-800 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                <Target size={14} className="text-emerald-600" />
                Mục tiêu bài học (Goal)
              </label>
              <input
                value={node.goal}
                onChange={e => onUpdate(node.id, { goal: e.target.value })}
                className="w-full border border-emerald-200 rounded-lg px-3 py-2 text-sm bg-white text-emerald-900 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200 outline-none"
                placeholder="VD: Bé phát âm được từ Apple và biết đó là quả táo"
              />
              <p className="text-[11px] text-emerald-500 mt-1.5">AI chỉ tính mastered khi bé đạt mục tiêu này.</p>
            </div>

            {/* Goal Rubric — Visual Builder */}
            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
              <label className="text-xs font-bold text-blue-800 uppercase tracking-wider block mb-2.5 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-blue-600" />
                Tiêu chí đánh giá
              </label>
              <RubricBuilder
                value={node.goalRubric}
                onChange={json => onUpdate(node.id, { goalRubric: json })}
              />
            </div>

            {/* Max Attempts */}
            <div className="flex gap-4">
              <div className="flex-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Số lần thử tối đa</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={node.maxAttempts}
                  onChange={e => onUpdate(node.id, { maxAttempts: parseInt(e.target.value) || 5 })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:border-blue-400 outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">Vượt quá → chuyển bài khác</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
