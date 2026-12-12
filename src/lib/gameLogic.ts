export const TEAM_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;
export const TEAM_COUNTS = [4, 5, 6, 7, 8, 9] as const;
export const NUM_TEAMS = 6;
export const NUM_PLAYERS = 12;
export const NUM_ROUNDS = 8;
export const NUM_MATCHES = 15;
export const MAX_FINISH_PLACES = 8;

export type TeamLabel = (typeof TEAM_LABELS)[number];
export type TeamCount = (typeof TEAM_COUNTS)[number];

export interface Player {
  id: number;
  name: string;
  teamId: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  rank?: number;
}

export interface Team {
  id: number;
  label: TeamLabel;
  player1Id: number;
  player2Id: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  rank?: number;
}

export interface Match {
  id: number;
  round: number;
  court: number;
  teamAId: number;
  teamBId: number;
  teamA: { player1: number; player2: number };
  teamB: { player1: number; player2: number };
  scoreA: number | null;
  scoreB: number | null;
  completed: boolean;
  winnerTeam?: 'A' | 'B' | null;
  queueOrder?: number;
  finishOrder?: number;
  streakA?: number;
  streakB?: number;
  /** Handed out when the match reaches Playing Now. Absent while it is still in the queue. */
  matchNumber?: number;
  /** Set when the match is placed on a court after the tournament has started. */
  startedAt?: string;
  /** Set the first time a score is submitted for a match that had started. */
  endedAt?: string;
  /** Absent on round-robin matches. Set for the 4- and 6-team knockout. */
  stage?: PlayoffStage;
}

export type PlayoffStage = 'semi' | 'final' | 'third' | 'consolation_semi' | 'fifth' | 'seventh';

export const PLAYOFF_STAGES: readonly PlayoffStage[] = [
  'semi',
  'final',
  'third',
  'consolation_semi',
  'fifth',
  'seventh',
] as const;

export function playoffStageOf(value: unknown): PlayoffStage | undefined {
  if (typeof value === 'string' && (PLAYOFF_STAGES as readonly string[]).includes(value)) {
    return value as PlayoffStage;
  }
  return undefined;
}

export type GroupNumber = 1 | 2;

export function getTeamGroup(teamId: number): GroupNumber {
  return teamId <= 4 ? 1 : 2;
}

export function isGroupStageTournament(tournament: {
  teams: { length: number };
  matches: { stage?: PlayoffStage }[];
}): boolean {
  if (tournament.teams.length !== 8) return false;
  const nonPlayoff = tournament.matches.filter((match) => !match.stage);
  return nonPlayoff.length === 12;
}

/** Lane 0 (1st court): Group 1 & Main Bracket. Lane 1 (2nd court): Group 2 & Consolation Bracket. */
export function eightTeamCourtLane(match: Pick<Match, 'teamAId' | 'stage'>): 0 | 1 {
  if (match.stage) {
    if (
      match.stage === 'consolation_semi' ||
      match.stage === 'fifth' ||
      match.stage === 'seventh'
    ) {
      return 1;
    }
    return 0;
  }
  return getTeamGroup(match.teamAId) === 1 ? 0 : 1;
}

export function isEightTeamGroupMatches(matches: Match[]): boolean {
  const nonPlayoff = matches.filter((match) => !match.stage);
  if (nonPlayoff.length !== 12) return false;
  let maxTeam = 0;
  for (const match of nonPlayoff) {
    if (match.teamAId > maxTeam) maxTeam = match.teamAId;
    if (match.teamBId > maxTeam) maxTeam = match.teamBId;
  }
  return maxTeam === 8;
}

export type EventType = 'MD' | 'WD' | 'XD' | 'MS' | 'WS';

export const DOUBLES_EVENT_TYPES: EventType[] = ['MD', 'WD', 'XD'];
export const SINGLES_EVENT_TYPES: EventType[] = ['MS', 'WS'];
export const EVENT_TYPES: EventType[] = [...DOUBLES_EVENT_TYPES, ...SINGLES_EVENT_TYPES];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  MD: "Men's Doubles",
  WD: "Women's Doubles",
  XD: 'Mixed Doubles',
  MS: "Men's Singles",
  WS: "Women's Singles",
};

export function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

export function isSinglesEvent(value: string | null | undefined): boolean {
  return value === 'MS' || value === 'WS';
}

export function formatSideNames(primary: string, partner?: string | null): string {
  const a = primary.trim();
  const b = (partner ?? '').trim();
  if (a && b) return `${a} & ${b}`;
  return a || b;
}

export function eventTypeOf(value: string | null | undefined): EventType {
  return value && isEventType(value) ? value : 'XD';
}

export function eventTabTitle(tournament: { name?: string | null; eventType?: string | null }): string {
  const name = tournament.name?.trim();
  if (name) return name;
  return EVENT_TYPE_LABELS[eventTypeOf(tournament.eventType)];
}

export interface Tournament {
  id: string;
  name: string;
  eventType: EventType;
  date: string;
  teams: Team[];
  players: Player[];
  matches: Match[];
  currentRound: number;
  isFinalized: boolean;
  createdAt: Date;
  courtNumbers?: number[];
  /** When Start was pressed. Absent until the tournament officially begins. */
  startedAt?: string;
}

export interface TeamRegistration {
  player1: string;
  player2: string;
}

export function isTeamCount(value: number): value is TeamCount {
  return (TEAM_COUNTS as readonly number[]).includes(value);
}

export function courtCountForTeams(teamCount: number): number {
  if (teamCount === 4) return 1;
  if (teamCount === 9) return 3;
  return 2;
}


export const UNASSIGNED_COURT = 0;

export function defaultCourtNumbers(teamCount: number): number[] {
  return Array.from({ length: courtCountForTeams(teamCount) }, (_, index) => index + 1);
}

export function normalizeCourtNumbers(input: unknown, teamCount: number): number[] | null {
  const count = courtCountForTeams(teamCount);
  if (input == null) return defaultCourtNumbers(teamCount);
  if (!Array.isArray(input) || input.length !== count) return null;
  const nums = input.map((value) => {
    if (typeof value === 'number' && Number.isInteger(value)) return value;
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim());
    return NaN;
  });
  if (nums.some((value) => !Number.isInteger(value) || value < 1 || value > 999)) return null;
  if (new Set(nums).size !== nums.length) return null;
  return nums;
}

/** Postgres int[] literal. The sql client has fetch_types off, so a JS array is sent as "1,2,3" and Postgres rejects it as a malformed array. */
export function toPgIntArray(values: number[]): string {
  if (!Array.isArray(values) || values.length === 0 || values.some((value) => !Number.isInteger(value))) {
    throw new Error('Invalid integer array');
  }
  return `{${values.join(',')}}`;
}

export function getCourtNumbers(tournament: {
  teams: { length: number };
  courtNumbers?: number[] | null;
}): number[] {
  const fallback = defaultCourtNumbers(tournament.teams.length || 6);
  const nums = tournament.courtNumbers;
  if (!Array.isArray(nums) || nums.length !== fallback.length) return fallback;
  if (nums.some((value) => !Number.isInteger(value) || value < 1)) return fallback;
  return nums;
}

export function formatCourtLabel(court: number, short = false): string | null {
  if (!court || court <= 0) return null;
  return short ? `Ct ${court}` : `Court ${court}`;
}

export function syncPlayingCourts(
  tournament: Tournament,
  options?: { freedCourt?: number }
): Tournament {
  const courtNumbers = getCourtNumbers(tournament);
  const { spotlight } = getDesktopSpotlightMatches(tournament.matches, courtNumbers.length);
  const spotlightIds = new Set(spotlight.map((match) => match.id));

  for (const match of tournament.matches) {
    if (!match.completed && !spotlightIds.has(match.id)) {
      match.court = UNASSIGNED_COURT;
      match.streakA = undefined;
      match.streakB = undefined;
    }
  }

  if (isGroupStageTournament(tournament)) {
    for (const match of spotlight) {
      const lane = eightTeamCourtLane(match);
      match.court = courtNumbers[lane] ?? courtNumbers[0];
    }
  } else {
    const used = new Set<number>();
    const needsCourt: Match[] = [];
    for (const match of spotlight) {
      if (match.court && courtNumbers.includes(match.court) && !used.has(match.court)) {
        used.add(match.court);
      } else {
        needsCourt.push(match);
      }
    }

    const free = courtNumbers.filter((court) => !used.has(court));
    if (options?.freedCourt && free.includes(options.freedCourt)) {
      free.splice(free.indexOf(options.freedCourt), 1);
      free.unshift(options.freedCourt);
    }

    for (const match of needsCourt) {
      const next = free.shift();
      if (next != null) match.court = next;
    }
  }

  for (const match of spotlight) {
    if (!match.court) continue;
    if ((match.streakA ?? 0) > 0 && (match.streakB ?? 0) > 0) continue;
    match.streakA = nextRun(tournament.matches, match.teamAId);
    match.streakB = nextRun(tournament.matches, match.teamBId);
  }

  assignMatchNumbers(tournament);
  return tournament;
}

/** Number matches that are on a court. Queue matches stay unnumbered. */
export function assignMatchNumbers(tournament: Tournament): void {
  let next = 0;
  for (const match of tournament.matches) {
    if ((match.matchNumber ?? 0) > next) next = match.matchNumber ?? 0;
  }

  const pending = tournament.matches.filter(
    (match) => (match.court > 0 || match.completed) && !(match.matchNumber && match.matchNumber > 0)
  );
  pending.sort((a, b) => {
    const aStart = a.startedAt ? Date.parse(a.startedAt) : Number.NaN;
    const bStart = b.startedAt ? Date.parse(b.startedAt) : Number.NaN;
    const aHasStart = !Number.isNaN(aStart);
    const bHasStart = !Number.isNaN(bStart);
    if (aHasStart !== bHasStart) return aHasStart ? -1 : 1;
    if (aHasStart && bHasStart && aStart !== bStart) return aStart - bStart;
    const aFinish = a.finishOrder ?? 0;
    const bFinish = b.finishOrder ?? 0;
    if (aFinish !== bFinish) {
      if (aFinish === 0) return 1;
      if (bFinish === 0) return -1;
      return aFinish - bFinish;
    }
    return a.id - b.id;
  });

  for (const match of pending) {
    next += 1;
    match.matchNumber = next;
  }
}

/** Give a start time to every match that is on a court and does not have one yet. */
export function stampOpenMatchStarts(tournament: Tournament, at: string): void {
  if (!tournament.startedAt) return;
  for (const match of tournament.matches) {
    if (!match.completed && match.court > 0 && !match.startedAt) {
      match.startedAt = at;
    }
  }
}

export function startTournament(tournament: Tournament, at = new Date().toISOString()): Tournament {
  if (tournament.startedAt || tournament.isFinalized) return tournament;
  const next: Tournament = {
    ...tournament,
    teams: tournament.teams.map((team) => ({ ...team })),
    players: tournament.players.map((player) => ({ ...player })),
    matches: tournament.matches.map((match) => ({ ...match })),
    startedAt: at,
  };
  stampOpenMatchStarts(next, at);
  return next;
}

/** Relabel stored court numbers, including already-finished matches. */
export function relabelCourtNumbers(tournament: Tournament, nextNumbers: number[]): Tournament {
  const previous = getCourtNumbers(tournament);
  if (previous.length !== nextNumbers.length) {
    tournament.courtNumbers = nextNumbers;
    return syncPlayingCourts(tournament);
  }
  const mapped = new Map(previous.map((court, index) => [court, nextNumbers[index]]));
  for (const match of tournament.matches) {
    const next = mapped.get(match.court);
    if (next != null) match.court = next;
  }
  tournament.courtNumbers = nextNumbers;
  return tournament;
}

export function matchCountForTeams(teamCount: number): number {
  if (!isTeamCount(teamCount)) {
    throw new Error('Tournament must have 4, 5, 6, 7, 8, or 9 teams');
  }
  if (teamCount === 8) return 12;
  const once = (teamCount * (teamCount - 1)) / 2;
  return teamCount === 5 ? once * 2 : once;
}

export function getTournamentRoundCount(matches: { round: number }[]): number {
  return matches.reduce((max, match) => Math.max(max, match.round), 1);
}

type CourtMatchup = { teamA: number; teamB: number; court: number };

function circlePairings(teamCount: number): [number, number][][] {
  const ids: (number | null)[] = Array.from({ length: teamCount }, (_, index) => index + 1);
  if (teamCount % 2 === 1) ids.push(null);
  const count = ids.length;
  const rotation = ids.slice();
  const rounds: [number, number][][] = [];

  for (let round = 0; round < count - 1; round++) {
    const matches: [number, number][] = [];
    for (let index = 0; index < count / 2; index++) {
      const teamA = rotation[index];
      const teamB = rotation[count - 1 - index];
      if (teamA != null && teamB != null) matches.push([teamA, teamB]);
    }
    rounds.push(matches);
    const fixed = rotation[0];
    const rest = rotation.slice(1);
    const moved = rest.pop();
    if (moved !== undefined) rest.unshift(moved);
    rotation.splice(0, rotation.length, fixed, ...rest);
  }

  return rounds;
}

function packOntoCourts(pairings: [number, number][][], courtCount: number): CourtMatchup[][] {
  let queue = pairings.flat();
  const rounds: CourtMatchup[][] = [];

  while (queue.length > 0) {
    const round: [number, number][] = [];
    const used = new Set<number>();
    const deferred: [number, number][] = [];

    for (const pairing of queue) {
      const [teamA, teamB] = pairing;
      if (round.length < courtCount && !used.has(teamA) && !used.has(teamB)) {
        round.push(pairing);
        used.add(teamA);
        used.add(teamB);
      } else {
        deferred.push(pairing);
      }
    }

    rounds.push(
      round.map(([teamA, teamB], courtIndex) => ({
        teamA,
        teamB,
        court: courtIndex + 1,
      }))
    );
    queue = deferred;
  }

  return rounds;
}

// 6-team round robin: 15 matches across 8 rounds (2 courts)
export const ROUND_MATCHUPS: CourtMatchup[][] = [
  // Round 1: A-F, B-E
  [{ teamA: 1, teamB: 6, court: 1 }, { teamA: 2, teamB: 5, court: 2 }],
  // Round 2: C-D, A-E
  [{ teamA: 3, teamB: 4, court: 1 }, { teamA: 1, teamB: 5, court: 2 }],
  // Round 3: B-F, C-A
  [{ teamA: 2, teamB: 6, court: 1 }, { teamA: 3, teamB: 1, court: 2 }],
  // Round 4: D-E, B-C
  [{ teamA: 4, teamB: 5, court: 1 }, { teamA: 2, teamB: 3, court: 2 }],
  // Round 5: A-D, F-E
  [{ teamA: 1, teamB: 4, court: 1 }, { teamA: 6, teamB: 5, court: 2 }],
  // Round 6: B-D, C-F
  [{ teamA: 2, teamB: 4, court: 1 }, { teamA: 3, teamB: 6, court: 2 }],
  // Round 7: A-B, D-F
  [{ teamA: 1, teamB: 2, court: 1 }, { teamA: 4, teamB: 6, court: 2 }],
  // Round 8: C-E
  [{ teamA: 3, teamB: 5, court: 1 }],
];

function doubledCircle(teamCount: number): CourtMatchup[][] {
  const first = packOntoCourts(circlePairings(teamCount), courtCountForTeams(teamCount));
  const second = first.map((round) =>
    round.map((match) => ({
      teamA: match.teamB,
      teamB: match.teamA,
      court: match.court,
    }))
  );
  return [...first, ...second];
}

function buildEightTeamGroupMatchups(): CourtMatchup[][] {
  const group1Games = circlePairings(4).flat();
  const group2Games = group1Games.map(([teamA, teamB]): [number, number] => [teamA + 4, teamB + 4]);
  return group1Games.map(([g1A, g1B], index) => {
    const [g2A, g2B] = group2Games[index];
    return [
      { teamA: g1A, teamB: g1B, court: 1 },
      { teamA: g2A, teamB: g2B, court: 2 },
    ];
  });
}

export function buildRoundMatchups(teamCount: number): CourtMatchup[][] {
  if (!isTeamCount(teamCount)) {
    throw new Error('Tournament must have 4, 5, 6, 7, 8, or 9 teams');
  }
  switch (teamCount) {
    case 4:
      return packOntoCourts(circlePairings(teamCount), courtCountForTeams(teamCount));
    case 5:
      return doubledCircle(teamCount);
    case 6:
      return ROUND_MATCHUPS;
    case 8:
      return buildEightTeamGroupMatchups();
    case 7:
    case 9:
      return packOntoCourts(circlePairings(teamCount), courtCountForTeams(teamCount));
    default: {
      const unexpected: never = teamCount;
      return unexpected;
    }
  }
}

export const DEFAULT_PLAYER_NAMES = [
  'Jason', 'JasonNg', 'Mike', 'Kim', 'Alex', 'Ray', 'Steven', 'Josh',
  'Justin', 'Stevie', 'Eddie', 'Yorkie', 'Tonny', 'Wilson', 'Victor',
  'Ian', 'Trevor', 'Jim', 'Peter', 'Ben', 'Andrew', 'Dan', 'Yves', 'Brian', 'Stan', 'Chi Ho',
];

export function normalizeName(name: string): string {
  return name.trim();
}

export function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function namesMatch(a: string, b: string): boolean {
  return nameKey(a) === nameKey(b);
}

export function duplicateNameKeys(names: string[]): string[] {
  const counts = new Map<string, number>();
  for (const name of names) {
    const key = nameKey(name);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count > 1).map(([key]) => key);
}

export function canonicalName(typed: string, knownNames: string[]): string {
  const trimmed = normalizeName(typed);
  const key = nameKey(trimmed);
  if (!key) return trimmed;
  return knownNames.find((name) => nameKey(name) === key) ?? trimmed;
}

export function pickDisplayName(current: string, next: string): string {
  const a = normalizeName(current);
  const b = normalizeName(next);
  if (!a) return b;
  if (!b) return a;
  const hasLeadingCap = (value: string) =>
    value.length > 0 && value[0] === value[0].toUpperCase() && value[0] !== value[0].toLowerCase();
  if (hasLeadingCap(b) && !hasLeadingCap(a)) return b;
  if (hasLeadingCap(a) && !hasLeadingCap(b)) return a;
  return normalizeName(b.length > a.length ? b : a);
}

export function getTeamLabel(teamId: number): TeamLabel {
  return TEAM_LABELS[teamId - 1] ?? 'A';
}

export function getPlayerIdsForTeam(teamId: number): [number, number] {
  const base = (teamId - 1) * 2;
  return [base + 1, base + 2];
}

export function getTeamIdForPlayer(playerId: number): number {
  return Math.ceil(playerId / 2);
}

export function getWinnerTeam(scoreA: number, scoreB: number): 'A' | 'B' {
  return scoreA > scoreB ? 'A' : 'B';
}

export function validateScore(scoreA: number, scoreB: number): boolean {
  if (scoreA < 0 || scoreB < 0 || scoreA > 30 || scoreB > 30) return false;
  if (scoreA === scoreB) return false;

  const [winner, loser] = scoreA > scoreB ? [scoreA, scoreB] : [scoreB, scoreA];

  // Cap at 30: game ends immediately (30-28, 30-29, etc.)
  if (winner === 30) return loser < 30;

  // Below cap: first to 21+ with 2-point lead; game ends at minimum winning score
  if (winner < 21 || winner - loser < 2) return false;

  const minWinner = Math.max(21, loser + 2);
  return winner === minWinner;
}

export function createTournament(
  teamRegistrations: TeamRegistration[],
  date?: string,
  options?: { name?: string; eventType?: EventType; courtNumbers?: number[] }
): Tournament {
  const singles = isSinglesEvent(options?.eventType);
  const teams: Team[] = teamRegistrations.map((reg, index) => {
    const teamId = index + 1;
    const [p1, p2] = getPlayerIdsForTeam(teamId);
    return {
      id: teamId,
      label: getTeamLabel(teamId),
      player1Id: p1,
      player2Id: singles ? 0 : p2,
      wins: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
    };
  });

  const players: Player[] = teamRegistrations.flatMap((reg, index) => {
    const teamId = index + 1;
    const [p1, p2] = getPlayerIdsForTeam(teamId);
    const side: Player[] = [
      {
        id: p1,
        name: normalizeName(reg.player1),
        teamId,
        wins: 0,
        losses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        pointDiff: 0,
      },
    ];
    if (!singles) {
      side.push({
        id: p2,
        name: normalizeName(reg.player2),
        teamId,
        wins: 0,
        losses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        pointDiff: 0,
      });
    }
    return side;
  });

  const teamCount = teamRegistrations.length;
  if (!isTeamCount(teamCount)) {
    throw new Error('Tournament must have 4, 5, 6, 7, 8, or 9 teams');
  }

  const matches: Match[] = [];
  let matchId = 1;

  buildRoundMatchups(teamCount).forEach((roundMatches, roundIndex) => {
    roundMatches.forEach((matchup) => {
      const [aP1, aP2] = getPlayerIdsForTeam(matchup.teamA);
      const [bP1, bP2] = getPlayerIdsForTeam(matchup.teamB);
      matches.push({
        id: matchId++,
        round: roundIndex + 1,
        court: UNASSIGNED_COURT,
        teamAId: matchup.teamA,
        teamBId: matchup.teamB,
        teamA: { player1: aP1, player2: singles ? 0 : aP2 },
        teamB: { player1: bP1, player2: singles ? 0 : bP2 },
        scoreA: null,
        scoreB: null,
        completed: false,
        winnerTeam: null,
      });
    });
  });

  const tournament: Tournament = {
    id: generateTournamentId(),
    name: options?.name?.trim() ?? '',
    eventType: options?.eventType ?? 'XD',
    date:
      date ||
      (() => {
        const fmt = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Los_Angeles',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        });
        return fmt.format(new Date());
      })(),
    teams,
    players,
    matches,
    currentRound: 1,
    isFinalized: false,
    createdAt: new Date(),
    courtNumbers: options?.courtNumbers ?? defaultCourtNumbers(teamCount),
  };
  return syncPlayingCourts(tournament);
}


function applyMatchStats(
  tournament: Tournament,
  match: Match,
  scoreA: number,
  scoreB: number
): void {
  const winner = getWinnerTeam(scoreA, scoreB);
  match.scoreA = scoreA;
  match.scoreB = scoreB;
  match.completed = true;
  match.winnerTeam = winner;

  const teamA = tournament.teams.find((t) => t.id === match.teamAId);
  const teamB = tournament.teams.find((t) => t.id === match.teamBId);

  if (teamA) {
    teamA.pointsFor += scoreA;
    teamA.pointsAgainst += scoreB;
    if (winner === 'A') teamA.wins += 1;
    else teamA.losses += 1;
    teamA.pointDiff = teamA.pointsFor - teamA.pointsAgainst;
  }

  if (teamB) {
    teamB.pointsFor += scoreB;
    teamB.pointsAgainst += scoreA;
    if (winner === 'B') teamB.wins += 1;
    else teamB.losses += 1;
    teamB.pointDiff = teamB.pointsFor - teamB.pointsAgainst;
  }

  const updatePlayers = (playerIds: [number, number], forScore: number, againstScore: number, won: boolean) => {
    for (const pid of playerIds) {
      if (!pid) continue;
      const player = tournament.players.find((p) => p.id === pid);
      if (!player) continue;
      player.pointsFor += forScore;
      player.pointsAgainst += againstScore;
      player.pointDiff = player.pointsFor - player.pointsAgainst;
      if (won) player.wins += 1;
      else player.losses += 1;
    }
  };

  updatePlayers([match.teamA.player1, match.teamA.player2], scoreA, scoreB, winner === 'A');
  updatePlayers([match.teamB.player1, match.teamB.player2], scoreB, scoreA, winner === 'B');
}

export function recomputeAllStats(tournament: Tournament, pendingMatch?: { id: number; scoreA: number; scoreB: number }): void {
  tournament.teams.forEach((t) => {
    t.wins = 0;
    t.losses = 0;
    t.pointsFor = 0;
    t.pointsAgainst = 0;
    t.pointDiff = 0;
  });
  tournament.players.forEach((p) => {
    p.wins = 0;
    p.losses = 0;
    p.pointsFor = 0;
    p.pointsAgainst = 0;
    p.pointDiff = 0;
  });

  for (const m of tournament.matches) {
    const scores =
      pendingMatch && m.id === pendingMatch.id
        ? { scoreA: pendingMatch.scoreA, scoreB: pendingMatch.scoreB }
        : m.completed && m.scoreA != null && m.scoreB != null
          ? { scoreA: m.scoreA, scoreB: m.scoreB }
          : null;
    if (scores) applyMatchStats(tournament, m, scores.scoreA, scores.scoreB);
  }
}

export function updateMatchScore(
  tournament: Tournament,
  matchId: number,
  scoreA: number,
  scoreB: number,
  isEdit: boolean = false
): Tournament {
  const updatedTournament: Tournament = {
    ...tournament,
    teams: tournament.teams.map((t) => ({ ...t })),
    players: tournament.players.map((p) => ({ ...p })),
    matches: tournament.matches.map((m) => ({ ...m })),
  };

  const match = updatedTournament.matches.find((m) => m.id === matchId);
  if (!match || !validateScore(scoreA, scoreB)) {
    return tournament;
  }

  const wasCompleted = match.completed;
  const freedCourt = match.court;
  recomputeAllStats(updatedTournament, { id: matchId, scoreA, scoreB });
  if (!wasCompleted) match.finishOrder = nextFinishOrder(updatedTournament.matches, match.id);

  if (!isEdit) {
    const roundMatches = updatedTournament.matches.filter((m) => m.round === match.round);
    const roundCompleted = roundMatches.every((m) => m.completed);
    const lastRound = getTournamentRoundCount(updatedTournament.matches);
    if (roundCompleted && match.round < lastRound) {
      updatedTournament.currentRound = match.round + 1;
    }
  }

  const bracketChanged = syncPlayoffBracket(updatedTournament);
  if ((!isEdit && !wasCompleted) || bracketChanged) {
    const at = new Date().toISOString();
    if (!isEdit && !wasCompleted && updatedTournament.startedAt && match.startedAt) {
      match.endedAt = match.endedAt ?? at;
    }
    syncPlayingCourts(updatedTournament, { freedCourt: freedCourt || undefined });
    if (updatedTournament.startedAt) stampOpenMatchStarts(updatedTournament, match.endedAt ?? at);
  }

  return updatedTournament;
}

export function matchQueueRank(match: Match): number {
  return match.queueOrder && match.queueOrder > 0 ? match.queueOrder : match.id;
}

function nextFinishOrder(matches: Match[], matchId: number): number {
  let max = 0;
  for (const match of matches) {
    if (match.id === matchId) continue;
    const order = match.finishOrder ?? 0;
    if (order > max) max = order;
  }
  return max + 1;
}

const NEVER_REST = 1000;
const MAX_RUN = 2;
const SIX_TEAM_MAX_RUN = 3;

function maxRunFor(matches: Match[]): number {
  const teams = new Set<number>();
  for (const match of matches) {
    teams.add(match.teamAId);
    teams.add(match.teamBId);
  }
  return teams.size === 6 ? SIX_TEAM_MAX_RUN : MAX_RUN;
}

function isRequeued(match: Match): boolean {
  return (match.queueOrder ?? 0) > 0 && match.queueOrder !== match.id;
}

function gamesPlayed(matches: Match[], teamId: number): number {
  return matches.filter((match) => match.completed && (match.teamAId === teamId || match.teamBId === teamId)).length;
}

function finishOrdersFor(matches: Match[], teamId: number): number[] {
  return matches
    .filter((match) => match.completed && (match.finishOrder ?? 0) > 0 && (match.teamAId === teamId || match.teamBId === teamId))
    .map((match) => match.finishOrder ?? 0)
    .sort((a, b) => a - b);
}

function restCount(matches: Match[], teamId: number): number {
  const finishes = finishOrdersFor(matches, teamId);
  if (finishes.length === 0) return NEVER_REST;
  const last = finishes[finishes.length - 1];
  return matches.filter((match) => match.completed && (match.finishOrder ?? 0) > last).length;
}

function latestFinished(matches: Match[], teamId: number): Match | null {
  let best: Match | null = null;
  for (const match of matches) {
    if (!match.completed || (match.finishOrder ?? 0) <= 0) continue;
    if (match.teamAId !== teamId && match.teamBId !== teamId) continue;
    if (!best || (match.finishOrder ?? 0) > (best.finishOrder ?? 0)) best = match;
  }
  return best;
}

function nextRun(matches: Match[], teamId: number): number {
  if (restCount(matches, teamId) > 0) return 1;
  const last = latestFinished(matches, teamId);
  if (!last) return 1;
  const previous = last.teamAId === teamId ? last.streakA ?? 1 : last.streakB ?? 1;
  return Math.max(previous, 1) + 1;
}

function restRank(match: Match, matches: Match[]): number[] {
  const teams = [match.teamAId, match.teamBId];
  const incoming = Math.max(...teams.map((teamId) => nextRun(matches, teamId)));
  const minRest = Math.min(...teams.map((teamId) => restCount(matches, teamId)));
  const maxGames = Math.max(...teams.map((teamId) => gamesPlayed(matches, teamId)));
  const sumGames = teams.reduce((total, teamId) => total + gamesPlayed(matches, teamId), 0);
  return [incoming, -minRest, maxGames, sumGames, matchQueueRank(match), match.id];
}

function compareRank(a: number[], b: number[]): number {
  for (let index = 0; index < a.length; index++) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function compareSchedule(a: Match, b: Match): number {
  const requeueDelta = Number(isRequeued(a)) - Number(isRequeued(b));
  if (requeueDelta !== 0) return requeueDelta;
  if (a.round !== b.round) return a.round - b.round;
  return matchQueueRank(a) - matchQueueRank(b) || a.id - b.id;
}

function pickScheduledMatch(pool: Match[]): Match | null {
  if (pool.length === 0) return null;
  return pool.slice().sort(compareSchedule)[0] ?? null;
}

function pickNextMatch(pool: Match[], matches: Match[]): Match | null {
  const normal = pool.filter((match) => !isRequeued(match));
  const primary = normal.length > 0 ? normal : pool;
  if (primary.length === 0) return null;
  const ranked = primary.slice().sort((a, b) => compareRank(restRank(a, matches), restRank(b, matches)));
  return ranked[0] ?? null;
}

export function requeueMatch(tournament: Tournament, matchId: number): Tournament {
  const existing = tournament.matches.find((match) => match.id === matchId);
  if (!existing || !existing.completed || tournament.isFinalized) return tournament;

  const updatedTournament: Tournament = {
    ...tournament,
    teams: tournament.teams.map((team) => ({ ...team })),
    players: tournament.players.map((player) => ({ ...player })),
    matches: tournament.matches.map((match) => ({ ...match })),
  };

  const match = updatedTournament.matches.find((item) => item.id === matchId);
  if (!match) return tournament;

  const nextOrder = updatedTournament.matches.reduce(
    (max, item) => Math.max(max, matchQueueRank(item)),
    0
  ) + 1;
  match.scoreA = null;
  match.scoreB = null;
  match.completed = false;
  match.winnerTeam = null;
  match.queueOrder = nextOrder;
  match.finishOrder = undefined;
  match.streakA = undefined;
  match.streakB = undefined;
  match.court = UNASSIGNED_COURT;
  match.matchNumber = undefined;
  match.startedAt = undefined;
  match.endedAt = undefined;

  recomputeAllStats(updatedTournament);
  syncPlayoffBracket(updatedTournament);
  if (!updatedTournament.matches.some((item) => item.stage)) {
    const incompleteRounds = updatedTournament.matches
      .filter((item) => !item.completed)
      .map((item) => item.round);
    if (incompleteRounds.length > 0) updatedTournament.currentRound = Math.min(...incompleteRounds);
  }
  syncPlayingCourts(updatedTournament);
  if (updatedTournament.startedAt) stampOpenMatchStarts(updatedTournament, new Date().toISOString());

  return updatedTournament;
}

function rankByRecord(teams: Team[]): Team[] {
  const sorted = [...teams].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.pointDiff - a.pointDiff;
  });

  const ranked: Team[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const team = sorted[i];
    if (
      i > 0 &&
      sorted[i - 1].wins === team.wins &&
      sorted[i - 1].pointDiff === team.pointDiff
    ) {
      ranked.push({ ...team, rank: ranked[i - 1].rank });
    } else {
      ranked.push({ ...team, rank: i + 1 });
    }
  }
  return ranked;
}

function headToHeadWinner(matches: Match[], teamAId: number, teamBId: number): number | null {
  let winsA = 0;
  let winsB = 0;
  for (const match of matches) {
    if (match.stage || !match.completed || !match.winnerTeam) continue;
    const paired =
      (match.teamAId === teamAId && match.teamBId === teamBId) ||
      (match.teamAId === teamBId && match.teamBId === teamAId);
    if (!paired) continue;
    const winnerId = match.winnerTeam === 'A' ? match.teamAId : match.teamBId;
    if (winnerId === teamAId) winsA += 1;
    else winsB += 1;
  }
  if (winsA === winsB) return null;
  return winsA > winsB ? teamAId : teamBId;
}

function playoffRecord(matches: Match[], teamId: number): { wins: number; pointDiff: number; pointsFor: number } {
  let wins = 0;
  let pointDiff = 0;
  let pointsFor = 0;
  for (const match of matches) {
    if (!match.stage || !match.completed || match.scoreA == null || match.scoreB == null) continue;
    const isA = match.teamAId === teamId;
    if (!isA && match.teamBId !== teamId) continue;
    const scored = isA ? match.scoreA : match.scoreB;
    const allowed = isA ? match.scoreB : match.scoreA;
    pointsFor += scored;
    pointDiff += scored - allowed;
    if (scored > allowed) wins += 1;
  }
  return { wins, pointDiff, pointsFor };
}

export interface GroupStandingRow {
  team: Team;
  group: GroupNumber;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  played: number;
  /** Deterministic 1..4 seed using wins, point diff, head-to-head, points scored, then team id. */
  seed: number;
  /** Temporary or final 1..4 display rank (undefined before any match in the group completes). */
  rank?: number;
  /** Top 2 advance to main playoff bracket; bottom 2 advance to consolation bracket. */
  advancement?: 'main' | 'consolation';
}

export function getGroupStandings(tournament: Tournament, group: GroupNumber): GroupStandingRow[] {
  const groupTeams = tournament.teams.filter((team) => getTeamGroup(team.id) === group);
  const groupMatches = tournament.matches.filter(
    (match) => !match.stage && getTeamGroup(match.teamAId) === group && getTeamGroup(match.teamBId) === group
  );

  const statsById = new Map<
    number,
    { wins: number; losses: number; pointsFor: number; pointsAgainst: number; pointDiff: number; played: number }
  >();
  for (const team of groupTeams) {
    statsById.set(team.id, { wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, pointDiff: 0, played: 0 });
  }

  for (const match of groupMatches) {
    if (!match.completed || match.scoreA == null || match.scoreB == null) continue;
    const statsA = statsById.get(match.teamAId);
    const statsB = statsById.get(match.teamBId);
    const aWon = (match.winnerTeam ?? getWinnerTeam(match.scoreA, match.scoreB)) === 'A';
    if (statsA) {
      statsA.played += 1;
      statsA.pointsFor += match.scoreA;
      statsA.pointsAgainst += match.scoreB;
      statsA.pointDiff = statsA.pointsFor - statsA.pointsAgainst;
      if (aWon) statsA.wins += 1;
      else statsA.losses += 1;
    }
    if (statsB) {
      statsB.played += 1;
      statsB.pointsFor += match.scoreB;
      statsB.pointsAgainst += match.scoreA;
      statsB.pointDiff = statsB.pointsFor - statsB.pointsAgainst;
      if (!aWon) statsB.wins += 1;
      else statsB.losses += 1;
    }
  }

  const sorted = [...groupTeams].sort((a, b) => {
    const left = statsById.get(a.id)!;
    const right = statsById.get(b.id)!;
    if (right.wins !== left.wins) return right.wins - left.wins;
    if (right.pointDiff !== left.pointDiff) return right.pointDiff - left.pointDiff;
    const winner = headToHeadWinner(groupMatches, a.id, b.id);
    if (winner === a.id) return -1;
    if (winner === b.id) return 1;
    if (right.pointsFor !== left.pointsFor) return right.pointsFor - left.pointsFor;
    return a.id - b.id;
  });

  const anyPlayed = groupMatches.some((match) => match.completed);
  const groupComplete = groupMatches.length === 6 && groupMatches.every((match) => match.completed);

  const rows: GroupStandingRow[] = [];
  for (let index = 0; index < sorted.length; index++) {
    const team = sorted[index];
    const stats = statsById.get(team.id)!;
    let rank: number | undefined;
    if (groupComplete) {
      rank = index + 1;
    } else if (anyPlayed) {
      if (index > 0) {
        const prev = rows[index - 1];
        const tied =
          prev.wins === stats.wins &&
          prev.pointDiff === stats.pointDiff &&
          prev.pointsFor === stats.pointsFor &&
          headToHeadWinner(groupMatches, prev.team.id, team.id) == null;
        rank = tied ? prev.rank : index + 1;
      } else {
        rank = 1;
      }
    }
    rows.push({
      team,
      group,
      ...stats,
      seed: index + 1,
      rank,
      advancement: anyPlayed ? (index < 2 ? 'main' : 'consolation') : undefined,
    });
  }
  return rows;
}

export function seedGroupTeams(tournament: Tournament, group: GroupNumber): Team[] {
  return getGroupStandings(tournament, group).map((row) => row.team);
}

export interface PoolStandingRow {
  team: Team;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  played: number;
  seed: number;
  rank?: number;
  advancement?: 'main' | 'consolation' | 'eliminated';
}

/** Round-robin matrix standings for single-pool formats (4, 5, 6, 7, 9, or legacy 28-match 8 teams). */
export function getPoolStandings(tournament: Tournament): PoolStandingRow[] {
  const poolTeams = tournament.teams;
  const poolMatches = tournament.matches.filter((match) => !match.stage);
  const hasPlayoffs = poolTeams.length === 4 || poolTeams.length === 6;

  const statsById = new Map<
    number,
    { wins: number; losses: number; pointsFor: number; pointsAgainst: number; pointDiff: number; played: number }
  >();
  for (const team of poolTeams) {
    statsById.set(team.id, { wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, pointDiff: 0, played: 0 });
  }

  for (const match of poolMatches) {
    if (!match.completed || match.scoreA == null || match.scoreB == null) continue;
    const statsA = statsById.get(match.teamAId);
    const statsB = statsById.get(match.teamBId);
    const aWon = (match.winnerTeam ?? getWinnerTeam(match.scoreA, match.scoreB)) === 'A';
    if (statsA) {
      statsA.played += 1;
      statsA.pointsFor += match.scoreA;
      statsA.pointsAgainst += match.scoreB;
      statsA.pointDiff = statsA.pointsFor - statsA.pointsAgainst;
      if (aWon) statsA.wins += 1;
      else statsA.losses += 1;
    }
    if (statsB) {
      statsB.played += 1;
      statsB.pointsFor += match.scoreB;
      statsB.pointsAgainst += match.scoreA;
      statsB.pointDiff = statsB.pointsFor - statsB.pointsAgainst;
      if (!aWon) statsB.wins += 1;
      else statsB.losses += 1;
    }
  }

  const sorted = [...poolTeams].sort((a, b) => {
    const left = statsById.get(a.id)!;
    const right = statsById.get(b.id)!;
    if (right.wins !== left.wins) return right.wins - left.wins;
    if (right.pointDiff !== left.pointDiff) return right.pointDiff - left.pointDiff;
    const winner = headToHeadWinner(poolMatches, a.id, b.id);
    if (winner === a.id) return -1;
    if (winner === b.id) return 1;
    if (right.pointsFor !== left.pointsFor) return right.pointsFor - left.pointsFor;
    return a.id - b.id;
  });

  const anyPlayed = poolMatches.some((match) => match.completed);
  const poolComplete = poolMatches.length > 0 && poolMatches.every((match) => match.completed);

  const rows: PoolStandingRow[] = [];
  for (let index = 0; index < sorted.length; index++) {
    const team = sorted[index];
    const stats = statsById.get(team.id)!;
    let rank: number | undefined;
    if (anyPlayed) {
      if (hasPlayoffs) {
        if (poolComplete) {
          rank = index + 1;
        } else if (index > 0) {
          const prev = rows[index - 1];
          const tied =
            prev.wins === stats.wins &&
            prev.pointDiff === stats.pointDiff &&
            prev.pointsFor === stats.pointsFor &&
            headToHeadWinner(poolMatches, prev.team.id, team.id) == null;
          rank = tied ? prev.rank : index + 1;
        } else {
          rank = 1;
        }
      } else if (
        index > 0 &&
        rows[index - 1].wins === stats.wins &&
        rows[index - 1].pointDiff === stats.pointDiff
      ) {
        rank = rows[index - 1].rank;
      } else {
        rank = index + 1;
      }
    }

    rows.push({
      team,
      ...stats,
      seed: index + 1,
      rank,
      advancement: anyPlayed && hasPlayoffs ? (index < 4 ? 'main' : 'eliminated') : undefined,
    });
  }

  return rows;
}

/** Round-robin order used to fill the 4-, 6-, and 8-team bracket. Playoff games stay out of this sort. Ties break on head-to-head, then points scored, then team id. */
export function seedTeams(tournament: Tournament): Team[] {
  if (isGroupStageTournament(tournament)) {
    const g1 = getGroupStandings(tournament, 1);
    const g2 = getGroupStandings(tournament, 2);
    const combined: GroupStandingRow[] = [];
    for (let tier = 0; tier < 4; tier++) {
      const pair = [g1[tier], g2[tier]].filter((row): row is GroupStandingRow => !!row);
      pair.sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
        if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
        return a.team.id - b.team.id;
      });
      combined.push(...pair);
    }
    return combined.map((row) => row.team);
  }

  const roundRobin = tournament.matches.filter((match) => !match.stage);
  const group = (team: Team) => {
    const extra = playoffRecord(tournament.matches, team.id);
    return {
      wins: team.wins - extra.wins,
      pointDiff: team.pointDiff - extra.pointDiff,
      pointsFor: team.pointsFor - extra.pointsFor,
    };
  };
  return [...tournament.teams].sort((a, b) => {
    const left = group(a);
    const right = group(b);
    if (right.wins !== left.wins) return right.wins - left.wins;
    if (right.pointDiff !== left.pointDiff) return right.pointDiff - left.pointDiff;
    const winner = headToHeadWinner(roundRobin, a.id, b.id);
    if (winner === a.id) return -1;
    if (winner === b.id) return 1;
    if (right.pointsFor !== left.pointsFor) return right.pointsFor - left.pointsFor;
    return a.id - b.id;
  });
}

function winnerTeamId(match: Match): number {
  return match.winnerTeam === 'B' ? match.teamBId : match.teamAId;
}

function loserTeamId(match: Match): number {
  return match.winnerTeam === 'B' ? match.teamAId : match.teamBId;
}

function fillMatchSides(tournament: Tournament, match: Match, teamAId: number, teamBId: number): void {
  const teamA = tournament.teams.find((team) => team.id === teamAId);
  const teamB = tournament.teams.find((team) => team.id === teamBId);
  if (!teamA || !teamB) return;
  match.teamAId = teamAId;
  match.teamBId = teamBId;
  match.teamA = { player1: teamA.player1Id, player2: teamA.player2Id };
  match.teamB = { player1: teamB.player1Id, player2: teamB.player2Id };
}

function clearMatchResult(match: Match): void {
  match.scoreA = null;
  match.scoreB = null;
  match.completed = false;
  match.winnerTeam = null;
  match.finishOrder = undefined;
  match.streakA = undefined;
  match.streakB = undefined;
  match.court = UNASSIGNED_COURT;
  match.startedAt = undefined;
  match.endedAt = undefined;
  match.matchNumber = undefined;
  match.queueOrder = undefined;
}

function nextMatchId(matches: Match[]): number {
  return matches.reduce((max, match) => Math.max(max, match.id), 0) + 1;
}

function makePlayoffMatch(
  tournament: Tournament,
  id: number,
  round: number,
  stage: PlayoffStage,
  teamAId: number,
  teamBId: number
): Match {
  const match: Match = {
    id,
    round,
    court: UNASSIGNED_COURT,
    teamAId,
    teamBId,
    teamA: { player1: 0, player2: 0 },
    teamB: { player1: 0, player2: 0 },
    scoreA: null,
    scoreB: null,
    completed: false,
    winnerTeam: null,
    stage,
  };
  fillMatchSides(tournament, match, teamAId, teamBId);
  return match;
}

function ensureBracketMatch(
  tournament: Tournament,
  stage: 'final' | 'third' | 'fifth' | 'seventh',
  round: number,
  teamAId: number,
  teamBId: number
): boolean {
  const existing = tournament.matches.find((match) => match.stage === stage);
  if (!existing) {
    tournament.matches.push(makePlayoffMatch(tournament, nextMatchId(tournament.matches), round, stage, teamAId, teamBId));
    return true;
  }
  if (existing.teamAId === teamAId && existing.teamBId === teamBId && existing.round === round) return false;
  existing.round = round;
  existing.stage = stage;
  fillMatchSides(tournament, existing, teamAId, teamBId);
  clearMatchResult(existing);
  return true;
}

function syncStagePairings(
  tournament: Tournament,
  stage: 'semi' | 'consolation_semi',
  rounds: number | number[],
  pairings: [number, number][]
): { matches: Match[]; changed: boolean } {
  let changed = false;
  let list = tournament.matches.filter((match) => match.stage === stage).sort((a, b) => a.id - b.id);
  const allOpen = list.length === 0 || list.every((match) => !match.completed);
  const roundAt = (index: number) => (Array.isArray(rounds) ? (rounds[index] ?? rounds[0]) : rounds);

  if (list.length !== pairings.length && allOpen) {
    tournament.matches = tournament.matches.filter((match) => match.stage !== stage);
    pairings.forEach(([teamAId, teamBId], index) => {
      tournament.matches.push(
        makePlayoffMatch(tournament, nextMatchId(tournament.matches), roundAt(index), stage, teamAId, teamBId)
      );
    });
    list = tournament.matches.filter((match) => match.stage === stage).sort((a, b) => a.id - b.id);
    changed = true;
  } else if (list.length === pairings.length && list.every((match) => !match.completed)) {
    list.forEach((semi, index) => {
      const [teamAId, teamBId] = pairings[index];
      const targetRound = roundAt(index);
      if (semi.teamAId === teamAId && semi.teamBId === teamBId && semi.round === targetRound) return;
      semi.round = targetRound;
      fillMatchSides(tournament, semi, teamAId, teamBId);
      clearMatchResult(semi);
      changed = true;
    });
  }

  return { matches: list, changed };
}

function hasKnockoutTournament(tournament: {
  teams: { length: number };
  matches: { stage?: PlayoffStage }[];
}): boolean {
  const teamCount = tournament.teams.length;
  return teamCount === 4 || teamCount === 6 || isGroupStageTournament(tournament);
}

/**
 * 4-, 6-, and 8-team (2 groups of 4) events add a knockout once group/round-robin play is done.
 * - 4 & 6 teams: Semis are 1st vs 4th and 2nd vs 3rd. Winners play the final, losers play for 3rd.
 *   A 4-team event plays the 3rd-place match first, then adds the final.
 * - 8 teams (2 groups of 4): Crossover Consolation Semis (G1 3rd vs G2 4th, G2 3rd vs G1 4th),
 *   then Main Semis (G1 1st vs G2 2nd, G2 1st vs G1 2nd), then Consolation Finals (5th/6th & 7th/8th),
 *   then Main Finals (Final & 3rd/4th).
 * Returns true when the match list or the current round changed.
 */
export function syncPlayoffBracket(tournament: Tournament): boolean {
  const teamCount = tournament.teams.length;
  if (!hasKnockoutTournament(tournament)) {
    if (!tournament.matches.some((match) => match.stage)) return false;
    tournament.matches = tournament.matches.filter((match) => !match.stage);
    return true;
  }

  const roundRobin = tournament.matches.filter((match) => !match.stage);
  const roundRobinDone =
    roundRobin.length === matchCountForTeams(teamCount) && roundRobin.every((match) => match.completed);
  if (!roundRobinDone) {
    if (!tournament.matches.some((match) => match.stage)) return false;
    tournament.matches = roundRobin;
    return true;
  }

  let changed = false;

  if (isGroupStageTournament(tournament)) {
    const baseRound = getTournamentRoundCount(roundRobin);
    const semi1Round = baseRound + 1;
    const semi2Round = baseRound + 2;
    const lowerMedalRound = baseRound + 3;
    const upperMedalRound = baseRound + 4;

    const g1 = seedGroupTeams(tournament, 1);
    const g2 = seedGroupTeams(tournament, 2);

    const mainSync = syncStagePairings(
      tournament,
      'semi',
      [semi1Round, semi2Round],
      [
        [g1[0].id, g2[1].id],
        [g2[0].id, g1[1].id],
      ]
    );
    if (mainSync.changed) changed = true;

    const consSync = syncStagePairings(
      tournament,
      'consolation_semi',
      [semi1Round, semi2Round],
      [
        [g1[2].id, g2[3].id],
        [g2[2].id, g1[3].id],
      ]
    );
    if (consSync.changed) changed = true;

    const mainSemis = mainSync.matches;
    const mainSemisReady =
      mainSemis.length === 2 &&
      mainSemis.every((match) => match.completed && (match.winnerTeam === 'A' || match.winnerTeam === 'B'));
    if (!mainSemisReady) {
      const before = tournament.matches.length;
      tournament.matches = tournament.matches.filter(
        (match) => match.stage !== 'final' && match.stage !== 'third'
      );
      if (tournament.matches.length !== before) changed = true;
    } else {
      if (
        ensureBracketMatch(
          tournament,
          'third',
          lowerMedalRound,
          loserTeamId(mainSemis[0]),
          loserTeamId(mainSemis[1])
        )
      ) {
        changed = true;
      }
      if (
        ensureBracketMatch(
          tournament,
          'final',
          upperMedalRound,
          winnerTeamId(mainSemis[0]),
          winnerTeamId(mainSemis[1])
        )
      ) {
        changed = true;
      }
    }

    const consSemis = consSync.matches;
    const consSemisReady =
      consSemis.length === 2 &&
      consSemis.every((match) => match.completed && (match.winnerTeam === 'A' || match.winnerTeam === 'B'));
    if (!consSemisReady) {
      const before = tournament.matches.length;
      tournament.matches = tournament.matches.filter(
        (match) => match.stage !== 'fifth' && match.stage !== 'seventh'
      );
      if (tournament.matches.length !== before) changed = true;
    } else {
      if (
        ensureBracketMatch(
          tournament,
          'seventh',
          lowerMedalRound,
          loserTeamId(consSemis[0]),
          loserTeamId(consSemis[1])
        )
      ) {
        changed = true;
      }
      if (
        ensureBracketMatch(
          tournament,
          'fifth',
          upperMedalRound,
          winnerTeamId(consSemis[0]),
          winnerTeamId(consSemis[1])
        )
      ) {
        changed = true;
      }
    }
  } else {
    const semiRound = getTournamentRoundCount(roundRobin) + 1;
    const seeds = seedTeams(tournament);
    const semiSync = syncStagePairings(tournament, 'semi', semiRound, [
      [seeds[0].id, seeds[3].id],
      [seeds[1].id, seeds[2].id],
    ]);
    if (semiSync.changed) changed = true;
    const semis = semiSync.matches;

    const semisReady =
      semis.length === 2 && semis.every((match) => match.completed && (match.winnerTeam === 'A' || match.winnerTeam === 'B'));
    if (!semisReady) {
      const before = tournament.matches.length;
      tournament.matches = tournament.matches.filter((match) => match.stage !== 'final' && match.stage !== 'third');
      if (tournament.matches.length !== before) changed = true;
    } else {
      const medalRound = semis[0].round + 1;
      if (teamCount === 4) {
        if (ensureBracketMatch(tournament, 'third', medalRound, loserTeamId(semis[0]), loserTeamId(semis[1]))) changed = true;
        const third = tournament.matches.find((match) => match.stage === 'third');
        const bronzeDone = !!third && third.completed && (third.winnerTeam === 'A' || third.winnerTeam === 'B');
        if (!bronzeDone) {
          const before = tournament.matches.length;
          tournament.matches = tournament.matches.filter((match) => match.stage !== 'final');
          if (tournament.matches.length !== before) changed = true;
        } else if (ensureBracketMatch(tournament, 'final', medalRound + 1, winnerTeamId(semis[0]), winnerTeamId(semis[1]))) {
          changed = true;
        }
      } else {
        if (ensureBracketMatch(tournament, 'final', medalRound, winnerTeamId(semis[0]), winnerTeamId(semis[1]))) changed = true;
        if (ensureBracketMatch(tournament, 'third', medalRound, loserTeamId(semis[0]), loserTeamId(semis[1]))) changed = true;
      }
    }
  }

  const playoffs = tournament.matches.filter((match) => match.stage);
  if (playoffs.length > 0) {
    const openPlayoffs = playoffs.filter((match) => !match.completed);
    const nextRound =
      openPlayoffs.length > 0
        ? Math.min(...openPlayoffs.map((match) => match.round))
        : Math.max(...playoffs.map((match) => match.round));
    if (tournament.currentRound !== nextRound) {
      tournament.currentRound = nextRound;
      changed = true;
    }
  }

  return changed;
}

/** Places already locked. 6-team 5th/6th lock when the bracket starts. Knockout places lock when their match is in. */
function bracketPlaces(tournament: Tournament): Map<number, number> | null {
  if (!hasKnockoutTournament(tournament)) return null;
  if (!tournament.matches.some((match) => match.stage === 'semi' || match.stage === 'consolation_semi')) return null;

  const places = new Map<number, number>();
  if (tournament.teams.length === 6) {
    seedTeams(tournament)
      .slice(4)
      .forEach((team, index) => {
        places.set(team.id, 5 + index);
      });
  }

  const final = tournament.matches.find((match) => match.stage === 'final' && match.completed && match.winnerTeam);
  const third = tournament.matches.find((match) => match.stage === 'third' && match.completed && match.winnerTeam);
  const fifth = tournament.matches.find((match) => match.stage === 'fifth' && match.completed && match.winnerTeam);
  const seventh = tournament.matches.find((match) => match.stage === 'seventh' && match.completed && match.winnerTeam);
  if (final) {
    places.set(winnerTeamId(final), 1);
    places.set(loserTeamId(final), 2);
  }
  if (third) {
    places.set(winnerTeamId(third), 3);
    places.set(loserTeamId(third), 4);
  }
  if (fifth) {
    places.set(winnerTeamId(fifth), 5);
    places.set(loserTeamId(fifth), 6);
  }
  if (seventh) {
    places.set(winnerTeamId(seventh), 7);
    places.set(loserTeamId(seventh), 8);
  }
  return places;
}

function bestOpenPlace(tournament: Tournament, teamId: number): number {
  const final = tournament.matches.find((match) => match.stage === 'final');
  if (final && (final.teamAId === teamId || final.teamBId === teamId)) return 1;
  const third = tournament.matches.find((match) => match.stage === 'third');
  if (third && (third.teamAId === teamId || third.teamBId === teamId)) return 3;
  const fifth = tournament.matches.find((match) => match.stage === 'fifth');
  if (fifth && (fifth.teamAId === teamId || fifth.teamBId === teamId)) return 5;
  const seventh = tournament.matches.find((match) => match.stage === 'seventh');
  if (seventh && (seventh.teamAId === teamId || seventh.teamBId === teamId)) return 7;
  const semi = tournament.matches.find(
    (match) =>
      match.stage === 'semi' &&
      (match.teamAId === teamId || match.teamBId === teamId)
  );
  if (semi) {
    if (semi.completed && semi.winnerTeam) return winnerTeamId(semi) === teamId ? 1 : 3;
    return 1;
  }
  const consSemi = tournament.matches.find(
    (match) =>
      match.stage === 'consolation_semi' &&
      (match.teamAId === teamId || match.teamBId === teamId)
  );
  if (consSemi) {
    if (consSemi.completed && consSemi.winnerTeam) return winnerTeamId(consSemi) === teamId ? 5 : 7;
    return 5;
  }
  return 1;
}

export function standingRankLabel(rank: number | undefined): string {
  return rank == null ? 'P' : String(rank);
}

/** Places 1–4 once the final and the 3rd-place match are both in (and 5–8 for 8-team once consolation finals are in). */
export function playoffPlaces(tournament: Tournament): Map<number, number> | null {
  if (!hasKnockoutTournament(tournament)) return null;
  const final = tournament.matches.find((match) => match.stage === 'final' && match.completed && match.winnerTeam);
  const third = tournament.matches.find((match) => match.stage === 'third' && match.completed && match.winnerTeam);
  if (!final || !third) return null;
  const map = new Map<number, number>([
    [winnerTeamId(final), 1],
    [loserTeamId(final), 2],
    [winnerTeamId(third), 3],
    [loserTeamId(third), 4],
  ]);
  if (isGroupStageTournament(tournament)) {
    const fifth = tournament.matches.find((match) => match.stage === 'fifth' && match.completed && match.winnerTeam);
    const seventh = tournament.matches.find((match) => match.stage === 'seventh' && match.completed && match.winnerTeam);
    if (!fifth || !seventh) return null;
    map.set(winnerTeamId(fifth), 5);
    map.set(loserTeamId(fifth), 6);
    map.set(winnerTeamId(seventh), 7);
    map.set(loserTeamId(seventh), 8);
  }
  return map;
}

export function playingNowTitle(matches: Match[]): string {
  const open = matches.filter((match) => !match.completed && match.stage);
  if (open.length === 0) return 'Playing Now';
  const onCourt = open.filter((match) => match.court > 0);
  const pool = onCourt.length > 0 ? onCourt : open;
  if (pool.some((match) => match.stage === 'semi' || match.stage === 'consolation_semi')) return 'Semifinals';
  if (
    pool.some(
      (match) =>
        match.stage === 'final' ||
        match.stage === 'third' ||
        match.stage === 'fifth' ||
        match.stage === 'seventh'
    )
  ) {
    return 'Finals';
  }
  return 'Playing Now';
}

export function roundHeading(matches: Match[], round: number): string {
  const inRound = matches.filter((match) => match.round === round);
  if (inRound.some((match) => match.stage === 'semi')) return 'Semifinals';
  if (inRound.some((match) => match.stage === 'consolation_semi')) return 'Consolation Semifinals';
  if (inRound.some((match) => match.stage === 'final' || match.stage === 'third')) return 'Finals';
  if (inRound.some((match) => match.stage === 'fifth' || match.stage === 'seventh')) return 'Consolation Finals';
  return `Round ${round}`;
}

export function playoffMatchLabel(match: Match, matches: Match[]): string | null {
  if (!match.stage) return null;
  const isGroupEight = matches.filter((item) => !item.stage).length === 12 &&
    matches.some((item) => item.teamAId > 6 || item.teamBId > 6);
  switch (match.stage) {
    case 'final':
      return 'Final';
    case 'third':
      return '3rd / 4th';
    case 'fifth':
      return '5th / 6th';
    case 'seventh':
      return '7th / 8th';
    case 'consolation_semi': {
      const consSemis = matches.filter((item) => item.stage === 'consolation_semi').sort((a, b) => a.id - b.id);
      return consSemis[1]?.id === match.id ? 'G2 3rd vs G1 4th' : 'G1 3rd vs G2 4th';
    }
    case 'semi': {
      const semis = matches.filter((item) => item.stage === 'semi').sort((a, b) => a.id - b.id);
      if (isGroupEight) {
        return semis[1]?.id === match.id ? 'G2 1st vs G1 2nd' : 'G1 1st vs G2 2nd';
      }
      return semis[1]?.id === match.id ? '2nd vs 3rd' : '1st vs 4th';
    }
    default: {
      const unexpected: never = match.stage;
      return unexpected;
    }
  }
}

export function standingsHint(tournament: Tournament): string {
  const fourTeam = tournament.teams.length === 4;
  const groupEight = isGroupStageTournament(tournament);
  if (playoffPlaces(tournament)) {
    if (groupEight) return '1st–4th from the main bracket. 5th–8th from consolation.';
    return fourTeam
      ? '1st–4th from the playoffs.'
      : '1st–4th from the playoffs. 5th and 6th from the round robin.';
  }
  const title = playingNowTitle(tournament.matches);
  if (title === 'Semifinals' || title === 'Finals') {
    return fourTeam || groupEight
      ? 'P is still in the playoffs. A number is a finished place.'
      : 'P is still in the playoffs. 5th and 6th are set. A number is a finished place.';
  }
  if (groupEight) {
    return 'Top 2 in each group advance to Main; bottom 2 to Consolation';
  }
  return 'Ranked by W-L, then point differential';
}

export function getRankedTeams(tournament: Tournament): Team[] {
  const places = bracketPlaces(tournament);
  if (!places) return rankByRecord(tournament.teams);

  const seeds = seedTeams(tournament);
  const seedIndex = new Map(seeds.map((team, index) => [team.id, index]));
  return [...seeds]
    .sort((a, b) => {
      const left = places.get(a.id) ?? bestOpenPlace(tournament, a.id);
      const right = places.get(b.id) ?? bestOpenPlace(tournament, b.id);
      if (left !== right) return left - right;
      return (seedIndex.get(a.id) ?? 0) - (seedIndex.get(b.id) ?? 0);
    })
    .map((team) => ({ ...team, rank: places.get(team.id) }));
}

export function getRankedPlayers(tournament: Tournament): Player[] {
  if (bracketPlaces(tournament)) {
    const teams = getRankedTeams(tournament);
    const teamOrder = new Map(teams.map((team, index) => [team.id, index]));
    const teamRanks = new Map(teams.map((team) => [team.id, team.rank]));
    return [...tournament.players]
      .sort((a, b) => (teamOrder.get(a.teamId) ?? 99) - (teamOrder.get(b.teamId) ?? 99) || a.id - b.id)
      .map((player) => ({ ...player, rank: teamRanks.get(player.teamId) }));
  }

  const sorted = [...tournament.players].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.pointDiff - a.pointDiff;
  });

  const ranked: Player[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const player = sorted[i];
    if (
      i > 0 &&
      sorted[i - 1].wins === player.wins &&
      sorted[i - 1].pointDiff === player.pointDiff
    ) {
      ranked.push({ ...player, rank: ranked[i - 1].rank });
    } else {
      ranked.push({ ...player, rank: i + 1 });
    }
  }
  return ranked;
}

export function getTeamDisplayName(tournament: Tournament, teamId: number): string {
  const team = tournament.teams.find((t) => t.id === teamId);
  if (!team) return `Team ${getTeamLabel(teamId)}`;
  const p1 = tournament.players.find((p) => p.id === team.player1Id)?.name ?? '';
  const p2 = team.player2Id
    ? (tournament.players.find((p) => p.id === team.player2Id)?.name ?? '')
    : '';
  const names = formatSideNames(p1, p2);
  if (!p2) return names || `Player ${team.label}`;
  return `Team ${team.label}: ${names}`;
}

export interface TeamMatchSummary {
  matchId: number;
  opponentTeamId: number;
  opponentLabel: TeamLabel;
  teamScore: number | null;
  opponentScore: number | null;
  completed: boolean;
  won: boolean | null;
  label: string | null;
}

export function getTeamMatchSummaries(tournament: Tournament, teamId: number): TeamMatchSummary[] {
  return tournament.matches
    .filter((match) => match.teamAId === teamId || match.teamBId === teamId)
    .sort((a, b) => a.id - b.id)
    .map((match) => {
      const isTeamA = match.teamAId === teamId;
      const opponentTeamId = isTeamA ? match.teamBId : match.teamAId;
      const teamScore = isTeamA ? match.scoreA : match.scoreB;
      const opponentScore = isTeamA ? match.scoreB : match.scoreA;
      let won: boolean | null = null;
      if (match.completed && teamScore != null && opponentScore != null) {
        won = teamScore > opponentScore;
      }
      return {
        matchId: match.id,
        opponentTeamId,
        opponentLabel: getTeamLabel(opponentTeamId),
        teamScore,
        opponentScore,
        completed: match.completed,
        won,
        label: playoffMatchLabel(match, tournament.matches),
      };
    });
}

export function generateTournamentId(): string {
  return Math.random().toString(36).substr(2, 9);
}

export function isTournamentComplete(tournament: Tournament): boolean {
  return tournament.matches.every((match) => match.completed);
}

export function getMatchPlayerIds(match: Match): number[] {
  return [match.teamA.player1, match.teamA.player2, match.teamB.player1, match.teamB.player2].filter(
    (id) => id > 0
  );
}

export function matchesShareParticipants(a: Match, b: Match): boolean {
  const playersA = new Set(getMatchPlayerIds(a));
  return getMatchPlayerIds(b).some((playerId) => playersA.has(playerId));
}

export function matchesConflictWithAny(match: Match, others: Match[]): boolean {
  return others.some((other) => matchesShareParticipants(match, other));
}

/**
 * Pick up to maxSpotlight incomplete matches for the courts in use.
 * Matches already on a court stay there. An open court goes to a match that
 * shares no players with whoever is still playing. Among those, take the team
 * that has had the longest break. A third game in a row waits until another
 * court finishes, and only goes out when no court is playing. With 6 teams a
 * third is allowed, and a fourth waits the same way. A clashing match is never
 * sent out.
 */
export function getDesktopSpotlightMatches(
  matches: Match[],
  maxSpotlight = 2
): { spotlight: Match[]; deferred: Match[] } {
  if (isEightTeamGroupMatches(matches)) {
    const open = matches.filter((match) => !match.completed);
    const spotlight: Match[] = [];
    const laneCount = Math.min(Math.max(maxSpotlight, 1), 2);
    for (let lane = 0; lane < laneCount; lane++) {
      const laneOpen = open
        .filter((match) => eightTeamCourtLane(match) === lane)
        .sort(compareSchedule);
      if (laneOpen.length === 0) continue;
      const alreadyOnCourt = laneOpen.find((match) => match.court > 0);
      spotlight.push(alreadyOnCourt ?? laneOpen[0]);
    }
    spotlight.sort((a, b) => a.id - b.id);
    const seated = new Set(spotlight.map((match) => match.id));
    const deferred = open.filter((match) => !seated.has(match.id)).sort(compareSchedule);
    return { spotlight, deferred };
  }

  const openPlayoff = matches.filter((match) => !match.completed && match.stage);
  if (openPlayoff.length > 0) {
    const pool = [...openPlayoff].sort((a, b) => a.round - b.round || a.id - b.id);
    const spotlight: Match[] = [];
    const usedCourts = new Set<number>();
    for (const match of pool) {
      if (spotlight.length >= maxSpotlight) break;
      if (match.court > 0 && !usedCourts.has(match.court)) {
        spotlight.push(match);
        usedCourts.add(match.court);
      }
    }
    for (const match of pool) {
      if (spotlight.length >= maxSpotlight) break;
      if (!spotlight.includes(match) && !matchesConflictWithAny(match, spotlight)) {
        spotlight.push(match);
      }
    }
    const seated = new Set(spotlight.map((match) => match.id));
    return { spotlight, deferred: pool.filter((match) => !seated.has(match.id)) };
  }

  const incomplete = [...matches]
    .filter((m) => !m.completed)
    .sort((a, b) => matchQueueRank(a) - matchQueueRank(b) || a.id - b.id);

  const spotlight: Match[] = [];
  const usedCourts = new Set<number>();
  for (const match of incomplete) {
    if (spotlight.length >= maxSpotlight) break;
    if (match.court > 0 && !usedCourts.has(match.court)) {
      spotlight.push(match);
      usedCourts.add(match.court);
    }
  }

  const seated = new Set(spotlight.map((match) => match.id));
  const maxRun = maxRunFor(matches);
  const singleCourt = maxSpotlight <= 1;
  while (spotlight.length < maxSpotlight) {
    const waiting = incomplete.filter((match) => !seated.has(match.id));
    if (waiting.length === 0) break;
    const clean = waiting.filter((match) => !matchesConflictWithAny(match, spotlight));
    const safe = singleCourt
      ? clean
      : clean.filter((match) => [match.teamAId, match.teamBId].every((teamId) => nextRun(matches, teamId) <= maxRun));
    const pool = safe.length > 0 ? safe : spotlight.length === 0 ? clean : [];
    if (pool.length === 0) break;
    const pick = singleCourt ? pickScheduledMatch(pool) : pickNextMatch(pool, matches);
    if (!pick) break;
    spotlight.push(pick);
    seated.add(pick.id);
  }

  const deferred = incomplete.filter((match) => !seated.has(match.id));
  deferred.sort((a, b) => {
    if (singleCourt) return compareSchedule(a, b);
    const requeueDelta = Number(isRequeued(a)) - Number(isRequeued(b));
    if (requeueDelta !== 0) return requeueDelta;
    return compareRank(restRank(a, matches), restRank(b, matches));
  });
  return { spotlight, deferred };
}

export interface RestingCourtHold {
  teamId: number;
  gamesInARow: number;
}

export interface RestingCourt {
  court: number;
  holds: RestingCourtHold[];
}

/** Courts left empty because the only free matches would break the consecutive-game cap. */
export function restingCourts(matches: Match[], courtNumbers: number[]): RestingCourt[] {
  if (isEightTeamGroupMatches(matches)) return [];
  const courts = courtNumbers.filter((court) => court > 0);
  if (courts.length === 0) return [];
  const { spotlight } = getDesktopSpotlightMatches(matches, courts.length);
  if (spotlight.length === 0 || spotlight.length >= courts.length) return [];

  const used = new Set(spotlight.map((match) => match.court).filter((court) => courts.includes(court)));
  const free = courts.filter((court) => !used.has(court)).slice(0, courts.length - spotlight.length);
  if (free.length === 0) return [];

  const maxRun = maxRunFor(matches);
  const seatedIds = new Set(spotlight.map((match) => match.id));
  const clean = matches.filter(
    (match) => !match.completed && !seatedIds.has(match.id) && !matchesConflictWithAny(match, spotlight)
  );
  const overCap = (match: Match) => [match.teamAId, match.teamBId].some((teamId) => nextRun(matches, teamId) > maxRun);
  const blocked = clean.filter(overCap);
  if (blocked.length === 0 || clean.some((match) => !overCap(match))) return [];

  const held: Match[] = [];
  const against = [...spotlight];
  const remaining = blocked.slice();
  while (held.length < free.length) {
    const options = remaining.filter((match) => !matchesConflictWithAny(match, against));
    const next = pickNextMatch(options, matches);
    if (!next) break;
    held.push(next);
    against.push(next);
    const index = remaining.indexOf(next);
    if (index >= 0) remaining.splice(index, 1);
  }

  return held.map((match, index) => ({
    court: free[index],
    holds: [match.teamAId, match.teamBId]
      .map((teamId) => ({ teamId, gamesInARow: nextRun(matches, teamId) }))
      .filter((hold) => hold.gamesInARow > maxRun),
  }));
}

export function gamesInARowLabel(games: number): string {
  if (games === 3) return 'a third';
  if (games === 4) return 'a fourth';
  return `a ${games}th`;
}

export type QueuePlace =
  | { kind: 'confirmed'; offset: number }
  | { kind: 'tentative'; reason: 'on-court' | 'overlap' | 'later' | 'requeued' }
  | { kind: 'tentative'; reason: 'streak'; gamesInARow: number };

export interface QueueCard {
  match: Match;
  place: QueuePlace;
}

export function queuePlaceLabel(place: QueuePlace): string {
  if (place.kind === 'tentative') return 'Tentative Queue';
  if (place.offset === 0) return 'Confirmed Next';
  return `Confirmed Next +${place.offset}`;
}

export function queuePlaceExplanation(place: QueuePlace): string {
  if (place.kind === 'confirmed') {
    if (place.offset === 0) {
      return 'This match is next on court. Both teams are free, so this spot will not move because someone else has waited longer or played fewer games.';
    }
    const spots = place.offset === 1 ? '1 match' : `${place.offset} matches`;
    return `This match is locked ${spots} after the next one. These spots go on court in this order as courts open. Wait time and busyness will not jump them.`;
  }
  switch (place.reason) {
    case 'on-court':
      return 'Someone in this match is still playing. It cannot be called until that game ends, and by then the line can be re-sorted by who has waited longer and who has played more.';
    case 'streak':
      return `One of these teams would be playing ${gamesInARowLabel(place.gamesInARow)} game in a row, so they wait. A team that has had a longer break can be called ahead of them.`;
    case 'overlap':
      return 'This match shares a player with a confirmed match ahead of it, so it waits. The rest of the line can still be re-sorted by wait time and how busy each team is.';
    case 'requeued':
      return 'This match was sent back to the queue, so it sits behind the locked spots. Its place can still change based on wait time and busyness.';
    case 'later':
      return 'This match is past the locked spots. When a court opens, the line can be re-sorted. A team that has waited longer, or played fewer games, can move ahead.';
    default: {
      const unreachable: never = place;
      return unreachable;
    }
  }
}

/**
 * One court plays the schedule in order, so the whole line is locked.
 * With more courts, the next clear match per court is locked. Anything that
 * clashes, is on a long streak, or sits further back can still be re-sorted.
 */
export function buildQueueCards(matches: Match[], deferred: Match[], courtCount: number): QueueCard[] {
  if (courtCount <= 1) {
    return deferred.map((match, offset) => ({ match, place: { kind: 'confirmed', offset } }));
  }
  if (isEightTeamGroupMatches(matches)) {
    const laneOffsets = [0, 0];
    return deferred.map((match) => {
      const lane = eightTeamCourtLane(match);
      const offset = laneOffsets[lane];
      laneOffsets[lane] += 1;
      return { match, place: { kind: 'confirmed', offset } };
    });
  }
  const playing = matches.filter((match) => !match.completed && match.court > 0);
  const maxRun = maxRunFor(matches);
  const limit = Math.max(courtCount, 1);
  const normalWaiting = deferred.some((match) => !isRequeued(match));
  const confirmed: QueueCard[] = [];
  const tentative: QueueCard[] = [];
  const confirmedMatches: Match[] = [];

  for (const match of deferred) {
    if (confirmed.length >= limit) {
      tentative.push({ match, place: { kind: 'tentative', reason: isRequeued(match) ? 'requeued' : 'later' } });
      continue;
    }
    if (normalWaiting && isRequeued(match)) {
      tentative.push({ match, place: { kind: 'tentative', reason: 'requeued' } });
      continue;
    }
    if (matchesConflictWithAny(match, playing)) {
      tentative.push({ match, place: { kind: 'tentative', reason: 'on-court' } });
      continue;
    }
    if (matchesConflictWithAny(match, confirmedMatches)) {
      tentative.push({ match, place: { kind: 'tentative', reason: 'overlap' } });
      continue;
    }
    const incoming = Math.max(nextRun(matches, match.teamAId), nextRun(matches, match.teamBId));
    if (incoming > maxRun) {
      tentative.push({ match, place: { kind: 'tentative', reason: 'streak', gamesInARow: incoming } });
      continue;
    }
    confirmedMatches.push(match);
    confirmed.push({ match, place: { kind: 'confirmed', offset: confirmedMatches.length - 1 } });
  }

  return [...confirmed, ...tentative];
}

/** Oldest start on the left. The match that just went on court stays on the right. */
export function orderPlayingNow(matches: Match[]): Match[] {
  const started = (match: Match) => {
    if (!match.startedAt) return Number.POSITIVE_INFINITY;
    const time = Date.parse(match.startedAt);
    return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
  };
  return [...matches].sort((a, b) => started(a) - started(b) || a.id - b.id);
}
