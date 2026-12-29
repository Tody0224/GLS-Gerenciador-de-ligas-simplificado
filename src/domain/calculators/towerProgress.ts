export const TOWER_MILESTONE_STEP = 5;

export interface TowerProgressSummary {
  /** Andar atual normalizado entre 1 e totalFloors. */
  floor: number;
  totalFloors: number;
  /** Porcentagem 0–100 de andares vencidos. */
  percent: number;
  /** Próximo marco (múltiplos de 5 ou o último andar). */
  nextMilestone: number;
  /** Andares restantes até o próximo marco (0 quando já está nele). */
  floorsToMilestone: number;
  /** Marcos já alcançados (andares vencidos), incluindo o final. */
  milestonesReached: number[];
  /** Todos os marcos da torre. */
  milestones: number[];
  /** Andar atual é um marco. */
  isMilestoneFloor: boolean;
}

export function getTowerMilestones(totalFloors: number): number[] {
  const total = Math.max(1, Math.floor(totalFloors));
  const milestones: number[] = [];
  for (let floor = TOWER_MILESTONE_STEP; floor < total; floor += TOWER_MILESTONE_STEP) {
    milestones.push(floor);
  }
  milestones.push(total);
  return milestones;
}

export function getTowerProgressSummary(
  currentFloor: number,
  floorsCleared: number,
  totalFloors: number,
): TowerProgressSummary {
  const total = Math.max(1, Math.floor(totalFloors));
  const floor = Math.min(total, Math.max(1, Math.floor(currentFloor)));
  const cleared = Math.min(total, Math.max(0, Math.floor(floorsCleared)));
  const milestones = getTowerMilestones(total);
  const nextMilestone = milestones.find((m) => m >= floor) ?? total;

  return {
    floor,
    totalFloors: total,
    percent: Math.round((cleared / total) * 100),
    nextMilestone,
    floorsToMilestone: nextMilestone - floor,
    milestonesReached: milestones.filter((m) => m <= cleared),
    milestones,
    isMilestoneFloor: milestones.includes(floor),
  };
}
