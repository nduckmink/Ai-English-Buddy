'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { type AppUser } from '@/lib/api';
import { TopNav } from '@/components/layout/TopNav';
import { ChildrenTab } from '@/components/parent/ChildrenTab';
import { MarketTab } from '@/components/parent/MarketTab';
import { Baby, ShoppingBag } from 'lucide-react';

type Tab = 'children' | 'market';

export default function ParentPage() {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [tab, setTab] = useState<Tab>('children');

  useEffect(() => {
    const stored = localStorage.getItem('mochi_user');
    if (!stored) { router.push('/'); return; }
    const parsed: AppUser = JSON.parse(stored);
    if (parsed.role !== 'parent') { router.push('/'); return; }
    setUser(parsed);
  }, [router]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TopNav
        title="Dashboard Phụ Huynh"
        userName={user.name}
        onLogout={() => { localStorage.removeItem('mochi_user'); router.push('/'); }}
      />

      {/* Tab bar */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex">
          <button
            onClick={() => setTab('children')}
            className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-bold border-b-2 transition-all ${
              tab === 'children' ? 'border-emerald-500 text-emerald-700 bg-emerald-50/30' : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <Baby size={18} /> Trẻ
          </button>
          <button
            onClick={() => setTab('market')}
            className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-bold border-b-2 transition-all ${
              tab === 'market' ? 'border-blue-500 text-blue-700 bg-blue-50/30' : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <ShoppingBag size={18} /> Chợ Giáo Án
          </button>
        </div>
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 space-y-6 text-slate-800">
        {tab === 'children' && <ChildrenTab parentId={user.id} />}
        {tab === 'market' && <MarketTab />}
      </main>
    </div>
  );
}
