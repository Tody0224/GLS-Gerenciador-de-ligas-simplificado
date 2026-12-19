import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Package,
  Sparkles,
  Swords,
  Wand2,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEShopDivision,
  PvETowerEnemyOption,
  PvETowerMapNode,
} from '../../../domain/models/pve';

interface TowerRouteMapProps {
  mapNodes: PvETowerMapNode[];
  currentFloor: number;
  totalFloors: number;
  floorsCleared: number;
  enemyOptions?: PvETowerEnemyOption[];
  selectedDivision?: PvEShopDivision | null;
  hoveredDivision?: PvEShopDivision | null;
  onSelectTier?: (tier: PvEEnemyTier) => void;
  onHoverDivision?: (division: PvEShopDivision | null) => void;
  interactive?: boolean;
  isVictory?: boolean;
  isDefeated?: boolean;
  compactOnMobile?: boolean;
}

const DIVISIONS: PvEShopDivision[] = ['items', 'moves', 'abilities'];

const LANE_X: Record<PvEShopDivision, number> = {
  items: 32,
  moves: 88,
  abilities: 144,
};

const FLOOR_STEP = 56;
const SHOP_OFFSET = 22;
const TOP_PAD = 18;
const SVG_WIDTH = 176;

const DIVISION_STYLE: Record<
  PvEShopDivision,
  {
    stroke: string;
    label: string;
    shortLabel: string;
    Icon: React.ComponentType<{ className?: string }>;
    textClass: string;
    activeNodeClass: string;
    clearedNodeClass: string;
    idleCurrentNodeClass: string;
    shopActiveClass: string;
    shopClearedClass: string;
  }
> = {
  items: {
    stroke: '#fbbf24',
    label: 'Loja de Itens',
    shortLabel: 'Itens',
    Icon: Package,
    textClass: 'text-amber-300',
    activeNodeClass: 'border-amber-400 bg-amber-500/20 text-amber-200 scale-110',
    clearedNodeClass: 'border-amber-400 bg-amber-500/25 text-amber-200',
    idleCurrentNodeClass: 'border-amber-500/55 bg-[#1B170E] text-amber-300',
    shopActiveClass: 'border-amber-400 bg-amber-500/25 text-amber-200',
    shopClearedClass: 'border-amber-400/80 bg-amber-500/20 text-amber-200',
  },
  moves: {
    stroke: '#38c8e8',
    label: 'Dojo de Golpes',
    shortLabel: 'Golpes',
    Icon: Wand2,
    textClass: 'text-[#38C8E8]',
    activeNodeClass: 'border-[#38C8E8] bg-[#38C8E8]/20 text-[#38C8E8] scale-110',
    clearedNodeClass: 'border-[#38C8E8] bg-[#38C8E8]/25 text-[#38C8E8]',
    idleCurrentNodeClass: 'border-[#38C8E8]/55 bg-[#0D1A24] text-[#38C8E8]',
    shopActiveClass: 'border-[#38C8E8] bg-[#38C8E8]/25 text-[#38C8E8]',
    shopClearedClass: 'border-[#38C8E8]/80 bg-[#38C8E8]/20 text-[#38C8E8]',
  },
  abilities: {
    stroke: '#a78bfa',
    label: 'Laboratório de Habilidades',
    shortLabel: 'Habil.',
    Icon: Sparkles,
    textClass: 'text-violet-300',
    activeNodeClass: 'border-violet-400 bg-violet-500/20 text-violet-200 scale-110',
    clearedNodeClass: 'border-violet-400 bg-violet-500/25 text-violet-200',
    idleCurrentNodeClass: 'border-violet-500/55 bg-[#161224] text-violet-300',
    shopActiveClass: 'border-violet-400 bg-violet-500/25 text-violet-200',
    shopClearedClass: 'border-violet-400/80 bg-violet-500/20 text-violet-200',
  },
};

const getNodeDivision = (node: PvETowerMapNode): PvEShopDivision => {
  const div = node.historyEntry?.shopDivision;
  if (div === 'items' || div === 'moves' || div === 'abilities') return div;
  const legacyTier = node.historyEntry?.tier;
  if (legacyTier === 'easy') return 'items';
  if (legacyTier === 'hard') return 'abilities';
  return 'moves';
};

export const TowerRouteMap: React.FC<TowerRouteMapProps> = ({
  mapNodes,
  currentFloor,
  totalFloors,
  floorsCleared,
  enemyOptions = [],
  selectedDivision = null,
  hoveredDivision = null,
  onSelectTier,
  onHoverDivision,
  interactive = false,
  isVictory = false,
  isDefeated = false,
  compactOnMobile = true,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const safeNodes = mapNodes.length > 0 ? mapNodes : [];
  const orderedTopDown = [...safeNodes].sort((a, b) => b.floor - a.floor);
  const remainingFloors = isVictory ? 0 : Math.max(0, totalFloors - floorsCleared);

  const getBattleY = (floor: number) =>
    TOP_PAD + 14 + (totalFloors - floor) * FLOOR_STEP;
  const getShopY = (floor: number) => getBattleY(floor) - SHOP_OFFSET;

  const svgHeight = Math.max(
    FLOOR_STEP + TOP_PAD,
    TOP_PAD + 14 + Math.max(0, totalFloors - 1) * FLOOR_STEP + 26
  );

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || safeNodes.length === 0) return;
    const frame = window.requestAnimationFrame(() => {
      const paddingTop = 12;
      const targetCenterY = getBattleY(currentFloor) + paddingTop - 10;
      const targetTop = Math.max(0, targetCenterY - container.clientHeight / 2);
      container.scrollTop = targetTop;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentFloor, totalFloors, safeNodes.length, mobileOpen]);

  const activeHighlightDiv = hoveredDivision || selectedDivision;

  const optionByDivision = new Map<PvEShopDivision, PvETowerEnemyOption>();
  enemyOptions.forEach((opt) => {
    optionByDivision.set(opt.rewardShopDivision, opt);
  });

  const handleSelectLane = (div: PvEShopDivision) => {
    if (!onSelectTier) return;
    const opt = optionByDivision.get(div);
    if (opt) {
      onSelectTier(opt.tier);
    }
  };

  const mapBody = (
    <div
      ref={scrollRef}
      className="relative max-h-[360px] lg:max-h-[390px] overflow-y-auto px-2 py-3"
      data-testid="tower-route-map"
    >
      <div
        className="relative mx-auto"
        style={{ height: svgHeight, width: '100%', maxWidth: 268 }}
      >
        <svg
          width={SVG_WIDTH}
          height={svgHeight}
          viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
          className="absolute left-8 top-0 pointer-events-none"
          aria-hidden="true"
        >
          {orderedTopDown.map((node) => {
            const f = node.floor;
            const yBattle = getBattleY(f);
            const hasShopAbove = f < totalFloors;
            const yShop = getShopY(f);
            const upperNode = hasShopAbove ? safeNodes.find((n) => n.floor === f + 1) : null;
            const yNextBattle = upperNode ? getBattleY(f + 1) : null;

            const isCleared = node.state === 'cleared';
            const isCurrent = node.state === 'current';
            const clearedDiv = isCleared ? getNodeDivision(node) : null;

            const drawCurve = (
              key: string,
              x1: number,
              y1: number,
              x2: number,
              y2: number,
              stroke: string,
              width: number,
              opacity: number,
              dashed = false
            ) => {
              const midY = (y1 + y2) / 2;
              return (
                <path
                  key={key}
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={width}
                  strokeOpacity={opacity}
                  strokeDasharray={dashed ? '3 4' : undefined}
                  strokeLinecap="round"
                />
              );
            };

            return (
              <g key={`edges-${f}`}>
                {/* 1. Conector vertical curto: Batalha do andar f -> Momento de Loja do andar f */}
                {hasShopAbove &&
                  DIVISIONS.map((div) => {
                    const x = LANE_X[div];
                    const isClearedPath = isCleared && clearedDiv === div;
                    const isFocusedPath = isCurrent && activeHighlightDiv === div;
                    if (isClearedPath) {
                      return (
                        <line
                          key={`b2s-${f}-${div}`}
                          x1={x}
                          y1={yBattle}
                          x2={x}
                          y2={yShop}
                          stroke={DIVISION_STYLE[div].stroke}
                          strokeWidth={2.2}
                          strokeOpacity={0.92}
                          strokeLinecap="round"
                        />
                      );
                    }
                    if (isFocusedPath) {
                      return (
                        <line
                          key={`b2s-${f}-${div}`}
                          x1={x}
                          y1={yBattle}
                          x2={x}
                          y2={yShop}
                          stroke={DIVISION_STYLE[div].stroke}
                          strokeWidth={2.1}
                          strokeOpacity={0.95}
                          strokeLinecap="round"
                        />
                      );
                    }
                    return (
                      <line
                        key={`b2s-${f}-${div}`}
                        x1={x}
                        y1={yBattle}
                        x2={x}
                        y2={yShop}
                        stroke={isCurrent ? '#384658' : '#222b36'}
                        strokeWidth={1.15}
                        strokeOpacity={isCurrent ? 0.65 : 0.55}
                        strokeDasharray="2 3"
                      />
                    );
                  })}

                {/* 2. Bifurcação: Momento de Loja do andar f -> 3 batalhas do andar f+1 */}
                {hasShopAbove && yNextBattle !== null && upperNode && (() => {
                  if (isCleared && clearedDiv && upperNode.state === 'cleared') {
                    const nextDiv = getNodeDivision(upperNode);
                    return drawCurve(
                      `s2n-c-${f}`,
                      LANE_X[clearedDiv],
                      yShop,
                      LANE_X[nextDiv],
                      yNextBattle,
                      DIVISION_STYLE[nextDiv].stroke,
                      2.2,
                      0.9
                    );
                  }

                  if (isCleared && clearedDiv && upperNode.state === 'current') {
                    return DIVISIONS.map((targetDiv) => {
                      const isFocused = activeHighlightDiv === targetDiv;
                      return drawCurve(
                        `s2n-a-${f}-${targetDiv}`,
                        LANE_X[clearedDiv],
                        yShop,
                        LANE_X[targetDiv],
                        yNextBattle,
                        isFocused ? DIVISION_STYLE[targetDiv].stroke : '#384658',
                        isFocused ? 2.2 : 1.25,
                        isFocused ? 0.95 : 0.48,
                        !isFocused
                      );
                    });
                  }

                  if (isCurrent && activeHighlightDiv) {
                    return DIVISIONS.map((targetDiv) =>
                      drawCurve(
                        `s2n-p-${f}-${targetDiv}`,
                        LANE_X[activeHighlightDiv],
                        yShop,
                        LANE_X[targetDiv],
                        yNextBattle,
                        DIVISION_STYLE[activeHighlightDiv].stroke,
                        1.3,
                        0.42,
                        true
                      )
                    );
                  }

                  return DIVISIONS.map((div) =>
                    drawCurve(
                      `s2n-u-${f}-${div}`,
                      LANE_X[div],
                      yShop,
                      LANE_X[div],
                      yNextBattle,
                      '#222b36',
                      1.05,
                      0.5,
                      true
                    )
                  );
                })()}
              </g>
            );
          })}
        </svg>

        {orderedTopDown.map((node) => {
          const f = node.floor;
          const isCurrent = node.state === 'current';
          const isCleared = node.state === 'cleared';
          const clearedDiv = isCleared ? getNodeDivision(node) : null;
          const yBattle = getBattleY(f);
          const hasShopAbove = f < totalFloors;
          const yShop = getShopY(f);

          return (
            <React.Fragment key={`floor-${f}`}>
              {/* Momento de Loja Pós-Vitória do Andar f (acima da batalha) */}
              {hasShopAbove && (
                <div
                  className="absolute left-0 right-0 flex items-center pointer-events-none"
                  style={{ top: yShop - 10, height: 20 }}
                >
                  <div className="w-8 pr-1 shrink-0" />
                  <div className="relative h-full shrink-0" style={{ width: SVG_WIDTH }}>
                    {DIVISIONS.map((div) => {
                      const style = DIVISION_STYLE[div];
                      const ShopIcon = style.Icon;
                      const isShopCleared = isCleared && clearedDiv === div;
                      const isShopFocused = isCurrent && activeHighlightDiv === div;
                      const isVisibleStrong = isShopCleared || isShopFocused;

                      const badgeClass = isShopCleared
                        ? style.shopClearedClass
                        : isShopFocused
                          ? style.shopActiveClass
                          : isCurrent
                            ? 'border-[#334154] bg-[#0D131D] text-[#8793A1]'
                            : 'border-[#253040] bg-[#0B1018] text-[#607082]';

                      return (
                        <div
                          key={`shop-${f}-${div}`}
                          title={`${style.label} · desbloqueada ao vencer esta rota no Andar ${f}`}
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-sm border flex items-center justify-center transition-transform duration-150 ${
                            isVisibleStrong ? 'w-5 h-5' : 'w-4 h-4'
                          } ${badgeClass}`}
                          style={{ left: LANE_X[div] }}
                        >
                          <ShopIcon className={isVisibleStrong ? 'w-2.5 h-2.5' : 'w-2 h-2'} />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex-1 min-w-0 pl-1 flex items-center">
                    {isCurrent && activeHighlightDiv ? (
                      <span
                        className={`text-[8px] font-mono uppercase tracking-[0.04em] truncate ${DIVISION_STYLE[activeHighlightDiv].textClass}`}
                      >
                        + {DIVISION_STYLE[activeHighlightDiv].shortLabel}
                      </span>
                    ) : isCleared && clearedDiv ? (
                      <span className="text-[8px] font-mono text-[#6E7C8C] truncate">
                        Loja
                      </span>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Linha de Batalha do Andar f (sempre 3 opções) */}
              <div
                className="absolute left-0 right-0 flex items-center"
                style={{ top: yBattle - 14, height: 28 }}
              >
                <div className="w-8 pr-1 flex flex-col items-end justify-center shrink-0 leading-none">
                  <span
                    className={`font-mono text-[10px] tabular-nums inline-flex items-center gap-0.5 ${
                      isCurrent
                        ? 'text-[#38C8E8] font-bold'
                        : isCleared
                          ? 'text-[#C3CCD6]'
                          : 'text-[#637080]'
                    }`}
                  >
                    {node.isMilestone && (
                      <Crown className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                    )}
                    <span>{String(f).padStart(2, '0')}</span>
                  </span>
                  {node.hasAugment && (
                    <span
                      className="text-[8px] font-mono text-amber-300 mt-0.5"
                      title={`Escolha de Augment no Andar ${f}`}
                    >
                      AUG
                    </span>
                  )}
                </div>

                <div className="relative h-full shrink-0" style={{ width: SVG_WIDTH }}>
                  {DIVISIONS.map((div) => {
                    const style = DIVISION_STYLE[div];
                    const chosenPast = isCleared && clearedDiv === div;
                    const isSelectedHere = isCurrent && selectedDivision === div;
                    const isHoveredHere = isCurrent && hoveredDivision === div;
                    const opt = optionByDivision.get(div);
                    const isClickable =
                      interactive && isCurrent && Boolean(onSelectTier) && Boolean(opt);

                    const nodeColorClass = chosenPast
                      ? style.clearedNodeClass
                      : isSelectedHere || isHoveredHere
                        ? style.activeNodeClass
                        : isCurrent
                          ? style.idleCurrentNodeClass
                          : isCleared
                            ? 'border-[#1E2633] bg-[#0A0E14] text-[#394554] opacity-35'
                            : isDefeated && f === currentFloor
                              ? 'border-rose-500/45 bg-[#191114] text-rose-300/70'
                              : 'border-[#252E3A] bg-[#0C1017] text-[#556272]';

                    const sizeClass =
                      isCurrent || chosenPast ? 'w-6 h-6' : 'w-5 h-5';

                    return (
                      <button
                        key={`battle-${f}-${div}`}
                        type="button"
                        disabled={!isClickable}
                        aria-label={`Andar ${f} · ${style.label}${chosenPast ? ' (vencido)' : isCurrent ? ' (atual)' : ''}`}
                        onMouseEnter={isClickable ? () => onHoverDivision?.(div) : undefined}
                        onMouseLeave={isClickable ? () => onHoverDivision?.(null) : undefined}
                        onFocus={isClickable ? () => onHoverDivision?.(div) : undefined}
                        onBlur={isClickable ? () => onHoverDivision?.(null) : undefined}
                        onClick={isClickable ? () => handleSelectLane(div) : undefined}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border flex items-center justify-center transition-transform duration-150 ${sizeClass} ${nodeColorClass} ${
                          isClickable ? 'cursor-pointer hover:scale-110' : 'cursor-default'
                        }`}
                        style={{ left: LANE_X[div] }}
                      >
                        {chosenPast ? (
                          <Check className="w-3 h-3" />
                        ) : node.isMilestone ? (
                          <Crown className="w-2.5 h-2.5" />
                        ) : (
                          <Swords className="w-2.5 h-2.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 min-w-0 pl-1 flex items-center gap-1">
                  {isCurrent ? (
                    <span className="text-[9px] font-mono uppercase tracking-[0.04em] text-[#38C8E8] truncate">
                      Atual
                    </span>
                  ) : node.isMilestone ? (
                    <span className="text-[8px] font-mono text-amber-300/80 truncate">
                      Marco
                    </span>
                  ) : null}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );

  return (
    <aside className="gls-panel overflow-hidden">
      <div className="px-4 py-3 border-b border-[#222B36] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#8793A1]">
            Mapa da Torre
          </div>
          <div className="font-mono text-xs font-semibold text-[#F0F2F5] tabular-nums">
            {isVictory
              ? `Concluída · ${totalFloors}/${totalFloors}`
              : `Andar ${String(currentFloor).padStart(2, '0')}/${totalFloors} · Faltam ${remainingFloors}`}
          </div>
        </div>

        {compactOnMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#28313C] bg-[#0B0E14] text-[11px] font-medium text-[#C3CCD6] hover:text-[#F0F2F5] cursor-pointer"
          >
            <span>{mobileOpen ? 'Ocultar' : 'Ver mapa'}</span>
            {mobileOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      <div className={compactOnMobile && !mobileOpen ? 'hidden lg:block' : 'block'}>
        {/* Cabeçalho das 3 colunas de recompensa de loja */}
        <div className="px-2 py-1.5 border-b border-[#1D2430] bg-[#0B0E14]/70">
          <div
            className="relative mx-auto flex items-center text-[10px] font-mono"
            style={{ width: '100%', maxWidth: 268 }}
          >
            <div className="w-8 shrink-0" />
            <div className="relative h-4 shrink-0" style={{ width: SVG_WIDTH }}>
              {DIVISIONS.map((div) => {
                const style = DIVISION_STYLE[div];
                const Icon = style.Icon;
                return (
                  <span
                    key={`col-${div}`}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap ${style.textClass}`}
                    style={{ left: LANE_X[div] }}
                  >
                    <Icon className="w-2.5 h-2.5 shrink-0" />
                    <span>{style.shortLabel}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {mapBody}

        <div className="px-3 py-2 border-t border-[#1D2430] bg-[#0B0E14]/60 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] font-mono text-[#8793A1]">
          <span className="inline-flex items-center gap-1">
            <Swords className="w-2.5 h-2.5 text-[#C3CCD6]" />
            <span>Batalha</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Package className="w-2.5 h-2.5 text-amber-300" />
            <span>Loja pós-vitória</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Crown className="w-2.5 h-2.5 text-amber-400" />
            <span>Marco</span>
          </span>
        </div>
      </div>
    </aside>
  );
};
