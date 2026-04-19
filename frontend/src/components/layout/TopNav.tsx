import React from 'react';
import { Home, LogOut } from 'lucide-react';
import Link from 'next/link';

interface TopNavProps {
  title: string;
  userName?: string;
  onLogout?: () => void;
  actions?: React.ReactNode;
}

export function TopNav({ title, userName, onLogout, actions }: TopNavProps) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 shadow-sm">
      <div className="flex items-center gap-4">
        <Link href="/" className="text-slate-500 hover:text-slate-800 transition-colors p-2 rounded-full hover:bg-slate-100">
          <Home size={20} />
        </Link>
        <div className="w-px h-6 bg-slate-200"></div>
        <h1 className="text-lg font-semibold text-slate-800">{title}</h1>
      </div>
      
      <div className="flex items-center gap-4">
        {actions}
        {userName && (
          <div className="flex items-center gap-3 ml-4 pl-4 border-l border-slate-200">
            <span className="text-sm font-medium text-slate-600">{userName}</span>
            {onLogout && (
              <button 
                onClick={onLogout}
                className="text-slate-400 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50"
                title="Đăng xuất"
              >
                <LogOut size={18} />
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
