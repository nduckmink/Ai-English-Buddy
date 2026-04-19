'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getUsers, type AppUser } from '@/lib/api';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Bot, Baby, GraduationCap, Users, Loader2, ArrowRight } from 'lucide-react';

export default function Home() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [navigatingId, setNavigatingId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    getUsers()
      .then((data) => setUsers(data.users))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const selectUser = (user: AppUser) => {
    setNavigatingId(user.id);
    localStorage.setItem('mochi_user', JSON.stringify(user));
    if (user.role === 'child') router.push('/child');
    else if (user.role === 'teacher') router.push('/composer');
    else router.push('/parent');
  };

  const teachers = users.filter((u) => u.role === 'teacher');
  const parents = users.filter((u) => u.role === 'parent');
  const children = users.filter((u) => u.role === 'child');

  const isNavigating = navigatingId !== null;

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-8 text-slate-800">
      {/* Hero */}
      <div className="text-center mb-12 animate-slide-up">
        <div className="flex justify-center mb-6">
          <div className="w-24 h-24 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center shadow-inner animate-float">
            <Bot size={56} strokeWidth={1.5} />
          </div>
        </div>
        <h1 className="text-5xl font-extrabold text-slate-800 tracking-tight mb-4">
          Mochi <span className="text-blue-600">AI</span>
        </h1>
        <p className="text-lg text-slate-500 max-w-md mx-auto">
          Nền tảng học tiếng Anh qua hội thoại thông minh
        </p>
      </div>

      {loading ? (
        <div className="flex flex-col items-center text-slate-400 gap-3">
          <Loader2 className="animate-spin" size={32} />
          <p className="text-sm font-medium">Đang tải dữ liệu...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl w-full">
          {/* Bé */}
          <Card className="border-t-4 border-t-purple-400">
            <CardHeader className="bg-purple-50/50 flex items-center gap-3">
              <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
                <Baby size={24} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Học sinh</h2>
            </CardHeader>
            <CardBody className="space-y-3">
              {children.map((u) => (
                <UserItem key={u.id} user={u} navigatingId={navigatingId} isNavigating={isNavigating} onSelect={() => selectUser(u)} colorClass="purple" />
              ))}
              {children.length === 0 && <p className="text-center text-slate-400 text-sm py-4">Chưa có dữ liệu</p>}
            </CardBody>
          </Card>

          {/* Giáo viên */}
          <Card className="border-t-4 border-t-blue-400">
            <CardHeader className="bg-blue-50/50 flex items-center gap-3">
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <GraduationCap size={24} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Giáo viên</h2>
            </CardHeader>
            <CardBody className="space-y-3">
              {teachers.map((u) => (
                <UserItem key={u.id} user={u} navigatingId={navigatingId} isNavigating={isNavigating} onSelect={() => selectUser(u)} colorClass="blue" />
              ))}
              {teachers.length === 0 && <p className="text-center text-slate-400 text-sm py-4">Chưa có dữ liệu</p>}
            </CardBody>
          </Card>

          {/* Phụ huynh */}
          <Card className="border-t-4 border-t-emerald-400">
            <CardHeader className="bg-emerald-50/50 flex items-center gap-3">
              <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                <Users size={24} />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Phụ huynh</h2>
            </CardHeader>
            <CardBody className="space-y-3">
              {parents.map((u) => (
                <UserItem key={u.id} user={u} navigatingId={navigatingId} isNavigating={isNavigating} onSelect={() => selectUser(u)} colorClass="emerald" />
              ))}
              {parents.length === 0 && <p className="text-center text-slate-400 text-sm py-4">Chưa có dữ liệu</p>}
            </CardBody>
          </Card>
        </div>
      )}
    </main>
  );
}

function UserItem({ 
  user, 
  navigatingId, 
  isNavigating, 
  onSelect, 
  colorClass 
}: { 
  user: AppUser, 
  navigatingId: string | null, 
  isNavigating: boolean, 
  onSelect: () => void,
  colorClass: 'purple' | 'blue' | 'emerald'
}) {
  const isTarget = navigatingId === user.id;
  
  const bgColors = {
    purple: 'hover:bg-purple-50 hover:border-purple-200',
    blue: 'hover:bg-blue-50 hover:border-blue-200',
    emerald: 'hover:bg-emerald-50 hover:border-emerald-200'
  };
  
  const textColors = {
    purple: 'text-purple-700',
    blue: 'text-blue-700',
    emerald: 'text-emerald-700'
  };

  return (
    <button
      onClick={onSelect}
      disabled={isNavigating}
      className={`w-full flex items-center justify-between p-3 rounded-xl border border-transparent transition-all group ${bgColors[colorClass]} ${isTarget ? `bg-${colorClass}-50 border-${colorClass}-200 shadow-sm` : ''} ${isNavigating && !isTarget ? 'opacity-50 grayscale' : ''}`}
    >
      <div className="flex flex-col items-start text-left">
        <span className="font-semibold text-slate-700 group-hover:text-slate-900 transition-colors">{user.name}</span>
        <span className="text-xs text-slate-400">{user.email}</span>
      </div>
      {isTarget ? (
        <Loader2 className={`animate-spin ${textColors[colorClass]}`} size={18} />
      ) : (
        <ArrowRight size={18} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
      )}
    </button>
  );
}
