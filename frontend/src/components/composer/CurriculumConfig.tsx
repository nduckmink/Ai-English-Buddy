/**
 * CurriculumConfig — Right sidebar: curriculum-level settings
 */
import { Settings2, Theater, ShieldCheck } from 'lucide-react';

interface CurriculumConfigProps {
  ageGroup: string;
  description: string;
  scenario: string;
  aiRules: string;
  onAgeGroupChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onScenarioChange: (v: string) => void;
  onAiRulesChange: (v: string) => void;
}

export function CurriculumConfig({
  ageGroup, description, scenario, aiRules,
  onAgeGroupChange, onDescriptionChange, onScenarioChange, onAiRulesChange,
}: CurriculumConfigProps) {
  return (
    <div className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto">
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
        <Settings2 size={14} className="text-slate-400" />
        <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Cấu hình giáo trình</h3>
      </div>

      <div className="p-4 space-y-5">
        {/* Age Group */}
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">Nhóm tuổi</label>
          <select
            value={ageGroup}
            onChange={e => onAgeGroupChange(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:border-purple-400 outline-none"
          >
            <option value="3-5">3-5 tuổi</option>
            <option value="5-7">5-7 tuổi</option>
            <option value="7-10">7-10 tuổi</option>
          </select>
        </div>

        {/* Description */}
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">
            Mô tả giáo trình
          </label>
          <textarea
            value={description}
            onChange={e => onDescriptionChange(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px] focus:border-purple-400 outline-none resize-y"
            placeholder="Giáo trình tiếng Anh cơ bản cho bé 3-5 tuổi, học qua trò chuyện..."
          />
        </div>

        <div className="border-t border-slate-100" />

        {/* Scenario */}
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
            <Theater size={12} className="text-slate-400" />
            Bối cảnh chung
          </label>
          <textarea
            value={scenario}
            onChange={e => onScenarioChange(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px] focus:border-purple-400 outline-none resize-y"
            placeholder="Bé và Mochi đang cùng nhau đi siêu thị, khám phá các khu hàng..."
          />
          <p className="text-[10px] text-slate-400 mt-1">Fallback nếu module không có bối cảnh riêng.</p>
        </div>

        {/* AI Rules */}
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-slate-400" />
            Luật cho AI
          </label>
          <textarea
            value={aiRules}
            onChange={e => onAiRulesChange(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[100px] focus:border-purple-400 outline-none resize-y"
            placeholder="Mỗi dòng một quy tắc..."
          />
          <p className="text-[10px] text-slate-400 mt-1">AI sẽ tuân thủ các quy tắc này ở mọi bài học.</p>
        </div>
      </div>
    </div>
  );
}
