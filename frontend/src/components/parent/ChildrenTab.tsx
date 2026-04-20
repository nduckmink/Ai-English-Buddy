'use client';

import { useState, useEffect } from 'react';
import { getUsers, getChildCurricula, type AppUser, type ChildCurriculum, type MindMapNode } from '@/lib/api';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressTree } from '@/components/parent/ProgressTree';
import {
  BarChart3, Baby, UserRound, FolderX, BookOpen,
  Loader2, ArrowLeft, ChevronRight
} from 'lucide-react';

interface ProgressResponse {
  curriculum: {
    id: string; title: string; description: string | null; ageGroup: string | null;
    tree: MindMapNode[];
    stats: { totalLessons: number; masteredLessons: number; inProgressLessons: number };
  };
  recentSessions: { id: string; startedAt: string; lastActive: string }[];
}

interface Props {
  parentId: string;
}

export function ChildrenTab({ parentId }: Props) {
  const [children, setChildren] = useState<AppUser[]>([]);
  const [selectedChild, setSelectedChild] = useState<AppUser | null>(null);
  const [childCurricula, setChildCurricula] = useState<ChildCurriculum[]>([]);
  const [selectedCurriculum, setSelectedCurriculum] = useState<string | null>(null);
  const [progressData, setProgressData] = useState<ProgressResponse | null>(null);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  useEffect(() => {
    getUsers().then((res) => {
      setChildren(res.users.filter((u) => u.role === 'child' && u.parentId === parentId));
    });
  }, [parentId]);

  const selectChild = async (child: AppUser) => {
    setSelectedChild(child);
    setSelectedCurriculum(null);
    setProgressData(null);
    setIsLoading(true);
    try {
      const res = await getChildCurricula(child.id);
      setChildCurricula(res.curricula);
    } catch { setChildCurricula([]); }
    setIsLoading(false);
  };

  const selectCurriculum = async (curriculumId: string) => {
    setSelectedCurriculum(curriculumId);
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiUrl}/api/progress/${selectedChild!.id}`);
      if (!res.ok) throw new Error('Chưa có dữ liệu');
      const result = await res.json();
      setProgressData(result);
      setExpandedModules(new Set(result.curriculum.tree.map((m: MindMapNode) => m.id)));
    } catch (err: any) {
      setError(err.message);
      setProgressData(null);
    }
    setIsLoading(false);
  };

  const toggleModule = (id: string) => {
    setExpandedModules(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const stats = progressData?.curriculum.stats;
  const progressPercent = stats ? Math.round((stats.masteredLessons / stats.totalLessons) * 100) : 0;

  // --- Step 1: Pick child ---
  if (!selectedChild) {
    return (
      <div className="bg-white rounded-2xl p-10 shadow-sm border border-slate-200 text-center max-w-2xl mx-auto mt-8">
        <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
          <Baby size={40} />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Chọn bé</h2>
        <p className="text-slate-500 mb-8">Chọn bé để xem giáo án đang theo học và tiến trình</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {children.map((child) => (
            <button key={child.id} onClick={() => selectChild(child)} className="flex items-center gap-4 p-4 rounded-xl bg-white border-2 border-slate-100 hover:border-emerald-300 hover:bg-emerald-50 hover:shadow-md transition-all text-left group">
              <div className="w-12 h-12 bg-slate-100 text-slate-500 rounded-full flex items-center justify-center group-hover:bg-emerald-100 group-hover:text-emerald-600 transition-colors">
                <UserRound size={24} />
              </div>
              <div className="flex-1">
                <p className="font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">{child.name}</p>
                <p className="text-xs text-slate-400">{child.email}</p>
              </div>
              <ChevronRight size={20} className="text-slate-300 group-hover:text-emerald-500 transition-colors" />
            </button>
          ))}
          {children.length === 0 && (
            <div className="col-span-full py-6 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Chưa có bé nào được liên kết.
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
        <Loader2 size={40} className="animate-spin text-emerald-500" />
        <p className="font-medium text-slate-500">Đang tải...</p>
      </div>
    );
  }

  // --- Step 2: Pick curriculum ---
  if (!selectedCurriculum) {
    return (
      <div className="space-y-4">
        {children.length > 1 && (
          <Button variant="ghost" size="sm" onClick={() => setSelectedChild(null)} className="mb-2 -ml-2 text-slate-500 gap-1.5">
            <ArrowLeft size={16} /> Quay lại danh sách bé
          </Button>
        )}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
            <UserRound size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">{selectedChild.name}</h2>
            <p className="text-sm text-slate-500">{childCurricula.length} giáo án đang theo học</p>
          </div>
        </div>

        {childCurricula.length > 0 ? (
          <div className="grid gap-3">
            {childCurricula.map(cur => (
              <button key={cur.id} onClick={() => selectCurriculum(cur.id)} className="flex items-center gap-4 p-5 bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all text-left group">
                <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                  <BookOpen size={24} />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-slate-800 group-hover:text-blue-700">{cur.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{cur.description}</p>
                  <div className="flex gap-3 mt-2 text-xs text-slate-400">
                    <span>{cur.totalModules} modules</span>
                    <span>{cur.totalLessons} bài học</span>
                    <span>Độ tuổi: {cur.ageGroup}</span>
                  </div>
                </div>
                <ChevronRight size={20} className="text-slate-300 group-hover:text-blue-500" />
              </button>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-10 shadow-sm border border-orange-100 text-center">
            <FolderX size={40} className="text-orange-400 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-800 mb-1">Chưa đăng ký giáo án nào</h3>
            <p className="text-slate-500 text-sm">Hãy đến tab &quot;Chợ Giáo Án&quot; để tìm giáo án phù hợp.</p>
          </div>
        )}
      </div>
    );
  }

  // --- Step 3: Progress detail ---
  if (error) {
    return (
      <>
        <Button variant="ghost" size="sm" onClick={() => { setSelectedCurriculum(null); setProgressData(null); }} className="mb-2 -ml-2 text-slate-500 gap-1.5">
          <ArrowLeft size={16} /> Quay lại giáo án
        </Button>
        <div className="bg-white rounded-2xl p-10 shadow-sm border border-orange-100 text-center max-w-2xl mx-auto">
          <FolderX size={40} className="text-orange-400 mx-auto mb-3" />
          <h3 className="text-xl font-bold text-slate-800 mb-2">Chưa có dữ liệu</h3>
          <p className="text-slate-500">{error}</p>
        </div>
      </>
    );
  }

  if (!progressData) return null;

  return (
    <div className="space-y-6 animate-slide-up">
      <Button variant="ghost" size="sm" onClick={() => { setSelectedCurriculum(null); setProgressData(null); }} className="mb-2 -ml-2 text-slate-500 gap-1.5">
        <ArrowLeft size={16} /> Quay lại giáo án
      </Button>

      {/* Overview card */}
      <Card className="border-t-4 border-t-emerald-400">
        <CardBody className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
            <div>
              <p className="text-slate-500 font-medium mb-1">Tiến độ của <strong className="text-slate-800">{selectedChild.name}</strong></p>
              <h2 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                <BookOpen size={24} className="text-slate-400" />
                {progressData.curriculum.title}
              </h2>
            </div>
            <div className="text-left md:text-right">
              <p className="text-sm text-slate-500 mb-1 font-medium">Hoàn thành</p>
              <div className="flex items-baseline gap-2 md:justify-end">
                <span className="text-5xl font-black text-emerald-500">{progressPercent}%</span>
                <span className="text-slate-400 font-medium">({stats!.masteredLessons}/{stats!.totalLessons} bài)</span>
              </div>
            </div>
          </div>
          <div className="h-4 bg-slate-100 rounded-full overflow-hidden shadow-inner">
            <div className="h-full bg-emerald-500 rounded-full transition-all duration-1000 ease-out" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="bg-emerald-50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-emerald-600">{stats!.masteredLessons}</p>
              <p className="text-xs text-emerald-700 font-medium">Đã thuộc</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-blue-600">{stats!.inProgressLessons}</p>
              <p className="text-xs text-blue-700 font-medium">Đang học</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-200">
              <p className="text-2xl font-bold text-slate-600">{stats!.totalLessons - stats!.masteredLessons - stats!.inProgressLessons}</p>
              <p className="text-xs text-slate-500 font-medium">Chưa học</p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Lesson tree */}
      <Card>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
          <BarChart3 size={20} className="text-blue-500" />
          <h3 className="font-bold text-slate-800">Sơ đồ bài học & Nhận xét AI</h3>
        </div>
        <CardBody className="p-6">
          {progressData.curriculum.tree.length > 0 ? (
            <ProgressTree tree={progressData.curriculum.tree} expandedModules={expandedModules} onToggle={toggleModule} />
          ) : (
            <div className="text-center py-10 text-slate-400">Chưa có dữ liệu bài học.</div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
