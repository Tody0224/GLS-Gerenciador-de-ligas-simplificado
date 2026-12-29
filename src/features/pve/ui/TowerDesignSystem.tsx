import React from 'react';
import {
  Crown,
  Flame,
  HelpCircle,
  Package,
  Sparkles,
  Swords,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  MAP_LEGEND_ORDER,
  TOWER_RARITY_TOKENS,
  TOWER_SYMBOLS,
  TowerRarity,
  TowerSymbolId,
} from './towerTokens';

const SYMBOL_ICONS: Record<TowerSymbolId, React.ComponentType<{ className?: string }>> = {
  combat: Swords,
  elite: Flame,
  boss: Crown,
  workshop: Wrench,
  event: HelpCircle,
  items: Package,
  moves: Wand2,
  abilities: Sparkles,
};

export const TowerSymbolIcon: React.FC<{ id: TowerSymbolId; className?: string }> = ({
  id,
  className = 'w-3.5 h-3.5',
}) => {
  const Icon = SYMBOL_ICONS[id];
  return <Icon className={className} aria-hidden="true" />;
};

interface RarityFrameProps {
  rarity: TowerRarity;
  showBadge?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Moldura de carta/recompensa com borda, brilho sutil e selo de raridade. */
export const RarityFrame: React.FC<RarityFrameProps> = ({
  rarity,
  showBadge = false,
  className = '',
  children,
}) => {
  const token = TOWER_RARITY_TOKENS[rarity];
  return (
    <div
      data-rarity={rarity}
      className={`relative rounded-lg border ${token.border} ${token.bg} ${token.glow} ${className}`}
    >
      {showBadge && (
        <span
          className={`absolute top-2 right-2 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${token.badge}`}
        >
          {token.label}
        </span>
      )}
      {children}
    </div>
  );
};

interface TowerSymbolLegendProps {
  items?: TowerSymbolId[];
  className?: string;
}

/** Legenda compacta e clara dos símbolos da Torre (1 ícone + 1 palavra; detalhe no tooltip). */
export const TowerSymbolLegend: React.FC<TowerSymbolLegendProps> = ({
  items = MAP_LEGEND_ORDER,
  className = '',
}) => (
  <div
    data-testid="tower-symbol-legend"
    aria-label="Legenda dos símbolos da Torre"
    className={`flex flex-wrap items-center gap-1.5 ${className}`}
  >
    {items.map((id) => {
      const meta = TOWER_SYMBOLS[id];
      return (
        <span
          key={id}
          title={meta.hint}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.accentClass}`}
        >
          <TowerSymbolIcon id={id} className="w-3 h-3 shrink-0" />
          <span>{meta.shortLabel}</span>
        </span>
      );
    })}
  </div>
);

interface FloorBadgeProps {
  floor: number;
  totalFloors: number;
  isBoss?: boolean;
}

export const FloorBadge: React.FC<FloorBadgeProps> = ({ floor, totalFloors, isBoss = false }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold font-mono tabular-nums ${
      isBoss
        ? 'border-red-400/60 bg-red-500/15 text-red-200'
        : 'border-[#38C8E8]/50 bg-[#38C8E8]/10 text-[#38C8E8]'
    }`}
  >
    {isBoss && <Crown className="w-3 h-3" aria-hidden="true" />}
    {String(floor).padStart(2, '0')}/{totalFloors}
  </span>
);
