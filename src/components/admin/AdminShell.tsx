'use client';

import type { User } from 'firebase/auth';
import { AdminSidebar } from './AdminSidebar';
import { AdminContentHeader } from './AdminContentHeader';

interface AdminShellProps {
  user: User;
  children: React.ReactNode;
}

/** Adminlayout (sidomeny + rubrikrad + scrollbar innehållsyta). Renderas av AuthGuard först när användaren är verifierad admin. */
export function AdminShell({ user, children }: AdminShellProps) {
  return (
    <div className="flex h-svh bg-[oklch(12%_0.01_265)] text-[oklch(88%_0.01_265)] font-(family-name:--font-body)">
      <AdminSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminContentHeader user={user} />
        {/* pb på mobil = 60px bottennav i AdminSidebar + luft; håll i synk med dess h-[60px] */}
        <div className="flex-1 overflow-y-auto p-8 pb-[calc(60px+2rem)] md:pb-8">
          {children}
        </div>
      </div>
    </div>
  );
}
