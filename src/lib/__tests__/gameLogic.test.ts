import {
  createTournament,
  validateScore,
  updateMatchScore,
  getRankedTeams,
  getRankedPlayers,
  isTournamentComplete,
  ROUND_MATCHUPS,
  NUM_TEAMS,
  NUM_MATCHES,
  NUM_ROUNDS,
  buildRoundMatchups,
  matchCountForTeams,
  courtCountForTeams,
  getWinnerTeam,
  getDesktopSpotlightMatches,
  orderPlayingNow,
  buildQueueCards,
  queuePlaceLabel,
  restingCourts,
  type Match,
  getMatchPlayerIds,
  matchesShareParticipants,
  matchesConflictWithAny,
  requeueMatch,
  seedTeams,
  syncPlayoffBracket,
  playingNowTitle,
  playoffPlaces,
  playoffMatchLabel,
  startTournament,
  UNASSIGNED_COURT,
  defaultCourtNumbers,
  formatCourtLabel,
  normalizeCourtNumbers,
  relabelCourtNumbers,
  toPgIntArray,
  getGroupStandings,
  getPoolStandings,
  getTeamGroup,
  isGroupStageTournament,
} from '../gameLogic';

const sampleTeams = [
  { player1: 'Alice', player2: 'Amy' },
  { player1: 'Bob', player2: 'Ben' },
  { player1: 'Charlie', player2: 'Chris' },
  { player1: 'David', player2: 'Dan' },
  { player1: 'Eve', player2: 'Emma' },
  { player1: 'Frank', player2: 'Fred' },
];

describe('Game Logic', () => {
  describe('createTournament', () => {
    it('should create a tournament with 6 teams, 12 players, and 15 matches', () => {
      const tournament = createTournament(sampleTeams);

      expect(tournament.teams).toHaveLength(NUM_TEAMS);
      expect(tournament.players).toHaveLength(12);
      expect(tournament.matches).toHaveLength(NUM_MATCHES);
      expect(tournament.currentRound).toBe(1);
    });

    it('creates one player per side for singles and does not share a phantom partner', () => {
      const regs = ['Ann', 'Ben', 'Cara', 'Dan', 'Eve', 'Finn'].map((name) => ({
        player1: name,
        player2: '',
      }));
      const tournament = createTournament(regs, '2026-11-22', { eventType: 'MS' });

      expect(tournament.eventType).toBe('MS');
      expect(tournament.players).toHaveLength(6);
      expect(tournament.teams.every((team) => team.player2Id === 0)).toBe(true);
      expect(tournament.matches[0].teamA.player2).toBe(0);
      expect(getMatchPlayerIds(tournament.matches[0])).toEqual([
        tournament.matches[0].teamA.player1,
        tournament.matches[0].teamB.player1,
      ]);
      expect(matchesShareParticipants(tournament.matches[0], tournament.matches[1])).toBe(false);

      const scored = updateMatchScore(
        tournament,
        tournament.matches[0].id,
        21,
        15
      );
      const ranked = getRankedPlayers(scored);
      expect(ranked).toHaveLength(6);
      expect(ranked.filter((player) => player.wins === 1)).toHaveLength(1);
      expect(ranked.filter((player) => player.losses === 1)).toHaveLength(1);
    });

    it('should initialize all stats to 0', () => {
      const tournament = createTournament(sampleTeams);

      tournament.teams.forEach((team) => {
        expect(team.wins).toBe(0);
        expect(team.losses).toBe(0);
        expect(team.pointDiff).toBe(0);
      });
    });
  });

  describe('validateScore', () => {
    it('should accept valid scores', () => {
      expect(validateScore(21, 15)).toBe(true);
      expect(validateScore(10, 21)).toBe(true);
      expect(validateScore(22, 20)).toBe(true);
      expect(validateScore(30, 29)).toBe(true);
      expect(validateScore(30, 28)).toBe(true);
      expect(validateScore(29, 30)).toBe(true);
      expect(validateScore(28, 26)).toBe(true);
    });

    it('should reject invalid scores', () => {
      expect(validateScore(20, 19)).toBe(false);
      expect(validateScore(21, 21)).toBe(false);
      expect(validateScore(22, 21)).toBe(false);
      expect(validateScore(28, 0)).toBe(false);
      expect(validateScore(28, 14)).toBe(false);
      expect(validateScore(30, 30)).toBe(false);
      expect(validateScore(-1, 21)).toBe(false);
    });

    it('should accept minimum winning scores only', () => {
      expect(validateScore(21, 0)).toBe(true);
      expect(validateScore(21, 14)).toBe(true);
      expect(validateScore(28, 26)).toBe(true);
    });
  });

  describe('getWinnerTeam', () => {
    it('should return correct winner', () => {
      expect(getWinnerTeam(21, 15)).toBe('A');
      expect(getWinnerTeam(15, 21)).toBe('B');
      expect(getWinnerTeam(30, 29)).toBe('A');
    });
  });

  describe('updateMatchScore', () => {
    it('should update team and player W/L records', () => {
      const tournament = createTournament(sampleTeams);
      const firstMatch = tournament.matches[0];

      const updated = updateMatchScore(tournament, firstMatch.id, 21, 15);

      const teamA = updated.teams.find((t) => t.id === firstMatch.teamAId);
      const teamB = updated.teams.find((t) => t.id === firstMatch.teamBId);
      expect(teamA?.wins).toBe(1);
      expect(teamA?.losses).toBe(0);
      expect(teamB?.wins).toBe(0);
      expect(teamB?.losses).toBe(1);
      expect(teamA?.pointDiff).toBe(6);
    });
  });

  describe('getRankedTeams', () => {
    it('should rank teams by wins then point diff', () => {
      const tournament = createTournament(sampleTeams);
      tournament.teams[0].wins = 4;
      tournament.teams[0].pointDiff = 20;
      tournament.teams[1].wins = 4;
      tournament.teams[1].pointDiff = 10;
      tournament.teams[2].wins = 3;
      tournament.teams[2].pointDiff = 30;

      const ranked = getRankedTeams(tournament);
      expect(ranked[0].id).toBe(1);
      expect(ranked[1].id).toBe(2);
      expect(ranked[2].id).toBe(3);
    });
  });

  describe('getRankedPlayers', () => {
    it('should rank players by wins then point diff', () => {
      const tournament = createTournament(sampleTeams);
      tournament.players[0].wins = 5;
      tournament.players[0].pointDiff = 15;
      tournament.players[1].wins = 4;
      tournament.players[1].pointDiff = 20;

      const ranked = getRankedPlayers(tournament);
      expect(ranked[0].id).toBe(1);
      expect(ranked[1].id).toBe(2);
    });
  });

  describe('ROUND_MATCHUPS', () => {
    it('should have 8 rounds with 15 total matches', () => {
      expect(ROUND_MATCHUPS).toHaveLength(NUM_ROUNDS);
      const total = ROUND_MATCHUPS.reduce((sum, r) => sum + r.length, 0);
      expect(total).toBe(NUM_MATCHES);
    });

    it('should ensure each team pair plays exactly once', () => {
      const pairings = new Set();

      ROUND_MATCHUPS.forEach((round) => {
        round.forEach((match) => {
          const key = [match.teamA, match.teamB].sort().join('-');
          expect(pairings.has(key)).toBe(false);
          pairings.add(key);
        });
      });

      expect(pairings.size).toBe(15);
    });
  });

  describe('buildRoundMatchups', () => {
    function assertRoundRobin(teamCount = 6, meetings = 1) {
      const rounds = buildRoundMatchups(teamCount);
      const pairings = new Map<string, number>();
      const games = new Map<number, number>();

      rounds.forEach((round) => {
        expect(round.length).toBeGreaterThan(0);
        expect(round.length).toBeLessThanOrEqual(courtCountForTeams(teamCount));
        const playing = new Set<number>();
        round.forEach((match) => {
          expect(playing.has(match.teamA)).toBe(false);
          expect(playing.has(match.teamB)).toBe(false);
          playing.add(match.teamA);
          playing.add(match.teamB);
          const key = [match.teamA, match.teamB].sort().join('-');
          pairings.set(key, (pairings.get(key) ?? 0) + 1);
          games.set(match.teamA, (games.get(match.teamA) ?? 0) + 1);
          games.set(match.teamB, (games.get(match.teamB) ?? 0) + 1);
        });
      });

      expect(pairings.size).toBe((teamCount * (teamCount - 1)) / 2);
      for (const count of pairings.values()) expect(count).toBe(meetings);
      expect([...pairings.values()].reduce((sum, count) => sum + count, 0)).toBe(matchCountForTeams(teamCount));
      for (let teamId = 1; teamId <= teamCount; teamId++) {
        expect(games.get(teamId)).toBe((teamCount - 1) * meetings);
      }
    }

    it('builds a 6-game round robin for 4 teams on 1 court', () => {
      const rounds = buildRoundMatchups(4);
      expect(courtCountForTeams(4)).toBe(1);
      expect(rounds).toHaveLength(6);
      expect(rounds.every((round) => round.length === 1)).toBe(true);
      expect(matchCountForTeams(4)).toBe(6);
      assertRoundRobin(4);

      const four = createTournament(sampleTeams.slice(0, 4));
      expect(four.teams).toHaveLength(4);
      expect(four.players).toHaveLength(8);
      expect(four.matches).toHaveLength(6);
      expect(four.courtNumbers).toEqual([1]);
      expect(four.teams.map((team) => team.label)).toEqual(['A', 'B', 'C', 'D']);
    });

    it('builds a 20-game double round robin for 5 teams on 2 courts', () => {
      const rounds = buildRoundMatchups(5);
      expect(courtCountForTeams(5)).toBe(2);
      expect(rounds).toHaveLength(10);
      expect(rounds.every((round) => round.length === 2)).toBe(true);
      expect(matchCountForTeams(5)).toBe(20);
      assertRoundRobin(5, 2);

      const five = createTournament(sampleTeams.slice(0, 5));
      expect(five.teams).toHaveLength(5);
      expect(five.players).toHaveLength(10);
      expect(five.matches).toHaveLength(20);
      expect(five.courtNumbers).toEqual([1, 2]);
      expect(five.teams[4].label).toBe('E');
    });

    it('keeps the 6-team schedule at 15 games and 8 rounds', () => {
      expect(buildRoundMatchups(6)).toEqual(ROUND_MATCHUPS);
      assertRoundRobin(6);
    });

    it('builds a 21-game schedule for 7 teams', () => {
      assertRoundRobin(7);
      expect(buildRoundMatchups(7).length).toBeLessThanOrEqual(14);
    });

    it('builds a 12-game 2-group schedule for 8 teams on 6 full rounds of 2 courts', () => {
      const rounds = buildRoundMatchups(8);
      expect(rounds).toHaveLength(6);
      expect(rounds.every((round) => round.length === 2)).toBe(true);
      expect(matchCountForTeams(8)).toBe(12);

      const pairings = new Set<string>();
      const games = new Map<number, number>();
      rounds.forEach((round) => {
        const playing = new Set<number>();
        round.forEach((match) => {
          expect(playing.has(match.teamA)).toBe(false);
          expect(playing.has(match.teamB)).toBe(false);
          playing.add(match.teamA);
          playing.add(match.teamB);
          expect(getTeamGroup(match.teamA)).toBe(getTeamGroup(match.teamB));
          expect(match.court).toBe(getTeamGroup(match.teamA));
          const key = [match.teamA, match.teamB].sort((a, b) => a - b).join('-');
          expect(pairings.has(key)).toBe(false);
          pairings.add(key);
          games.set(match.teamA, (games.get(match.teamA) ?? 0) + 1);
          games.set(match.teamB, (games.get(match.teamB) ?? 0) + 1);
        });
      });
      expect(pairings.size).toBe(12);
      for (let teamId = 1; teamId <= 8; teamId++) {
        expect(games.get(teamId)).toBe(3);
      }
    });

    it('builds a 36-game schedule for 9 teams on 12 full rounds of 3 courts', () => {
      const rounds = buildRoundMatchups(9);
      expect(rounds).toHaveLength(12);
      expect(rounds.every((round) => round.length === 3)).toBe(true);
      const courts = new Set(rounds.flat().map((match) => match.court));
      expect([...courts].sort((a, b) => a - b)).toEqual([1, 2, 3]);
      expect(courtCountForTeams(4)).toBe(1);
      expect(courtCountForTeams(5)).toBe(2);
      expect(courtCountForTeams(9)).toBe(3);
      expect(courtCountForTeams(6)).toBe(2);
      expect(courtCountForTeams(7)).toBe(2);
      expect(courtCountForTeams(8)).toBe(2);
      assertRoundRobin(9);
    });

    it('creates 7-, 8-, and 9-team tournaments from the registration list', () => {
      const seven = createTournament([
        ...sampleTeams,
        { player1: 'Gina', player2: 'Grace' },
      ]);
      expect(seven.teams).toHaveLength(7);
      expect(seven.players).toHaveLength(14);
      expect(seven.matches).toHaveLength(21);
      expect(seven.teams[6].label).toBe('G');

      const eight = createTournament([
        ...sampleTeams,
        { player1: 'Gina', player2: 'Grace' },
        { player1: 'Hank', player2: 'Holly' },
      ]);
      expect(eight.teams).toHaveLength(8);
      expect(eight.matches).toHaveLength(12);
      expect(isGroupStageTournament(eight)).toBe(true);
      expect(eight.teams[7].label).toBe('H');

      const nine = createTournament([
        ...sampleTeams,
        { player1: 'Gina', player2: 'Grace' },
        { player1: 'Hank', player2: 'Holly' },
        { player1: 'Ivy', player2: 'Iris' },
      ]);
      expect(nine.teams).toHaveLength(9);
      expect(nine.players).toHaveLength(18);
      expect(nine.matches).toHaveLength(36);
      expect(nine.teams[8].label).toBe('I');
    });
  });

  describe('isTournamentComplete', () => {
    it('should return false when matches incomplete', () => {
      const tournament = createTournament(sampleTeams);
      expect(isTournamentComplete(tournament)).toBe(false);
    });
  });

  describe('getDesktopSpotlightMatches', () => {
    it('spotlights 3 non-conflicting matches for a 9-team tournament', () => {
      const tournament = createTournament([
        ...sampleTeams,
        { player1: 'Gina', player2: 'Grace' },
        { player1: 'Hank', player2: 'Holly' },
        { player1: 'Ivy', player2: 'Iris' },
      ]);
      const { spotlight } = getDesktopSpotlightMatches(
        tournament.matches,
        courtCountForTeams(tournament.teams.length)
      );
      expect(spotlight).toHaveLength(3);
      expect(matchesShareParticipants(spotlight[0], spotlight[1])).toBe(false);
      expect(matchesShareParticipants(spotlight[0], spotlight[2])).toBe(false);
      expect(matchesShareParticipants(spotlight[1], spotlight[2])).toBe(false);

      const inferred = getDesktopSpotlightMatches(tournament.matches);
      expect(inferred.spotlight).toHaveLength(2);
    });

    it('should not place matches with shared players in spotlight together', () => {
      const tournament = createTournament(sampleTeams);
      const { spotlight, deferred } = getDesktopSpotlightMatches(tournament.matches);

      expect(spotlight).toHaveLength(2);
      expect(matchesShareParticipants(spotlight[0], spotlight[1])).toBe(false);
      expect(deferred.map((m) => m.id)).toContain(4);
    });

    it('should surface deferred matches after a conflicting spotlight match completes', () => {
      const tournament = createTournament(sampleTeams);

      tournament.matches = updateMatchScore(tournament, 1, 21, 10).matches;

      const before = getDesktopSpotlightMatches(tournament.matches);
      expect(before.deferred.map((m) => m.id)).toContain(4);

      tournament.matches = updateMatchScore(tournament, 2, 21, 10).matches;

      const after = getDesktopSpotlightMatches(tournament.matches);
      expect(after.spotlight.map((m) => m.id)).toContain(4);
    });

    it('leaves a court empty instead of pairing teams that share players', () => {
      const tournament = createTournament(sampleTeams);
      const blockedQueue = tournament.matches.filter((m) => [1, 4, 6, 9].includes(m.id));
      const { spotlight } = getDesktopSpotlightMatches(blockedQueue);

      expect(spotlight).toHaveLength(1);
      expect(spotlight[0].id).toBe(1);
      expect(blockedQueue.filter((match) => match.id !== 1).every((match) => matchesShareParticipants(spotlight[0], match))).toBe(true);
    });

    it('keeps a match on its court when a requeued match is waiting or comes up', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      for (const match of tournament.matches) {
        const onCourt = match.id === 1 || match.id === 4;
        match.completed = !onCourt;
        match.scoreA = match.completed ? 21 : null;
        match.scoreB = match.completed ? 15 : null;
        match.court = match.id === 1 ? 11 : match.id === 4 ? 12 : UNASSIGNED_COURT;
        match.winnerTeam = match.completed ? 'A' : null;
      }

      const synced = requeueMatch(tournament, 8);
      const stillOn11 = synced.matches.find((match) => match.id === 1)!;
      const stillOn12 = synced.matches.find((match) => match.id === 4)!;
      const waiting = synced.matches.find((match) => match.id === 8)!;
      expect(stillOn11.court).toBe(11);
      expect(stillOn12.court).toBe(12);
      expect(waiting.court).toBe(UNASSIGNED_COURT);
      expect(getDesktopSpotlightMatches(synced.matches, 2).spotlight.map((match) => match.id)).toEqual([1, 4]);

      const played = updateMatchScore(synced, 1, 21, 15);
      expect(played.matches.find((match) => match.id === 4)?.court).toBe(12);
      expect(played.matches.find((match) => match.id === 8)?.court).toBe(11);
    });

    it('caps a run at 3 for 6 teams and at 2 otherwise, and will not clash when a clean match exists', () => {
      const extras = [
        { player1: 'Gina', player2: 'Grace' },
        { player1: 'Hank', player2: 'Holly' },
        { player1: 'Ivy', player2: 'Iris' },
      ];
      for (const count of [4, 5, 6, 7, 8, 9]) {
        const regs = count <= 6 ? sampleTeams.slice(0, count) : [...sampleTeams, ...extras.slice(0, count - 6)];
        let next = createTournament(regs);
        const courts = courtCountForTeams(count);
        let guard = 0;
        while (!isTournamentComplete(next) && guard++ < 80) {
          const { spotlight } = getDesktopSpotlightMatches(next.matches, courts);
          expect(spotlight.length).toBeGreaterThan(0);
          const cleanAlternative = next.matches.filter((match) => (
            !match.completed
            && !spotlight.some((seated) => seated.id === match.id)
            && !matchesConflictWithAny(match, spotlight)
          ));
          const clashing = spotlight.some((match, index) => spotlight.some((other, otherIndex) => otherIndex > index && matchesShareParticipants(match, other)));
          if (clashing) expect(cleanAlternative).toHaveLength(0);
          next = updateMatchScore(next, spotlight[0].id, 21, 15);
        }
        expect(isTournamentComplete(next)).toBe(true);
        if (count === 4 || count === 6) {
          expect(next.matches.filter((match) => match.stage === 'semi')).toHaveLength(2);
          expect(next.matches.filter((match) => match.stage === 'final' || match.stage === 'third')).toHaveLength(2);
        } else if (count === 8) {
          expect(next.matches.filter((match) => match.stage === 'consolation_semi')).toHaveLength(2);
          expect(next.matches.filter((match) => match.stage === 'semi')).toHaveLength(2);
          expect(next.matches.filter((match) => match.stage === 'fifth' || match.stage === 'seventh')).toHaveLength(2);
          expect(next.matches.filter((match) => match.stage === 'final' || match.stage === 'third')).toHaveLength(2);
        } else {
          expect(next.matches.every((match) => !match.stage)).toBe(true);
        }
        const roundRobin = next.matches.filter((match) => !match.stage);
        const longest = Math.max(...roundRobin.flatMap((match) => [match.streakA ?? 1, match.streakB ?? 1]));
        expect(longest).toBeLessThanOrEqual(count === 6 ? 3 : 2);
      }
    });

    it('names the court held open so a team does not play too many games in a row', () => {
      const side = (teamId: number) => ({ player1: teamId * 2 - 1, player2: teamId * 2 });
      const match = (partial: Pick<Match, 'id' | 'teamAId' | 'teamBId'> & Partial<Match>): Match => ({
        round: 1,
        court: 0,
        teamA: side(partial.teamAId),
        teamB: side(partial.teamBId),
        scoreA: null,
        scoreB: null,
        completed: false,
        winnerTeam: null,
        ...partial,
      });
      const played = (id: number, teamAId: number, teamBId: number, finishOrder: number, streakA: number): Match =>
        match({
          id,
          teamAId,
          teamBId,
          completed: true,
          finishOrder,
          streakA,
          streakB: 1,
          scoreA: 21,
          scoreB: 15,
          winnerTeam: 'A',
          court: 1,
        });

      const seven = [
        played(1, 3, 5, 1, 1),
        played(2, 3, 6, 2, 2),
        match({ id: 3, teamAId: 1, teamBId: 2, court: 1 }),
        match({ id: 4, teamAId: 3, teamBId: 4 }),
        match({ id: 5, teamAId: 7, teamBId: 5, completed: true, finishOrder: 0, scoreA: 21, scoreB: 12, winnerTeam: 'A' }),
      ];
      expect(restingCourts(seven, [1, 2])).toEqual([{ court: 2, holds: [{ teamId: 3, gamesInARow: 3 }] }]);

      const sixAllowed = [
        played(1, 3, 5, 1, 1),
        played(2, 3, 6, 2, 2),
        match({ id: 3, teamAId: 1, teamBId: 2, court: 1 }),
        match({ id: 4, teamAId: 3, teamBId: 4 }),
      ];
      expect(restingCourts(sixAllowed, [1, 2])).toEqual([]);

      const sixHeld = [
        played(1, 3, 4, 1, 1),
        played(2, 3, 5, 2, 2),
        played(3, 3, 6, 3, 3),
        match({ id: 4, teamAId: 1, teamBId: 2, court: 1 }),
        match({ id: 5, teamAId: 3, teamBId: 4 }),
      ];
      expect(restingCourts(sixHeld, [1, 2])).toEqual([{ court: 2, holds: [{ teamId: 3, gamesInARow: 4 }] }]);
    });

    it('puts a requeued match at the end of the queue and clears its score', () => {
      const tournament = createTournament(sampleTeams);
      let next = updateMatchScore(tournament, 1, 21, 10);
      next = updateMatchScore(next, 2, 21, 8);

      next = requeueMatch(next, 1);
      const match = next.matches.find((item) => item.id === 1);
      expect(match?.completed).toBe(false);
      expect(match?.scoreA).toBeNull();
      expect(match?.scoreB).toBeNull();

      const after = getDesktopSpotlightMatches(next.matches);
      expect(after.deferred.at(-1)?.id).toBe(1);
      expect(after.spotlight.map((item) => item.id)).not.toContain(1);
      expect(next.teams.reduce((sum, team) => sum + team.wins, 0)).toBe(1);
    });
  });

  describe('court numbers', () => {
    it('assigns custom court numbers only to spotlight matches', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      expect(tournament.courtNumbers).toEqual([11, 12]);
      expect(defaultCourtNumbers(6)).toEqual([1, 2]);
      expect(defaultCourtNumbers(9)).toEqual([1, 2, 3]);
      expect(normalizeCourtNumbers([11, 12], 6)).toEqual([11, 12]);
      expect(normalizeCourtNumbers([11, 11], 6)).toBeNull();
      expect(toPgIntArray([10, 2, 3])).toBe('{10,2,3}');
      expect(toPgIntArray([1, 2])).toBe('{1,2}');
      expect(() => toPgIntArray([])).toThrow();
      expect(formatCourtLabel(0)).toBeNull();
      expect(formatCourtLabel(11)).toBe('Court 11');
      expect(formatCourtLabel(11, true)).toBe('Ct 11');

      const { spotlight, deferred } = getDesktopSpotlightMatches(tournament.matches, 2);
      expect(spotlight.map((match) => match.court).sort((a, b) => a - b)).toEqual([11, 12]);
      expect(deferred.every((match) => match.court === UNASSIGNED_COURT)).toBe(true);
    });

    it('gives the freed court number to the next queued match', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      const firstCourt11 = tournament.matches.find((match) => !match.completed && match.court === 11);
      expect(firstCourt11).toBeTruthy();
      const next = updateMatchScore(tournament, firstCourt11!.id, 21, 15);
      const completed = next.matches.find((match) => match.id === firstCourt11!.id);
      expect(completed?.completed).toBe(true);
      expect(completed?.court).toBe(11);
      const playing = getDesktopSpotlightMatches(next.matches, 2).spotlight;
      expect(playing).toHaveLength(2);
      expect(playing.some((match) => match.id !== firstCourt11!.id && match.court === 11)).toBe(true);
      expect(playing.map((match) => match.court).sort((a, b) => a - b)).toEqual([11, 12]);
    });

    it('relabels finished and playing matches when court numbers change', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      const firstCourt11 = tournament.matches.find((match) => !match.completed && match.court === 11)!;
      const scored = updateMatchScore(tournament, firstCourt11.id, 21, 15);
      const relabeled = relabelCourtNumbers(scored, [21, 22]);
      expect(relabeled.courtNumbers).toEqual([21, 22]);
      const finished = relabeled.matches.find((match) => match.id === firstCourt11.id);
      expect(finished?.completed).toBe(true);
      expect(finished?.court).toBe(21);
      const playing = getDesktopSpotlightMatches(relabeled.matches, 2).spotlight;
      expect(playing.map((match) => match.court).sort((a, b) => a - b)).toEqual([21, 22]);
      expect(relabeled.matches.filter((match) => match.court === 11 || match.court === 12)).toHaveLength(0);
    });
  });

  describe('match clock', () => {
    it('puts the newest on-court match on the right even when its number is smaller', () => {
      const playing = orderPlayingNow([
        { id: 2, startedAt: '2026-11-23T09:40:00.000Z' },
        { id: 8, startedAt: '2026-11-23T09:25:00.000Z' },
        { id: 5, startedAt: '2026-11-23T09:25:00.000Z' },
      ] as Match[]);
      expect(playing.map((match) => match.id)).toEqual([5, 8, 2]);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('starts every match already on a court', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      const started = startTournament(tournament, '2026-11-23T18:00:00.000Z');
      const playing = started.matches.filter((match) => !match.completed && match.court > 0);
      expect(started.startedAt).toBe('2026-11-23T18:00:00.000Z');
      expect(playing.length).toBeGreaterThan(0);
      expect(playing.every((match) => match.startedAt === '2026-11-23T18:00:00.000Z')).toBe(true);
      expect(started.matches.filter((match) => match.court <= 0).every((match) => !match.startedAt)).toBe(true);
    });

    it('does not stamp times before Start', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      const first = tournament.matches.find((match) => match.court === 11)!;
      const next = updateMatchScore(tournament, first.id, 21, 15);
      const finished = next.matches.find((match) => match.id === first.id)!;
      expect(finished.startedAt).toBeUndefined();
      expect(finished.endedAt).toBeUndefined();
      expect(next.matches.filter((match) => !match.completed && match.court > 0).every((match) => !match.startedAt)).toBe(true);
    });

    it('ends a match on submit and starts the match that takes the court', () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-11-23T18:20:00.000Z'));
      const tournament = startTournament(
        createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] }),
        '2026-11-23T18:00:00.000Z'
      );
      const first = tournament.matches.find((match) => match.court === 11 && !match.completed)!;
      const next = updateMatchScore(tournament, first.id, 21, 15);
      const finished = next.matches.find((match) => match.id === first.id)!;
      const replacement = next.matches.find((match) => !match.completed && match.court === 11);
      expect(finished.startedAt).toBe('2026-11-23T18:00:00.000Z');
      expect(finished.endedAt).toBe('2026-11-23T18:20:00.000Z');
      expect(replacement?.startedAt).toBe('2026-11-23T18:20:00.000Z');
    });

    it('keeps the original end time when a score is edited', () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-11-23T18:20:00.000Z'));
      const tournament = startTournament(
        createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] }),
        '2026-11-23T18:00:00.000Z'
      );
      const first = tournament.matches.find((match) => match.court === 11)!;
      const scored = updateMatchScore(tournament, first.id, 21, 15);
      jest.setSystemTime(new Date('2026-11-23T19:00:00.000Z'));
      const edited = updateMatchScore(scored, first.id, 21, 18, true);
      expect(edited.matches.find((match) => match.id === first.id)?.endedAt).toBe('2026-11-23T18:20:00.000Z');
    });

    it('clears times on requeue and starts whoever takes the open court', () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-11-23T18:40:00.000Z'));
      let tournament = startTournament(
        createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] }),
        '2026-11-23T18:00:00.000Z'
      );
      const first = tournament.matches.find((match) => match.court === 11)!;
      tournament = updateMatchScore(tournament, first.id, 21, 15);
      const requeued = requeueMatch(tournament, first.id);
      const waiting = requeued.matches.find((match) => match.id === first.id)!;
      expect(waiting.completed).toBe(false);
      expect(waiting.court).toBe(0);
      expect(waiting.startedAt).toBeUndefined();
      expect(waiting.endedAt).toBeUndefined();
      expect(waiting.matchNumber).toBeUndefined();
      const onCourt = requeued.matches.filter((match) => !match.completed && match.court > 0);
      expect(onCourt.every((match) => match.startedAt)).toBe(true);
    });

    it('locks the next clear matches and leaves the rest tentative', () => {
      const playing = {
        id: 1,
        round: 1,
        court: 11,
        teamAId: 1,
        teamBId: 2,
        teamA: { player1: 1, player2: 2 },
        teamB: { player1: 3, player2: 4 },
        scoreA: null,
        scoreB: null,
        completed: false,
      } as Match;
      const waiting = [
        { ...playing, id: 7, court: 0, teamAId: 1, teamBId: 7, teamA: { player1: 1, player2: 2 }, teamB: { player1: 13, player2: 14 } },
        { ...playing, id: 29, court: 0, teamAId: 3, teamBId: 4, teamA: { player1: 5, player2: 6 }, teamB: { player1: 7, player2: 8 } },
        { ...playing, id: 31, court: 0, teamAId: 5, teamBId: 6, teamA: { player1: 9, player2: 10 }, teamB: { player1: 11, player2: 12 } },
        { ...playing, id: 12, court: 0, teamAId: 8, teamBId: 9, teamA: { player1: 15, player2: 16 }, teamB: { player1: 17, player2: 18 } },
      ] as Match[];
      const cards = buildQueueCards([playing, ...waiting], waiting, 2);
      expect(cards.map((card) => card.match.id)).toEqual([29, 31, 7, 12]);
      expect(cards.map((card) => queuePlaceLabel(card.place))).toEqual([
        'Confirmed Next',
        'Confirmed Next +1',
        'Tentative Queue',
        'Tentative Queue',
      ]);
    });

    it('confirms the whole 4-team queue in schedule order', () => {
      const tournament = createTournament(sampleTeams.slice(0, 4), undefined, { courtNumbers: [1] });
      const { deferred } = getDesktopSpotlightMatches(tournament.matches, 1);
      const cards = buildQueueCards(tournament.matches, deferred, 1);
      expect(cards.map((card) => queuePlaceLabel(card.place))).toEqual([
        'Confirmed Next',
        'Confirmed Next +1',
        'Confirmed Next +2',
        'Confirmed Next +3',
        'Confirmed Next +4',
      ]);
      expect(cards.map((card) => card.match.round)).toEqual([2, 3, 4, 5, 6]);
    });

    it('numbers a match only once it is on court', () => {
      const tournament = createTournament(sampleTeams, undefined, { courtNumbers: [11, 12] });
      const playing = tournament.matches.filter((match) => match.court > 0);
      const queued = tournament.matches.filter((match) => match.court <= 0);
      expect(playing.map((match) => match.matchNumber).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([1, 2]);
      expect(queued.every((match) => match.matchNumber == null)).toBe(true);

      const started = startTournament(tournament, '2026-11-23T18:00:00.000Z');
      const first = started.matches.find((match) => match.court === 11)!;
      const next = updateMatchScore(started, first.id, 21, 15);
      expect(next.matches.find((match) => match.id === first.id)?.matchNumber).toBe(first.matchNumber);
      const replacement = next.matches.find((match) => match.court === 11 && match.id !== first.id);
      expect(replacement?.matchNumber).toBe(3);
      expect(next.matches.filter((match) => match.court <= 0).every((match) => match.matchNumber == null)).toBe(true);
    });
  });

  describe('6-team playoffs', () => {
    function playRoundRobin(lowerTeamWins = true) {
      let next = createTournament(sampleTeams);
      const roundRobin = next.matches.filter((match) => !match.stage);
      for (const match of roundRobin) {
        const lowIsA = match.teamAId < match.teamBId;
        const teamAWins = lowerTeamWins ? lowIsA : !lowIsA;
        next = updateMatchScore(next, match.id, teamAWins ? 21 : 15, teamAWins ? 15 : 21);
      }
      return next;
    }

    it('opens semis as 1st vs 4th and 2nd vs 3rd once the round robin is done', () => {
      const next = playRoundRobin();
      const semis = next.matches.filter((match) => match.stage === 'semi').sort((a, b) => a.id - b.id);

      expect(next.matches.filter((match) => !match.stage)).toHaveLength(15);
      expect(semis.map((match) => [match.teamAId, match.teamBId])).toEqual([
        [1, 4],
        [2, 3],
      ]);
      expect(playoffMatchLabel(semis[0], next.matches)).toBe('1st vs 4th');
      expect(playoffMatchLabel(semis[1], next.matches)).toBe('2nd vs 3rd');
      expect(playingNowTitle(next.matches)).toBe('Semifinals');
      expect(getDesktopSpotlightMatches(next.matches, 2).spotlight.map((match) => match.id)).toEqual(
        semis.map((match) => match.id)
      );
      expect(getRankedTeams(next).map((team) => [team.id, team.rank])).toEqual([
        [1, undefined],
        [2, undefined],
        [3, undefined],
        [4, undefined],
        [5, 5],
        [6, 6],
      ]);
    });

    it('ranks 1st–4th from the knockout and leaves 5th and 6th on the round robin', () => {
      let next = playRoundRobin();
      const winsAfterRoundRobin = next.teams.map((team) => team.wins);
      const diffAfterRoundRobin = next.teams.map((team) => team.pointDiff);
      const semis = next.matches.filter((match) => match.stage === 'semi').sort((a, b) => a.id - b.id);

      next = updateMatchScore(next, semis[0].id, 21, 15);
      next = updateMatchScore(next, semis[1].id, 15, 21);
      expect(playingNowTitle(next.matches)).toBe('Finals');

      const final = next.matches.find((match) => match.stage === 'final')!;
      const third = next.matches.find((match) => match.stage === 'third')!;
      expect([final.teamAId, final.teamBId]).toEqual([1, 3]);
      expect([third.teamAId, third.teamBId]).toEqual([4, 2]);

      next = updateMatchScore(next, final.id, 21, 15);
      expect(getRankedTeams(next).map((team) => [team.id, team.rank])).toEqual([
        [1, 1],
        [3, 2],
        [2, undefined],
        [4, undefined],
        [5, 5],
        [6, 6],
      ]);
      next = updateMatchScore(next, third.id, 15, 21);

      expect(isTournamentComplete(next)).toBe(true);
      expect(playoffPlaces(next)?.get(1)).toBe(1);
      const ranked = getRankedTeams(next);
      expect(ranked.map((team) => [team.id, team.rank])).toEqual([
        [1, 1],
        [3, 2],
        [2, 3],
        [4, 4],
        [5, 5],
        [6, 6],
      ]);
      expect(ranked.find((team) => team.id === 1)?.wins).toBe(winsAfterRoundRobin[0] + 2);
      expect(ranked.find((team) => team.id === 3)?.wins).toBe(winsAfterRoundRobin[2] + 1);
      expect(ranked.find((team) => team.id === 2)?.wins).toBe(winsAfterRoundRobin[1] + 1);
      expect(ranked[1].wins).toBeLessThan(ranked[2].wins);
      expect(ranked.find((team) => team.id === 5)?.wins).toBe(winsAfterRoundRobin[4]);
      expect(ranked.find((team) => team.id === 1)?.pointDiff).toBe(diffAfterRoundRobin[0] + 12);
      expect(getRankedPlayers(next).find((player) => player.teamId === 1)?.wins).toBe(winsAfterRoundRobin[0] + 2);
      expect(getRankedPlayers(next).find((player) => player.teamId === 5)?.rank).toBe(5);
    });

    it('drops the knockout when a round-robin game is sent back, and drops the final when a semi is', () => {
      let next = playRoundRobin();
      const lastRoundRobin = [...next.matches].reverse().find((match) => !match.stage)!;
      const pulled = requeueMatch(next, lastRoundRobin.id);
      expect(pulled.matches.some((match) => match.stage)).toBe(false);

      next = playRoundRobin();
      const semis = next.matches.filter((match) => match.stage === 'semi');
      next = updateMatchScore(next, semis[0].id, 21, 15);
      next = updateMatchScore(next, semis[1].id, 21, 15);
      expect(next.matches.some((match) => match.stage === 'final')).toBe(true);
      const replayed = requeueMatch(next, semis[0].id);
      expect(replayed.matches.some((match) => match.stage === 'final' || match.stage === 'third')).toBe(false);
      expect(replayed.matches.some((match) => match.stage === 'semi' && !match.completed)).toBe(true);
    });

    it('breaks a 4th-place tie on head-to-head', () => {
      const tournament = createTournament(sampleTeams);
      const wins = [5, 4, 3, 2, 2, 1];
      tournament.teams.forEach((team, index) => {
        team.wins = wins[index];
        team.losses = 5 - wins[index];
        team.pointDiff = 0;
        team.pointsFor = 100;
      });
      const meeting = tournament.matches.find(
        (match) =>
          (match.teamAId === 4 && match.teamBId === 5) || (match.teamAId === 5 && match.teamBId === 4)
      )!;
      meeting.completed = true;
      meeting.winnerTeam = meeting.teamAId === 5 ? 'A' : 'B';
      meeting.scoreA = meeting.winnerTeam === 'A' ? 21 : 15;
      meeting.scoreB = meeting.winnerTeam === 'A' ? 15 : 21;

      expect(seedTeams(tournament).map((team) => team.id).slice(0, 4)).toEqual([1, 2, 3, 5]);
    });

    it('does not add a knockout for 5 or 7 teams', () => {
      const five = createTournament(sampleTeams.slice(0, 5));
      for (const match of five.matches) {
        match.completed = true;
        match.scoreA = 21;
        match.scoreB = 15;
        match.winnerTeam = 'A';
      }
      expect(syncPlayoffBracket(five)).toBe(false);
      expect(five.matches.every((match) => !match.stage)).toBe(true);

      const seven = createTournament([...sampleTeams, { player1: 'Gina', player2: 'Grace' }]);
      for (const match of seven.matches) {
        match.completed = true;
        match.scoreA = 21;
        match.scoreB = 15;
        match.winnerTeam = 'A';
      }
      expect(syncPlayoffBracket(seven)).toBe(false);
      expect(seven.matches.every((match) => !match.stage)).toBe(true);
      expect(playingNowTitle(seven.matches)).toBe('Playing Now');
    });
  });

  describe('4-team playoffs', () => {
    function playRoundRobin() {
      let next = createTournament(sampleTeams.slice(0, 4));
      const roundRobin = next.matches.filter((match) => !match.stage);
      for (const match of roundRobin) {
        const lowIsA = match.teamAId < match.teamBId;
        next = updateMatchScore(next, match.id, lowIsA ? 21 : 15, lowIsA ? 15 : 21);
      }
      return next;
    }

    it('opens semis one court at a time, then a final and a 3rd-place match', () => {
      const next = playRoundRobin();
      const semis = next.matches.filter((match) => match.stage === 'semi').sort((a, b) => a.id - b.id);

      expect(next.matches.filter((match) => !match.stage)).toHaveLength(6);
      expect(semis.map((match) => [match.teamAId, match.teamBId])).toEqual([
        [1, 4],
        [2, 3],
      ]);
      expect(playoffMatchLabel(semis[0], next.matches)).toBe('1st vs 4th');
      expect(playoffMatchLabel(semis[1], next.matches)).toBe('2nd vs 3rd');
      expect(playingNowTitle(next.matches)).toBe('Semifinals');
      expect(getDesktopSpotlightMatches(next.matches, 1).spotlight.map((match) => match.id)).toEqual([semis[0].id]);
      expect(getRankedTeams(next).map((team) => [team.id, team.rank])).toEqual([
        [1, undefined],
        [2, undefined],
        [3, undefined],
        [4, undefined],
      ]);

      let played = updateMatchScore(next, semis[0].id, 21, 15);
      expect(played.matches.some((match) => match.stage === 'final')).toBe(false);
      expect(getDesktopSpotlightMatches(played.matches, 1).spotlight.map((match) => match.id)).toEqual([semis[1].id]);

      played = updateMatchScore(played, semis[1].id, 15, 21);
      expect(playingNowTitle(played.matches)).toBe('Finals');
      expect(played.matches.some((match) => match.stage === 'final')).toBe(false);
      const third = played.matches.find((match) => match.stage === 'third')!;
      expect([third.teamAId, third.teamBId]).toEqual([4, 2]);
      expect(getDesktopSpotlightMatches(played.matches, 1).spotlight.map((match) => match.id)).toEqual([third.id]);

      played = updateMatchScore(played, third.id, 15, 21);
      const final = played.matches.find((match) => match.stage === 'final')!;
      expect([final.teamAId, final.teamBId]).toEqual([1, 3]);
      expect(getDesktopSpotlightMatches(played.matches, 1).spotlight.map((match) => match.id)).toEqual([final.id]);
      expect(getRankedTeams(played).map((team) => [team.id, team.rank])).toEqual([
        [1, undefined],
        [3, undefined],
        [2, 3],
        [4, 4],
      ]);
      played = updateMatchScore(played, final.id, 21, 15);
      expect(isTournamentComplete(played)).toBe(true);
      expect(getRankedTeams(played).map((team) => [team.id, team.rank])).toEqual([
        [1, 1],
        [3, 2],
        [2, 3],
        [4, 4],
      ]);
    });
  });

  describe('5-team head-to-head', () => {
    it('breaks a tied head-to-head on the two meetings, and ignores a split', () => {
      const tournament = createTournament(sampleTeams.slice(0, 5));
      const wins = [6, 5, 4, 2, 2];
      tournament.teams.forEach((team, index) => {
        team.wins = wins[index];
        team.losses = 8 - wins[index];
        team.pointDiff = 0;
        team.pointsFor = 100;
      });
      const meetings = tournament.matches.filter(
        (match) =>
          (match.teamAId === 4 && match.teamBId === 5) || (match.teamAId === 5 && match.teamBId === 4)
      );
      expect(meetings).toHaveLength(2);
      for (const meeting of meetings) {
        meeting.completed = true;
        meeting.winnerTeam = meeting.teamAId === 5 ? 'A' : 'B';
        meeting.scoreA = meeting.winnerTeam === 'A' ? 21 : 15;
        meeting.scoreB = meeting.winnerTeam === 'A' ? 15 : 21;
      }
      expect(seedTeams(tournament).map((team) => team.id)).toEqual([1, 2, 3, 5, 4]);

      meetings[0].winnerTeam = meetings[0].teamAId === 4 ? 'A' : 'B';
      meetings[0].scoreA = meetings[0].winnerTeam === 'A' ? 21 : 15;
      meetings[0].scoreB = meetings[0].winnerTeam === 'A' ? 15 : 21;
      expect(seedTeams(tournament).map((team) => team.id)).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('8-team 2-group playoffs', () => {
    const eightTeams = [
      ...sampleTeams,
      { player1: 'Gina', player2: 'Grace' },
      { player1: 'Hank', player2: 'Holly' },
    ];

    function playGroupStage(courtNumbers?: number[]) {
      let next = createTournament(eightTeams, undefined, courtNumbers ? { courtNumbers } : undefined);
      const groupMatches = next.matches.filter((match) => !match.stage);
      for (const match of groupMatches) {
        const lowIsA = match.teamAId < match.teamBId;
        next = updateMatchScore(next, match.id, lowIsA ? 21 : 15, lowIsA ? 15 : 21);
      }
      return next;
    }

    it('tracks temporary group rankings during group play and locks advancement when complete', () => {
      let tournament = createTournament(eightTeams);
      expect(getGroupStandings(tournament, 1).every((row) => row.rank == null)).toBe(true);
      expect(getGroupStandings(tournament, 2).every((row) => row.rank == null)).toBe(true);

      // Score one Group 1 match: 1 beats 4
      const firstG1 = tournament.matches.find((m) => m.teamAId === 1 && m.teamBId === 4)!;
      tournament = updateMatchScore(tournament, firstG1.id, 21, 12);
      const partialG1 = getGroupStandings(tournament, 1);
      expect(partialG1[0].team.id).toBe(1);
      expect(partialG1[0].rank).toBe(1);
      expect(partialG1[0].advancement).toBe('main');
      expect(partialG1[3].team.id).toBe(4);
      expect(partialG1[3].rank).toBe(4);
      expect(partialG1[3].advancement).toBe('consolation');
      // Group 2 still untouched
      expect(getGroupStandings(tournament, 2).every((row) => row.rank == null)).toBe(true);

      const done = playGroupStage();
      expect(getGroupStandings(done, 1).map((r) => [r.team.id, r.rank, r.advancement])).toEqual([
        [1, 1, 'main'],
        [2, 2, 'main'],
        [3, 3, 'consolation'],
        [4, 4, 'consolation'],
      ]);
      expect(getGroupStandings(done, 2).map((r) => [r.team.id, r.rank, r.advancement])).toEqual([
        [5, 1, 'main'],
        [6, 2, 'main'],
        [7, 3, 'consolation'],
        [8, 4, 'consolation'],
      ]);
    });

    it('keeps Group 1 on the 1st court and Group 2 on the 2nd court even when one group finishes early', () => {
      let tournament = createTournament(eightTeams, undefined, { courtNumbers: [11, 12] });

      // Finish ALL 6 Group 1 matches before scoring any Group 2 match
      const group1Ids = tournament.matches
        .filter((m) => !m.stage && getTeamGroup(m.teamAId) === 1)
        .map((m) => m.id);
      for (const id of group1Ids) {
        const live = tournament.matches.find((m) => m.id === id)!;
        expect(live.court).toBe(11);
        tournament = updateMatchScore(tournament, id, 21, 15);
      }

      // Now only Group 2 matches remain — Court 11 stays open and Group 2 stays exclusively on Court 12
      const { spotlight, deferred } = getDesktopSpotlightMatches(tournament.matches, 2);
      expect(spotlight).toHaveLength(1);
      expect(getTeamGroup(spotlight[0].teamAId)).toBe(2);
      expect(spotlight[0].court).toBe(12);
      expect(deferred).toHaveLength(5);
      expect(deferred.every((m) => getTeamGroup(m.teamAId) === 2 && m.court === UNASSIGNED_COURT)).toBe(true);
      expect(restingCourts(tournament.matches, [11, 12])).toEqual([]);

      // Finish remaining Group 2 matches — every single one plays on Court 12
      const group2Ids = tournament.matches
        .filter((m) => !m.stage && getTeamGroup(m.teamAId) === 2)
        .map((m) => m.id);
      for (const id of group2Ids) {
        const live = tournament.matches.find((m) => m.id === id)!;
        expect(live.court).toBe(12);
        tournament = updateMatchScore(tournament, id, 21, 15);
      }

      expect(
        tournament.matches
          .filter((m) => !m.stage && getTeamGroup(m.teamAId) === 1)
          .every((m) => m.court === 11)
      ).toBe(true);
      expect(
        tournament.matches
          .filter((m) => !m.stage && getTeamGroup(m.teamAId) === 2)
          .every((m) => m.court === 12)
      ).toBe(true);
    });

    it('keeps Main Bracket on the 1st court and Consolation Bracket on the 2nd court and locks places 1–8', () => {
      let next = playGroupStage([11, 12]);

      const consSemis = next.matches
        .filter((match) => match.stage === 'consolation_semi')
        .sort((a, b) => a.id - b.id);
      const mainSemis = next.matches
        .filter((match) => match.stage === 'semi')
        .sort((a, b) => a.id - b.id);

      expect(consSemis.map((m) => [m.teamAId, m.teamBId])).toEqual([
        [3, 8],
        [7, 4],
      ]);
      expect(mainSemis.map((m) => [m.teamAId, m.teamBId])).toEqual([
        [1, 6],
        [5, 2],
      ]);
      expect(playoffMatchLabel(consSemis[0], next.matches)).toBe('G1 3rd vs G2 4th');
      expect(playoffMatchLabel(consSemis[1], next.matches)).toBe('G2 3rd vs G1 4th');
      expect(playoffMatchLabel(mainSemis[0], next.matches)).toBe('G1 1st vs G2 2nd');
      expect(playoffMatchLabel(mainSemis[1], next.matches)).toBe('G2 1st vs G1 2nd');

      // Main Semi 1 takes Court 11; Consolation Semi 1 takes Court 12; Semi 2s wait in queue
      const afterGroups = getDesktopSpotlightMatches(next.matches, 2);
      expect(afterGroups.spotlight.map((m) => m.id)).toEqual([mainSemis[0].id, consSemis[0].id]);
      expect(next.matches.find((m) => m.id === mainSemis[0].id)?.court).toBe(11);
      expect(next.matches.find((m) => m.id === consSemis[0].id)?.court).toBe(12);
      expect(afterGroups.deferred.map((m) => m.id)).toEqual([mainSemis[1].id, consSemis[1].id]);
      expect(playingNowTitle(next.matches)).toBe('Semifinals');

      // Consolation moves faster: complete BOTH Consolation Semis before Main Semi 1 finishes!
      // Cons Semi 1: Team 8 upsets Team 3; Cons Semi 2: Team 7 beats Team 4
      next = updateMatchScore(next, consSemis[0].id, 15, 21);
      expect(next.matches.find((m) => m.id === consSemis[1].id)?.court).toBe(12);
      expect(next.matches.find((m) => m.id === mainSemis[0].id)?.court).toBe(11);
      next = updateMatchScore(next, consSemis[1].id, 21, 17);

      const fifth = next.matches.find((m) => m.stage === 'fifth')!;
      const seventh = next.matches.find((m) => m.stage === 'seventh')!;
      expect([fifth.teamAId, fifth.teamBId]).toEqual([8, 7]);
      expect([seventh.teamAId, seventh.teamBId]).toEqual([3, 4]);
      expect(playoffMatchLabel(fifth, next.matches)).toBe('5th / 6th');
      expect(playoffMatchLabel(seventh, next.matches)).toBe('7th / 8th');

      // 7th/8th goes straight onto Court 12 while Main Semi 1 is still on Court 11!
      expect(next.matches.find((m) => m.id === seventh.id)?.court).toBe(12);
      expect(next.matches.find((m) => m.id === fifth.id)?.court).toBe(UNASSIGNED_COURT);
      expect(next.matches.find((m) => m.id === mainSemis[0].id)?.court).toBe(11);

      // Complete Consolation Finals on Court 12: Team 4 wins 7th (3 gets 8th); Team 7 wins 5th (8 gets 6th)
      next = updateMatchScore(next, seventh.id, 19, 21);
      expect(next.matches.find((m) => m.id === fifth.id)?.court).toBe(12);
      next = updateMatchScore(next, fifth.id, 16, 21);

      // Consolation is completely done; Court 12 stays empty while Main finishes exclusively on Court 11!
      const onlyMainLeft = getDesktopSpotlightMatches(next.matches, 2);
      expect(onlyMainLeft.spotlight).toHaveLength(1);
      expect(onlyMainLeft.spotlight[0].id).toBe(mainSemis[0].id);
      expect(onlyMainLeft.spotlight[0].court).toBe(11);

      expect(getRankedTeams(next).map((t) => [t.id, t.rank])).toEqual([
        [1, undefined],
        [5, undefined],
        [2, undefined],
        [6, undefined],
        [7, 5],
        [8, 6],
        [4, 7],
        [3, 8],
      ]);

      // Complete Main Semis on Court 11: Team 1 beats Team 6; Team 2 upsets Team 5
      next = updateMatchScore(next, mainSemis[0].id, 21, 18);
      expect(next.matches.find((m) => m.id === mainSemis[1].id)?.court).toBe(11);
      next = updateMatchScore(next, mainSemis[1].id, 18, 21);

      const final = next.matches.find((m) => m.stage === 'final')!;
      const third = next.matches.find((m) => m.stage === 'third')!;
      expect([final.teamAId, final.teamBId]).toEqual([1, 2]);
      expect([third.teamAId, third.teamBId]).toEqual([6, 5]);

      // 3rd/4th plays on Court 11 first, then Championship Final on Court 11!
      expect(next.matches.find((m) => m.id === third.id)?.court).toBe(11);
      expect(next.matches.find((m) => m.id === final.id)?.court).toBe(UNASSIGNED_COURT);
      expect(playingNowTitle(next.matches)).toBe('Finals');

      // Complete Main Finals on Court 11: Team 6 wins 3rd (5 gets 4th); Team 2 wins Championship (1 gets 2nd)
      next = updateMatchScore(next, third.id, 21, 19);
      expect(next.matches.find((m) => m.id === final.id)?.court).toBe(11);
      next = updateMatchScore(next, final.id, 19, 21);

      expect(isTournamentComplete(next)).toBe(true);
      expect(next.matches).toHaveLength(20);
      expect(
        next.matches
          .filter((m) => m.stage === 'semi' || m.stage === 'third' || m.stage === 'final')
          .every((m) => m.court === 11)
      ).toBe(true);
      expect(
        next.matches
          .filter((m) => m.stage === 'consolation_semi' || m.stage === 'seventh' || m.stage === 'fifth')
          .every((m) => m.court === 12)
      ).toBe(true);
      expect(getRankedTeams(next).map((t) => [t.id, t.rank])).toEqual([
        [2, 1],
        [1, 2],
        [6, 3],
        [5, 4],
        [7, 5],
        [8, 6],
        [4, 7],
        [3, 8],
      ]);
      expect(playoffPlaces(next)?.get(2)).toBe(1);
      expect(playoffPlaces(next)?.get(3)).toBe(8);

      // Group standings remain pure group-stage records (3 games each)
      expect(getGroupStandings(next, 1).every((row) => row.played === 3)).toBe(true);
      expect(getGroupStandings(next, 2).every((row) => row.played === 3)).toBe(true);
    });

    it('breaks ties within a group on head-to-head and handles requeuing across brackets', () => {
      let next = playGroupStage();

      // Requeue a group match -> drops all playoff matches
      const lastGroupMatch = [...next.matches].reverse().find((m) => !m.stage)!;
      const afterGroupRequeue = requeueMatch(next, lastGroupMatch.id);
      expect(afterGroupRequeue.matches.some((m) => m.stage)).toBe(false);

      // Play through consolation semis & main semis, then requeue only a consolation semi
      const consSemis = next.matches.filter((m) => m.stage === 'consolation_semi').sort((a, b) => a.id - b.id);
      const mainSemis = next.matches.filter((m) => m.stage === 'semi').sort((a, b) => a.id - b.id);
      next = updateMatchScore(next, consSemis[0].id, 21, 15);
      next = updateMatchScore(next, consSemis[1].id, 21, 15);
      next = updateMatchScore(next, mainSemis[0].id, 21, 15);
      next = updateMatchScore(next, mainSemis[1].id, 21, 15);
      expect(next.matches.some((m) => m.stage === 'fifth')).toBe(true);
      expect(next.matches.some((m) => m.stage === 'final')).toBe(true);

      const afterConsSemiRequeue = requeueMatch(next, consSemis[0].id);
      expect(afterConsSemiRequeue.matches.some((m) => m.stage === 'fifth' || m.stage === 'seventh')).toBe(false);
      expect(afterConsSemiRequeue.matches.some((m) => m.stage === 'final')).toBe(true);
      expect(afterConsSemiRequeue.matches.some((m) => m.stage === 'third')).toBe(true);

      const afterMainSemiRequeue = requeueMatch(next, mainSemis[0].id);
      expect(afterMainSemiRequeue.matches.some((m) => m.stage === 'final' || m.stage === 'third')).toBe(false);
      expect(afterMainSemiRequeue.matches.some((m) => m.stage === 'fifth')).toBe(true);
      expect(afterMainSemiRequeue.matches.some((m) => m.stage === 'seventh')).toBe(true);
    });

    it('numbers a queued match if scored directly from Bracket View before reaching a court, and numbers every new spotlight and playoff match', () => {
      let tournament = startTournament(createTournament(eightTeams), '2026-12-12T23:00:00.000Z');
      expect(tournament.startedAt).toBe('2026-12-12T23:00:00.000Z');
      // Both open spotlight courts have matchNumber 1 & 2 and startedAt stamped
      const initialPlaying = getDesktopSpotlightMatches(tournament.matches, 2).spotlight;
      expect(initialPlaying.map((m) => m.matchNumber)).toEqual([1, 2]);
      expect(initialPlaying.every((m) => m.startedAt === '2026-12-12T23:00:00.000Z')).toBe(true);

      // Score a queued match out of order (as if clicked in Bracket View matrix)
      const queued = tournament.matches.find((m) => m.court === 0 && !m.completed)!;
      expect(queued.matchNumber).toBeUndefined();
      tournament = updateMatchScore(tournament, queued.id, 21, 14);
      const updatedQueued = tournament.matches.find((m) => m.id === queued.id)!;
      expect(updatedQueued.completed).toBe(true);
      expect(updatedQueued.matchNumber).toBe(3);

      // Score all remaining matches (including playoffs) and verify every Playing Now match has a matchNumber
      let guard = 0;
      while (!isTournamentComplete(tournament) && guard++ < 40) {
        const { spotlight } = getDesktopSpotlightMatches(tournament.matches, 2);
        expect(spotlight.length).toBeGreaterThan(0);
        for (const onCourt of spotlight) {
          expect(onCourt.matchNumber).toBeGreaterThan(0);
          expect(onCourt.court).toBeGreaterThan(0);
          expect(onCourt.startedAt).toBeTruthy();
        }
        tournament = updateMatchScore(tournament, spotlight[0].id, 21, 16);
      }
      expect(isTournamentComplete(tournament)).toBe(true);
      const allNumbers = tournament.matches.map((m) => m.matchNumber ?? 0).sort((a, b) => a - b);
      expect(allNumbers).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    });

    it('preserves legacy 28-match 8-team round-robin tournaments without adding playoffs', () => {
      const legacy = createTournament(eightTeams);
      const allPairs: Match[] = [];
      let id = 1;
      for (let a = 1; a <= 8; a++) {
        for (let b = a + 1; b <= 8; b++) {
          allPairs.push({
            id: id++,
            round: Math.ceil(id / 2),
            court: 1,
            teamAId: a,
            teamBId: b,
            teamA: { player1: a * 2 - 1, player2: a * 2 },
            teamB: { player1: b * 2 - 1, player2: b * 2 },
            scoreA: 21,
            scoreB: 15,
            completed: true,
            winnerTeam: 'A',
          });
        }
      }
      legacy.matches = allPairs;
      expect(isGroupStageTournament(legacy)).toBe(false);
      expect(syncPlayoffBracket(legacy)).toBe(false);
      expect(legacy.matches).toHaveLength(28);
    });
  });

  describe('getPoolStandings across single-pool formats', () => {
    it('tracks 6-team round-robin advancement (top 4 main, bottom 2 eliminated) independent of playoff matches', () => {
      let six = createTournament(sampleTeams);
      expect(getPoolStandings(six).every((row) => row.rank == null && row.advancement == null)).toBe(true);

      for (const m of six.matches.filter((match) => !match.stage)) {
        const lowIsA = m.teamAId < m.teamBId;
        six = updateMatchScore(six, m.id, lowIsA ? 21 : 15, lowIsA ? 15 : 21);
      }
      // Play semis too — pool standings should still reflect 5 round-robin games per team
      const semis = six.matches.filter((m) => m.stage === 'semi');
      six = updateMatchScore(six, semis[0].id, 21, 18);
      six = updateMatchScore(six, semis[1].id, 18, 21);

      const standings = getPoolStandings(six);
      expect(standings.map((r) => [r.team.id, r.played, r.rank, r.advancement])).toEqual([
        [1, 5, 1, 'main'],
        [2, 5, 2, 'main'],
        [3, 5, 3, 'main'],
        [4, 5, 4, 'main'],
        [5, 5, 5, 'eliminated'],
        [6, 5, 6, 'eliminated'],
      ]);
    });

    it('tracks 5-, 7-, and 9-team pure round-robin ranks matching getRankedTeams', () => {
      for (const count of [5, 7, 9] as const) {
        const extras = [
          { player1: 'Gina', player2: 'Grace' },
          { player1: 'Hank', player2: 'Holly' },
          { player1: 'Ivy', player2: 'Iris' },
        ];
        const regs =
          count <= 6
            ? sampleTeams.slice(0, count)
            : [...sampleTeams, ...extras.slice(0, count - 6)];
        let tournament = createTournament(regs);
        tournament = updateMatchScore(tournament, tournament.matches[0].id, 21, 14);
        const pool = getPoolStandings(tournament);
        const ranked = getRankedTeams(tournament);
        const rankMap = new Map(ranked.map((team) => [team.id, team.rank]));
        for (const row of pool) {
          expect(row.rank).toBe(rankMap.get(row.team.id));
          expect(row.advancement).toBeUndefined();
        }
      }
    });
  });
});
