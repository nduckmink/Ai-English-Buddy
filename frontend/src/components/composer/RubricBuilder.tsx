/**
 * RubricBuilder — Visual checkpoint builder for lesson goals
 * Preset types as suggestions + free-text custom type
 */
import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, GripVertical, ChevronDown } from 'lucide-react';

const PRESET_TYPES = [
  { value: 'pronunciation', label: 'Phát âm', hint: 'Từ cần phát âm, VD: apple' },
  { value: 'comprehension', label: 'Hiểu nghĩa', hint: 'Câu hỏi kiểm tra, VD: Quả táo màu gì?' },
  { value: 'usage', label: 'Đặt câu', hint: 'Yêu cầu, VD: Dùng từ apple trong 1 câu' },
  { value: 'recall', label: 'Nhớ lại', hint: 'Từ/khái niệm cần nhớ, VD: red, banana' },
  { value: 'counting', label: 'Đếm số', hint: 'Mô tả, VD: Đếm từ 1 đến 5' },
];

interface Checkpoint {
  type: string;
  target?: string;
  prompt?: string;
}

interface RubricData {
  checkpoints: Checkpoint[];
  requireAll: boolean;
}

interface RubricBuilderProps {
  value: string;
  onChange: (json: string) => void;
}

function parseRubric(json: string): RubricData {
  if (!json) return { checkpoints: [], requireAll: true };
  try {
    const parsed = JSON.parse(json);
    return {
      checkpoints: Array.isArray(parsed.checkpoints) ? parsed.checkpoints : [],
      requireAll: parsed.requireAll !== false,
    };
  } catch {
    return { checkpoints: [], requireAll: true };
  }
}

function serializeRubric(data: RubricData): string {
  if (data.checkpoints.length === 0) return '';
  return JSON.stringify(data, null, 2);
}

// Inline combobox: dropdown presets + editable text
function TypeCombobox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const preset = PRESET_TYPES.find(p => p.value === value);
  const displayLabel = preset?.label || value;

  return (
    <div ref={ref} className="relative min-w-[140px]">
      <div
        className="flex items-center border border-slate-200 rounded-md bg-white cursor-pointer hover:border-blue-300 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <input
          value={displayLabel}
          onChange={e => { onChange(e.target.value); setOpen(false); }}
          onClick={e => e.stopPropagation()}
          className="flex-1 px-2 py-1.5 text-xs font-medium bg-transparent outline-none min-w-0"
          placeholder="Loại tiêu chí..."
        />
        <ChevronDown size={12} className={`mr-1.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>

      {open && (
        <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-20 py-1">
          {PRESET_TYPES.map(p => (
            <button
              key={p.value}
              onClick={() => { onChange(p.value); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 transition-colors ${
                value === p.value ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700'
              }`}
            >
              <span className="font-medium">{p.label}</span>
              <span className="text-slate-400 ml-1.5">— {p.hint.split(',')[0]}</span>
            </button>
          ))}
          <div className="border-t border-slate-100 mt-1 pt-1 px-3 py-1">
            <span className="text-[10px] text-slate-400">Hoặc gõ tên tiêu chí tùy ý ở ô trên</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function RubricBuilder({ value, onChange }: RubricBuilderProps) {
  const [rubric, setRubric] = useState<RubricData>(() => parseRubric(value));

  useEffect(() => {
    setRubric(parseRubric(value));
  }, [value]);

  const emit = (next: RubricData) => {
    setRubric(next);
    onChange(serializeRubric(next));
  };

  const addCheckpoint = () => {
    emit({
      ...rubric,
      checkpoints: [...rubric.checkpoints, { type: 'pronunciation', target: '' }],
    });
  };

  const updateCheckpoint = (index: number, updates: Partial<Checkpoint>) => {
    const next = [...rubric.checkpoints];
    next[index] = { ...next[index], ...updates };
    emit({ ...rubric, checkpoints: next });
  };

  const removeCheckpoint = (index: number) => {
    emit({
      ...rubric,
      checkpoints: rubric.checkpoints.filter((_, i) => i !== index),
    });
  };

  const getPlaceholder = (type: string) => {
    const preset = PRESET_TYPES.find(p => p.value === type);
    return preset?.hint || 'Mô tả tiêu chí đánh giá...';
  };

  return (
    <div className="space-y-3">
      {rubric.checkpoints.length > 0 && (
        <div className="space-y-2">
          {rubric.checkpoints.map((cp, i) => (
            <div key={i} className="flex items-start gap-2 bg-white rounded-lg border border-blue-100 p-2.5 group">
              <div className="text-slate-300 mt-1.5 cursor-grab">
                <GripVertical size={14} />
              </div>

              <TypeCombobox
                value={cp.type}
                onChange={type => updateCheckpoint(i, { type })}
              />

              <input
                value={cp.target || cp.prompt || ''}
                onChange={e => updateCheckpoint(i, { target: e.target.value, prompt: e.target.value })}
                className="flex-1 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs bg-white focus:border-blue-400 outline-none"
                placeholder={getPlaceholder(cp.type)}
              />

              <button
                onClick={() => removeCheckpoint(i)}
                className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors opacity-0 group-hover:opacity-100"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={addCheckpoint}
        className="w-full border-2 border-dashed border-blue-200 rounded-lg py-2 text-xs font-medium text-blue-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/50 transition-all flex items-center justify-center gap-1.5"
      >
        <Plus size={14} /> Thêm tiêu chí
      </button>

      {rubric.checkpoints.length > 1 && (
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={rubric.requireAll}
            onChange={() => emit({ ...rubric, requireAll: !rubric.requireAll })}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-[11px] text-slate-500">
            {rubric.requireAll ? 'Phải đạt TẤT CẢ tiêu chí' : 'Chỉ cần đạt MỘT SỐ tiêu chí'}
          </span>
        </label>
      )}

      {rubric.checkpoints.length === 0 && (
        <p className="text-[11px] text-blue-400 text-center">
          Chưa có tiêu chí — AI sẽ dùng Goal text để tự đánh giá.
        </p>
      )}
    </div>
  );
}
