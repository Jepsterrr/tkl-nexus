'use client';

import { useState } from 'react';
import type { User } from 'firebase/auth';
import { usePathname } from 'next/navigation';
import { signOutAdmin } from '@/lib/services/auth';
import { NAV_ITEMS } from './AdminSidebar';

interface AdminContentHeaderProps {
  user: User;
}

export function AdminContentHeader({ user }: AdminContentHeaderProps) {
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOutAdmin();
    } catch {
      // AuthGuard lyssnar på onAuthStateChanged och byter vy — ett misslyckat anrop är ofarligt
    } finally {
      setSigningOut(false);
    }
  };
  // Rubriken härleds från sidomenyns NAV_ITEMS — nya adminsektioner läggs bara till där
  const title =
    NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + '/'))?.label ??
    'Admin';

  return (
    <header className="h-[52px] shrink-0 flex items-center justify-between gap-3 px-4 sm:px-8 bg-[oklch(14%_0.012_265)] border-b border-[oklch(22%_0.015_265)]">
      <span className="truncate text-[0.8125rem] font-semibold text-[oklch(65%_0.02_265)] uppercase tracking-[0.08em]">
        {title}
      </span>
      <div className="flex shrink-0 items-center gap-4 text-[0.8125rem] text-[oklch(62%_0.02_265)]">
        <span className="hidden sm:inline truncate max-w-[24ch]">{user.email ?? ''}</span>
        <button
          type="button"
          title="Logga ut från adminpanelen"
          disabled={signingOut}
          className="shrink-0 border border-[oklch(28%_0.015_265)] rounded px-3 py-1 text-xs text-[oklch(55%_0.02_265)] font-(family-name:--font-body) cursor-pointer transition-colors hover:border-[oklch(55%_0.12_265)] hover:text-[oklch(80%_0.02_265)] disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={handleSignOut}
        >
          {signingOut ? 'Loggar ut…' : 'Logga ut'}
        </button>
      </div>
    </header>
  );
}
