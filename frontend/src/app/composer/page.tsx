'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Plus, ArrowLeft, BookOpen } from 'lucide-react';
import type { AppUser } from '@/lib/api';
import { type V2Node, createNode, mapNodeFromApi, mapNodeToApi } from '@/components/composer/types';
import { CurriculumSelector } from '@/components/composer/CurriculumSelector';
import { NodeTree } from '@/components/composer/NodeTree';
import { NodeEditor } from '@/components/composer/NodeEditor';
import { CurriculumConfig } from '@/components/composer/CurriculumConfig';

export default function ComposerPage() {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);

  // Mode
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

  // Node operations
  const addNode = (parentId: string | null, type: V2Node['nodeType']) => {
    const siblings = nodes.filter(n => n.parentId === parentId);
    const newNode = createNode(parentId, type, siblings.length);
    setNodes(prev => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
    if (parentId) {
      setExpandedNodes(prev => { const next = new Set(prev); next.add(parentId); return next; });
    }
  };

  const updateNode = (id: string, updates: Partial<V2Node>) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n));
  };

  const deleteNode = (id: string) => {
    const getDescendants = (pid: string): string[] => {
      const children = nodes.filter(n => n.parentId === pid).map(n => n.id);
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

  const resetEditor = () => {
    setNodes([]); setCurriculumId(null); setTitle(''); setDescription('');
    setScenario(''); setAiRules(''); setAgeGroup('3-5'); setSelectedNodeId(null);
  };

  const saveCurriculum = async () => {
    if (!user || !title.trim()) return alert('Vui lòng nhập tên giáo trình');
    setIsSaving(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/curricula`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: curriculumId, teacherId: user.id,
          title, description, ageGroup, scenario, aiRules,
          nodes: nodes.map(mapNodeToApi),
        }),
      });
      const data = await res.json();
      if (data.curriculum) {
        setCurriculumId(data.curriculum.id);
        const loaded = data.curriculum.nodes.map(mapNodeFromApi);
        setNodes(loaded);
        setExpandedNodes(new Set(loaded.filter((n: V2Node) => n.nodeType !== 'lesson').map((n: V2Node) => n.id)));
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi lưu giáo trình');
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const moduleCount = nodes.filter(n => n.nodeType === 'module').length;
  const lessonCount = nodes.filter(n => n.nodeType === 'lesson').length;

  // ===== SELECT MODE =====
  if (mode === 'select') {
    return (
      <CurriculumSelector
        userName={user.name}
        curricula={curriculaList}
        loading={loadingList}
        onLogout={() => { localStorage.removeItem('mochi_user'); router.push('/'); }}
        onCreateNew={() => { resetEditor(); setMode('edit'); }}
        onSelectCurriculum={(data) => {
          setCurriculumId(data.id);
          setTitle(data.title);
          setDescription(data.description);
          setAgeGroup(data.ageGroup);
          setScenario(data.scenario);
          setAiRules(data.aiRules);
          setNodes(data.nodes);
          setExpandedNodes(new Set(data.nodes.filter(n => n.nodeType !== 'lesson').map(n => n.id)));
          setMode('edit');
        }}
      />
    );
  }

  // ===== EDIT MODE — 3 Column Layout =====
  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Top Bar */}
      <div className="h-14 bg-white border-b border-slate-200 flex items-center px-4 gap-3 shrink-0">
        <button onClick={() => setMode('select')} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500">
          <ArrowLeft size={20} />
        </button>
        <div className="w-8 h-8 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center">
          <BookOpen size={18} />
        </div>
        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          className="text-lg font-bold bg-transparent border-none outline-none flex-1 text-slate-800"
          placeholder="Tên giáo trình..."
        />
        <span className="text-xs text-slate-400 font-medium">{moduleCount} modules · {lessonCount} lessons</span>
        <button
          onClick={saveCurriculum}
          disabled={isSaving}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-semibold hover:bg-purple-700 disabled:opacity-50 shadow-sm transition-colors"
        >
          <Save size={16} /> {isSaving ? 'Đang lưu...' : 'Lưu'}
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* COL 1: Node Tree */}
        <div className="w-72 bg-white border-r border-slate-200 flex flex-col shrink-0">
          <div className="px-3 pt-3 pb-2 flex gap-2">
            <button onClick={() => addNode(null, 'module')} className="flex-1 text-xs font-semibold text-purple-600 bg-purple-50 hover:bg-purple-100 rounded-lg py-2 transition-colors">
              + Module
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-4">
            <NodeTree
              nodes={nodes}
              selectedNodeId={selectedNodeId}
              expandedNodes={expandedNodes}
              onSelectNode={setSelectedNodeId}
              onToggleExpand={toggleExpand}
              onAddNode={addNode}
              onDeleteNode={deleteNode}
            />
          </div>
        </div>

        {/* COL 2: Node Editor */}
        <div className="flex-1 bg-slate-50 overflow-hidden">
          <NodeEditor
            node={selectedNode}
            onUpdate={updateNode}
            onAddLesson={(parentId) => addNode(parentId, 'lesson')}
          />
        </div>

        {/* COL 3: Curriculum Config */}
        <CurriculumConfig
          ageGroup={ageGroup}
          description={description}
          scenario={scenario}
          aiRules={aiRules}
          onAgeGroupChange={setAgeGroup}
          onDescriptionChange={setDescription}
          onScenarioChange={setScenario}
          onAiRulesChange={setAiRules}
        />
      </div>
    </div>
  );
}
