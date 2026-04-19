import React from 'react';
import { Card, CardBody } from '@/components/ui/Card';
import { BookOpen, Loader2, Search } from 'lucide-react';
import type { ChildCurriculum } from '@/lib/api';

interface CurriculumListProps {
  curricula: ChildCurriculum[];
  loadingCurricula: boolean;
  loadingCurrId: string | null;
  onSelect: (id: string) => void;
}

export const CurriculumList: React.FC<CurriculumListProps> = ({
  curricula,
  loadingCurricula,
  loadingCurrId,
  onSelect,
}) => {
  if (loadingCurricula) {
    return (
      <div className="flex flex-col items-center text-slate-400 gap-3 py-8">
        <Loader2 className="animate-spin" size={32} />
        <p className="text-sm font-medium">Đang tải bài học...</p>
      </div>
    );
  }

  if (curricula.length === 0) {
    return (
      <div className="col-span-full text-center py-16 bg-white border border-dashed border-slate-300 rounded-2xl w-full max-w-2xl mx-auto">
        <Search className="mx-auto h-12 w-12 text-slate-300 mb-3" />
        <h3 className="text-lg font-medium text-slate-900">Chưa có bài học nào</h3>
        <p className="mt-1 text-slate-500">Hãy nhờ bố mẹ hoặc thầy cô gán bài học cho bé nhé.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl w-full mx-auto">
      {curricula.map((c) => (
        <Card 
          key={c.id} 
          hoverable 
          onClick={() => onSelect(c.id)}
          className={`border-t-4 border-t-purple-400 transition-all ${
            loadingCurrId === c.id ? 'ring-2 ring-purple-300 bg-purple-50' : 
            loadingCurrId !== null ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <CardBody className="flex flex-col h-full">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-2.5 rounded-xl ${loadingCurrId === c.id ? 'bg-purple-200 text-purple-700 animate-pulse' : 'bg-purple-100 text-purple-600'}`}>
                {loadingCurrId === c.id ? <Loader2 size={24} className="animate-spin" /> : <BookOpen size={24} />}
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">{c.title}</h3>
            {loadingCurrId === c.id ? (
              <p className="text-sm font-medium text-purple-600 animate-pulse flex-1">Đang gọi Mochi...</p>
            ) : (
              <p className="text-sm text-slate-500 line-clamp-2 flex-1">{c.description || 'Chưa có mô tả'}</p>
            )}
            <div className="flex items-center gap-2 mt-5 pt-4 border-t border-slate-100">
              <span className="text-xs font-medium bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md">
                {c.totalLessons} bài học
              </span>
              <span className="text-xs font-medium bg-purple-50 text-purple-600 px-2.5 py-1 rounded-md">
                {c.ageGroup} tuổi
              </span>
            </div>
          </CardBody>
        </Card>
      ))}
    </div>
  );
};
