import { describe, expect, it } from 'vitest';
import {
  computeTowerGamification,
  getTowerRankTitle,
  getTowerStars,
} from './towerAchievements';

describe('towerAchievements', () => {
  it('calcula o título pelo melhor andar alcançado', () => {
    expect(getTowerRankTitle(0, 15)).toBe('Novato');
    expect(getTowerRankTitle(3, 15)).toBe('Explorador');
    expect(getTowerRankTitle(5, 15)).toBe('Desafiante');
    expect(getTowerRankTitle(11, 15)).toBe('Veterano da Torre');
    expect(getTowerRankTitle(15, 15)).toBe('Campeão da Torre');
  });

  it('calcula estrelas de 0 a 3 conforme andares concluídos', () => {
    expect(getTowerStars(0, 15)).toBe(0);
    expect(getTowerStars(5, 15)).toBe(1);
    expect(getTowerStars(10, 15)).toBe(2);
    expect(getTowerStars(15, 15)).toBe(3);
  });

  it('desbloqueia conquistas de progresso, moedas e augments', () => {
    const summary = computeTowerGamification({
      bestFloor: 10,
      totalFloors: 15,
      currentFloorsCleared: 10,
      coins: 240,
      activeAugmentsCount: 2,
    });
    expect(summary.rankTitle).toBe('Veterano da Torre');
    expect(summary.stars).toBe(2);
    expect(summary.unlockedCount).toBe(5);
    expect(summary.achievements.find((a) => a.id === 'tower_clear')?.unlocked).toBe(false);
    expect(summary.achievements.find((a) => a.id === 'coin_hoarder')?.unlocked).toBe(true);
    expect(summary.achievements.find((a) => a.id === 'augment_collector')?.unlocked).toBe(true);
  });
});
