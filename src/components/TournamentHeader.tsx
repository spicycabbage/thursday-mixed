'use client';

import { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { PencilIcon } from '@heroicons/react/24/outline';
import OpenTournamentSwitcher, { getOpenTournaments, getOpenTournamentsServer, subscribeOpenTournaments } from '@/components/OpenTournamentSwitcher';
import {
  getTournamentChromeServerSnapshot,
  getTournamentChromeSnapshot,
  runTournamentEdit,
  runTournamentViewMode,
  subscribeTournamentChrome,
} from '@/lib/tournamentChrome';

function tournamentIdFromPath(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  return parts[0] === 'tournament' ? parts[1] ?? '' : '';
}

function formatDate(dateString: string) {
  const [y, m, d] = dateString.split('-').map(Number);
  const middayUtc = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  return middayUtc.toLocaleDateString('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function TournamentHeader() {
  const pathname = usePathname();
  const id = tournamentIdFromPath(pathname);
  const chrome = useSyncExternalStore(
    subscribeTournamentChrome,
    getTournamentChromeSnapshot,
    getTournamentChromeServerSnapshot
  );
  const open = useSyncExternalStore(subscribeOpenTournaments, getOpenTournaments, getOpenTournamentsServer);
  const meta = chrome.metas.get(id);
  const listed = open.find((item) => item.id === id);
  const name = meta?.name ?? listed?.name ?? '';
  const eventType = meta?.eventType ?? listed?.eventType ?? 'XD';
  const date = meta?.date || listed?.date || '';
  const editTitle = meta?.editTitle ?? 'Edit players';
  const hasBracketView = !!meta?.hasBracketView;
  const viewMode = meta?.viewMode ?? 'match';

  return (
    <div className="shrink-0 border-b border-gray-300">
      <div className="tournament-header-bar px-4 py-2.5 border-b border-gray-300 bg-white">
        <div className="min-w-0 w-full">
          <OpenTournamentSwitcher tournament={{ id, name, eventType }} />
          <div className="tournament-header-date-row">
            <div className="text-2xl text-gray-900 font-bold tournament-header-date">
              {date ? formatDate(date) : '\u00a0'}
            </div>
            <div className="tournament-header-actions">
              {hasBracketView && (
                <div className="tournament-view-toggle hidden md:inline-flex" role="tablist" aria-label="Tournament view">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'match'}
                    onClick={() => runTournamentViewMode('match')}
                    className={`tournament-view-toggle-btn ${viewMode === 'match' ? 'is-active' : ''}`}
                  >
                    Match View
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'bracket'}
                    onClick={() => runTournamentViewMode('bracket')}
                    className={`tournament-view-toggle-btn ${viewMode === 'bracket' ? 'is-active' : ''}`}
                  >
                    Bracket View
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={runTournamentEdit}
                className="tournament-header-edit-btn hidden md:flex"
                title={editTitle}
                aria-label={editTitle}
              >
                <PencilIcon className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
