'use client';

import { useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { eventTabTitle } from '@/lib/gameLogic';
import { TOURNAMENT_REFRESH_MS } from '@/lib/tournamentSync';

export type OpenTournamentLink = {
  id: string;
  name: string;
  eventType: string;
  date?: string;
};

const EMPTY: OpenTournamentLink[] = [];
const listeners = new Set<() => void>();
let cachedOpen: OpenTournamentLink[] = EMPTY;

function emit(next: OpenTournamentLink[]) {
  cachedOpen = next;
  listeners.forEach((listener) => listener());
}

export function subscribeOpenTournaments(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getOpenTournaments(): OpenTournamentLink[] {
  return cachedOpen;
}

export function getOpenTournamentsServer(): OpenTournamentLink[] {
  return EMPTY;
}

export default function OpenTournamentSwitcher({
  tournament,
}: {
  tournament: { id: string; name?: string | null; eventType?: string | null };
}) {
  const open = useSyncExternalStore(subscribeOpenTournaments, getOpenTournaments, getOpenTournamentsServer);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/tournaments/active?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!ignore && Array.isArray(data?.tournaments)) emit(data.tournaments);
      } catch {
        /* keep the current name if the list fails */
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), TOURNAMENT_REFRESH_MS);
    return () => {
      ignore = true;
      window.clearInterval(timer);
    };
  }, [tournament.id]);

  const current: OpenTournamentLink = {
    id: tournament.id,
    name: tournament.name ?? '',
    eventType: tournament.eventType ?? 'XD',
  };
  const list = open.some((item) => item.id === current.id) ? open : [current, ...open];

  return (
    <div className="tournament-switcher-slot">
      {list.length < 2 ? (
        <div className="tournament-switcher-name">{eventTabTitle(current)}</div>
      ) : (
        <nav className="tournament-switcher" aria-label="Open tournaments">
          {list.map((item) => {
            const active = item.id === current.id;
            return (
              <Link
                key={item.id}
                href={`/tournament/${item.id}`}
                className={`tournament-switcher-tab${active ? ' tournament-switcher-tab-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {eventTabTitle(item)}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
