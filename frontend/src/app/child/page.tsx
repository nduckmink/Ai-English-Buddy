'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getChildCurricula, type AppUser, type ChildCurriculum } from '@/lib/api';
import { TopNav } from '@/components/layout/TopNav';
import { Bot } from 'lucide-react';
import { CurriculumList } from '@/components/child/CurriculumList';
import { MochiSession } from '@/components/child/MochiSession';

export default function ChildPage() {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [curricula, setCurricula] = useState<ChildCurriculum[]>([]);
  const [loadingCurricula, setLoadingCurricula] = useState(true);

  // Active session
  const [activeSession, setActiveSession] = useState<{
    curriculumId: string;
    curriculumTitle: string;
  } | null>(null);

  // Load user
  useEffect(() => {
    const stored = localStorage.getItem('mochi_user');
    if (!stored) { router.push('/'); return; }
    const parsed: AppUser = JSON.parse(stored);
    if (parsed.role !== 'child') { router.push('/'); return; }
    setUser(parsed);

    getChildCurricula(parsed.id)
      .then((data) => setCurricula(data.curricula))
      .catch(console.error)
      .finally(() => setLoadingCurricula(false));
  }, [router]);

  if (!user) return null;

  // ---- Active Session → MochiSession component ----
  if (activeSession) {
    return (
      <MochiSession
        userId={user.id}
        curriculumId={activeSession.curriculumId}
        curriculumTitle={activeSession.curriculumTitle}
        onSessionEnd={() => setActiveSession(null)}
      />
    );
  }

  // ---- Select Curriculum ----
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TopNav 
        title="Mochi AI Tutor" 
        userName={user.name}
        onLogout={() => { localStorage.removeItem('mochi_user'); router.push('/'); }} 
      />
      
      <main className="flex-1 flex flex-col items-center justify-center p-8 text-slate-800">
        <div className="text-center mb-10 animate-slide-up">
          <div className="flex justify-center mb-6">
            <div className="w-24 h-24 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center shadow-inner animate-float">
              <Bot size={56} strokeWidth={1.5} />
            </div>
          </div>
          <h1 className="text-4xl font-extrabold text-slate-800 mb-2">
            Chào bé <span className="text-purple-600">{user.name}</span>!
          </h1>
          <p className="text-lg text-slate-500">Chọn bài học hôm nay để bắt đầu chơi với Mochi nhé.</p>
        </div>

        <CurriculumList 
          curricula={curricula}
          loadingCurricula={loadingCurricula}
          loadingCurrId={null}
          onSelect={(currId) => {
            const curr = curricula.find(c => c.id === currId);
            setActiveSession({
              curriculumId: currId,
              curriculumTitle: curr?.title || 'Mochi',
            });
          }}
        />
      </main>
    </div>
  );
}
