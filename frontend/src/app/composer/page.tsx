'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { TopNav } from '@/components/layout/TopNav';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { FolderOpen, Plus, Trash2, Save, BookOpen, ChevronRight, ChevronDown, AlignLeft, Target, Sparkles, Settings2, Theater, ShieldCheck } from 'lucide-react';
import type { AppUser } from '@/lib/api';

// V2 Node structure
export interface V2Node {
  id: string;
  parentId: string | null;
  title: string;
  description: string;
  teachingGuide: string;
  nodeType: 'module' | 'topic' | 'lesson';
  sortOrder: number;
}

let nodeCounter = 0;
function genId() { return `n_${++nodeCounter}_${Date.now()}`; }

export default function ComposerPage() {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);

  // States
  const [mode, setMode] = useState<'select' | 'edit'>('select');
  const [curriculumId, setCurriculumId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ageGroup, setAgeGroup] = useState('3-5');
  const [scenario, setScenario] = useState('');
  const [aiRules, setAiRules] = useState('');
  const [nodes, setNodes] = useState<V2Node[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [curriculaList, setCurriculaList] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('mochi_user');
    if (!stored) { router.push('/'); return; }
    const parsed: AppUser = JSON.parse(stored);
    if (parsed.role !== 'teacher') { router.push('/'); return; }
    setUser(parsed);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    fetch(`${apiUrl}/api/curricula?teacherId=${parsed.id}`)
      .then(r => r.json())
      .then(data => setCurriculaList(data.curricula || []))
      .catch(console.error)
      .finally(() => setLoadingList(false));
  }, [router]);

  const resetEditor = () => {
    setNodes([]);
    setCurriculumId(null);
    setTitle('');
    setDescription('');
    setScenario('');
    setAiRules('');
    setAgeGroup('3-5');
    setSelectedNodeId(null);
  };

  const addNode = (parentId: string | null, type: 'module' | 'topic' | 'lesson') => {
    const siblings = nodes.filter(n => n.parentId === parentId);
    const newNode: V2Node = {
      id: genId(),
      parentId,
      title: `New ${type}`,
      description: '',
      teachingGuide: '',
      nodeType: type,
      sortOrder: siblings.length,
    };
    setNodes(prev => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
    if (parentId) {
      setExpandedNodes(prev => {
        const next = new Set(prev);
        next.add(parentId);
        return next;
      });
    }
  };

  const updateNode = (id: string, updates: Partial<V2Node>) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n));
  };

  const deleteNode = (id: string) => {
    const getDescendants = (parentId: string): string[] => {
      const children = nodes.filter(n => n.parentId === parentId).map(n => n.id);
      return [...children, ...children.flatMap(getDescendants)];
    };
    const toDelete = new Set([id, ...getDescendants(id)]);
    setNodes(prev => prev.filter(n => !toDelete.has(n.id)));
    if (selectedNodeId && toDelete.has(selectedNodeId)) setSelectedNodeId(null);
  };

  const toggleExpand = (id: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const moduleCount = nodes.filter(n => n.nodeType === 'module').length;
  const lessonCount = nodes.filter(n => n.nodeType === 'lesson').length;

  const saveCurriculum = async () => {
    if (!user || !title.trim()) return alert('Vui lòng nhập tên giáo trình');
    setIsSaving(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/curricula`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: curriculumId,
          teacherId: user.id,
          title,
          description,
          ageGroup,
          scenario,
          aiRules,
          nodes: nodes.map(n => ({
            id: n.id,
            parentId: n.parentId,
            title: n.title,
            description: n.description || null,
            teachingGuide: n.teachingGuide || null,
            nodeType: n.nodeType,
            sortOrder: n.sortOrder,
          })),
        }),
      });
      const data = await res.json();
      if (data.curriculum) {
        setCurriculumId(data.curriculum.id);
        // Reload nodes with real DB IDs
        const loaded: V2Node[] = data.curriculum.nodes.map((n: any) => ({
          id: n.id,
          parentId: n.parentId,
          title: n.title,
          description: n.description || '',
          teachingGuide: n.teachingGuide || '',
          nodeType: n.nodeType,
          sortOrder: n.sortOrder,
        }));
        setNodes(loaded);
        setExpandedNodes(new Set(loaded.filter(n => n.nodeType !== 'lesson').map(n => n.id)));
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi lưu giáo trình');
    } finally {
      setIsSaving(false);
    }
  };

  // Render tree recursively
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
                className={`flex items-center group py-1.5 px-2 rounded-lg cursor-pointer transition-colors ${
                  isSelected ? 'bg-purple-100 text-purple-900' : 'hover:bg-slate-100 text-slate-700'
                }`}
                style={{ paddingLeft: `${level * 1.25 + 0.5}rem` }}
                onClick={() => setSelectedNodeId(node.id)}
              >
                <div
                  className="w-5 h-5 flex items-center justify-center mr-1 shrink-0"
                  onClick={(e) => { e.stopPropagation(); toggleExpand(node.id); }}
                >
                  {hasChildren ? (
                    isExpanded ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronRight size={14} className="text-slate-400" />
                  ) : <div className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 ml-0.5" />}
                </div>

                <span className={`text-sm flex-1 truncate ${
                  node.nodeType === 'module' ? 'font-bold text-slate-800' : ''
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
                    <button onClick={(e) => { e.stopPropagation(); addNode(node.id, 'lesson'); }} className="p-1 hover:bg-slate-200 rounded text-slate-500" title="Thêm Lesson">
                      <Plus size={14} />
                    </button>
                  )}
                  <button onClick={(e) => { e.stopPropagation(); deleteNode(node.id); }} className="p-1 hover:bg-red-100 rounded text-slate-400 hover:text-red-500" title="Xóa">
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

  // ==================== SELECT MODE ====================
  if (mode === 'select') {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
        <TopNav title="Giáo án Mind Map (v2)" userName={user?.name} onLogout={() => { localStorage.removeItem('mochi_user'); router.push('/'); }} />
        <main className="flex-1 p-8 max-w-5xl mx-auto w-full">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Quản lý Giáo trình</h1>
              <p className="text-slate-500 mt-2">Dạng Sơ đồ Tư duy (Mind Map)</p>
            </div>
            <Button onClick={() => { resetEditor(); setMode('edit'); }} size="lg" className="gap-2 shadow-sm bg-purple-600 hover:bg-purple-700">
              <Plus size={20} /> Tạo giáo trình mới
            </Button>
          </div>
          {loadingList ? (
            <div className="text-center py-16"><p className="text-slate-400">Đang tải...</p></div>
          ) : curriculaList.length === 0 ? (
            <div className="col-span-full text-center py-16 bg-white border border-dashed border-slate-300 rounded-2xl">
              <FolderOpen className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <h3 className="text-lg font-medium text-slate-900">Chưa có giáo trình nào</h3>
              <p className="mt-1 text-slate-500">Bấm Tạo mới để bắt đầu.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {curriculaList.map((cur: any) => (
                <Card key={cur.id} hoverable onClick={async () => {
                  try {
                    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
                    const res = await fetch(`${apiUrl}/api/curricula/${cur.id}`);
                    const data = await res.json();
                    if (data.curriculum) {
                      setCurriculumId(cur.id);
                      setTitle(data.curriculum.title);
                      setDescription(data.curriculum.description || '');
                      setAgeGroup(data.curriculum.ageGroup || '3-5');
                      setScenario(data.curriculum.scenario || '');
                      setAiRules(data.curriculum.aiRules || '');
                      const loaded: V2Node[] = data.curriculum.nodes.map((n: any) => ({
                        id: n.id,
                        parentId: n.parentId,
                        title: n.title,
                        description: n.description || '',
                        teachingGuide: n.teachingGuide || '',
                        nodeType: n.nodeType,
                        sortOrder: n.sortOrder,
                      }));
                      setNodes(loaded);
                      setExpandedNodes(new Set(loaded.filter(n => n.nodeType !== 'lesson').map(n => n.id)));
                      setMode('edit');
                    }
                  } catch (err) {
                    console.error(err);
                  }
                }}>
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

  // ==================== EDIT MODE — 3 Column Layout ====================
  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Top Bar */}
      <div className="h-14 bg-white border-b border-slate-200 flex items-center px-4 gap-3 shrink-0">
        <Button variant="ghost" size="sm" onClick={() => setMode('select')} className="gap-1.5 text-slate-500">
          <FolderOpen size={16} /> Danh sách
        </Button>
        <div className="h-6 w-px bg-slate-200" />
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Tên giáo trình..."
          className="text-lg font-bold bg-transparent border-none outline-none flex-1 text-slate-800 placeholder:text-slate-300"
        />
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>{moduleCount} module</span>
          <span>·</span>
          <span>{lessonCount} lesson</span>
        </div>
        <Button onClick={saveCurriculum} disabled={isSaving} className="gap-2 bg-purple-600 hover:bg-purple-700 ml-4 disabled:opacity-50">
          <Save size={16} /> {isSaving ? 'Đang lưu...' : 'Lưu'}
        </Button>
      </div>

      <div className="flex flex-1 overflow-hidden">

        {/* ===== COL 1: Tree Structure ===== */}
        <div className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
          <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Cấu trúc</h3>
            <button onClick={() => addNode(null, 'module')} className="text-purple-600 hover:bg-purple-50 p-1 rounded" title="Thêm Module">
              <Plus size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto py-1 px-1">
            {nodes.length === 0 ? (
              <div className="text-center p-4 text-xs text-slate-400 mt-8">
                Bấm <span className="font-bold text-purple-500">+</span> để thêm Module đầu tiên
              </div>
            ) : renderTree(null)}
          </div>
        </div>

        {/* ===== COL 2: Node Editor (Center) ===== */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {selectedNode ? (
            <div className="max-w-xl mx-auto space-y-5 animate-fade-in">
              {/* Node Header */}
              <div className="flex items-center gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  selectedNode.nodeType === 'module' ? 'bg-indigo-100 text-indigo-700' : 'bg-orange-100 text-orange-700'
                }`}>
                  {selectedNode.nodeType}
                </span>
                <input
                  value={selectedNode.title}
                  onChange={e => updateNode(selectedNode.id, { title: e.target.value })}
                  className="text-xl font-bold bg-transparent border-b-2 border-transparent focus:border-purple-500 transition-colors outline-none flex-1 py-0.5"
                  placeholder="Tên..."
                />
                <button onClick={() => deleteNode(selectedNode.id)} className="text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition">
                  <Trash2 size={18} />
                </button>
              </div>

              {/* Node Description */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">Mô tả</label>
                  <textarea
                    value={selectedNode.description}
                    onChange={e => updateNode(selectedNode.id, { description: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px] focus:border-purple-400 focus:ring-1 focus:ring-purple-200 outline-none resize-y"
                    placeholder={selectedNode.nodeType === 'module' ? 'Mô tả chặng học này...' : 'Mô tả ngắn cho phụ huynh xem...'}
                  />
                </div>

                {/* Module: quick add lesson */}
                {selectedNode.nodeType === 'module' && (
                  <button
                    onClick={() => addNode(selectedNode.id, 'lesson')}
                    className="w-full border-2 border-dashed border-slate-200 rounded-lg py-3 text-sm text-slate-400 hover:border-purple-300 hover:text-purple-500 transition-colors flex items-center justify-center gap-2"
                  >
                    <Plus size={16} /> Thêm Lesson vào module này
                  </button>
                )}

                {/* Lesson: Teaching Guide */}
                {selectedNode.nodeType === 'lesson' && (
                  <div className="bg-purple-50 p-4 rounded-xl border border-purple-100">
                    <label className="text-xs font-bold text-purple-800 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                      <Sparkles size={14} className="text-purple-600" />
                      Hướng dẫn cho AI
                    </label>
                    <textarea
                      value={selectedNode.teachingGuide}
                      onChange={e => updateNode(selectedNode.id, { teachingGuide: e.target.value })}
                      className="w-full border border-purple-200 rounded-lg px-3 py-2 text-sm min-h-[120px] bg-white text-purple-900 focus:border-purple-400 focus:ring-1 focus:ring-purple-200 outline-none resize-y"
                      placeholder="Mochi hãy dạy bé học từ 'Apple'. Bắt đầu bằng cách hỏi: 'Đố bé quả táo tiếng Anh là gì?'..."
                    />
                    <p className="text-[11px] text-purple-500 mt-1.5">AI sẽ dựa vào hướng dẫn này để tự dẫn dắt buổi học với bé.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center mb-3 shadow-sm">
                <Target size={28} className="text-slate-300" />
              </div>
              <p className="text-base font-medium text-slate-500">Chọn node bên trái</p>
              <p className="mt-1 text-sm text-center max-w-xs">Bấm vào Module hoặc Lesson để chỉnh sửa nội dung và hướng dẫn AI.</p>
            </div>
          )}
        </div>

        {/* ===== COL 3: Right Sidebar — Curriculum Config ===== */}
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
                onChange={e => setAgeGroup(e.target.value)}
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
                onChange={e => setDescription(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px] focus:border-purple-400 outline-none resize-y"
                placeholder="Giáo trình tiếng Anh cơ bản cho bé 3-5 tuổi, học qua trò chuyện..."
              />
            </div>

            <div className="border-t border-slate-100" />

            {/* Scenario */}
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                <Theater size={12} className="text-slate-400" />
                Bối cảnh
              </label>
              <textarea
                value={scenario}
                onChange={e => setScenario(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[60px] focus:border-purple-400 outline-none resize-y"
                placeholder="Bé và Mochi đang cùng nhau đi siêu thị, khám phá các khu hàng..."
              />
              <p className="text-[10px] text-slate-400 mt-1">Câu chuyện xuyên suốt giúp AI tạo ngữ cảnh tự nhiên.</p>
            </div>

            {/* AI Rules */}
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-slate-400" />
                Luật cho AI
              </label>
              <textarea
                value={aiRules}
                onChange={e => setAiRules(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm min-h-[100px] focus:border-purple-400 outline-none resize-y"
                placeholder="Mỗi dòng một quy tắc..."
              />
              <p className="text-[10px] text-slate-400 mt-1">AI sẽ tuân thủ các quy tắc này ở mọi bài học.</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
