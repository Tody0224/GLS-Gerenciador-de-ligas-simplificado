import { describe, expect, it } from 'vitest';
import { getTowerMilestones, getTowerProgressSummary } from './towerProgress';

describe('towerProgress', () => {
  it('gera marcos de 5 em 5 e inclui o último andar', () => {
    expect(getTowerMilestones(15)).toEqual([5, 10, 15]);
    expect(getTowerMilestones(12)).toEqual([5, 10, 12]);
    expect(getTowerMilestones(3)).toEqual([3]);
  });

  it('resume o progresso no meio da subida', () => {
    const summary = getTowerProgressSummary(7, 6, 15);
    expect(summary.nextMilestone).toBe(10);
    expect(summary.floorsToMilestone).toBe(3);
    expect(summary.milestonesReached).toEqual([5]);
    expect(summary.percent).toBe(40);
    expect(summary.isMilestoneFloor).toBe(false);
  });

  it('reconhece andar de marco e normaliza valores fora do intervalo', () => {
    expect(getTowerProgressSummary(10, 9, 15).isMilestoneFloor).toBe(true);
    const clamped = getTowerProgressSummary(99, 99, 15);
    expect(clamped.floor).toBe(15);
    expect(clamped.percent).toBe(100);
    expect(clamped.milestonesReached).toEqual([5, 10, 15]);
    expect(getTowerProgressSummary(0, -3, 15).floor).toBe(1);
  });
});
