import { after, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { assembleTournament } from '@/lib/tournamentRepo';
import { analyticsCache } from '@/lib/cache';
import { broadcastTournamentUpdate } from '@/lib/realtime/server';

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await sql`update tournaments set is_finalized=true where id=${id}`;
    analyticsCache.clear();
    const updated = await assembleTournament(id);
    if (!updated) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }
    after(() => broadcastTournamentUpdate(id, updated, undefined, { finalized: true }));
    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Server error' }, { status: 500 });
  }
}


