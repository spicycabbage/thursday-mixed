'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Tournament,
  Match,
  Team,
  GroupNumber,
  GroupStandingRow,
  formatCourtLabel,
  formatSideNames,
  getCourtNumbers,
  getGroupStandings,
  getTeamGroup,
  getWinnerTeam,
  isSinglesEvent,
  isTournamentComplete,
} from '@/lib/gameLogic';
import MatchCard from '@/components/matches/MatchCard';
import TeamSummaryModal from '@/components/matches/TeamSummaryModal';

interface BracketViewProps {
  tournament: Tournament;
  canEditScores?: boolean;
  onScoreUpdate?: (matchId: number, scoreA: number, scoreB: number, isEdit?: boolean) => void;
  onRequeue?: (matchId: number) => void;
  onFinalize?: () => void;
  onUnsavedScoreChange?: (matchId: number, unsaved: boolean) => void;
  embedded?: boolean;
}

type SlotResolution =
  | { kind: 'locked'; team: Team; seedTag?: string }
  | { kind: 'projected'; placeholder: string; team: Team }
  | { kind: 'tbd'; placeholder: string };

function teamPlayerNames(tournament: Tournament, team: Team): string {
  const p1 = tournament.players.find((player) => player.id === team.player1Id)?.name ?? '';
  const p2 = team.player2Id
    ? (tournament.players.find((player) => player.id === team.player2Id)?.name ?? '')
    : '';
  return formatSideNames(p1, p2) || `${isSinglesEvent(tournament.eventType) ? 'Player' : 'Team'} ${team.label}`;
}

function winnerOf(tournament: Tournament, match: Match | undefined): Team | null {
  if (!match || !match.completed || match.scoreA == null || match.scoreB == null) return null;
  const side = match.winnerTeam ?? getWinnerTeam(match.scoreA, match.scoreB);
  const winnerId = side === 'B' ? match.teamBId : match.teamAId;
  return tournament.teams.find((team) => team.id === winnerId) ?? null;
}

function loserOf(tournament: Tournament, match: Match | undefined): Team | null {
  if (!match || !match.completed || match.scoreA == null || match.scoreB == null) return null;
  const side = match.winnerTeam ?? getWinnerTeam(match.scoreA, match.scoreB);
  const loserId = side === 'B' ? match.teamAId : match.teamBId;
  return tournament.teams.find((team) => team.id === loserId) ?? null;
}

function GroupMatrixCard({
  tournament,
  group,
  standings,
  canEdit,
  onSelectMatch,
  onSelectTeam,
}: {
  tournament: Tournament;
  group: GroupNumber;
  standings: GroupStandingRow[];
  canEdit: boolean;
  onSelectMatch: (matchId: number) => void;
  onSelectTeam: (teamId: number) => void;
}) {
  const singles = isSinglesEvent(tournament.eventType);
  const teamsInOrder = useMemo(
    () =>
      tournament.teams
        .filter((team) => getTeamGroup(team.id) === group)
        .sort((a, b) => a.id - b.id),
    [tournament.teams, group]
  );

  const groupMatches = useMemo(
    () =>
      tournament.matches.filter(
        (match) =>
          !match.stage &&
          getTeamGroup(match.teamAId) === group &&
          getTeamGroup(match.teamBId) === group
      ),
    [tournament.matches, group]
  );

  const standingByTeamId = useMemo(
    () => new Map(standings.map((row) => [row.team.id, row])),
    [standings]
  );

  const completedCount = groupMatches.filter((match) => match.completed).length;
  const totalGroupMatches = groupMatches.length || 6;
  const groupComplete = completedCount === totalGroupMatches && totalGroupMatches > 0;
  const rangeLabel = group === 1 ? 'A–D' : 'E–H';
  const courts = getCourtNumbers(tournament);
  const groupCourt = courts[group - 1] ?? group;

  const findPairMatch = (team1Id: number, team2Id: number): Match | undefined =>
    groupMatches.find(
      (match) =>
        (match.teamAId === team1Id && match.teamBId === team2Id) ||
        (match.teamAId === team2Id && match.teamBId === team1Id)
    );

  return (
    <section className="bracket-group-card" aria-label={`Group ${group}`}>
      <div className="bracket-group-header">
        <div className="bracket-group-heading">
          <h3 className="bracket-group-title">Group {group}</h3>
          <span className="bracket-group-range">
            {singles ? 'Players' : 'Teams'} {rangeLabel} · Court {groupCourt}
          </span>
        </div>
        <span className={`bracket-status-pill ${groupComplete ? 'is-complete' : ''}`}>
          {groupComplete ? 'Complete' : `${completedCount}/${totalGroupMatches} played`}
        </span>
      </div>

      <div className="bracket-matrix-scroll">
        <table className="bracket-matrix-table">
          <thead>
            <tr>
              <th scope="col" className="bracket-matrix-th-team">
                {singles ? 'Player' : 'Team'}
              </th>
              {teamsInOrder.map((colTeam) => (
                <th key={colTeam.id} scope="col" className="bracket-matrix-th-opp">
                  <span className="bracket-matrix-col-badge">{colTeam.label}</span>
                </th>
              ))}
              <th scope="col" className="bracket-matrix-th-stat">
                W-L
              </th>
              <th scope="col" className="bracket-matrix-th-stat">
                +/-
              </th>
              <th
                scope="col"
                className="bracket-matrix-th-stat"
                title={groupComplete ? 'Final group rank' : 'Temporary group rank'}
              >
                {groupComplete ? 'Rank' : 'Temp'}
              </th>
            </tr>
          </thead>
          <tbody>
            {teamsInOrder.map((rowTeam) => {
              const standing = standingByTeamId.get(rowTeam.id);
              const names = teamPlayerNames(tournament, rowTeam);
              const wins = standing?.wins ?? 0;
              const losses = standing?.losses ?? 0;
              const diff = standing?.pointDiff ?? 0;
              const rank = standing?.rank;
              const advancement = standing?.advancement;

              return (
                <tr key={rowTeam.id}>
                  <th scope="row" className="bracket-matrix-team-cell">
                    <button
                      type="button"
                      className="bracket-matrix-team-btn"
                      onClick={() => onSelectTeam(rowTeam.id)}
                    >
                      <span className="bracket-team-badge">{rowTeam.label}</span>
                      <span className="bracket-matrix-team-names">{names}</span>
                    </button>
                  </th>

                  {teamsInOrder.map((colTeam) => {
                    if (rowTeam.id === colTeam.id) {
                      return (
                        <td key={colTeam.id} className="bracket-matrix-diag" aria-hidden="true">
                          <span className="bracket-matrix-diag-slash" />
                        </td>
                      );
                    }

                    const match = findPairMatch(rowTeam.id, colTeam.id);
                    if (!match) {
                      return (
                        <td key={colTeam.id} className="bracket-matrix-cell is-pending">
                          —
                        </td>
                      );
                    }

                    const isRowA = match.teamAId === rowTeam.id;
                    const rowScore = isRowA ? match.scoreA : match.scoreB;
                    const colScore = isRowA ? match.scoreB : match.scoreA;
                    const isCompleted = match.completed && rowScore != null && colScore != null;
                    const won = isCompleted && rowScore > colScore;
                    const onCourt = !match.completed && match.court > 0;
                    const courtText = onCourt ? formatCourtLabel(match.court, true) : null;

                    const stateClass = isCompleted
                      ? won
                        ? 'is-win'
                        : 'is-loss'
                      : onCourt
                        ? 'is-live'
                        : 'is-pending';

                    const content = isCompleted ? (
                      <span className="bracket-cell-result">
                        <span className="bracket-cell-outcome">{won ? 'W' : 'L'}</span>
                        <span className="bracket-cell-score">
                          {rowScore}-{colScore}
                        </span>
                      </span>
                    ) : courtText ? (
                      <span className="bracket-cell-court">{courtText}</span>
                    ) : (
                      <span className="bracket-cell-vs">vs</span>
                    );

                    const ariaLabel = isCompleted
                      ? `${rowTeam.label} vs ${colTeam.label}: ${rowScore}-${colScore}`
                      : courtText
                        ? `${rowTeam.label} vs ${colTeam.label}: playing on ${courtText}`
                        : `${rowTeam.label} vs ${colTeam.label}: pending`;

                    return (
                      <td key={colTeam.id} className={`bracket-matrix-cell ${stateClass}`}>
                        {canEdit ? (
                          <button
                            type="button"
                            className="bracket-matrix-cell-btn"
                            onClick={() => onSelectMatch(match.id)}
                            aria-label={`${ariaLabel}. ${isCompleted ? 'Edit score' : 'Enter score'}`}
                          >
                            {content}
                          </button>
                        ) : (
                          <div className="bracket-matrix-cell-static" aria-label={ariaLabel}>
                            {content}
                          </div>
                        )}
                      </td>
                    );
                  })}

                  <td className="bracket-matrix-stat">
                    {wins}-{losses}
                  </td>
                  <td className="bracket-matrix-stat">
                    {diff > 0 ? '+' : ''}
                    {diff}
                  </td>
                  <td className="bracket-matrix-stat">
                    {rank != null ? (
                      <span
                        className={`bracket-rank-pill ${
                          advancement === 'main'
                            ? 'is-main'
                            : advancement === 'consolation'
                              ? 'is-consolation'
                              : ''
                        }`}
                      >
                        {rank}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BracketMatchNode({
  title,
  placeTag,
  match,
  slotA,
  slotB,
  seedTagA,
  seedTagB,
  tournament,
  canEdit,
  onSelectMatch,
  highlightTone = 'main',
}: {
  title: string;
  placeTag?: string;
  match?: Match;
  slotA: SlotResolution;
  slotB: SlotResolution;
  seedTagA?: string;
  seedTagB?: string;
  tournament: Tournament;
  canEdit: boolean;
  onSelectMatch: (matchId: number) => void;
  highlightTone?: 'main' | 'consolation';
}) {
  const isCompleted = !!match?.completed && match.scoreA != null && match.scoreB != null;
  const winnerSide =
    isCompleted && match
      ? (match.winnerTeam ?? getWinnerTeam(match.scoreA!, match.scoreB!))
      : null;
  const onCourt = !!match && !match.completed && match.court > 0;
  const courtLabel = onCourt && match ? formatCourtLabel(match.court, true) : null;
  const clickable = !!match && canEdit;

  const teamA = match ? tournament.teams.find((t) => t.id === match.teamAId) ?? null : null;
  const teamB = match ? tournament.teams.find((t) => t.id === match.teamBId) ?? null : null;

  const renderSlot = (
    teamFromMatch: Team | null,
    fallback: SlotResolution,
    seedTag: string | undefined,
    score: number | null | undefined,
    isWinner: boolean,
    isLoser: boolean
  ) => {
    const resolvedTeam =
      teamFromMatch ?? (fallback.kind === 'locked' ? fallback.team : null);
    const tag = seedTag ?? (fallback.kind === 'locked' ? fallback.seedTag : undefined);

    if (resolvedTeam) {
      return (
        <div
          className={`bracket-node-side ${isWinner ? 'is-winner' : ''} ${
            isLoser ? 'is-loser' : ''
          }`}
        >
          <span className="bracket-team-badge">{resolvedTeam.label}</span>
          <div className="bracket-node-team-text">
            <span className="bracket-node-names">{teamPlayerNames(tournament, resolvedTeam)}</span>
            {tag && <span className="bracket-node-seed">{tag}</span>}
          </div>
          <span className="bracket-node-score">
            {isCompleted && score != null ? score : '—'}
          </span>
        </div>
      );
    }

    if (fallback.kind === 'projected') {
      return (
        <div className="bracket-node-side is-placeholder">
          <span className="bracket-team-badge is-muted">{fallback.team.label}</span>
          <div className="bracket-node-team-text">
            <span className="bracket-node-placeholder">{fallback.placeholder}</span>
            <span className="bracket-node-projected">
              Temp: {teamPlayerNames(tournament, fallback.team)}
            </span>
          </div>
          <span className="bracket-node-score">—</span>
        </div>
      );
    }

    return (
      <div className="bracket-node-side is-placeholder">
        <span className="bracket-team-badge is-tbd">?</span>
        <div className="bracket-node-team-text">
          <span className="bracket-node-placeholder">
            {fallback.kind === 'tbd' ? fallback.placeholder : 'TBD'}
          </span>
        </div>
        <span className="bracket-node-score">—</span>
      </div>
    );
  };

  const inner = (
    <>
      <div className="bracket-node-top">
        <span className="bracket-node-title">{title}</span>
        <div className="bracket-node-badges">
          {placeTag && (
            <span className={`bracket-node-place is-${highlightTone}`}>{placeTag}</span>
          )}
          {courtLabel ? (
            <span className="bracket-node-court">{courtLabel}</span>
          ) : match?.matchNumber ? (
            <span className="bracket-node-num">#{match.matchNumber}</span>
          ) : null}
        </div>
      </div>
      <div className="bracket-node-sides">
        {renderSlot(
          teamA,
          slotA,
          seedTagA,
          match?.scoreA,
          winnerSide === 'A',
          winnerSide === 'B'
        )}
        {renderSlot(
          teamB,
          slotB,
          seedTagB,
          match?.scoreB,
          winnerSide === 'B',
          winnerSide === 'A'
        )}
      </div>
    </>
  );

  const cardClass = `bracket-node-card ${isCompleted ? 'is-completed' : ''} ${
    onCourt ? 'is-live' : ''
  } ${clickable ? 'is-clickable' : ''}`;

  if (clickable && match) {
    return (
      <button
        type="button"
        className={cardClass}
        onClick={() => onSelectMatch(match.id)}
      >
        {inner}
      </button>
    );
  }

  return <div className={cardClass}>{inner}</div>;
}

export default function BracketView({
  tournament,
  canEditScores = false,
  onScoreUpdate,
  onRequeue,
  onFinalize,
  onUnsavedScoreChange,
  embedded = false,
}: BracketViewProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [modalMatchId, setModalMatchId] = useState<number | null>(null);

  const canEdit = canEditScores && !tournament.isFinalized && !!onScoreUpdate;
  const courts = useMemo(() => getCourtNumbers(tournament), [tournament]);
  const mainCourt = courts[0] ?? 1;
  const consolationCourt = courts[1] ?? 2;
  const g1Standings = useMemo(() => getGroupStandings(tournament, 1), [tournament]);
  const g2Standings = useMemo(() => getGroupStandings(tournament, 2), [tournament]);

  const g1Matches = useMemo(
    () =>
      tournament.matches.filter(
        (m) => !m.stage && getTeamGroup(m.teamAId) === 1 && getTeamGroup(m.teamBId) === 1
      ),
    [tournament.matches]
  );
  const g2Matches = useMemo(
    () =>
      tournament.matches.filter(
        (m) => !m.stage && getTeamGroup(m.teamAId) === 2 && getTeamGroup(m.teamBId) === 2
      ),
    [tournament.matches]
  );

  const g1Complete = g1Matches.length === 6 && g1Matches.every((m) => m.completed);
  const g2Complete = g2Matches.length === 6 && g2Matches.every((m) => m.completed);
  const g1AnyPlayed = g1Matches.some((m) => m.completed);
  const g2AnyPlayed = g2Matches.some((m) => m.completed);

  const resolveGroupSeed = (group: GroupNumber, seedIndex: number, ordinal: string): SlotResolution => {
    const standings = group === 1 ? g1Standings : g2Standings;
    const complete = group === 1 ? g1Complete : g2Complete;
    const anyPlayed = group === 1 ? g1AnyPlayed : g2AnyPlayed;
    const row = standings[seedIndex];
    const placeholder = `Group ${group} · ${ordinal}`;
    if (complete && row) {
      return { kind: 'locked', team: row.team, seedTag: `G${group} #${seedIndex + 1}` };
    }
    if (anyPlayed && row) {
      return { kind: 'projected', placeholder, team: row.team };
    }
    return { kind: 'tbd', placeholder };
  };

  const mainSemis = useMemo(
    () => tournament.matches.filter((m) => m.stage === 'semi').sort((a, b) => a.id - b.id),
    [tournament.matches]
  );
  const consSemis = useMemo(
    () =>
      tournament.matches
        .filter((m) => m.stage === 'consolation_semi')
        .sort((a, b) => a.id - b.id),
    [tournament.matches]
  );
  const mainFinal = useMemo(
    () => tournament.matches.find((m) => m.stage === 'final'),
    [tournament.matches]
  );
  const thirdMatch = useMemo(
    () => tournament.matches.find((m) => m.stage === 'third'),
    [tournament.matches]
  );
  const fifthMatch = useMemo(
    () => tournament.matches.find((m) => m.stage === 'fifth'),
    [tournament.matches]
  );
  const seventhMatch = useMemo(
    () => tournament.matches.find((m) => m.stage === 'seventh'),
    [tournament.matches]
  );

  const resolveSemiOutcome = (
    semi: Match | undefined,
    outcome: 'winner' | 'loser',
    placeholder: string
  ): SlotResolution => {
    const team = outcome === 'winner' ? winnerOf(tournament, semi) : loserOf(tournament, semi);
    if (team) return { kind: 'locked', team };
    return { kind: 'tbd', placeholder };
  };

  const modalMatch = useMemo(
    () => (modalMatchId ? tournament.matches.find((m) => m.id === modalMatchId) ?? null : null),
    [modalMatchId, tournament.matches]
  );

  const handleModalScoreUpdate = useCallback(
    (matchId: number, scoreA: number, scoreB: number, isEdit?: boolean) => {
      onScoreUpdate?.(matchId, scoreA, scoreB, isEdit);
      setModalMatchId(null);
    },
    [onScoreUpdate]
  );

  const requestRequeue = useCallback(
    (matchId: number) => {
      if (!onRequeue || tournament.isFinalized) return;
      const matchNumber = tournament.matches.find((match) => match.id === matchId)?.matchNumber;
      const confirmed = window.confirm(
        `Requeue ${matchNumber ? `Match ${matchNumber}` : 'this match'}? The score will be cleared and it will go to the end of the queue.`
      );
      if (!confirmed) return;
      onRequeue(matchId);
      setModalMatchId(null);
    },
    [onRequeue, tournament.isFinalized, tournament.matches]
  );

  useEffect(() => {
    if (!modalMatchId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModalMatchId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalMatchId]);

  const showFinalize = !!onFinalize && isTournamentComplete(tournament) && !tournament.isFinalized;

  return (
    <div className={`bracket-view-root ${embedded ? 'is-embedded' : ''}`}>
      <div className="bracket-view-container">
        {/* Group Matrix Section */}
        <div className="bracket-section">
          <div className="bracket-section-header">
            <div>
              <h2 className="bracket-section-title">Group Stage</h2>
              <p className="bracket-section-subtitle">
                Round-robin within each group. Top 2 advance to Main Bracket (1–4); bottom 2 advance to Consolation (5–8).
              </p>
            </div>
            {canEdit && (
              <span className="bracket-edit-hint">Tap a match cell or bracket game to score</span>
            )}
          </div>

          <div className="bracket-groups-grid">
            <GroupMatrixCard
              tournament={tournament}
              group={1}
              standings={g1Standings}
              canEdit={canEdit}
              onSelectMatch={setModalMatchId}
              onSelectTeam={setSelectedTeamId}
            />
            <GroupMatrixCard
              tournament={tournament}
              group={2}
              standings={g2Standings}
              canEdit={canEdit}
              onSelectMatch={setModalMatchId}
              onSelectTeam={setSelectedTeamId}
            />
          </div>

          <div className="bracket-legend">
            <span className="bracket-legend-item">
              <span className="bracket-rank-pill is-main">1–2</span>
              Main Playoff Bracket (1st–4th)
            </span>
            <span className="bracket-legend-item">
              <span className="bracket-rank-pill is-consolation">3–4</span>
              Consolation Bracket (5th–8th)
            </span>
          </div>
        </div>

        {/* Playoff Brackets Section */}
        <div className="bracket-section">
          <div className="bracket-section-header">
            <div>
              <h2 className="bracket-section-title">Playoff Brackets</h2>
              <p className="bracket-section-subtitle">
                Crossover semifinals followed by placement finals for 1st–4th and 5th–8th.
              </p>
            </div>
          </div>

          <div className="bracket-stages-stack">
            {/* Main Bracket (1st - 4th) */}
            <section className="bracket-stage-card is-main" aria-label="Main Playoff Bracket">
              <div className="bracket-stage-header">
                <h3 className="bracket-stage-title">Main Playoff Bracket</h3>
                <span className="bracket-stage-badge is-main">
                  Court {mainCourt} · 1st – 4th Place
                </span>
              </div>

              <div className="bracket-tree-layout">
                <div className="bracket-tree-primary">
                  <div className="bracket-tree-semi-top">
                    <BracketMatchNode
                      title="Semifinal 1"
                      match={mainSemis[0]}
                      slotA={resolveGroupSeed(1, 0, '1st')}
                      slotB={resolveGroupSeed(2, 1, '2nd')}
                      seedTagA="G1 #1"
                      seedTagB="G2 #2"
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="main"
                    />
                  </div>
                  <div className="bracket-tree-semi-bottom">
                    <BracketMatchNode
                      title="Semifinal 2"
                      match={mainSemis[1]}
                      slotA={resolveGroupSeed(2, 0, '1st')}
                      slotB={resolveGroupSeed(1, 1, '2nd')}
                      seedTagA="G2 #1"
                      seedTagB="G1 #2"
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="main"
                    />
                  </div>
                  <div className="bracket-tree-connector-top" aria-hidden="true" />
                  <div className="bracket-tree-connector-bottom" aria-hidden="true" />
                  <div className="bracket-tree-final">
                    <BracketMatchNode
                      title="Championship Final"
                      placeTag="1st / 2nd"
                      match={mainFinal}
                      slotA={resolveSemiOutcome(mainSemis[0], 'winner', 'Winner Semifinal 1')}
                      slotB={resolveSemiOutcome(mainSemis[1], 'winner', 'Winner Semifinal 2')}
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="main"
                    />
                  </div>
                </div>

                <div className="bracket-tree-placement">
                  <div className="bracket-tree-placement-spacer" aria-hidden="true" />
                  <div className="bracket-tree-placement-card">
                    <BracketMatchNode
                      title="3rd Place Match"
                      placeTag="3rd / 4th"
                      match={thirdMatch}
                      slotA={resolveSemiOutcome(mainSemis[0], 'loser', 'Loser Semifinal 1')}
                      slotB={resolveSemiOutcome(mainSemis[1], 'loser', 'Loser Semifinal 2')}
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="main"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Consolation Bracket (5th - 8th) */}
            <section className="bracket-stage-card is-consolation" aria-label="Consolation Bracket">
              <div className="bracket-stage-header">
                <h3 className="bracket-stage-title">Consolation Bracket</h3>
                <span className="bracket-stage-badge is-consolation">
                  Court {consolationCourt} · 5th – 8th Place
                </span>
              </div>

              <div className="bracket-tree-layout">
                <div className="bracket-tree-primary">
                  <div className="bracket-tree-semi-top">
                    <BracketMatchNode
                      title="Consolation Semi 1"
                      match={consSemis[0]}
                      slotA={resolveGroupSeed(1, 2, '3rd')}
                      slotB={resolveGroupSeed(2, 3, '4th')}
                      seedTagA="G1 #3"
                      seedTagB="G2 #4"
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="consolation"
                    />
                  </div>
                  <div className="bracket-tree-semi-bottom">
                    <BracketMatchNode
                      title="Consolation Semi 2"
                      match={consSemis[1]}
                      slotA={resolveGroupSeed(2, 2, '3rd')}
                      slotB={resolveGroupSeed(1, 3, '4th')}
                      seedTagA="G2 #3"
                      seedTagB="G1 #4"
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="consolation"
                    />
                  </div>
                  <div className="bracket-tree-connector-top" aria-hidden="true" />
                  <div className="bracket-tree-connector-bottom" aria-hidden="true" />
                  <div className="bracket-tree-final">
                    <BracketMatchNode
                      title="5th Place Match"
                      placeTag="5th / 6th"
                      match={fifthMatch}
                      slotA={resolveSemiOutcome(consSemis[0], 'winner', 'Winner Cons. Semi 1')}
                      slotB={resolveSemiOutcome(consSemis[1], 'winner', 'Winner Cons. Semi 2')}
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="consolation"
                    />
                  </div>
                </div>

                <div className="bracket-tree-placement">
                  <div className="bracket-tree-placement-spacer" aria-hidden="true" />
                  <div className="bracket-tree-placement-card">
                    <BracketMatchNode
                      title="7th Place Match"
                      placeTag="7th / 8th"
                      match={seventhMatch}
                      slotA={resolveSemiOutcome(consSemis[0], 'loser', 'Loser Cons. Semi 1')}
                      slotB={resolveSemiOutcome(consSemis[1], 'loser', 'Loser Cons. Semi 2')}
                      tournament={tournament}
                      canEdit={canEdit}
                      onSelectMatch={setModalMatchId}
                      highlightTone="consolation"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {!embedded && (showFinalize || tournament.isFinalized) && (
          <div className="bracket-footer-actions">
            {showFinalize && (
              <button
                type="button"
                onClick={onFinalize}
                className="team-standings-finalize-btn !mt-0 max-w-xs"
              >
                Finalize Tournament
              </button>
            )}
            {tournament.isFinalized && (
              <p className="team-standings-finalized-label !mt-0 max-w-xs">
                Tournament finalized
              </p>
            )}
            <Link href="/" className="team-standings-home-link !mt-0 max-w-xs">
              Return to Home
            </Link>
          </div>
        )}
      </div>

      <TeamSummaryModal
        tournament={tournament}
        teamId={selectedTeamId}
        onClose={() => setSelectedTeamId(null)}
      />

      {modalMatch && onScoreUpdate && (
        <div
          className="match-edit-modal-backdrop"
          role="presentation"
          onClick={() => setModalMatchId(null)}
        >
          <div
            className="match-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bracket-match-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="match-edit-modal-header">
              <h3 id="bracket-match-modal-title" className="match-edit-modal-title">
                {modalMatch.matchNumber ? `Match ${modalMatch.matchNumber}` : 'Enter Score'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMatchId(null)}
                className="match-edit-modal-close"
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="match-edit-modal-body">
              <MatchCard
                match={modalMatch}
                tournament={tournament}
                onScoreUpdate={handleModalScoreUpdate}
                onUnsavedScoreChange={onUnsavedScoreChange}
                variant="default"
                labelMode="sequential"
                initialEditing={modalMatch.completed}
                onRequeue={modalMatch.completed && onRequeue ? requestRequeue : undefined}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
