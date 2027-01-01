import React from 'react';
import { Coins, Flag, Layers, Mountain, Zap } from 'lucide-react';
import { getTowerProgressSummary } from '../../../domain/calculators/towerProgress';

interface ChipProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  tone?: 'cyan' | 'amber' | 'emerald' | 'violet';
  testId?: string;
}

const TONES: Record<NonNullable<ChipProps['tone']>, string> = {
  cyan: 'border-[#38C8E8]/45 bg-[#38C8E8]/10 text-[#38C8E8]',
  amber: 'border-amber-400/45 bg-amber-400/10 text-amber-300',
  emerald: 'border-emerald-400/45 bg-emerald-400/10 text-emerald-300',
  violet: 'border-violet-400/45 bg-violet-400/10 text-violet-300',
};

/** Chip compacto: ícone + valor; o rótulo completo fica no tooltip e no leitor de tela. */
export const HudChip: React.FC<ChipProps> = ({ icon, label, value, tone = 'cyan', testId }) => (
  <span
    title={label}
    aria-label={`${label}: ${typeof value === 'string' || typeof value === 'number' ? value : ''}`}
    data-testid={testId}
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${TONES[tone]}`}
  >
    <span aria-hidden="true" className="shrink-0">
      {icon}
    </span>
    <span>{value}</span>
  </span>
);

function formatCompactBattleLabel(formatLabel: string): string {
  const lower = formatLabel.toLowerCase();
  if (lower.includes('doubles')) return 'Doubles VGC';
  if (lower.includes('singles')) return 'Singles';
  return formatLabel;
}

interface TowerStatusChipsProps {
  currentFloor: number;
  floorsCleared: number;
  totalFloors: number;
  formatLabel: string;
  coins?: number;
  isAugments?: boolean;
}

/** Substitui a linha de texto "ANDAR 03/15 · Faltam 12 · 4v4 · MODO AUGMENTS · 20 moedas". */
export const TowerStatusChips: React.FC<TowerStatusChipsProps> = ({
  currentFloor,
  floorsCleared,
  totalFloors,
  formatLabel,
  coins,
  isAugments,
}) => {
  const progress = getTowerProgressSummary(currentFloor, floorsCleared, totalFloors);
  const compactFormat = formatCompactBattleLabel(formatLabel);
  return (
    <>
      <HudChip
        testId="tower-chip-floor"
        icon={<Mountain className="w-3.5 h-3.5" />}
        label="Andar atual"
        value={`${String(progress.floor).padStart(2, '0')}/${progress.totalFloors}`}
      />
      <HudChip
        testId="tower-chip-milestone"
        icon={<Flag className="w-3.5 h-3.5" />}
        label={`Próximo marco: andar ${progress.nextMilestone}`}
        value={progress.floorsToMilestone === 0 ? 'Marco!' : `+${progress.floorsToMilestone}`}
        tone="emerald"
      />
      <HudChip
        icon={<Layers className="w-3.5 h-3.5" />}
        label={`Formato de batalha: ${formatLabel}`}
        value={compactFormat}
        tone="violet"
      />
      {isAugments && (
        <HudChip icon={<Zap className="w-3.5 h-3.5" />} label="Modo Augments" value="Augments" tone="amber" />
      )}
      {typeof coins === 'number' && (
        <HudChip
          testId="tower-chip-coins"
          icon={<Coins className="w-3.5 h-3.5" />}
          label="Moedas"
          value={coins}
          tone="amber"
        />
      )}
    </>
  );
};

interface MilestoneTrackProps {
  currentFloor: number;
  floorsCleared: number;
  totalFloors: number;
}

/** Trilha com marcos (5/10/15): bandeiras acendem ao serem alcançadas. */
export const TowerMilestoneTrack: React.FC<MilestoneTrackProps> = ({
  currentFloor,
  floorsCleared,
  totalFloors,
}) => {
  const progress = getTowerProgressSummary(currentFloor, floorsCleared, totalFloors);
  return (
    <div
      className="relative h-3 w-full rounded-full bg-[#0B0E14] border border-[#222B36]"
      role="progressbar"
      aria-label="Progresso na Torre"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress.percent}
      data-testid="tower-milestone-track"
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#38C8E8] to-emerald-400 transition-all duration-500 motion-reduce:transition-none"
        style={{ width: `${Math.max(4, progress.percent)}%` }}
      />
      {progress.milestones.map((milestone) => {
        const reached = progress.milestonesReached.includes(milestone);
        return (
          <span
            key={milestone}
            title={`Marco: andar ${milestone}`}
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full border flex items-center justify-center ${
              reached
                ? 'border-emerald-300 bg-emerald-500 text-[#06110C]'
                : 'border-[#34404F] bg-[#10151D] text-[#6E7C8C]'
            }`}
            style={{ left: `${(milestone / progress.totalFloors) * 100}%` }}
          >
            <Flag className="w-2.5 h-2.5" aria-hidden="true" />
          </span>
        );
      })}
    </div>
  );
};
