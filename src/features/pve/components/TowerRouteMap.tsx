import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Layers,
  Lock,
  Package,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEShopDivision,
  PvETowerEnemyOption,
  PvETowerMapLane,
  PvETowerMapNode,
} from '../../../domain/models/pve';
import {
  TOWER_DIVISIONS,
  computeClearedTrail,
  computeForwardReachableSet,
  computeLaneNodeX,
  edgeKey,
  getClearedNodeDivision,
  getNodeRewardSummary,
  getSafeNodeLanes,
  isEliteLane,
  nodeKey,
} from '../../../domain/calculators/towerRouteGraph';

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

const FLOOR_STEP_COMPACT = 50;
const FLOOR_STEP_DETAILED = 56;
const TOP_PAD = 26;
const BOTTOM_PAD = 24;
const SVG_WIDTH_COMPACT = 196;
const SVG_WIDTH_DETAILED = 248;

interface DivisionTheme {
  stroke: string;
  softStroke: string;
  label: string;
  shortLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
  textClass: string;
  selectedNodeClass: string;
  availableCurrentClass: string;
  immediateNextClass: string;
  futureReachableClass: string;
  inspectedNodeClass: string;
  clearedNodeClass: string;
}

const DIVISION_THEME: Record<PvEShopDivision, DivisionTheme> = {
  items: {
    stroke: '#F59E0B',
    softStroke: '#FBBF24',
    label: 'Loja de Itens',
    shortLabel: 'Itens',
    Icon: Package,
    textClass: 'text-amber-300',
    selectedNodeClass:
      'border-amber-300 bg-amber-500/30 text-amber-100 ring-2 ring-amber-400/55 shadow-[0_0_16px_rgba(245,158,11,0.45)] scale-110',
    availableCurrentClass:
      'border-amber-400/80 bg-[#231A0B] text-amber-300 hover:bg-amber-500/20 hover:border-amber-300 hover:scale-105',
    immediateNextClass:
      'border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.28)]',
    futureReachableClass:
      'border-amber-500/45 bg-[#19140C] text-amber-300/85 hover:border-amber-400/80',
    inspectedNodeClass:
      'border-amber-300 bg-amber-500/25 text-amber-100 ring-2 ring-amber-400/45 scale-105',
    clearedNodeClass:
      'border-emerald-400/90 bg-amber-500/25 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.25)]',
  },
  moves: {
    stroke: '#38C8E8',
    softStroke: '#67E8F9',
    label: 'Dojo de Golpes',
    shortLabel: 'Golpes',
    Icon: Wand2,
    textClass: 'text-[#38C8E8]',
    selectedNodeClass:
      'border-[#67E8F9] bg-[#38C8E8]/30 text-white ring-2 ring-[#38C8E8]/55 shadow-[0_0_16px_rgba(56,200,232,0.5)] scale-110',
    availableCurrentClass:
      'border-[#38C8E8]/80 bg-[#0B1E28] text-[#67E8F9] hover:bg-[#38C8E8]/20 hover:border-[#67E8F9] hover:scale-105',
    immediateNextClass:
      'border-[#38C8E8] bg-[#38C8E8]/20 text-[#9BE8FA] shadow-[0_0_10px_rgba(56,200,232,0.3)]',
    futureReachableClass:
      'border-[#38C8E8]/45 bg-[#0C1821] text-[#38C8E8]/85 hover:border-[#38C8E8]/80',
    inspectedNodeClass:
      'border-[#67E8F9] bg-[#38C8E8]/25 text-white ring-2 ring-[#38C8E8]/45 scale-105',
    clearedNodeClass:
      'border-emerald-400/90 bg-[#38C8E8]/25 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.25)]',
  },
  abilities: {
    stroke: '#A78BFA',
    softStroke: '#C4B5FD',
    label: 'Lab. de Habilidades',
    shortLabel: 'Habil.',
    Icon: Sparkles,
    textClass: 'text-violet-300',
    selectedNodeClass:
      'border-violet-300 bg-violet-500/30 text-violet-100 ring-2 ring-violet-400/55 shadow-[0_0_16px_rgba(167,139,250,0.48)] scale-110',
    availableCurrentClass:
      'border-violet-400/80 bg-[#171128] text-violet-300 hover:bg-violet-500/20 hover:border-violet-300 hover:scale-105',
    immediateNextClass:
      'border-violet-400 bg-violet-500/20 text-violet-200 shadow-[0_0_10px_rgba(167,139,250,0.3)]',
    futureReachableClass:
      'border-violet-500/45 bg-[#131021] text-violet-300/85 hover:border-violet-400/80',
    inspectedNodeClass:
      'border-violet-300 bg-violet-500/25 text-violet-100 ring-2 ring-violet-400/45 scale-105',
    clearedNodeClass:
      'border-emerald-400/90 bg-violet-500/25 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.25)]',
  },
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
  const uid = useId().replace(/:/g, '');
  const isDetailed = variant === 'detailed';
  const FLOOR_STEP = isDetailed ? FLOOR_STEP_DETAILED : FLOOR_STEP_COMPACT;
  const SVG_WIDTH = isDetailed ? SVG_WIDTH_DETAILED : SVG_WIDTH_COMPACT;
  const wrapperMaxWidth = isDetailed ? 336 : 276;
  const nodeRadius = isDetailed ? 14 : 12;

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

  const nodeByFloor = useMemo(() => {
    const map = new Map<number, PvETowerMapNode>();
    safeNodes.forEach((n) => map.set(n.floor, n));
    return map;
  }, [safeNodes]);

  const progressPct =
    totalFloors > 0
      ? Math.min(100, Math.round(((isVictory ? totalFloors : floorsCleared) / totalFloors) * 100))
      : 0;

  const getBattleY = (floor: number) =>
    TOP_PAD + (totalFloors - floor) * FLOOR_STEP;

  const svgHeight = Math.max(
    FLOOR_STEP + TOP_PAD + BOTTOM_PAD,
    TOP_PAD + Math.max(0, totalFloors - 1) * FLOOR_STEP + BOTTOM_PAD
  );

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || safeNodes.length === 0) return;

    const scrollToCurrent = () => {
      if (container.scrollHeight <= container.clientHeight + 4) return;
      const targetY = getBattleY(currentFloor) + 12;
      const targetTop = Math.max(0, targetY - container.clientHeight * 0.68);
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
  }, [currentFloor, totalFloors, safeNodes.length, mobileOpen, FLOOR_STEP]);

  useEffect(() => {
    if (selectedDivision) {
      const idx = TOWER_DIVISIONS.indexOf(selectedDivision);
      if (idx >= 0) {
        setInspectedTarget({ floor: currentFloor, laneIndex: idx });
        return;
      }
    }
    setInspectedTarget(null);
  }, [currentFloor, selectedDivision]);

  const optionByDivision = useMemo(() => {
    const map = new Map<PvEShopDivision, PvETowerEnemyOption>();
    enemyOptions.forEach((opt) => {
      map.set(opt.rewardShopDivision, opt);
    });
    return map;
  }, [enemyOptions]);

  const clearedTrail = useMemo(() => computeClearedTrail(safeNodes), [safeNodes]);

  // Route highlights strictly follow the chosen battle (selectedDivision) or an explicit click — never mouse hover
  const activeTarget = useMemo(() => {
    if (inspectedTarget) return inspectedTarget;
    if (selectedDivision) {
      const idx = TOWER_DIVISIONS.indexOf(selectedDivision);
      if (idx >= 0) return { floor: currentFloor, laneIndex: idx };
    }
    return null;
  }, [inspectedTarget, currentFloor, selectedDivision]);

  const forwardReach = useMemo(() => {
    if (!activeTarget) return null;
    return computeForwardReachableSet(safeNodes, activeTarget.floor, activeTarget.laneIndex);
  }, [safeNodes, activeTarget]);

  const selectedCurrentReach = useMemo(() => {
    if (!selectedDivision) return null;
    const idx = TOWER_DIVISIONS.indexOf(selectedDivision);
    if (idx < 0) return null;
    if (activeTarget && activeTarget.floor === currentFloor && activeTarget.laneIndex === idx) {
      return null;
    }
    return computeForwardReachableSet(safeNodes, currentFloor, idx);
  }, [safeNodes, currentFloor, selectedDivision, activeTarget]);

  const inspectedInfo = useMemo(() => {
    const target = activeTarget;
    if (!target) return null;
    const node = nodeByFloor.get(target.floor) || null;
    if (!node) return null;
    const lanes = getSafeNodeLanes(node);
    const lane = lanes[target.laneIndex] || lanes[0];
    const enemyOpt = node.floor === currentFloor ? optionByDivision.get(lane.division) || null : null;
    const summary = getNodeRewardSummary(node, lane, totalFloors, enemyOpt);

    // Order destination labels left-to-right to mirror the organic visual positions on Floor N+1
    const upperNode = nodeByFloor.get(node.floor + 1);
    const upperLanes = upperNode ? getSafeNodeLanes(upperNode) : [];
    const orderedNextDivisions =
      upperLanes.length === 3 && !summary.isFinalFloor
        ? (Array.isArray(lane.nextLanes) && lane.nextLanes.length > 0
            ? lane.nextLanes
            : [lane.laneIndex]
          )
            .map((idx) => upperLanes[idx])
            .filter((l): l is PvETowerMapLane => Boolean(l))
            .sort((a, b) => (a.visualOrder ?? a.laneIndex) - (b.visualOrder ?? b.laneIndex))
            .map((l) => l.division)
        : summary.nextDivisions;

    return { node, lane, enemyOpt, summary, orderedNextDivisions };
  }, [activeTarget, nodeByFloor, currentFloor, optionByDivision, totalFloors]);

  const handleNodeClick = (node: PvETowerMapNode, lane: PvETowerMapLane) => {
    if (node.state === 'current') {
      if (interactive && lane.reachable && onSelectTier) {
        const opt = optionByDivision.get(lane.division);
        if (opt && opt.reachable !== false) {
          setInspectedTarget({ floor: node.floor, laneIndex: lane.laneIndex });
          onSelectTier(opt.tier);
        }
      }
      return;
    }
    setInspectedTarget({ floor: node.floor, laneIndex: lane.laneIndex });
  };

  const mapBody = (
    <div
      ref={scrollRef}
      className={`relative flex-1 min-h-0 overflow-y-auto px-2 py-2.5 xl:max-h-none ${
        isDetailed ? 'max-h-[430px]' : 'max-h-[330px]'
      }`}
      data-testid="tower-route-map"
    >
      <div
        className="relative mx-auto"
        style={{ height: svgHeight, width: '100%', maxWidth: wrapperMaxWidth }}
      >
        {/* Act Dividers, Current Floor Band, and Pinched Boss Gate Auras */}
        {orderedTopDown.map((node) => {
          const f = node.floor;
          const yBattle = getBattleY(f);
          const isCurrent = node.state === 'current';
          const isAct2Start = f === 6 && totalFloors >= 6;
          const isAct3Start = f === 11 && totalFloors >= 11;

          return (
            <React.Fragment key={`band-${f}`}>
              {isAct2Start && (
                <div
                  className="absolute left-1 right-1 flex items-center gap-1.5 pointer-events-none"
                  style={{ top: yBattle + FLOOR_STEP / 2 - 7 }}
                >
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#38C8E8]/30 to-indigo-400/25" />
                  <span className="text-[8px] font-mono uppercase tracking-[0.08em] text-[#7DD3FC]/75 whitespace-nowrap">
                    Ato II · Andares 06–10
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#38C8E8]/30 to-indigo-400/25" />
                </div>
              )}

              {isAct3Start && (
                <div
                  className="absolute left-1 right-1 flex items-center gap-1.5 pointer-events-none"
                  style={{ top: yBattle + FLOOR_STEP / 2 - 7 }}
                >
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-fuchsia-400/35 to-violet-400/35" />
                  <span className="text-[8px] font-mono uppercase tracking-[0.08em] text-fuchsia-300/85 whitespace-nowrap">
                    Ato III · 11–15 · Raros
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-l from-transparent via-fuchsia-400/35 to-violet-400/35" />
                </div>
              )}

              {isCurrent && (
                <div
                  className="absolute left-0 right-0 rounded-sm border-y border-[#38C8E8]/30 bg-gradient-to-r from-[#38C8E8]/12 via-[#38C8E8]/6 to-transparent pointer-events-none"
                  style={{ top: yBattle - 21, height: 42 }}
                />
              )}

              {!isCurrent && node.isMilestone && (
                <div
                  className="absolute left-0 right-0 rounded-sm border-y border-fuchsia-400/18 bg-gradient-to-r from-transparent via-fuchsia-500/[0.08] to-transparent pointer-events-none"
                  style={{ top: yBattle - 19, height: 38 }}
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Organic Planar SVG Graph Layer: Zero-crossing curved paths and directional arrowheads */}
        <svg
          width={SVG_WIDTH}
          height={svgHeight}
          viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
          className="absolute left-9 top-0 pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            {TOWER_DIVISIONS.map((div) => (
              <marker
                key={`arrow-${div}`}
                id={`${uid}-arrow-${div}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 1.5 1.5 L 8.5 5 L 1.5 8.5 z" fill={DIVISION_THEME[div].softStroke} />
              </marker>
            ))}

            {TOWER_DIVISIONS.map((src) =>
              TOWER_DIVISIONS.map((dst) => (
                <linearGradient
                  key={`grad-${src}-${dst}`}
                  id={`${uid}-grad-${src}-${dst}`}
                  x1="0%"
                  y1="100%"
                  x2="0%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor={DIVISION_THEME[src].stroke} />
                  <stop offset="100%" stopColor={DIVISION_THEME[dst].softStroke} />
                </linearGradient>
              ))
            )}
          </defs>

          {/* Subtle pinched Boss Gate framing arcs on Milestone Floors 5, 10, 15 */}
          {orderedTopDown.map((node) => {
            if (!node.isMilestone) return null;
            const yGate = getBattleY(node.floor);
            const lanes = getSafeNodeLanes(node);
            const xs = lanes.map((l) => computeLaneNodeX(l, SVG_WIDTH, isDetailed));
            const minX = Math.min(...xs) - (isDetailed ? 20 : 17);
            const maxX = Math.max(...xs) + (isDetailed ? 20 : 17);
            return (
              <rect
                key={`gate-${node.floor}`}
                x={minX}
                y={yGate - (isDetailed ? 19 : 16)}
                width={Math.max(40, maxX - minX)}
                height={isDetailed ? 38 : 32}
                rx={isDetailed ? 19 : 16}
                fill="rgba(217, 70, 239, 0.05)"
                stroke="rgba(232, 121, 249, 0.24)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            );
          })}

          {/* Planar DAG edges connecting each floor f upward to floor f + 1 */}
          {orderedTopDown.map((node) => {
            const f = node.floor;
            if (f >= totalFloors) return null;
            const upperNode = nodeByFloor.get(f + 1);
            if (!upperNode) return null;

            const yFrom = getBattleY(f);
            const yTo = getBattleY(f + 1);
            const lanes = getSafeNodeLanes(node);
            const upperLanes = getSafeNodeLanes(upperNode);

            const isCleared = node.state === 'cleared';
            const isCurrent = node.state === 'current';
            const clearedDiv = getClearedNodeDivision(node);

            return (
              <g key={`edges-${f}`}>
                {lanes.map((lane) => {
                  const srcDiv = lane.division;
                  const x1 = computeLaneNodeX(lane, SVG_WIDTH, isDetailed);
                  const nextIndices =
                    Array.isArray(lane.nextLanes) && lane.nextLanes.length > 0
                      ? lane.nextLanes
                      : [lane.laneIndex];

                  const isSourceCleared = isCleared && clearedDiv === srcDiv;

                  return nextIndices.map((targetIdx) => {
                    const targetLane = upperLanes[targetIdx];
                    if (!targetLane) return null;
                    const dstDiv = targetLane.division;
                    const x2 = computeLaneNodeX(targetLane, SVG_WIDTH, isDetailed);
                    const eKey = edgeKey(f, lane.laneIndex, targetIdx);

                    const isClearedStep = clearedTrail.clearedEdgeKeys.has(eKey);
                    const isClearedToCurrent =
                      isSourceCleared && upperNode.state === 'current' && targetLane.reachable;
                    const isClearedToSelectedCurrent =
                      isClearedToCurrent && selectedDivision === dstDiv;
                    const isImmediateNext = forwardReach?.immediateEdgeKeys.has(eKey) ?? false;
                    const isUpstreamCone = forwardReach?.upstreamEdgeKeys.has(eKey) ?? false;
                    const isSelectedCurrentImmediate =
                      selectedCurrentReach?.immediateEdgeKeys.has(eKey) ?? false;

                    // Straight radial line trimmed cleanly to circle perimeters so converging edges form sharp tactical V-angles
                    const dx = x2 - x1;
                    const dy = yTo - yFrom;
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist;
                    const uy = dy / dist;
                    const startTrim = nodeRadius + 1.5;
                    const endTrim =
                      nodeRadius + (isImmediateNext || isSelectedCurrentImmediate ? 4.5 : 1.5);
                    const sx = x1 + ux * startTrim;
                    const sy = yFrom + uy * startTrim;
                    const ex = x2 - ux * endTrim;
                    const ey = yTo - uy * endTrim;
                    const pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;

                    // Solid stroke whenever path is nearly vertical (|x1-x2| < 1) so Chromium objectBoundingBox gradients never collapse
                    const useSolidStroke = Math.abs(x1 - x2) < 1 || srcDiv === dstDiv;
                    const edgeStroke = useSolidStroke
                      ? DIVISION_THEME[dstDiv].softStroke
                      : `url(#${uid}-grad-${srcDiv}-${dstDiv})`;

                    if (isClearedStep || isClearedToSelectedCurrent) {
                      return (
                        <g key={`e-${eKey}`}>
                          <path
                            d={pathD}
                            fill="none"
                            stroke={edgeStroke}
                            strokeWidth={6}
                            strokeOpacity={0.18}
                            strokeLinecap="round"
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={edgeStroke}
                            strokeWidth={2.6}
                            strokeOpacity={0.96}
                            strokeLinecap="round"
                          />
                        </g>
                      );
                    }

                    if (isImmediateNext) {
                      return (
                        <g key={`e-${eKey}`}>
                          <path
                            d={pathD}
                            fill="none"
                            stroke={edgeStroke}
                            strokeWidth={6.5}
                            strokeOpacity={0.22}
                            strokeLinecap="round"
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={edgeStroke}
                            strokeWidth={2.5}
                            strokeOpacity={0.98}
                            strokeLinecap="round"
                            markerEnd={`url(#${uid}-arrow-${dstDiv})`}
                          />
                        </g>
                      );
                    }

                    if (isSelectedCurrentImmediate) {
                      return (
                        <path
                          key={`e-${eKey}`}
                          d={pathD}
                          fill="none"
                          stroke={edgeStroke}
                          strokeWidth={2}
                          strokeOpacity={0.62}
                          strokeLinecap="round"
                          markerEnd={`url(#${uid}-arrow-${dstDiv})`}
                        />
                      );
                    }

                    if (isClearedToCurrent) {
                      return (
                        <path
                          key={`e-${eKey}`}
                          d={pathD}
                          fill="none"
                          stroke={edgeStroke}
                          strokeWidth={1.85}
                          strokeOpacity={0.7}
                          strokeLinecap="round"
                        />
                      );
                    }

                    if (isUpstreamCone) {
                      return (
                        <path
                          key={`e-${eKey}`}
                          d={pathD}
                          fill="none"
                          stroke={edgeStroke}
                          strokeWidth={1.6}
                          strokeOpacity={0.5}
                          strokeLinecap="round"
                        />
                      );
                    }

                    const isDeadBranch =
                      (isCleared && !isSourceCleared) || (isCurrent && !lane.reachable);

                    return (
                      <path
                        key={`e-${eKey}`}
                        d={pathD}
                        fill="none"
                        stroke={isDeadBranch ? '#202937' : '#3A4B63'}
                        strokeWidth={isDeadBranch ? 0.9 : 1.15}
                        strokeOpacity={isDeadBranch ? 0.22 : 0.34}
                        strokeDasharray={isDeadBranch ? '2.5 3.5' : undefined}
                        strokeLinecap="round"
                      />
                    );
                  });
                })}
              </g>
            );
          })}
        </svg>

        {/* Interactive Floor Rows & Organic 5-Track Nodes */}
        {orderedTopDown.map((node) => {
          const f = node.floor;
          const isCurrent = node.state === 'current';
          const isCleared = node.state === 'cleared';
          const clearedDiv = getClearedNodeDivision(node);
          const yBattle = getBattleY(f);
          const lanes = getSafeNodeLanes(node);
          const visualLanes = [...lanes].sort(
            (a, b) => (a.visualOrder ?? a.laneIndex) - (b.visualOrder ?? b.laneIndex)
          );

          return (
            <div
              key={`floor-${f}`}
              className="absolute left-0 right-0 flex items-center"
              style={{ top: yBattle - 18, height: 36 }}
            >
              {/* Left Floor Rail */}
              <div className="w-9 pr-1.5 flex flex-col items-end justify-center shrink-0 leading-none">
                <span
                  className={`font-mono text-[10px] tabular-nums inline-flex items-center gap-0.5 ${
                    isCurrent
                      ? 'text-[#67E8F9] font-bold'
                      : node.isMilestone
                        ? 'text-fuchsia-200 font-semibold'
                        : isCleared
                          ? 'text-emerald-300/90'
                          : 'text-[#778596]'
                  }`}
                >
                  {node.isMilestone && (
                    <Crown className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                  )}
                  <span>{String(f).padStart(2, '0')}</span>
                </span>
                {node.hasAugment && (
                  <span
                    className="mt-0.5 inline-flex items-center gap-0.5 text-[7.5px] font-mono text-emerald-300"
                    title={`Escolha de Augment no Andar ${f}`}
                  >
                    <Layers className="w-2 h-2 shrink-0" />
                    <span>AUG</span>
                  </span>
                )}
              </div>

              {/* Organic Positioned Reward Nodes */}
              <div className="relative h-full shrink-0" style={{ width: SVG_WIDTH }}>
                {visualLanes.map((lane) => {
                  const div = lane.division;
                  const theme = DIVISION_THEME[div];
                  const RewardIcon = theme.Icon;
                  const nKey = nodeKey(f, lane.laneIndex);
                  const nodeX = computeLaneNodeX(lane, SVG_WIDTH, isDetailed);
                  const eliteHere = isEliteLane(node, lane);

                  const chosenPast = isCleared && clearedDiv === div;
                  const isSelectedHere =
                    isCurrent && selectedDivision === div && lane.reachable;
                  const isFocusedHere =
                    activeTarget?.floor === f && activeTarget?.laneIndex === lane.laneIndex;
                  const isImmediateNext = forwardReach?.immediateNextKeys.has(nKey) ?? false;
                  const isFutureReachable =
                    !isImmediateNext && (forwardReach?.futureReachableKeys.has(nKey) ?? false);
                  const isBlockedCurrent = isCurrent && !lane.reachable;

                  let nodeColorClass: string;
                  if (chosenPast) {
                    nodeColorClass = theme.clearedNodeClass;
                  } else if (isSelectedHere) {
                    nodeColorClass = theme.selectedNodeClass;
                  } else if (isFocusedHere) {
                    nodeColorClass = theme.inspectedNodeClass;
                  } else if (isBlockedCurrent) {
                    nodeColorClass =
                      'border-[#1E2633] bg-[#090C11] text-[#455160] opacity-45';
                  } else if (isCurrent) {
                    nodeColorClass = theme.availableCurrentClass;
                  } else if (isCleared) {
                    nodeColorClass =
                      'border-[#1C2330] bg-[#090D13] text-[#394554] opacity-30';
                  } else if (isImmediateNext) {
                    nodeColorClass = theme.immediateNextClass;
                  } else if (isFutureReachable) {
                    nodeColorClass = theme.futureReachableClass;
                  } else if (isDefeated && f === currentFloor) {
                    nodeColorClass = 'border-rose-500/50 bg-[#1B1014] text-rose-300/80';
                  } else {
                    nodeColorClass =
                      'border-[#273242] bg-[#0C1119] text-[#667587] opacity-55 hover:opacity-90 hover:border-[#495A72]';
                  }

                  const sizeClass = isDetailed
                    ? isSelectedHere || isFocusedHere
                      ? 'w-8 h-8'
                      : isCurrent || chosenPast || isImmediateNext
                        ? 'w-7 h-7'
                        : 'w-6 h-6'
                    : isSelectedHere || isFocusedHere
                      ? 'w-7 h-7'
                      : isCurrent || chosenPast || isImmediateNext
                        ? 'w-6 h-6'
                        : 'w-5 h-5';

                  const iconSizeClass = isDetailed
                    ? isSelectedHere || isFocusedHere
                      ? 'w-4 h-4'
                      : 'w-3.5 h-3.5'
                    : isSelectedHere || isFocusedHere
                      ? 'w-3.5 h-3.5'
                      : 'w-3 h-3';

                  const showEliteMark =
                    eliteHere && !chosenPast && !isBlockedCurrent && !isCleared;

                  const statusAria = chosenPast
                    ? ' (vencido)'
                    : isBlockedCurrent
                      ? ' (bloqueada pela rota)'
                      : isSelectedHere
                        ? ' (selecionada)'
                        : isCurrent
                          ? ' (disponível neste andar)'
                          : isImmediateNext
                            ? ' (próximo destino)'
                            : '';

                  return (
                    <button
                      key={`battle-${f}-${div}`}
                      type="button"
                      data-testid={`map-node-${f}-${div}`}
                      data-xslot={lane.xSlot ?? lane.laneIndex * 2}
                      data-visual-order={lane.visualOrder ?? lane.laneIndex}
                      aria-label={`Andar ${f} · ${theme.label}${node.isMilestone ? ' · Chefe com Mega' : eliteHere ? ' · Elite (+moedas)' : ''}${statusAria}`}
                      onClick={() => handleNodeClick(node, lane)}
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border flex items-center justify-center transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38C8E8] ${sizeClass} ${nodeColorClass} ${
                        showEliteMark && !isSelectedHere && !isFocusedHere
                          ? 'outline outline-1 outline-offset-1 outline-rose-400/55'
                          : ''
                      }`}
                      style={{ left: nodeX }}
                    >
                      {chosenPast ? (
                        <Check className={iconSizeClass} />
                      ) : isBlockedCurrent ? (
                        <Lock className="w-2.5 h-2.5" />
                      ) : (
                        <RewardIcon className={iconSizeClass} />
                      )}

                      {/* Corner Crown mark on Milestone Bosses */}
                      {node.isMilestone && !chosenPast && !isBlockedCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#120E1A] border border-fuchsia-400/75 flex items-center justify-center"
                        >
                          <Crown className="w-2 h-2 text-amber-300" />
                        </span>
                      )}

                      {/* Corner Flame mark on Elite (hard) nodes for Risk vs. Reward readability */}
                      {showEliteMark && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#1B0D12] border border-rose-400/80 flex items-center justify-center"
                        >
                          <Flame className="w-2 h-2 text-rose-400" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Marginal Cue */}
              <div className="flex-1 min-w-0 pr-1 flex items-center justify-end">
                {isCurrent ? (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-semibold uppercase tracking-[0.04em] text-[#67E8F9] whitespace-nowrap">
                    <ArrowUp className="w-2.5 h-2.5 shrink-0" />
                    <span>Você</span>
                  </span>
                ) : f === totalFloors ? (
                  <span className="text-[8.5px] font-mono font-semibold uppercase tracking-[0.04em] text-amber-300 whitespace-nowrap">
                    Topo
                  </span>
                ) : node.isMilestone ? (
                  <span className="text-[8.5px] font-mono uppercase tracking-[0.04em] text-fuchsia-300/90 whitespace-nowrap">
                    Chefe
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const inspectedTheme = inspectedInfo
    ? DIVISION_THEME[inspectedInfo.lane.division]
    : null;
  const InspectedIcon = inspectedTheme?.Icon;

  const inspectedStatusLabel = inspectedInfo
    ? inspectedInfo.node.state === 'cleared'
      ? inspectedInfo.lane.cleared
        ? 'Vencida'
        : 'Passado'
      : inspectedInfo.node.state === 'current'
        ? !inspectedInfo.lane.reachable
          ? 'Bloqueada'
          : selectedDivision === inspectedInfo.lane.division
            ? 'Selecionada'
            : 'Disponível'
        : forwardReach?.immediateNextKeys.has(
              nodeKey(inspectedInfo.node.floor, inspectedInfo.lane.laneIndex)
            )
          ? 'Próximo passo'
          : 'Futura'
    : '';

  return (
    <aside className="gls-panel overflow-hidden flex flex-col xl:h-full">
      {/* Signature GLS rainbow prism hairline */}
      <div className="h-[2px] w-full gls-rainbow-line shrink-0" />

      {/* Clean Progress Header */}
      <div className="px-3.5 py-2.5 border-b border-[#222B36] flex items-center justify-between gap-2 shrink-0 bg-[#0D1219]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-semibold text-[#F0F2F5] truncate">
              Mapa da Escalada
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#67E8F9] tabular-nums whitespace-nowrap">
              {isVictory
                ? `${totalFloors}/${totalFloors}`
                : `Andar ${String(currentFloor).padStart(2, '0')}/${totalFloors}`}
            </span>
          </div>
          <div className="mt-1.5 h-1 w-full rounded-full bg-[#1A222E] overflow-hidden">
            <div
              className="h-full gls-rainbow-line transition-all duration-300"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
        </div>

        {compactOnMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#28313C] bg-[#0B0E14] text-[11px] font-medium text-[#C3CCD6] hover:text-[#F0F2F5] cursor-pointer shrink-0"
          >
            <span>{mobileOpen ? 'Ocultar' : 'Mapa'}</span>
            {mobileOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      <div
        className={
          compactOnMobile && !mobileOpen
            ? 'hidden lg:flex lg:flex-1 lg:min-h-0 lg:flex-col'
            : 'flex flex-1 min-h-0 flex-col'
        }
      >
        {/* Compact Reward & Risk Key Strip (replaces rigid 3-column table header) */}
        <div className="px-3 py-1.5 border-b border-[#1D2532] bg-[#0A0E15] flex items-center justify-between gap-1.5 text-[10px] shrink-0">
          {TOWER_DIVISIONS.map((div) => {
            const theme = DIVISION_THEME[div];
            const Icon = theme.Icon;
            const isSelectedCol = selectedDivision === div;
            return (
              <span
                key={`key-${div}`}
                className={`inline-flex items-center gap-1 whitespace-nowrap ${theme.textClass} ${
                  isSelectedCol ? 'font-semibold opacity-100' : 'opacity-85'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{theme.shortLabel}</span>
              </span>
            );
          })}
          <span className="inline-flex items-center gap-1 text-rose-300/90 whitespace-nowrap">
            <Flame className="w-3 h-3 text-rose-400 shrink-0" />
            <span>Elite</span>
          </span>
        </div>

        {mapBody}

        {/* Descriptive Inspector: What You Win + Risk Cue + Where It Leads Next */}
        {inspectedInfo && inspectedTheme && InspectedIcon ? (
          <div
            className="px-3.5 py-2.5 border-t border-[#222B36] bg-[#0A0E15] space-y-1.5 text-[11px] shrink-0"
            data-testid="tower-map-inspector"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`font-semibold truncate inline-flex items-center gap-1.5 ${inspectedTheme.textClass}`}
              >
                <InspectedIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Andar {String(inspectedInfo.node.floor).padStart(2, '0')} ·{' '}
                  {inspectedInfo.summary.rewardHeadline}
                </span>
              </span>
              <span
                className={`font-mono text-[9.5px] uppercase tracking-[0.04em] shrink-0 ${
                  inspectedStatusLabel === 'Selecionada'
                    ? 'text-[#67E8F9]'
                    : inspectedStatusLabel === 'Vencida'
                      ? 'text-emerald-300'
                      : inspectedStatusLabel === 'Bloqueada'
                        ? 'text-[#697687]'
                        : 'text-[#96A3B2]'
                }`}
              >
                {inspectedStatusLabel}
              </span>
            </div>

            <div className="text-[10.5px] text-[#C8D1DC] leading-snug flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>{inspectedInfo.summary.rewardDetail}</span>
              {inspectedInfo.summary.coinsText && (
                <>
                  <span aria-hidden="true" className="text-[#4F5D6E]">
                    ·
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {inspectedInfo.summary.coinsText}
                  </span>
                </>
              )}
              {inspectedInfo.summary.bonusCues.includes('elite') && (
                <>
                  <span aria-hidden="true" className="text-[#4F5D6E]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-rose-300 font-medium">
                    <Flame className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                    <span>Elite · +moedas</span>
                  </span>
                </>
              )}
              {inspectedInfo.summary.bonusCues.includes('milestone') && (
                <>
                  <span aria-hidden="true" className="text-[#4F5D6E]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-fuchsia-300 font-medium">
                    <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                    <span>Chefe + Mega</span>
                  </span>
                </>
              )}
              {inspectedInfo.summary.bonusCues.includes('augment') && (
                <>
                  <span aria-hidden="true" className="text-[#4F5D6E]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                    <Layers className="w-2.5 h-2.5 shrink-0" />
                    <span>Augment</span>
                  </span>
                </>
              )}
            </div>

            <div className="pt-1 border-t border-[#1A222E] flex items-center justify-between gap-2 text-[10px]">
              {inspectedInfo.summary.isFinalFloor ? (
                <span className="text-amber-300 font-medium inline-flex items-center gap-1">
                  <Crown className="w-3 h-3 shrink-0" />
                  <span>Topo da Torre · Batalha Final</span>
                </span>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span className="text-[#7E8C9D] whitespace-nowrap">
                    Libera no {String(inspectedInfo.node.floor + 1).padStart(2, '0')}:
                  </span>
                  {inspectedInfo.orderedNextDivisions.map((nextDiv, idx) => {
                    const nextTheme = DIVISION_THEME[nextDiv];
                    const NextIcon = nextTheme.Icon;
                    return (
                      <React.Fragment key={`next-${nextDiv}-${idx}`}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-[#495768]">
                            ·
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${nextTheme.textClass}`}
                        >
                          <NextIcon className="w-2.5 h-2.5 shrink-0" />
                          <span>{nextTheme.shortLabel}</span>
                        </span>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            className="px-3.5 py-2.5 border-t border-[#222B36] bg-[#0A0E15] text-[10.5px] text-[#8E9BAA] shrink-0"
            data-testid="tower-map-inspector"
          >
            Escolha uma batalha no Andar {String(currentFloor).padStart(2, '0')} para destacar a rota e os próximos destinos.
          </div>
        )}

        {/* Minimal Uncluttered Symbol Legend */}
        <div className="px-3.5 py-1.5 border-t border-[#1A222E] bg-[#080B10] flex items-center justify-between gap-2 text-[9.5px] font-mono text-[#7E8C9D] shrink-0">
          <span className="inline-flex items-center gap-1">
            <Check className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
            <span>Vencida</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Crown className="w-2.5 h-2.5 text-amber-400 shrink-0" />
            <span>Chefe + Mega</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Layers className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
            <span>Augment</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-2.5 h-2.5 text-[#586575] shrink-0" />
            <span>Fechada</span>
          </span>
        </div>
      </div>
    </aside>
  );
};
