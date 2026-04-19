'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getUsers, type AppUser } from '@/lib/api';
import { TopNav } from '@/components/layout/TopNav';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  BarChart3, Baby, UserRound, FolderX, BookOpen,
  CheckCircle2, Circle, Star, AlertTriangle,
  Loader2, ArrowLeft, ChevronRight, ChevronDown
} from 'lucide-react';

// v2 types (match BE response)
interface MindMapNode {
  id: string;
  title: string;
  description: string | null;
  nodeType: 'module' | 'topic' | 'lesson';
  status: 'locked' | 'available' | 'in_progress' | 'mastered';
  attempts: number;
  aiNotes: string | null;
  masteredAt: string | null;
  children: MindMapNode[];
}

interface ProgressResponse {
  curriculum: {
    id: string;
    title: string;
    description: string | null;
    ageGroup: string | null;
    tree: MindMapNode[];
    stats: {
      totalLessons: number;
      masteredLessons: number;
      inProgressLessons: number;
    };
  };
  recentSessions: { id: string; startedAt: string; lastActive: string }[];
}

export default function ParentPage() {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [children, setChildren] = useState<AppUser[]>([]);
  const [selectedChild, setSelectedChild] = useState<AppUser | null>(null);
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());

  useEffect(() => {
    const stored = localStorage.getItem('mochi_user');
    if (!stored) { router.push('/'); return; }
    const parsed: AppUser = JSON.parse(stored);
    if (parsed.role !== 'parent') { router.push('/'); return; }
    setUser(parsed);

    getUsers().then((res) => {
      const kids = res.users.filter((u) => u.role === 'child' && u.parentId === parsed.id);
      setChildren(kids);
      if (kids.length === 1) selectChild(kids[0]);
    });
  }, [router]);

  const selectChild = async (child: AppUser) => {
    setSelectedChild(child);
    setIsLoading(true);
    setError('');
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/progress/${child.id}`);
      if (!res.ok) throw new Error('Chưa có dữ liệu học tập');
      const result = await res.json();
      setData(result);
      // Auto-expand all modules
      const moduleIds = result.curriculum.tree.map((m: MindMapNode) => m.id);
      setExpandedModules(new Set(moduleIds));
    } catch (err: any) {
      setError(err.message || 'Lỗi tải dữ liệu');
      setData(null);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleModule = (id: string) => {
    setExpandedModules(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const stats = data?.curriculum.stats;
  const progressPercent = stats ? Math.round((stats.masteredLessons / stats.totalLessons) * 100) : 0;

  const statusIcon = (status: string) => {
    if (status === 'mastered') return <CheckCircle2 size={18} className="text-emerald-500" />;
    if (status === 'in_progress') return <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />;
    if (status === 'available') return <Circle size={18} className="text-blue-400" />;
    return <Circle size={18} className="text-slate-300" />;
  };

  const renderNode = (node: MindMapNode) => {
    const isModule = node.nodeType === 'module';
    const isExpanded = expandedModules.has(node.id);
    const hasNotes = node.aiNotes && node.aiNotes.length > 0;
    const hasStruggle = node.aiNotes?.includes('⚠️');

    if (isModule) {
      const totalChildren = node.children.length;
      const masteredChildren = node.children.filter(c => c.status === 'mastered').length;

      return (
        <div key={node.id} className="mb-4">
          <button
            onClick={() => toggleModule(node.id)}
            className="w-full flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 transition-all shadow-sm"
          >
            {isExpanded ? <ChevronDown size={20} className="text-slate-400" /> : <ChevronRight size={20} className="text-slate-400" />}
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

          {isExpanded && (
            <div className="ml-6 mt-2 space-y-2 border-l-2 border-slate-200 pl-4">
              {node.children.map(child => renderNode(child))}
            </div>
          )}
        </div>
      );
    }

    // Lesson node
    return (
      <div key={node.id} className={`flex items-start gap-3 p-3 rounded-lg transition-all ${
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

          {/* AI Notes */}
          {hasNotes && node.status !== 'locked' && (
            <p className={`text-xs mt-1 leading-relaxed ${hasStruggle ? 'text-amber-700' : 'text-slate-500'}`}>
              {node.aiNotes}
            </p>
          )}

          {/* Meta */}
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
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TopNav
        title="Dashboard Phụ Huynh"
        userName={user?.name}
        onLogout={() => { localStorage.removeItem('mochi_user'); router.push('/'); }}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 space-y-6 text-slate-800">

        {selectedChild && children.length > 1 && (
          <Button variant="ghost" size="sm" onClick={() => { setSelectedChild(null); setData(null); setError(''); }} className="mb-2 -ml-2 text-slate-500 gap-1.5">
            <ArrowLeft size={16} /> Quay lại danh sách bé
          </Button>
        )}

        {/* Chọn bé */}
        {!selectedChild && (
          <div className="bg-white rounded-2xl p-10 shadow-sm border border-slate-200 text-center max-w-2xl mx-auto mt-8">
            <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
              <Baby size={40} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Chọn hồ sơ học tập</h2>
            <p className="text-slate-500 mb-8">Chọn bé để xem chi tiết tiến trình và đánh giá học tập</p>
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
                  Chưa có bé nào được liên kết với tài khoản này.
                </div>
              )}
            </div>
          </div>
        )}

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
            <Loader2 size={40} className="animate-spin text-emerald-500" />
            <p className="font-medium text-slate-500">Đang tổng hợp dữ liệu học tập...</p>
          </div>
        )}

        {error && selectedChild && !isLoading && (
          <div className="bg-white rounded-2xl p-10 shadow-sm border border-orange-100 text-center max-w-2xl mx-auto mt-8">
            <div className="w-20 h-20 bg-orange-50 text-orange-400 rounded-full flex items-center justify-center mx-auto mb-5">
              <FolderX size={40} />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Chưa có dữ liệu</h3>
            <p className="text-slate-500">{error}</p>
          </div>
        )}

        {/* Dashboard */}
        {data && selectedChild && !isLoading && (
          <div className="space-y-6 animate-slide-up">

            {/* Overview */}
            <Card className="border-t-4 border-t-emerald-400">
              <CardBody className="p-6 md:p-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                        <UserRound size={16} />
                      </div>
                      <p className="text-slate-500 font-medium">Tiến độ của bé <strong className="text-slate-800">{selectedChild.name}</strong></p>
                    </div>
                    <div className="flex items-center gap-3">
                      <BookOpen size={28} className="text-slate-400" />
                      <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">{data.curriculum.title}</h2>
                    </div>
                  </div>
                  <div className="text-left md:text-right">
                    <p className="text-sm text-slate-500 mb-1 font-medium">Hoàn thành</p>
                    <div className="flex items-baseline gap-2 md:justify-end">
                      <span className="text-5xl font-black text-emerald-500 tracking-tighter">{progressPercent}%</span>
                      <span className="text-slate-400 font-medium">({stats!.masteredLessons}/{stats!.totalLessons} bài)</span>
                    </div>
                  </div>
                </div>

                <div className="h-4 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                  <div className="h-full bg-emerald-500 rounded-full transition-all duration-1000 ease-out" style={{ width: `${progressPercent}%` }} />
                </div>

                {/* Quick stats */}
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

            {/* Mind Map Tree */}
            <Card>
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
                <BarChart3 size={20} className="text-blue-500" />
                <h3 className="font-bold text-slate-800">Sơ đồ bài học & Nhận xét AI</h3>
              </div>
              <CardBody className="p-6">
                {data.curriculum.tree.length > 0 ? (
                  <div className="space-y-2">
                    {data.curriculum.tree.map(module => renderNode(module))}
                  </div>
                ) : (
                  <div className="text-center py-10 text-slate-400">Chưa có dữ liệu bài học.</div>
                )}
              </CardBody>
            </Card>

          </div>
        )}
      </main>
    </div>
  );
}
