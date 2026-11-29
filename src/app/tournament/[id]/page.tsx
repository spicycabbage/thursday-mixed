import { cache } from 'react';
import type { Metadata } from 'next';
import TournamentScreen from '@/components/TournamentScreen';
import { assembleTournament } from '@/lib/tournamentRepo';
import { eventTabTitle, type Tournament } from '@/lib/gameLogic';

const loadTournament = cache(async (id: string): Promise<Tournament | null> => {
  try {
    return await assembleTournament(id);
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: PageProps<'/tournament/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const tournament = await loadTournament(id);
  if (!tournament) return {};
  return { title: { absolute: eventTabTitle(tournament) } };
}

export default async function TournamentPage({ params }: PageProps<'/tournament/[id]'>) {
  const { id } = await params;
  const tournament = await loadTournament(id);
  return (
    <TournamentScreen
      id={id}
      initialTournament={tournament ? (JSON.parse(JSON.stringify(tournament)) as Tournament) : null}
    />
  );
}
