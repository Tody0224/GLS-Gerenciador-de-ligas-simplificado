import { describe, expect, it } from 'vitest';
import { generateTopCutBracket, propagateTopCutMatchResult } from './topCutBracket';
import type { SwissStandingRow } from './swissEngine';
import type { TournamentParticipant } from '../models/tournament';

function makeStandings(count: number): SwissStandingRow[] {
  return Array.from({ length: count }, (_, idx) => {
    const rank = idx + 1;
    const participant: TournamentParticipant = {
      userId: `seed-${rank}`,
      username: `Seed ${rank}`,
      joinedAt: '2026-01-01T00:00:00.000Z',
      teamStatus: 'submitted',
      teamName: `Team ${rank}`,
      teamSnapshot: null,
      teamPreview: [],
      matchPoints: (count - idx) * 3,
      wins: count - idx,
      losses: idx,
      ties: 0,
      gamesWon: (count - idx) * 2,
      gamesLost: idx * 2,
      opponentIds: [],
      hadBye: false,
    };
    return {
      rank,
      participant,
      matchPoints: participant.matchPoints,
      wins: participant.wins,
      losses: participant.losses,
      ties: 0,
      gamesWon: participant.gamesWon,
      gamesLost: participant.gamesLost,
      gameDiff: participant.gamesWon - participant.gamesLost,
      matchWinPercentage: 1 - idx / Math.max(1, count),
      omwPercentage: 0.5,
    };
  });
}

describe('topCutBracket', () => {
  it('gera cruzamento oficial para Top 2, Top 4, Top 8 e Top 16', () => {
    const top2 = generateTopCutBracket(makeStandings(2), 2);
    expect(top2).toHaveLength(1);
    expect(top2[0]).toMatchObject({
      round: 1,
      roundLabel: 'Final',
      playerAId: 'seed-1',
      playerBId: 'seed-2',
      nextMatchId: null,
    });

    const top4 = generateTopCutBracket(makeStandings(4), 4);
    expect(top4).toHaveLength(3);
    const semis = top4.filter((m) => m.round === 1);
    expect(semis.map((m) => [m.playerAId, m.playerBId])).toEqual([
      ['seed-1', 'seed-4'],
      ['seed-2', 'seed-3'],
    ]);
    const finalMatch = top4.find((m) => m.round === 2)!;
    expect(finalMatch.roundLabel).toBe('Final');
    expect(semis[0].nextMatchId).toBe(finalMatch.id);
    expect(semis[0].nextMatchSlot).toBe('A');
    expect(semis[1].nextMatchId).toBe(finalMatch.id);
    expect(semis[1].nextMatchSlot).toBe('B');

    const top8 = generateTopCutBracket(makeStandings(8), 8);
    expect(top8).toHaveLength(7);
    const quarters = top8.filter((m) => m.round === 1);
    expect(quarters.map((m) => [m.playerAId, m.playerBId])).toEqual([
      ['seed-1', 'seed-8'],
      ['seed-4', 'seed-5'],
      ['seed-2', 'seed-7'],
      ['seed-3', 'seed-6'],
    ]);

    const top16 = generateTopCutBracket(makeStandings(16), 16);
    expect(top16).toHaveLength(15);
    const round16 = top16.filter((m) => m.round === 1);
    expect(round16.map((m) => [m.playerAId, m.playerBId])).toEqual([
      ['seed-1', 'seed-16'],
      ['seed-8', 'seed-9'],
      ['seed-4', 'seed-13'],
      ['seed-5', 'seed-12'],
      ['seed-2', 'seed-15'],
      ['seed-7', 'seed-10'],
      ['seed-3', 'seed-14'],
      ['seed-6', 'seed-11'],
    ]);
  });

  it('reduz automaticamente o tamanho do Top Cut quando há menos classificados que o tamanho pedido', () => {
    const bracketFrom6 = generateTopCutBracket(makeStandings(6), 8);
    // Deve cair para Top 4 (3 partidas), sem partidas quebradas com playerBId = null
    expect(bracketFrom6).toHaveLength(3);
    const r1 = bracketFrom6.filter((m) => m.round === 1);
    expect(r1.every((m) => m.playerAId !== null && m.playerBId !== null)).toBe(true);

    const bracketFrom3 = generateTopCutBracket(makeStandings(3), 16);
    expect(bracketFrom3).toHaveLength(1);
    expect(bracketFrom3[0].playerAId).toBe('seed-1');
    expect(bracketFrom3[0].playerBId).toBe('seed-2');
  });

  it('propaga vencedores até a final e limpa partidas dependentes em cascata quando há correção', () => {
    const initial = generateTopCutBracket(makeStandings(4), 4);
    const [semi1, semi2] = initial.filter((m) => m.round === 1);
    const finalMatch = initial.find((m) => m.round === 2)!;

    const step1 = propagateTopCutMatchResult(initial, semi1.id, 2, 0, 'seed-1');
    expect(step1.championUserId).toBeNull();
    expect(step1.updatedMatches.find((m) => m.id === finalMatch.id)?.playerAId).toBe('seed-1');

    const step2 = propagateTopCutMatchResult(step1.updatedMatches, semi2.id, 2, 1, 'seed-2');
    expect(step2.championUserId).toBeNull();
    expect(step2.updatedMatches.find((m) => m.id === finalMatch.id)?.playerBId).toBe('seed-2');

    const step3 = propagateTopCutMatchResult(step2.updatedMatches, finalMatch.id, 2, 0, 'seed-1');
    expect(step3.championUserId).toBe('seed-1');
    expect(step3.updatedMatches.find((m) => m.id === finalMatch.id)?.isCompleted).toBe(true);

    // Corrige a Semifinal 1: agora seed-4 venceu
    const corrected = propagateTopCutMatchResult(step3.updatedMatches, semi1.id, 1, 2, 'seed-4');
    expect(corrected.championUserId).toBeNull();
    const resetFinal = corrected.updatedMatches.find((m) => m.id === finalMatch.id)!;
    expect(resetFinal.playerAId).toBe('seed-4');
    expect(resetFinal.playerBId).toBe('seed-2');
    expect(resetFinal.isCompleted).toBe(false);
    expect(resetFinal.winnerId).toBeNull();
    expect(resetFinal.scoreA).toBe(0);
    expect(resetFinal.scoreB).toBe(0);
  });
});
