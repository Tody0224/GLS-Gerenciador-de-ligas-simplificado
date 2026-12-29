/**
 * Cálculo puro de conquistas, estrelas e títulos da Torre PvE.
 * Guardado apenas no navegador (localStorage separado) para manter compatibilidade total.
 */

export type TowerAchievementId =
  | 'first_win'
  | 'floor_5'
  | 'floor_10'
  | 'tower_clear'
  | 'coin_hoarder'
  | 'augment_collector';

export interface TowerAchievement {
  id: TowerAchievementId;
  title: string;
  hint: string;
  unlocked: boolean;
}

export interface TowerGamificationInput {
  bestFloor: number;
  totalFloors: number;
  currentFloorsCleared: number;
  coins: number;
  activeAugmentsCount: number;
}

export interface TowerGamificationSummary {
  rankTitle: string;
  stars: number;
  maxStars: number;
  unlockedCount: number;
  totalCount: number;
  achievements: TowerAchievement[];
}

export function getTowerRankTitle(bestFloor: number, totalFloors: number): string {
  const total = Math.max(1, Math.floor(totalFloors));
  const best = Math.max(0, Math.floor(bestFloor));
  if (best >= total) return 'Campeão da Torre';
  if (best >= 10) return 'Veterano da Torre';
  if (best >= 5) return 'Desafiante';
  if (best >= 1) return 'Explorador';
  return 'Novato';
}

export function getTowerStars(floorsCleared: number, totalFloors: number): number {
  const total = Math.max(1, Math.floor(totalFloors));
  const cleared = Math.max(0, Math.floor(floorsCleared));
  if (cleared >= total) return 3;
  if (cleared >= Math.ceil((total * 2) / 3)) return 2;
  if (cleared >= Math.ceil(total / 3)) return 1;
  return 0;
}

export function computeTowerGamification(input: TowerGamificationInput): TowerGamificationSummary {
  const total = Math.max(1, Math.floor(input.totalFloors));
  const best = Math.max(Math.floor(input.bestFloor), Math.floor(input.currentFloorsCleared));

  const achievements: TowerAchievement[] = [
    {
      id: 'first_win',
      title: 'Primeiro Passo',
      hint: 'Vença o Andar 1 da Torre',
      unlocked: best >= 1,
    },
    {
      id: 'floor_5',
      title: 'Marco 5',
      hint: 'Vença o chefe do Andar 5',
      unlocked: best >= 5,
    },
    {
      id: 'floor_10',
      title: 'Marco 10',
      hint: 'Vença o chefe do Andar 10',
      unlocked: best >= 10,
    },
    {
      id: 'tower_clear',
      title: 'Topo da Torre',
      hint: `Conclua todos os ${total} andares`,
      unlocked: best >= total,
    },
    {
      id: 'coin_hoarder',
      title: 'Tesoureiro',
      hint: 'Acumule 200+ moedas em uma subida',
      unlocked: input.coins >= 200,
    },
    {
      id: 'augment_collector',
      title: 'Estrategista',
      hint: 'Ative 2+ Augments na mesma subida',
      unlocked: input.activeAugmentsCount >= 2,
    },
  ];

  return {
    rankTitle: getTowerRankTitle(best, total),
    stars: getTowerStars(input.currentFloorsCleared, total),
    maxStars: 3,
    unlockedCount: achievements.filter((a) => a.unlocked).length,
    totalCount: achievements.length,
    achievements,
  };
}
