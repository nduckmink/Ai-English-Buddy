/**
 * CurriculumSelector — Select mode: list curricula or create new
 */
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TopNav } from '@/components/layout/TopNav';
import { FolderOpen, Plus, BookOpen } from 'lucide-react';
import { mapNodeFromApi, type V2Node } from './types';

interface CurriculumSelectorProps {
  userName?: string;
  curricula: any[];
  loading: boolean;
  onLogout: () => void;
  onCreateNew: () => void;
  onSelectCurriculum: (data: {
    id: string;
    title: string;
    description: string;
    ageGroup: string;
    scenario: string;
    aiRules: string;
    nodes: V2Node[];
  }) => void;
}

export function CurriculumSelector({ userName, curricula, loading, onLogout, onCreateNew, onSelectCurriculum }: CurriculumSelectorProps) {
  const handleSelect = async (curId: string) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/curricula/${curId}`);
      const data = await res.json();
      if (data.curriculum) {
        onSelectCurriculum({
          id: curId,
          title: data.curriculum.title,
          description: data.curriculum.description || '',
          ageGroup: data.curriculum.ageGroup || '3-5',
          scenario: data.curriculum.scenario || '',
          aiRules: data.curriculum.aiRules || '',
          nodes: data.curriculum.nodes.map(mapNodeFromApi),
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <TopNav title="GIÁO TRÌNH" userName={userName} onLogout={onLogout} />
      <main className="flex-1 p-8 max-w-5xl mx-auto w-full">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Quản lý Giáo trình</h1>
          </div>
          <Button onClick={onCreateNew} size="lg" className="gap-2 shadow-sm bg-purple-600 hover:bg-purple-700">
            <Plus size={20} /> Tạo giáo trình mới
          </Button>
        </div>
        {loading ? (
          <div className="text-center py-16"><p className="text-slate-400">Đang tải...</p></div>
        ) : curricula.length === 0 ? (
          <div className="col-span-full text-center py-16 bg-white border border-dashed border-slate-300 rounded-2xl">
            <FolderOpen className="mx-auto h-12 w-12 text-slate-300 mb-3" />
            <h3 className="text-lg font-medium text-slate-900">Chưa có giáo trình nào</h3>
            <p className="mt-1 text-slate-500">Bấm Tạo mới để bắt đầu.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {curricula.map((cur: any) => (
              <Card key={cur.id} hoverable onClick={() => handleSelect(cur.id)}>
                <CardBody>
                  <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center mb-4">
                    <BookOpen size={24} />
                  </div>
                  <h3 className="font-bold text-slate-800 text-lg mb-1">{cur.title}</h3>
                  <p className="text-sm text-slate-500 line-clamp-2">{cur.description || 'Chưa có mô tả'}</p>
                  <div className="flex gap-2 mt-4">
                    <span className="text-xs font-medium bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md">{cur.totalLessons} bài</span>
                    <span className="text-xs font-medium bg-purple-50 text-purple-600 px-2.5 py-1 rounded-md">{cur.totalModules} chặng</span>
                    <span className="text-xs font-medium bg-indigo-50 text-indigo-600 px-2.5 py-1 rounded-md">{cur.ageGroup} tuổi</span>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
