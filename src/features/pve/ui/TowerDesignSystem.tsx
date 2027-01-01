import React, { useState } from 'react';
import { createPortal } from 'react-dom';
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

/** Legenda compacta e clara dos símbolos da Torre (explicação breve no card flutuante ao passar o mouse). */
export const TowerSymbolLegend: React.FC<TowerSymbolLegendProps> = ({
  items = MAP_LEGEND_ORDER,
  className = '',
}) => {
  const [hovered, setHovered] = useState<{
    id: TowerSymbolId;
    rect: DOMRect;
  } | null>(null);

  const hoveredMeta = hovered ? TOWER_SYMBOLS[hovered.id] : null;
  const tooltipCard =
    hovered && hoveredMeta && typeof document !== 'undefined'
      ? (() => {
          const CARD_W = 216;
          const MARGIN = 10;
          const left = Math.max(
            MARGIN,
            Math.min(
              window.innerWidth - CARD_W - MARGIN,
              hovered.rect.left + hovered.rect.width / 2 - CARD_W / 2
            )
          );
          const showBelow = hovered.rect.top < 84;
          const top = showBelow
            ? hovered.rect.bottom + 8
            : Math.max(MARGIN, hovered.rect.top - 64);
          return createPortal(
            <div
              data-testid="tower-symbol-hover-card"
              role="tooltip"
              style={{ left, top, width: CARD_W }}
              className="fixed z-[90] pointer-events-none rounded-md border border-[#28313C] bg-[#0B0E14] shadow-[0_12px_32px_rgba(0,0,0,0.72)] px-2.5 py-2 space-y-0.5 text-[11px]"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#F0F2F5]">
                <TowerSymbolIcon id={hovered.id} className="w-3.5 h-3.5 shrink-0" />
                <span>{hoveredMeta.shortLabel}</span>
              </div>
              <p className="text-[10.5px] text-[#C8D1DC] leading-snug">
                {hoveredMeta.hint}
              </p>
            </div>,
            document.body
          );
        })()
      : null;

  return (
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
            tabIndex={0}
            aria-label={`${meta.shortLabel}: ${meta.hint}`}
            onMouseEnter={(e) =>
              setHovered({ id, rect: e.currentTarget.getBoundingClientRect() })
            }
            onMouseLeave={() => setHovered(null)}
            onFocus={(e) =>
              setHovered({ id, rect: e.currentTarget.getBoundingClientRect() })
            }
            onBlur={() => setHovered(null)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold cursor-help transition-colors ${meta.accentClass}`}
          >
            <TowerSymbolIcon id={id} className="w-3 h-3 shrink-0" />
            <span>{meta.shortLabel}</span>
          </span>
        );
      })}
      {tooltipCard}
    </div>
  );
};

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
