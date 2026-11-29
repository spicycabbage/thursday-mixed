import { formatCourtLabel, type RestingCourt } from '@/lib/gameLogic';

export default function RestingCourtCard({ court }: { court: RestingCourt }) {
  const label = formatCourtLabel(court.court) ?? 'Court';
  return (
    <div className="resting-court-card">
      <p className="resting-court-title">{label}</p>
      <p className="resting-court-status">Open</p>
      <p className="resting-court-body">
        No qualifying matchup available. Waiting for more teams to be freed.
      </p>
    </div>
  );
}
