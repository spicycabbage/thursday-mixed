import { ReactNode } from 'react';
import TournamentLayoutClient from '@/components/TournamentLayoutClient';

export default function TournamentLayout({ children }: { children: ReactNode }) {
  return <TournamentLayoutClient>{children}</TournamentLayoutClient>;
}
