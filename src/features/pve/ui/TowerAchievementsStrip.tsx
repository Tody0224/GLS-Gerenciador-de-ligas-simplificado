import React from 'react';
import { Award, Coins, Crown, Flag, Sparkles, Star, Trophy } from 'lucide-react';
import {
  computeTowerGamification,
  TowerAchievementId,
} from '../../../domain/calculators/towerAchievements';

const ACHIEVEMENT_ICONS: Record<TowerAchievementId, React.ComponentType<{ className?: string }>> = {
  first_win: Star,
  floor_5: Flag,
  floor_10: Trophy,
  tower_clear: Crown,
  coin_hoarder: Coins,
  augment_collector: Sparkles,
};

interface TowerAchievementsStripProps {
  bestFloor: number;
  totalFloors: number;
  currentFloorsCleared?: number;
  coins?: number;
  activeAugmentsCount?: number;
}

/** Barra enxuta de título + medalhas da Torre (ícones com tooltip, sem blocos de texto). */
export const TowerAchievementsStrip: React.FC<TowerAchievementsStripProps> = ({
  bestFloor,
  totalFloors,
  currentFloorsCleared = 0,
  coins = 0,
  activeAugmentsCount = 0,
}) => {
  const summary = computeTowerGamification({
    bestFloor,
    totalFloors,
    currentFloorsCleared,
    coins,
    activeAugmentsCount,
  });

  return (
    <div
      data-testid="tower-achievements-strip"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#222B36] bg-[#0A0E14] px-3 py-2"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/10 px-2.5 py-0.5 text-xs font-bold text-amber-200">
          <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{summary.rankTitle}</span>
        </span>
        <span className="text-[11px] font-mono text-[#8793A1] tabular-nums">
          {summary.unlockedCount}/{summary.totalCount} medalhas
        </span>
      </div>

      <div className="flex items-center gap-1.5" aria-label="Medalhas da Torre">
        {summary.achievements.map((ach) => {
          const Icon = ACHIEVEMENT_ICONS[ach.id];
          return (
            <span
              key={ach.id}
              title={`${ach.title} — ${ach.hint}${ach.unlocked ? ' (Desbloqueada)' : ' (Bloqueada)'}`}
              aria-label={`${ach.title}: ${ach.unlocked ? 'Desbloqueada' : 'Bloqueada'}`}
              className={`inline-flex items-center justify-center w-7 h-7 rounded-full border transition-colors ${
                ach.unlocked
                  ? 'border-emerald-400/65 bg-emerald-500/15 text-emerald-300'
                  : 'border-[#252E3A] bg-[#0D1117] text-[#4E5A69] opacity-60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          );
        })}
      </div>
    </div>
  );
};
