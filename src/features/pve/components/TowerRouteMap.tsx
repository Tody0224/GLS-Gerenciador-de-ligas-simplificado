import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Lock,
  Package,
  Sparkles,
  Swords,
  Wand2,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEShopDivision,
  PvETowerEnemyOption,
  PvETowerMapLane,
  PvETowerMapNode,
} from '../../../domain/models/pve';

interface TowerRouteMapProps {
  mapNodes: PvETowerMapNode[];
  currentFloor: number;
  totalFloors: number;
  floorsCleared: number;
  enemyOptions?: PvETowerEnemyOption[];
  selectedDivision?: PvEShopDivision | null;
  onSelectTier?: (tier: PvEEnemyTier) => void;
  interactive?: boolean;
  isVictory?: boolean;
  isDefeated?: boolean;
  compactOnMobile?: boolean;
  variant?: 'compact' | 'detailed';
}

const DIVISIONS: PvEShopDivision[] = ['items', 'moves', 'abilities'];

const COMPACT_LANE_X: Record<PvEShopDivision, number> = {
  items: 32,
  moves: 88,
  abilities: 144,
};

const DETAILED_LANE_X: Record<PvEShopDivision, number> = {
  items: 44,
  moves: 118,
  abilities: 192,
};

const FLOOR_STEP_COMPACT = 58;
const FLOOR_STEP_DETAILED = 68;
const SHOP_OFFSET_COMPACT = 22;
const SHOP_OFFSET_DETAILED = 28;
const TOP_PAD = 20;
const SVG_WIDTH_COMPACT = 176;
const SVG_WIDTH_DETAILED = 236;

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
    inspectedNodeClass: string;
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
    inspectedNodeClass: 'border-amber-400/85 bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/50',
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
    inspectedNodeClass: 'border-[#38C8E8]/85 bg-[#38C8E8]/15 text-[#38C8E8] ring-1 ring-[#38C8E8]/50',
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
    inspectedNodeClass: 'border-violet-400/85 bg-violet-500/15 text-violet-200 ring-1 ring-violet-400/50',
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

const getFallbackLanes = (node: PvETowerMapNode): PvETowerMapLane[] => {
  const clearedDiv = node.state === 'cleared' ? getNodeDivision(node) : null;
  return DIVISIONS.map((div, laneIndex) => ({
    laneIndex,
    division: div,
    label: DIVISION_STYLE[div].label,
    tier: div === 'items' ? 'easy' : div === 'abilities' ? 'hard' : 'normal',
    modifierId: null,
    gainLabel: '',
    limitationLabel: '',
    nextLanes: laneIndex === 0 ? [0, 1] : laneIndex === 1 ? [0, 1, 2] : [1, 2],
    reachable: true,
    selected: false,
    cleared: clearedDiv === div,
  }));
};

const getNodeLanes = (node: PvETowerMapNode): PvETowerMapLane[] => {
  if (Array.isArray(node.lanes) && node.lanes.length === 3) {
    return node.lanes;
  }
  return getFallbackLanes(node);
};

export const TowerRouteMap: React.FC<TowerRouteMapProps> = ({
  mapNodes,
  currentFloor,
  totalFloors,
  floorsCleared,
  enemyOptions = [],
  selectedDivision = null,
  onSelectTier,
  interactive = false,
  isVictory = false,
  isDefeated = false,
  compactOnMobile = true,
  variant = 'compact',
}) => {
  const isDetailed = variant === 'detailed';
  const LANE_X = isDetailed ? DETAILED_LANE_X : COMPACT_LANE_X;
  const FLOOR_STEP = isDetailed ? FLOOR_STEP_DETAILED : FLOOR_STEP_COMPACT;
  const SHOP_OFFSET = isDetailed ? SHOP_OFFSET_DETAILED : SHOP_OFFSET_COMPACT;
  const SVG_WIDTH = isDetailed ? SVG_WIDTH_DETAILED : SVG_WIDTH_COMPACT;
  const wrapperMaxWidth = isDetailed ? 336 : 268;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [inspectedTarget, setInspectedTarget] = useState<{
    floor: number;
    laneIndex: number;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const safeNodes = mapNodes.length > 0 ? mapNodes : [];
  const orderedTopDown = useMemo(
    () => [...safeNodes].sort((a, b) => b.floor - a.floor),
    [safeNodes]
  );
  const remainingFloors = isVictory ? 0 : Math.max(0, totalFloors - floorsCleared);

  const getBattleY = (floor: number) =>
    TOP_PAD + 14 + (totalFloors - floor) * FLOOR_STEP;
  const getShopY = (floor: number) => getBattleY(floor) - SHOP_OFFSET;

  const svgHeight = Math.max(
    FLOOR_STEP + TOP_PAD,
    TOP_PAD + 14 + Math.max(0, totalFloors - 1) * FLOOR_STEP + 28
  );

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || safeNodes.length === 0) return;

    const scrollToCurrent = () => {
      if (container.scrollHeight <= container.clientHeight + 4) return;
      const paddingTop = 12;
      const targetCenterY = getBattleY(currentFloor) + paddingTop - 10;
      const targetTop = Math.max(0, targetCenterY - container.clientHeight / 2);
      container.scrollTop = targetTop;
    };

    const frame = window.requestAnimationFrame(scrollToCurrent);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      let lastHeight = container.clientHeight;
      observer = new ResizeObserver(() => {
        const nextHeight = container.clientHeight;
        if (Math.abs(nextHeight - lastHeight) > 8) {
          lastHeight = nextHeight;
          scrollToCurrent();
        }
      });
      observer.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [currentFloor, totalFloors, safeNodes.length, mobileOpen]);

  useEffect(() => {
    if (selectedDivision) {
      const idx = DIVISIONS.indexOf(selectedDivision);
      if (idx >= 0) {
        setInspectedTarget({ floor: currentFloor, laneIndex: idx });
      }
    }
  }, [currentFloor, selectedDivision]);

  const optionByDivision = useMemo(() => {
    const map = new Map<PvEShopDivision, PvETowerEnemyOption>();
    enemyOptions.forEach((opt) => {
      map.set(opt.rewardShopDivision, opt);
    });
    return map;
  }, [enemyOptions]);

  const inspectedInfo = useMemo(() => {
    const targetFloor = inspectedTarget?.floor ?? currentFloor;
    const node =
      safeNodes.find((n) => n.floor === targetFloor) ||
      safeNodes.find((n) => n.floor === currentFloor) ||
      safeNodes[0] ||
      null;
    if (!node) return null;
    const lanes = getNodeLanes(node);
    const preferredIdx =
      inspectedTarget && inspectedTarget.floor === node.floor
        ? inspectedTarget.laneIndex
        : selectedDivision
          ? Math.max(0, DIVISIONS.indexOf(selectedDivision))
          : Math.max(
              0,
              lanes.findIndex((l) => l.selected || l.cleared || l.reachable)
            );
    const lane = lanes[preferredIdx] || lanes[0];
    const nextNode =
      node.floor < totalFloors ? safeNodes.find((n) => n.floor === node.floor + 1) || null : null;
    return { node, lane, nextNode };
  }, [inspectedTarget, currentFloor, safeNodes, selectedDivision, totalFloors]);

  const handleNodeClick = (node: PvETowerMapNode, lane: PvETowerMapLane) => {
    setInspectedTarget({ floor: node.floor, laneIndex: lane.laneIndex });
    if (interactive && node.state === 'current' && lane.reachable && onSelectTier) {
      const opt = optionByDivision.get(lane.division);
      if (opt && opt.reachable !== false) {
        onSelectTier(opt.tier);
      }
    }
  };

  const mapBody = (
    <div
      ref={scrollRef}
      className={`relative flex-1 min-h-0 overflow-y-auto px-2 py-3 xl:max-h-none ${
        isDetailed ? 'max-h-[380px]' : 'max-h-[320px]'
      }`}
      data-testid="tower-route-map"
    >
      <div
        className="relative mx-auto"
        style={{ height: svgHeight, width: '100%', maxWidth: wrapperMaxWidth }}
      >
        <svg
          width={SVG_WIDTH}
          height={svgHeight}
          viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
          className="absolute left-9 top-0 pointer-events-none"
          aria-hidden="true"
        >
          {orderedTopDown.map((node) => {
            const f = node.floor;
            const yBattle = getBattleY(f);
            const hasShopAbove = f < totalFloors;
            const yShop = getShopY(f);
            const upperNode = hasShopAbove ? safeNodes.find((n) => n.floor === f + 1) : null;
            const yNextBattle = upperNode ? getBattleY(f + 1) : null;

            const lanes = getNodeLanes(node);
            const upperLanes = upperNode ? getNodeLanes(upperNode) : [];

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
                  strokeDasharray={dashed ? '3 3.5' : undefined}
                  strokeLinecap="round"
                />
              );
            };

            return (
              <g key={`edges-${f}`}>
                {/* 1. Conector vertical curto: Batalha do andar f -> Momento de Loja do andar f */}
                {hasShopAbove &&
                  lanes.map((lane) => {
                    const div = lane.division;
                    const x = LANE_X[div];
                    const isClearedPath = isCleared && clearedDiv === div;
                    const isSelectedCurrent =
                      isCurrent && selectedDivision === div && lane.reachable;
                    const isInspectedHere =
                      inspectedInfo?.node.floor === f && inspectedInfo?.lane.laneIndex === lane.laneIndex;

                    if (isClearedPath || isSelectedCurrent || isInspectedHere) {
                      return (
                        <line
                          key={`b2s-${f}-${div}`}
                          x1={x}
                          y1={yBattle}
                          x2={x}
                          y2={yShop}
                          stroke={DIVISION_STYLE[div].stroke}
                          strokeWidth={isClearedPath || isSelectedCurrent ? 2.2 : 1.7}
                          strokeOpacity={isClearedPath || isSelectedCurrent ? 0.94 : 0.78}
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
                        stroke={lane.reachable ? '#384658' : '#1E2632'}
                        strokeWidth={1.15}
                        strokeOpacity={lane.reachable ? 0.65 : 0.35}
                        strokeDasharray={lane.reachable ? undefined : '2 3'}
                      />
                    );
                  })}

                {/* 2. Ramificações reais do grafo DAG visíveis do Andar 1 ao Andar 15 */}
                {hasShopAbove &&
                  yNextBattle !== null &&
                  upperNode &&
                  lanes.map((lane) => {
                    const sourceDiv = lane.division;
                    const sourceX = LANE_X[sourceDiv];
                    const nextIndices =
                      Array.isArray(lane.nextLanes) && lane.nextLanes.length > 0
                        ? lane.nextLanes
                        : [lane.laneIndex];

                    const isSourceCleared = isCleared && clearedDiv === sourceDiv;
                    const isSourceSelected =
                      isCurrent && selectedDivision === sourceDiv && lane.reachable;
                    const isSourceInspected =
                      inspectedInfo?.node.floor === f &&
                      inspectedInfo?.lane.laneIndex === lane.laneIndex;

                    return nextIndices.map((targetIdx) => {
                      const targetDiv = DIVISIONS[targetIdx] || 'moves';
                      const targetX = LANE_X[targetDiv];
                      const targetLane = upperLanes[targetIdx];
                      const isBothCleared =
                        isSourceCleared &&
                        upperNode.state === 'cleared' &&
                        getNodeDivision(upperNode) === targetDiv;
                      const isFromClearedToCurrent =
                        isSourceCleared && upperNode.state === 'current';
                      const isCurrentTargetSelected =
                        isFromClearedToCurrent && selectedDivision === targetDiv;

                      if (isBothCleared) {
                        return drawCurve(
                          `s2n-${f}-${lane.laneIndex}-${targetIdx}`,
                          sourceX,
                          yShop,
                          targetX,
                          yNextBattle,
                          DIVISION_STYLE[targetDiv].stroke,
                          2.3,
                          0.95,
                          false
                        );
                      }

                      if (isCurrentTargetSelected) {
                        return drawCurve(
                          `s2n-${f}-${lane.laneIndex}-${targetIdx}`,
                          sourceX,
                          yShop,
                          targetX,
                          yNextBattle,
                          DIVISION_STYLE[targetDiv].stroke,
                          2.2,
                          0.95,
                          false
                        );
                      }

                      if (isFromClearedToCurrent && targetLane?.reachable) {
                        return drawCurve(
                          `s2n-${f}-${lane.laneIndex}-${targetIdx}`,
                          sourceX,
                          yShop,
                          targetX,
                          yNextBattle,
                          DIVISION_STYLE[targetDiv].stroke,
                          1.6,
                          0.68,
                          false
                        );
                      }

                      if (isSourceSelected || isSourceInspected) {
                        return drawCurve(
                          `s2n-${f}-${lane.laneIndex}-${targetIdx}`,
                          sourceX,
                          yShop,
                          targetX,
                          yNextBattle,
                          DIVISION_STYLE[sourceDiv].stroke,
                          1.65,
                          0.82,
                          false
                        );
                      }

                      const isDimmedClearedBranch = isCleared && !isSourceCleared;
                      const isUnreachableCurrent = isCurrent && !lane.reachable;

                      return drawCurve(
                        `s2n-${f}-${lane.laneIndex}-${targetIdx}`,
                        sourceX,
                        yShop,
                        targetX,
                        yNextBattle,
                        isDimmedClearedBranch || isUnreachableCurrent ? '#25303F' : '#3E4E63',
                        isDimmedClearedBranch || isUnreachableCurrent ? 0.95 : 1.2,
                        isDimmedClearedBranch || isUnreachableCurrent ? 0.25 : 0.62,
                        isDimmedClearedBranch || isUnreachableCurrent
                      );
                    });
                  })}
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
          const lanes = getNodeLanes(node);

          return (
            <React.Fragment key={`floor-${f}`}>
              {/* Momento de Loja Pós-Vitória do Andar f */}
              {hasShopAbove && (
                <div
                  className="absolute left-0 right-0 flex items-center pointer-events-none"
                  style={{ top: yShop - 10, height: 20 }}
                >
                  <div className="w-9 pr-1.5 shrink-0" />
                  <div className="relative h-full shrink-0" style={{ width: SVG_WIDTH }}>
                    {lanes.map((lane) => {
                      const div = lane.division;
                      const style = DIVISION_STYLE[div];
                      const ShopIcon = style.Icon;
                      const isShopCleared = isCleared && clearedDiv === div;
                      const isShopFocused =
                        isCurrent && selectedDivision === div && lane.reachable;
                      const isVisibleStrong = isShopCleared || isShopFocused;

                      const badgeClass = isShopCleared
                        ? style.shopClearedClass
                        : isShopFocused
                          ? style.shopActiveClass
                          : lane.reachable
                            ? 'border-[#334154] bg-[#0D131D] text-[#A2B0C0]'
                            : 'border-[#1E2633] bg-[#0A0E15] text-[#455261] opacity-50';

                      return (
                        <div
                          key={`shop-${f}-${div}`}
                          title={style.label}
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-sm border flex items-center justify-center transition-transform duration-150 ${
                            isDetailed
                              ? isVisibleStrong
                                ? 'w-6 h-6 shadow-[0_0_8px_rgba(56,200,232,0.2)]'
                                : 'w-5 h-5'
                              : isVisibleStrong
                                ? 'w-5 h-5'
                                : 'w-4 h-4'
                          } ${badgeClass}`}
                          style={{ left: LANE_X[div] }}
                        >
                          <ShopIcon
                            className={
                              isDetailed
                                ? isVisibleStrong
                                  ? 'w-3 h-3'
                                  : 'w-2.5 h-2.5'
                                : isVisibleStrong
                                  ? 'w-2.5 h-2.5'
                                  : 'w-2 h-2'
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex-1 min-w-0 pl-1 flex items-center">
                    {isCurrent && selectedDivision ? (
                      <span
                        className={`text-[8px] font-mono uppercase tracking-[0.04em] truncate ${DIVISION_STYLE[selectedDivision].textClass}`}
                      >
                        + {DIVISION_STYLE[selectedDivision].shortLabel}
                      </span>
                    ) : isCleared && clearedDiv ? (
                      <span className="text-[8px] font-mono text-[#6E7C8C] truncate">
                        Loja
                      </span>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Linha de Batalha do Andar f (3 rotas clicáveis para seleção/inspeção) */}
              <div
                className="absolute left-0 right-0 flex items-center"
                style={{ top: yBattle - 14, height: 28 }}
              >
                <div className="w-9 pr-1.5 flex flex-col items-end justify-center shrink-0 leading-none">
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
                  {lanes.map((lane) => {
                    const div = lane.division;
                    const style = DIVISION_STYLE[div];
                    const chosenPast = isCleared && clearedDiv === div;
                    const isSelectedHere =
                      isCurrent && selectedDivision === div && lane.reachable;
                    const isInspectedHere =
                      inspectedInfo?.node.floor === f &&
                      inspectedInfo?.lane.laneIndex === lane.laneIndex;
                    const isBlockedCurrent = isCurrent && !lane.reachable;

                    const nodeColorClass = chosenPast
                      ? style.clearedNodeClass
                      : isSelectedHere
                        ? style.activeNodeClass
                        : isInspectedHere
                          ? style.inspectedNodeClass
                          : isBlockedCurrent
                            ? 'border-[#1F2733] bg-[#090C11] text-[#495564] opacity-50'
                            : isCurrent
                              ? style.idleCurrentNodeClass
                              : isCleared
                                ? 'border-[#1E2633] bg-[#0A0E14] text-[#394554] opacity-40'
                                : isDefeated && f === currentFloor
                                  ? 'border-rose-500/45 bg-[#191114] text-rose-300/70'
                                  : 'border-[#2E3947] bg-[#0D131D] text-[#8793A1] hover:border-[#4B5A6E]';

                    const sizeClass = isDetailed
                      ? isCurrent || chosenPast || isInspectedHere
                        ? 'w-7 h-7'
                        : 'w-6 h-6'
                      : isCurrent || chosenPast || isInspectedHere
                        ? 'w-6 h-6'
                        : 'w-5 h-5';

                    return (
                      <button
                        key={`battle-${f}-${div}`}
                        type="button"
                        data-testid={`map-node-${f}-${div}`}
                        aria-label={`Andar ${f} · ${style.label}${chosenPast ? ' (vencido)' : isBlockedCurrent ? ' (bloqueada pela rota)' : isCurrent ? ' (atual)' : ''}`}
                        onClick={() => handleNodeClick(node, lane)}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border flex items-center justify-center transition-transform duration-150 cursor-pointer ${sizeClass} ${nodeColorClass}`}
                        style={{ left: LANE_X[div] }}
                      >
                        {chosenPast ? (
                          <Check className={isDetailed ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
                        ) : isBlockedCurrent ? (
                          <Lock className={isDetailed ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
                        ) : node.isMilestone ? (
                          <Crown className={isDetailed ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
                        ) : (
                          <Swords className={isDetailed ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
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
    <aside className="gls-panel overflow-hidden flex flex-col xl:h-full">
      <div className="px-4 py-3 border-b border-[#222B36] flex items-center justify-between gap-2 shrink-0">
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

      <div className={compactOnMobile && !mobileOpen ? 'hidden lg:flex lg:flex-1 lg:min-h-0 lg:flex-col' : 'flex flex-1 min-h-0 flex-col'}>
        {/* Cabeçalho das 3 colunas */}
        <div className="px-2 py-1.5 border-b border-[#1D2430] bg-[#0B0E14]/70">
          <div
            className="relative mx-auto flex items-center text-[10px] font-mono"
            style={{ width: '100%', maxWidth: wrapperMaxWidth }}
          >
            <div className="w-9 shrink-0" />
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

        {/* Detalhes da rota inspecionada ao clicar em qualquer nó do grafo */}
        {inspectedInfo && (
          <div
            className="px-3.5 py-2.5 border-t border-[#222B36] bg-[#0A0E15] space-y-1 text-[11px]"
            data-testid="tower-map-inspector"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`font-semibold truncate inline-flex items-center gap-1.5 ${DIVISION_STYLE[inspectedInfo.lane.division].textClass}`}
              >
                {(() => {
                  const DivIcon = DIVISION_STYLE[inspectedInfo.lane.division].Icon;
                  return <DivIcon className="w-3.5 h-3.5 shrink-0" />;
                })()}
                <span className="truncate">
                  Andar {String(inspectedInfo.node.floor).padStart(2, '0')} ·{' '}
                  {inspectedInfo.lane.label}
                </span>
              </span>
              <span className="font-mono text-[9px] uppercase text-[#8793A1] shrink-0">
                {inspectedInfo.node.isMilestone
                  ? 'Chefe + Mega'
                  : inspectedInfo.node.state === 'cleared'
                    ? inspectedInfo.lane.cleared
                      ? 'Vencida'
                      : 'Passado'
                    : inspectedInfo.node.state === 'current'
                      ? inspectedInfo.lane.reachable
                        ? 'Atual'
                        : 'Bloqueada'
                      : 'Futura'}
              </span>
            </div>
            <div className="text-[10px] text-[#8793A1] flex flex-wrap items-center justify-between gap-1">
              <span>{inspectedInfo.node.sectorName}</span>
              {inspectedInfo.node.isMilestone && (
                <span className="text-fuchsia-300 font-mono">Marco com Mega Evolução</span>
              )}
            </div>
          </div>
        )}

        <div className="px-3 py-2 border-t border-[#1D2430] bg-[#0B0E14]/60 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] font-mono text-[#8793A1]">
          <span className="inline-flex items-center gap-1">
            <Swords className="w-2.5 h-2.5 text-[#C3CCD6]" />
            <span>Clique p/ inspecionar</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-2.5 h-2.5 text-[#6E7C8C]" />
            <span>Rota fechada</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Crown className="w-2.5 h-2.5 text-amber-400" />
            <span>Chefe c/ Mega</span>
          </span>
        </div>
      </div>
    </aside>
  );
};
