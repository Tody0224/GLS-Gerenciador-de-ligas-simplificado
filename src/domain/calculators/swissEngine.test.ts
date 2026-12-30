import { describe, expect, it } from 'vitest';
import {
  computeSwissStandings,
  generateSwissRoundPairings,
  recalculateParticipantsSwissStats,
  suggestSwissRounds,
  suggestTopCutSize,
  validateSeriesScore,
} from './swissEngine';
import type { TournamentMatch, TournamentParticipant } from '../models/tournament';

function makeParticipant(
  userId: string,
  overrides: Partial<TournamentParticipant> = {}
): TournamentParticipant {
  return {
    userId,
    username: `Trainer_${userId}`,
    joinedAt: '2026-01-01T00:00:00.000Z',
    teamStatus: 'submitted',
    teamName: `Team ${userId}`,
    teamSnapshot: null,
    teamPreview: [],
    matchPoints: 0,
    wins: 0,
    losses: 0,
    ties: 0,
    gamesWon: 0,
    gamesLost: 0,
    opponentIds: [],
    hadBye: false,
    ...overrides,
  };
}

function makeSwissMatch(
  round: number,
  playerAId: string,
  playerBId: string | null,
  scoreA: number,
  scoreB: number,
  winnerId: string | 'TIE' | null,
  overrides: Partial<TournamentMatch> = {}
): TournamentMatch {
  return {
    id: `m-r${round}-${playerAId}-${playerBId ?? 'bye'}`,
    phase: 'swiss',
    round,
    roundLabel: `Rodada ${round}`,
    matchIndex: 0,
    playerAId,
    playerBId,
    scoreA,
    scoreB,
    winnerId,
    isBye: playerBId === null,
    isCompleted: true,
    nextMatchId: null,
    nextMatchSlot: null,
    ...overrides,
  };
}

describe('swissEngine', () => {
  it('sugere rodadas suíças e tamanho de Top Cut de acordo com o número de inscritos', () => {
    expect(suggestSwissRounds(2)).toBe(1);
    expect(suggestSwissRounds(4)).toBe(2);
    expect(suggestSwissRounds(8)).toBe(3);
    expect(suggestSwissRounds(16)).toBe(4);
    expect(suggestSwissRounds(32)).toBe(5);
    expect(suggestSwissRounds(40)).toBe(6);

    expect(suggestTopCutSize(2)).toBe(2);
    expect(suggestTopCutSize(3)).toBe(2);
    expect(suggestTopCutSize(4)).toBe(4);
    expect(suggestTopCutSize(11)).toBe(4);
    expect(suggestTopCutSize(12)).toBe(8);
    expect(suggestTopCutSize(24)).toBe(8);
    expect(suggestTopCutSize(25)).toBe(16);
  });

  it('valida placares MD1 e MD3 respeitando permissão de empate', () => {
    // MD1
    expect(validateSeriesScore(1, 0, 'MD1', true)).toEqual({ valid: true, winnerSlot: 'A' });
    expect(validateSeriesScore(0, 1, 'MD1', false)).toEqual({ valid: true, winnerSlot: 'B' });
    expect(validateSeriesScore(0, 0, 'MD1', true)).toEqual({ valid: true, winnerSlot: 'TIE' });
    expect(validateSeriesScore(0, 0, 'MD1', false).valid).toBe(false);
    expect(validateSeriesScore(2, 0, 'MD1', true).valid).toBe(false);

    // MD3
    expect(validateSeriesScore(2, 1, 'MD3', false)).toEqual({ valid: true, winnerSlot: 'A' });
    expect(validateSeriesScore(0, 2, 'MD3', true)).toEqual({ valid: true, winnerSlot: 'B' });
    expect(validateSeriesScore(1, 1, 'MD3', true)).toEqual({ valid: true, winnerSlot: 'TIE' });
    expect(validateSeriesScore(1, 1, 'MD3', false).valid).toBe(false);
    expect(validateSeriesScore(2, 2, 'MD3', true).valid).toBe(false);
    expect(validateSeriesScore(1, 0, 'MD3', true).valid).toBe(false);
    expect(validateSeriesScore(-1, 2, 'MD3', true).valid).toBe(false);
    expect(validateSeriesScore(1.5, 0, 'MD3', true).valid).toBe(false);
  });

  it('recalcula estatísticas suíças com vitórias, derrotas, empates e BYE', () => {
    const participants = [
      makeParticipant('p1'),
      makeParticipant('p2'),
      makeParticipant('p3'),
    ];
    const matches: TournamentMatch[] = [
      makeSwissMatch(1, 'p1', 'p2', 2, 1, 'p1'),
      makeSwissMatch(1, 'p3', null, 2, 0, 'p3', { isBye: true }),
      makeSwissMatch(2, 'p1', 'p3', 1, 1, 'TIE'),
      makeSwissMatch(2, 'p2', null, 2, 0, 'p2', { isBye: true }),
    ];

    const updated = recalculateParticipantsSwissStats(participants, matches);
    const byId = Object.fromEntries(updated.map((p) => [p.userId, p]));

    expect(byId.p1).toMatchObject({
      matchPoints: 4,
      wins: 1,
      losses: 0,
      ties: 1,
      gamesWon: 3,
      gamesLost: 2,
      hadBye: false,
      opponentIds: ['p2', 'p3'],
    });
    expect(byId.p3).toMatchObject({
      matchPoints: 4,
      wins: 1,
      losses: 0,
      ties: 1,
      gamesWon: 3,
      gamesLost: 1,
      hadBye: true,
      opponentIds: ['p1'],
    });
    expect(byId.p2).toMatchObject({
      matchPoints: 3,
      wins: 1,
      losses: 1,
      ties: 0,
      gamesWon: 3,
      gamesLost: 2,
      hadBye: true,
      opponentIds: ['p1'],
    });
  });

  it('ordena classificação por pontos, OMW% (com piso de 25%), saldo de games e exclui expulsos', () => {
    const participants = [
      makeParticipant('a'),
      makeParticipant('b'),
      makeParticipant('c'),
      makeParticipant('d'),
      makeParticipant('kicked', { isKicked: true }),
    ];

    // Rodada 1: a venceu c (2-0), b venceu d (2-0)
    // Rodada 2: a empatou com b (1-1), c venceu d (2-0)
    // a e b ficam ambos com 4 pts; oponente 'c' de 'a' tem 50% WR, enquanto oponente 'd' de 'b' tem 0% (piso 25%)
    const matches: TournamentMatch[] = [
      makeSwissMatch(1, 'a', 'c', 2, 0, 'a'),
      makeSwissMatch(1, 'b', 'd', 2, 0, 'b'),
      makeSwissMatch(2, 'a', 'b', 1, 1, 'TIE'),
      makeSwissMatch(2, 'c', 'd', 2, 0, 'c'),
    ];

    const standings = computeSwissStandings(participants, matches);
    expect(standings.map((row) => row.participant.userId)).toEqual(['a', 'b', 'c', 'd']);
    expect(standings.find((row) => row.participant.userId === 'kicked')).toBeUndefined();
    expect(standings[0].matchPoints).toBe(4);
    expect(standings[1].matchPoints).toBe(4);
    expect(standings[0].omwPercentage).toBeGreaterThan(standings[1].omwPercentage);
    // d teve 0% WR (piso 25%) e b enfrentou d (0.25) e a (4/6 = 0.6667) -> média ~0.4583
    expect(standings[1].omwPercentage).toBeCloseTo((0.25 + 4 / 6) / 2, 4);
  });

  it('gera emparceiramento sem repetir BYE e evitando rematches em torneio ímpar de 5 jogadores', () => {
    const participants = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => makeParticipant(id));
    let allMatches: TournamentMatch[] = [];
    const seenPairs = new Set<string>();
    const byeRecipients = new Set<string>();

    for (let round = 1; round <= 3; round += 1) {
      const roundMatches = generateSwissRoundPairings(participants, allMatches, round, 'MD3');
      const byes = roundMatches.filter((m) => m.isBye);
      expect(byes).toHaveLength(1);
      const byePlayer = byes[0].playerAId!;
      expect(byeRecipients.has(byePlayer)).toBe(false);
      byeRecipients.add(byePlayer);
      expect(byes[0].isCompleted).toBe(true);
      expect(byes[0].scoreA).toBe(2);

      const resolvedRound = roundMatches.map((m) => {
        if (m.isBye) return m;
        const pairKey = [m.playerAId!, m.playerBId!].sort().join('::');
        expect(seenPairs.has(pairKey)).toBe(false);
        seenPairs.add(pairKey);
        return {
          ...m,
          scoreA: 2,
          scoreB: 0,
          winnerId: m.playerAId,
          isCompleted: true,
        };
      });

      allMatches = [...allMatches, ...resolvedRound];
    }

    expect(byeRecipients.size).toBe(3);
  });

  it('permite fallback de rematch apenas quando matematicamente inevitável (2 jogadores em 2 rodadas)', () => {
    const participants = [makeParticipant('p1'), makeParticipant('p2')];
    const r1 = generateSwissRoundPairings(participants, [], 1, 'MD1');
    expect(r1).toHaveLength(1);
    const completedR1: TournamentMatch[] = r1.map((m) => ({
      ...m,
      scoreA: 1,
      scoreB: 0,
      winnerId: m.playerAId,
      isCompleted: true,
    }));

    const r2 = generateSwissRoundPairings(participants, completedR1, 2, 'MD1');
    expect(r2).toHaveLength(1);
    expect([r2[0].playerAId, r2[0].playerBId].sort()).toEqual(['p1', 'p2']);
  });
});
