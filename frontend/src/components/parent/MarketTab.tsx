'use client';

import { useState, useEffect } from 'react';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ShoppingBag, BookOpen, Loader2, ArrowLeft, Eye } from 'lucide-react';

export function MarketTab() {
  const [curricula, setCurricula] = useState<any[]>([]);
  const [preview, setPreview] = useState<any | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  useEffect(() => {
    fetch(`${apiUrl}/api/curricula`).then(r => r.json()).then(data => {
      setCurricula(data.curricula || []);
    }).catch(() => {});
  }, [apiUrl]);

  const openPreview = async (id: string) => {
    try {
      const res = await fetch(`${apiUrl}/api/curricula/${id}`);
      const data = await res.json();
      setPreview(data.curriculum);
    } catch {
      setPreview(curricula.find(c => c.id === id) || null);
    }
  };

  if (preview) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setPreview(null)} className="-ml-2 text-slate-500 gap-1.5">
          <ArrowLeft size={16} /> Quay lại chợ
        </Button>

        <Card className="border-t-4 border-t-blue-400">
          <CardBody className="p-6 md:p-8">
            <h2 className="text-2xl font-extrabold text-slate-800 mb-2">{preview.title}</h2>
            <p className="text-slate-500 mb-4">{preview.description || 'Không có mô tả'}</p>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-lg font-medium">Độ tuổi: {preview.ageGroup || '3-5'}</span>
              {preview.scenario && <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-medium">🎭 {preview.scenario}</span>}
            </div>

            {preview.nodes && (
              <div className="mt-6 space-y-3">
                <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wider">Nội dung giáo án</h3>
                {preview.nodes
                  .filter((n: any) => n.nodeType === 'module')
                  .map((mod: any) => {
                    const lessons = preview.nodes.filter((n: any) => n.parentId === mod.id && n.nodeType === 'lesson');
                    return (
                      <div key={mod.id} className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                        <h4 className="font-bold text-slate-800">{mod.title}</h4>
                        {mod.description && <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {lessons.map((l: any) => (
                            <span key={l.id} className="text-xs bg-white px-2 py-1 rounded border border-slate-200 text-slate-600">{l.title}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
          <ShoppingBag size={20} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800">Chợ Giáo Án</h2>
          <p className="text-sm text-slate-500">Khám phá các giáo án có sẵn</p>
        </div>
      </div>

      {curricula.length > 0 ? (
        <div className="grid gap-4">
          {curricula.map((cur: any) => (
            <button key={cur.id} onClick={() => openPreview(cur.id)} className="flex items-center gap-4 p-5 bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all text-left group">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600 rounded-xl flex items-center justify-center group-hover:from-blue-200 group-hover:to-indigo-200 transition-colors shrink-0">
                <BookOpen size={28} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-slate-800 group-hover:text-blue-700 truncate">{cur.title}</p>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{cur.description || 'Không có mô tả'}</p>
                <div className="flex gap-3 mt-2 text-xs text-slate-400">
                  <span className="bg-slate-100 px-2 py-0.5 rounded">Độ tuổi: {cur.ageGroup || '3-5'}</span>
                </div>
              </div>
              <Eye size={20} className="text-slate-300 group-hover:text-blue-500 shrink-0" />
            </button>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 text-slate-400">
          <Loader2 size={32} className="animate-spin mx-auto mb-3" />
          <p>Đang tải giáo án...</p>
        </div>
      )}
    </div>
  );
}
