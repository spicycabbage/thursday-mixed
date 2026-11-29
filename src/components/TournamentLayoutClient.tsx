'use client';

import { ReactNode } from 'react';
import TournamentHeader from '@/components/TournamentHeader';
import { useTabletLayout } from '@/lib/useTabletLayout';

export default function TournamentLayoutClient({ children }: { children: ReactNode }) {
  const tabletLayout = useTabletLayout();
  if (!tabletLayout) return children;

  return (
    <div className="page-shell page-shell-tournament relative !min-h-0">
      <div className="tournament-shell">
        <TournamentHeader />
        <div className="tournament-frame-body">{children}</div>
      </div>
    </div>
  );
}
