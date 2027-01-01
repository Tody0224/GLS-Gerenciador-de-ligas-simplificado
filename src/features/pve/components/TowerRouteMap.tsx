import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TowerSymbolLegend } from '../ui/TowerDesignSystem';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Crown,
  Flame,
  HelpCircle,
  Layers,
  Lock,
  Package,
  Sparkles,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEFormat,
  PvEShopDivision,
  PvETowerEnemyOption,
  PvETowerMapLane,
  PvETowerMapNode,
  PvETowerNodeKind,
} from '../../../domain/models/pve';
import {
  TOWER_DIVISIONS,
  computeClearedTrail,
  computeForwardReachableSet,
  computeLaneNodeX,
  edgeKey,
  getClearedLaneIndex,
  getNodeRewardSummary,
  getSafeNodeLanes,
  isEliteLane,
  isEventLane,
  isWorkshopLane,
  nodeKey,
} from '../../../domain/calculators/towerRouteGraph';

interface TowerRouteMapProps {
  mapNodes: PvETowerMapNode[];
  currentFloor: number;
  totalFloors: number;
  floorsCleared: number;
  format?: PvEFormat;
  enemyOptions?: PvETowerEnemyOption[];
  selectedLaneIndex?: number | null;
  selectedDivision?: PvEShopDivision | null;
  onSelectRoute?: (selection: { laneIndex: number; tier: PvEEnemyTier }) => void;
  onSelectTier?: (tier: PvEEnemyTier) => void;
  interactive?: boolean;
  isVictory?: boolean;
  isDefeated?: boolean;
  compactOnMobile?: boolean;
  variant?: 'compact' | 'detailed';
}

const FLOOR_STEP_COMPACT = 50;
const FLOOR_STEP_DETAILED = 58;
const TOP_PAD = 28;
const BOTTOM_PAD = 24;
const SVG_WIDTH_COMPACT = 204;
const SVG_WIDTH_DETAILED = 260;

type VisualToneKey = PvEShopDivision | 'workshop' | 'event' | 'milestone';

interface NodeToneTheme {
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

const NODE_TONE_THEME: Record<VisualToneKey, NodeToneTheme> = {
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
      'border-amber-400/75 bg-[#20170A] text-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.18)] hover:border-amber-300',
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
      'border-[#38C8E8]/85 bg-[#0B1E28] text-[#67E8F9] hover:bg-[#38C8E8]/20 hover:border-[#67E8F9] hover:scale-105',
    immediateNextClass:
      'border-[#67E8F9] bg-[#38C8E8]/25 text-[#CCF5FE] shadow-[0_0_12px_rgba(56,200,232,0.4)]',
    futureReachableClass:
      'border-[#38C8E8]/75 bg-[#0C1B26] text-[#67E8F9] shadow-[0_0_8px_rgba(56,200,232,0.18)] hover:border-[#67E8F9]',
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
      'border-violet-400/85 bg-[#171128] text-violet-300 hover:bg-violet-500/20 hover:border-violet-300 hover:scale-105',
    immediateNextClass:
      'border-violet-300 bg-violet-500/25 text-violet-100 shadow-[0_0_12px_rgba(167,139,250,0.38)]',
    futureReachableClass:
      'border-violet-400/75 bg-[#161126] text-violet-300 shadow-[0_0_8px_rgba(167,139,250,0.18)] hover:border-violet-300',
    inspectedNodeClass:
      'border-violet-300 bg-violet-500/25 text-violet-100 ring-2 ring-violet-400/45 scale-105',
    clearedNodeClass:
      'border-emerald-400/90 bg-violet-500/25 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.25)]',
  },
  workshop: {
    stroke: '#10B981',
    softStroke: '#34D399',
    label: 'Oficina de Campo',
    shortLabel: 'Oficina',
    Icon: Wrench,
    textClass: 'text-emerald-300',
    selectedNodeClass:
      'border-emerald-300 bg-emerald-500/30 text-emerald-50 ring-2 ring-emerald-400/60 shadow-[0_0_16px_rgba(16,185,129,0.5)] scale-110',
    availableCurrentClass:
      'border-emerald-400/85 bg-[#082019] text-emerald-300 hover:bg-emerald-500/25 hover:border-emerald-300 hover:scale-105',
    immediateNextClass:
      'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.38)]',
    futureReachableClass:
      'border-emerald-400/75 bg-[#091E18] text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.18)] hover:border-emerald-300',
    inspectedNodeClass:
      'border-emerald-300 bg-emerald-500/25 text-emerald-50 ring-2 ring-emerald-400/45 scale-105',
    clearedNodeClass:
      'border-emerald-300 bg-emerald-500/30 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.3)]',
  },
  event: {
    stroke: '#EC4899',
    softStroke: '#F472B6',
    label: 'Evento Misterioso',
    shortLabel: 'Evento',
    Icon: HelpCircle,
    textClass: 'text-pink-300',
    selectedNodeClass:
      'border-pink-300 bg-pink-500/30 text-pink-50 ring-2 ring-pink-400/60 shadow-[0_0_16px_rgba(236,72,153,0.48)] scale-110',
    availableCurrentClass:
      'border-pink-400/85 bg-[#240D1B] text-pink-300 hover:bg-pink-500/25 hover:border-pink-300 hover:scale-105',
    immediateNextClass:
      'border-pink-300 bg-pink-500/25 text-pink-100 shadow-[0_0_12px_rgba(236,72,153,0.38)]',
    futureReachableClass:
      'border-pink-400/75 bg-[#200E19] text-pink-300 shadow-[0_0_8px_rgba(236,72,153,0.18)] hover:border-pink-300',
    inspectedNodeClass:
      'border-pink-300 bg-pink-500/25 text-pink-50 ring-2 ring-pink-400/45 scale-105',
    clearedNodeClass:
      'border-emerald-400/90 bg-pink-500/25 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.25)]',
  },
  milestone: {
    stroke: '#E879F9',
    softStroke: '#F5D0FE',
    label: 'Chefe do Ato',
    shortLabel: 'Chefe',
    Icon: Crown,
    textClass: 'text-fuchsia-200',
    selectedNodeClass:
      'border-amber-300 bg-fuchsia-500/35 text-amber-200 ring-2 ring-fuchsia-400/70 shadow-[0_0_20px_rgba(232,121,249,0.6)] scale-110',
    availableCurrentClass:
      'border-fuchsia-400 bg-[#22102B] text-amber-300 hover:bg-fuchsia-500/30 hover:border-amber-300 hover:scale-105 shadow-[0_0_14px_rgba(232,121,249,0.35)]',
    immediateNextClass:
      'border-fuchsia-300 bg-fuchsia-500/30 text-amber-200 shadow-[0_0_14px_rgba(232,121,249,0.45)]',
    futureReachableClass:
      'border-fuchsia-400/80 bg-[#1D0F27] text-amber-300 shadow-[0_0_10px_rgba(232,121,249,0.22)] hover:border-fuchsia-300',
    inspectedNodeClass:
      'border-amber-300 bg-fuchsia-500/30 text-amber-100 ring-2 ring-fuchsia-400/55 scale-105',
    clearedNodeClass:
      'border-emerald-400 bg-fuchsia-500/30 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.35)]',
  },
};

const ALL_TONE_KEYS: readonly VisualToneKey[] = [
  'items',
  'moves',
  'abilities',
  'workshop',
  'event',
  'milestone',
] as const;

const resolveLaneToneKey = (
  node: Pick<PvETowerMapNode, 'isMilestone'>,
  lane: Pick<PvETowerMapLane, 'nodeKind' | 'division'>
): VisualToneKey => {
  if (lane.nodeKind === 'workshop') return 'workshop';
  if (lane.nodeKind === 'event') return 'event';
  if (node.isMilestone || lane.nodeKind === 'milestone') return 'milestone';
  return lane.division || 'moves';
};

export const TowerRouteMap: React.FC<TowerRouteMapProps> = ({
  mapNodes,
  currentFloor,
  totalFloors,
  floorsCleared,
  format,
  enemyOptions = [],
  selectedLaneIndex = null,
  selectedDivision = null,
  onSelectRoute,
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
  const wrapperMaxWidth = isDetailed ? 344 : 284;
  const baseNodeRadius = isDetailed ? 14 : 12;
  const bossNodeRadius = isDetailed ? 18 : 16;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [inspectedTarget, setInspectedTarget] = useState<{
    floor: number;
    laneIndex: number;
  } | null>(null);
  const [hoveredNodeState, setHoveredNodeState] = useState<{
    floor: number;
    laneIndex: number;
    rect: DOMRect;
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

  const currentFloorNode = nodeByFloor.get(currentFloor) || null;
  const currentFloorLanes = useMemo(
    () => (currentFloorNode ? getSafeNodeLanes(currentFloorNode) : []),
    [currentFloorNode]
  );

  // Resolve active selected lane index on currentFloor (prefer explicit selectedLaneIndex)
  const resolvedSelectedLaneIndex = useMemo<number | null>(() => {
    if (
      typeof selectedLaneIndex === 'number' &&
      currentFloorLanes.some((l) => l.laneIndex === selectedLaneIndex && l.reachable)
    ) {
      return selectedLaneIndex;
    }
    const serverSelected = currentFloorLanes.find((l) => l.selected && l.reachable);
    if (serverSelected) return serverSelected.laneIndex;
    if (selectedDivision) {
      const matchDiv = currentFloorLanes.find(
        (l) => l.division === selectedDivision && l.reachable
      );
      if (matchDiv) return matchDiv.laneIndex;
    }
    return null;
  }, [selectedLaneIndex, selectedDivision, currentFloorLanes]);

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

    const handleScroll = () => setHoveredNodeState(null);
    container.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      container.removeEventListener('scroll', handleScroll);
    };
  }, [currentFloor, totalFloors, safeNodes.length, mobileOpen, FLOOR_STEP]);

  useEffect(() => {
    if (resolvedSelectedLaneIndex !== null) {
      setInspectedTarget({ floor: currentFloor, laneIndex: resolvedSelectedLaneIndex });
      return;
    }
    setInspectedTarget(null);
  }, [currentFloor, resolvedSelectedLaneIndex]);

  const optionByLaneIndex = useMemo(() => {
    const map = new Map<number, PvETowerEnemyOption>();
    enemyOptions.forEach((opt, idx) => {
      const lIdx = typeof opt.laneIndex === 'number' ? opt.laneIndex : idx;
      map.set(lIdx, opt);
    });
    return map;
  }, [enemyOptions]);

  const clearedTrail = useMemo(() => computeClearedTrail(safeNodes), [safeNodes]);

  // Route highlights strictly follow the chosen route or explicit click — never mouse hover
  const activeTarget = useMemo(() => {
    if (inspectedTarget) return inspectedTarget;
    if (resolvedSelectedLaneIndex !== null) {
      return { floor: currentFloor, laneIndex: resolvedSelectedLaneIndex };
    }
    return null;
  }, [inspectedTarget, currentFloor, resolvedSelectedLaneIndex]);

  const forwardReach = useMemo(() => {
    if (!activeTarget) return null;
    return computeForwardReachableSet(safeNodes, activeTarget.floor, activeTarget.laneIndex);
  }, [safeNodes, activeTarget]);

  const selectedCurrentReach = useMemo(() => {
    if (resolvedSelectedLaneIndex === null) return null;
    if (
      activeTarget &&
      activeTarget.floor === currentFloor &&
      activeTarget.laneIndex === resolvedSelectedLaneIndex
    ) {
      return null;
    }
    return computeForwardReachableSet(safeNodes, currentFloor, resolvedSelectedLaneIndex);
  }, [safeNodes, currentFloor, resolvedSelectedLaneIndex, activeTarget]);

  const hoveredInfo = useMemo(() => {
    if (!hoveredNodeState) return null;
    const node = nodeByFloor.get(hoveredNodeState.floor) || null;
    if (!node) return null;
    const lanes = getSafeNodeLanes(node);
    const lane =
      lanes.find((l) => l.laneIndex === hoveredNodeState.laneIndex) || lanes[0];
    if (!lane) return null;
    const enemyOpt =
      node.floor === currentFloor ? optionByLaneIndex.get(lane.laneIndex) || null : null;
    const upperNode = nodeByFloor.get(node.floor + 1) || null;
    const summary = getNodeRewardSummary(node, lane, totalFloors, enemyOpt, upperNode);
    const toneKey = resolveLaneToneKey(node, lane);
    return { node, lane, enemyOpt, summary, toneKey, rect: hoveredNodeState.rect };
  }, [hoveredNodeState, nodeByFloor, currentFloor, optionByLaneIndex, totalFloors]);

  const handleNodeClick = (node: PvETowerMapNode, lane: PvETowerMapLane) => {
    if (node.state === 'current') {
      if (interactive && lane.reachable) {
        const opt = optionByLaneIndex.get(lane.laneIndex);
        if (!opt || opt.reachable !== false) {
          setInspectedTarget({ floor: node.floor, laneIndex: lane.laneIndex });
          if (onSelectRoute) {
            onSelectRoute({ laneIndex: lane.laneIndex, tier: opt?.tier ?? lane.tier });
          } else if (onSelectTier && opt) {
            onSelectTier(opt.tier);
          }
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
        {/* Act Dividers, Current Floor Band, and Boss Floor Aura */}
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
                  data-testid="tower-map-current-floor-band"
                  className="absolute left-0 right-0 rounded-sm border-y border-[#38C8E8]/70 border-l-[3px] border-l-[#38C8E8] bg-gradient-to-r from-[#38C8E8]/[0.22] via-[#38C8E8]/[0.13] to-[#38C8E8]/[0.06] shadow-[inset_0_0_0_1px_rgba(56,200,232,0.18)] pointer-events-none"
                  style={{ top: yBattle - 21, height: 42 }}
                />
              )}

              {!isCurrent && node.isMilestone && (
                <div
                  className="absolute left-0 right-0 rounded-sm border-y border-fuchsia-400/20 bg-gradient-to-r from-transparent via-fuchsia-500/[0.09] to-transparent pointer-events-none"
                  style={{ top: yBattle - 20, height: 40 }}
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Planar Straight-Edge SVG Graph Layer (Zero Crossings) */}
        <svg
          width={SVG_WIDTH}
          height={svgHeight}
          viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
          className="absolute left-9 top-0 pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            {ALL_TONE_KEYS.map((tone) => (
              <marker
                key={`arrow-${tone}`}
                id={`${uid}-arrow-${tone}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 1.5 1.5 L 8.5 5 L 1.5 8.5 z" fill={NODE_TONE_THEME[tone].softStroke} />
              </marker>
            ))}

            {ALL_TONE_KEYS.map((src) =>
              ALL_TONE_KEYS.map((dst) => (
                <linearGradient
                  key={`grad-${src}-${dst}`}
                  id={`${uid}-grad-${src}-${dst}`}
                  x1="0%"
                  y1="100%"
                  x2="0%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor={NODE_TONE_THEME[src].stroke} />
                  <stop offset="100%" stopColor={NODE_TONE_THEME[dst].softStroke} />
                </linearGradient>
              ))
            )}
          </defs>

          {/* Boss Convergence Halo on Single-Boss Milestone Floors (5, 10, 15) */}
          {orderedTopDown.map((node) => {
            if (!node.isMilestone) return null;
            const yGate = getBattleY(node.floor);
            const lanes = getSafeNodeLanes(node);
            const xs = lanes.map((l) => computeLaneNodeX(l, SVG_WIDTH, isDetailed));
            if (lanes.length === 1) {
              return (
                <circle
                  key={`gate-${node.floor}`}
                  cx={xs[0]}
                  cy={yGate}
                  r={isDetailed ? 24 : 20}
                  fill="rgba(217, 70, 239, 0.08)"
                  stroke="rgba(232, 121, 249, 0.34)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              );
            }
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

          {/* Planar DAG straight radial edges connecting floor f -> floor f+1 */}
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
            const clearedLaneIdx = getClearedLaneIndex(node);
            const srcRadius =
              node.isMilestone && lanes.length === 1 ? bossNodeRadius : baseNodeRadius;
            const dstRadius =
              upperNode.isMilestone && upperLanes.length === 1 ? bossNodeRadius : baseNodeRadius;

            return (
              <g key={`edges-${f}`}>
                {lanes.map((lane) => {
                  const srcTone = resolveLaneToneKey(node, lane);
                  const x1 = computeLaneNodeX(lane, SVG_WIDTH, isDetailed);
                  const nextIndices =
                    Array.isArray(lane.nextLanes) && lane.nextLanes.length > 0
                      ? lane.nextLanes
                      : upperLanes.length === 1
                        ? [0]
                        : [Math.min(lane.laneIndex, upperLanes.length - 1)];

                  const isSourceCleared = isCleared && clearedLaneIdx === lane.laneIndex;

                  return nextIndices.map((targetIdx) => {
                    const targetLane = upperLanes[targetIdx];
                    if (!targetLane) return null;
                    const dstTone = resolveLaneToneKey(upperNode, targetLane);
                    const x2 = computeLaneNodeX(targetLane, SVG_WIDTH, isDetailed);
                    const eKey = edgeKey(f, lane.laneIndex, targetIdx);

                    const isClearedStep = clearedTrail.clearedEdgeKeys.has(eKey);
                    const isClearedToCurrent =
                      isSourceCleared && upperNode.state === 'current' && targetLane.reachable;
                    const isClearedToSelectedCurrent =
                      isClearedToCurrent && resolvedSelectedLaneIndex === targetLane.laneIndex;
                    const isImmediateNext = forwardReach?.immediateEdgeKeys.has(eKey) ?? false;
                    const isUpstreamCone = forwardReach?.upstreamEdgeKeys.has(eKey) ?? false;
                    const isSelectedCurrentImmediate =
                      selectedCurrentReach?.immediateEdgeKeys.has(eKey) ?? false;

                    const dx = x2 - x1;
                    const dy = yTo - yFrom;
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist;
                    const uy = dy / dist;
                    const startTrim = srcRadius + 1.5;
                    const endTrim =
                      dstRadius + (isImmediateNext || isSelectedCurrentImmediate ? 4.5 : 1.5);
                    const sx = x1 + ux * startTrim;
                    const sy = yFrom + uy * startTrim;
                    const ex = x2 - ux * endTrim;
                    const ey = yTo - uy * endTrim;
                    const pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;

                    const useSolidStroke = Math.abs(x1 - x2) < 1 || srcTone === dstTone;
                    const edgeStroke = useSolidStroke
                      ? NODE_TONE_THEME[dstTone].softStroke
                      : `url(#${uid}-grad-${srcTone}-${dstTone})`;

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
                            markerEnd={`url(#${uid}-arrow-${dstTone})`}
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
                          markerEnd={`url(#${uid}-arrow-${dstTone})`}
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
                        <g key={`e-${eKey}`}>
                          <path
                            d={pathD}
                            fill="none"
                            stroke={edgeStroke}
                            strokeWidth={4.5}
                            strokeOpacity={0.14}
                            strokeLinecap="round"
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={edgeStroke}
                            strokeWidth={1.9}
                            strokeOpacity={0.86}
                            strokeLinecap="round"
                          />
                        </g>
                      );
                    }

                    const isDeadBranch =
                      (isCleared && !isClearedStep && !isClearedToCurrent) ||
                      (isCurrent && !lane.reachable);

                    return (
                      <path
                        key={`e-${eKey}`}
                        d={pathD}
                        fill="none"
                        stroke={isDeadBranch ? '#3A4B63' : edgeStroke}
                        strokeWidth={isDeadBranch ? 1.25 : 1.6}
                        strokeOpacity={isDeadBranch ? 0.62 : 0.76}
                        strokeLinecap="round"
                      />
                    );
                  });
                })}
              </g>
            );
          })}
        </svg>

        {/* Interactive Floor Rows & Variable-Width 5-Track Nodes */}
        {orderedTopDown.map((node) => {
          const f = node.floor;
          const isCurrent = node.state === 'current';
          const isCleared = node.state === 'cleared';
          const clearedLaneIdx = getClearedLaneIndex(node);
          const yBattle = getBattleY(f);
          const lanes = getSafeNodeLanes(node);
          const isSingleBossRow = node.isMilestone && lanes.length === 1;
          const visualLanes = [...lanes].sort(
            (a, b) => (a.visualOrder ?? a.laneIndex) - (b.visualOrder ?? b.laneIndex)
          );

          return (
            <div
              key={`floor-${f}`}
              className="absolute left-0 right-0 flex items-center"
              style={{ top: yBattle - 20, height: 40 }}
            >
              {/* Left Floor Rail */}
              <div className="w-9 pr-1 flex flex-col items-end justify-center shrink-0 leading-none">
                <span
                  data-testid={isCurrent ? 'tower-map-current-floor-badge' : undefined}
                  className={`font-mono text-[10px] tabular-nums inline-flex items-center gap-0.5 ${
                    isCurrent
                      ? 'px-1.5 py-0.5 rounded-sm bg-[#38C8E8] text-[#080A0E] font-extrabold shadow-[0_0_10px_rgba(56,200,232,0.35)]'
                      : node.isMilestone
                        ? 'text-fuchsia-200 font-semibold'
                        : isCleared
                          ? 'text-emerald-300/90'
                          : 'text-[#778596]'
                  }`}
                >
                  {node.isMilestone && (
                    <Crown
                      className={`w-2.5 h-2.5 shrink-0 ${
                        isCurrent ? 'text-[#080A0E]' : 'text-amber-400'
                      }`}
                    />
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

              {/* Positioned Nodes (1..5 per floor) */}
              <div className="relative h-full shrink-0" style={{ width: SVG_WIDTH }}>
                {visualLanes.map((lane) => {
                  const toneKey = resolveLaneToneKey(node, lane);
                  const theme = NODE_TONE_THEME[toneKey];
                  const RewardIcon = theme.Icon;
                  const nKey = nodeKey(f, lane.laneIndex);
                  const nodeX = computeLaneNodeX(lane, SVG_WIDTH, isDetailed);
                  const eliteHere = isEliteLane(node, lane);
                  const workshopHere = isWorkshopLane(lane);
                  const eventHere = isEventLane(lane);

                  const chosenPast = isCleared && clearedLaneIdx === lane.laneIndex;
                  const isSelectedHere =
                    isCurrent && resolvedSelectedLaneIndex === lane.laneIndex && lane.reachable;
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
                      'border-[#2D3A4E] bg-[#0C1119] text-[#6D7C8F]';
                  } else if (isCurrent) {
                    nodeColorClass = theme.availableCurrentClass;
                  } else if (isCleared) {
                    nodeColorClass =
                      'border-[#2D3A4E] bg-[#0C1119] text-[#6D7C8F] hover:border-[#4B5E78] hover:text-[#96A6BA]';
                  } else if (isImmediateNext) {
                    nodeColorClass = theme.immediateNextClass;
                  } else if (isFutureReachable) {
                    nodeColorClass = theme.futureReachableClass;
                  } else if (isDefeated && f === currentFloor) {
                    nodeColorClass = 'border-rose-500/60 bg-[#1B1014] text-rose-300';
                  } else {
                    nodeColorClass = theme.futureReachableClass;
                  }

                  const sizeClass = isSingleBossRow
                    ? isDetailed
                      ? 'w-9 h-9'
                      : 'w-8 h-8'
                    : isDetailed
                      ? 'w-7 h-7'
                      : 'w-6 h-6';

                  const iconSizeClass = isSingleBossRow
                    ? isDetailed
                      ? 'w-5 h-5'
                      : 'w-4 h-4'
                    : isDetailed
                      ? 'w-3.5 h-3.5'
                      : 'w-3 h-3';

                  const showEliteMark =
                    eliteHere && !chosenPast && !isBlockedCurrent && !isCleared;

                  const statusAria = chosenPast
                    ? ' (concluído)'
                    : isBlockedCurrent
                      ? ' (bloqueada pela rota)'
                      : isSelectedHere
                        ? ' (selecionada)'
                        : isCurrent
                          ? ' (disponível neste andar)'
                          : isImmediateNext
                            ? ' (próximo destino)'
                            : '';

                  const kindAria = isSingleBossRow
                    ? ' · Chefe do Ato com Mega'
                    : workshopHere
                      ? ' · Oficina segura sem batalha'
                      : eventHere
                        ? ' · Evento de risco e recompensa'
                        : eliteHere
                          ? ' · Elite (+moedas)'
                          : '';

                  return (
                    <button
                      key={`battle-${f}-${lane.laneIndex}`}
                      type="button"
                      data-testid={`map-node-${f}-${lane.laneIndex}`}
                      data-node-kind={lane.nodeKind || 'standard'}
                      data-xslot={lane.xSlot ?? lane.laneIndex * 2}
                      data-visual-order={lane.visualOrder ?? lane.laneIndex}
                      aria-label={`Andar ${f} · ${theme.label}${kindAria}${statusAria}`}
                      onClick={() => handleNodeClick(node, lane)}
                      onMouseEnter={(e) => {
                        setHoveredNodeState({
                          floor: f,
                          laneIndex: lane.laneIndex,
                          rect: e.currentTarget.getBoundingClientRect(),
                        });
                      }}
                      onMouseLeave={() => setHoveredNodeState(null)}
                      onFocus={(e) => {
                        setHoveredNodeState({
                          floor: f,
                          laneIndex: lane.laneIndex,
                          rect: e.currentTarget.getBoundingClientRect(),
                        });
                      }}
                      onBlur={() => setHoveredNodeState(null)}
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border flex items-center justify-center transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38C8E8] ${sizeClass} ${nodeColorClass} ${
                        isCurrent && lane.reachable && !isSelectedHere && !isFocusedHere
                          ? 'ring-2 ring-[#38C8E8]/55 ring-offset-1 ring-offset-[#0A1520]'
                          : ''
                      } ${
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

                      {/* Corner Flame mark on Elite (hard) nodes */}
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
                  <span
                    data-testid="tower-map-current-floor-marker"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm border border-[#38C8E8]/85 bg-[#0A2230] text-[#67E8F9] text-[8.5px] font-mono font-bold uppercase tracking-[0.05em] whitespace-nowrap shadow-[0_0_10px_rgba(56,200,232,0.22)]"
                  >
                    <ChevronLeft className="w-2.5 h-2.5 shrink-0 -ml-0.5" />
                    <span>AQUI</span>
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

  const hoveredTheme = hoveredInfo
    ? NODE_TONE_THEME[hoveredInfo.toneKey]
    : null;
  const HoveredIcon = hoveredTheme?.Icon;

  const hoveredStatusLabel = hoveredInfo
    ? hoveredInfo.node.state === 'cleared'
      ? hoveredInfo.lane.cleared
        ? 'Concluída'
        : 'Passado'
      : hoveredInfo.node.state === 'current'
        ? !hoveredInfo.lane.reachable
          ? 'Bloqueada'
          : resolvedSelectedLaneIndex === hoveredInfo.lane.laneIndex
            ? 'Selecionada'
            : 'Disponível'
        : forwardReach?.immediateNextKeys.has(
              nodeKey(hoveredInfo.node.floor, hoveredInfo.lane.laneIndex)
            )
          ? 'Próximo passo'
          : 'Futura'
    : '';

  const resolveDestinationTone = (dest: {
    division: PvEShopDivision;
    nodeKind: PvETowerNodeKind;
  }): VisualToneKey => {
    if (dest.nodeKind === 'workshop') return 'workshop';
    if (dest.nodeKind === 'event') return 'event';
    if (dest.nodeKind === 'milestone') return 'milestone';
    return dest.division;
  };

  const tooltipCard =
    hoveredInfo && hoveredTheme && HoveredIcon && typeof document !== 'undefined'
      ? (() => {
          const CARD_W = 248;
          const MARGIN = 12;
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const placeRight = hoveredInfo.rect.right + 10 + CARD_W <= vw - MARGIN;
          const left = placeRight
            ? Math.min(vw - CARD_W - MARGIN, hoveredInfo.rect.right + 10)
            : Math.max(MARGIN, hoveredInfo.rect.left - CARD_W - 10);
          const estimatedH = 126;
          const idealTop = hoveredInfo.rect.top + hoveredInfo.rect.height / 2 - estimatedH / 2;
          const top = Math.max(MARGIN, Math.min(vh - estimatedH - MARGIN, idealTop));

          return createPortal(
            <div
              data-testid="tower-map-hover-card"
              role="tooltip"
              style={{ left, top, width: CARD_W }}
              className="fixed z-[90] pointer-events-none rounded-md border border-[#28313C] bg-[#0B0E14] shadow-[0_12px_32px_rgba(0,0,0,0.72)] p-2.5 space-y-1.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-semibold truncate inline-flex items-center gap-1.5 ${hoveredTheme.textClass}`}
                >
                  <HoveredIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Andar {String(hoveredInfo.node.floor).padStart(2, '0')} ·{' '}
                    {hoveredInfo.summary.rewardHeadline}
                  </span>
                </span>
                <span
                  className={`font-mono text-[9px] uppercase tracking-[0.04em] shrink-0 ${
                    hoveredStatusLabel === 'Selecionada'
                      ? 'text-[#67E8F9]'
                      : hoveredStatusLabel === 'Concluída'
                        ? 'text-emerald-300'
                        : hoveredStatusLabel === 'Bloqueada'
                          ? 'text-[#697687]'
                          : 'text-[#96A3B2]'
                  }`}
                >
                  {hoveredStatusLabel}
                </span>
              </div>

              <div className="text-[10.5px] text-[#C8D1DC] leading-snug flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>{hoveredInfo.summary.rewardDetail}</span>
                {hoveredInfo.summary.coinsText && (
                  <>
                    <span aria-hidden="true" className="text-[#4F5D6E]">
                      ·
                    </span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      {hoveredInfo.summary.coinsText}
                    </span>
                  </>
                )}
              </div>

              {(hoveredInfo.summary.bonusCues.includes('elite') ||
                hoveredInfo.summary.bonusCues.includes('milestone') ||
                hoveredInfo.summary.bonusCues.includes('augment')) && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                  {hoveredInfo.summary.bonusCues.includes('elite') && (
                    <span className="inline-flex items-center gap-0.5 text-rose-300 font-medium">
                      <Flame className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                      <span>Elite · +moedas</span>
                    </span>
                  )}
                  {hoveredInfo.summary.bonusCues.includes('milestone') && (
                    <span className="inline-flex items-center gap-1 text-fuchsia-300 font-medium">
                      <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                      <span>Chefe Único · Mega</span>
                    </span>
                  )}
                  {hoveredInfo.summary.bonusCues.includes('augment') && (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                      <Layers className="w-2.5 h-2.5 shrink-0" />
                      <span>Augment</span>
                    </span>
                  )}
                </div>
              )}

              <div className="pt-1 border-t border-[#1A222E] flex items-center gap-1.5 flex-wrap text-[10px]">
                {hoveredInfo.summary.isFinalFloor ? (
                  <span className="text-amber-300 font-medium inline-flex items-center gap-1">
                    <Crown className="w-3 h-3 shrink-0" />
                    <span>Topo da Torre · Batalha Final</span>
                  </span>
                ) : (
                  <>
                    <span className="text-[#7E8C9D] whitespace-nowrap">
                      Libera no {String(hoveredInfo.node.floor + 1).padStart(2, '0')}:
                    </span>
                    {hoveredInfo.summary.nextDestinations.map((dest, idx) => {
                      const destTone = resolveDestinationTone(dest);
                      const nextTheme = NODE_TONE_THEME[destTone];
                      const NextIcon = nextTheme.Icon;
                      return (
                        <React.Fragment key={`next-${dest.laneIndex}-${idx}`}>
                          {idx > 0 && (
                            <span aria-hidden="true" className="text-[#495768]">
                              ·
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${nextTheme.textClass}`}
                          >
                            <NextIcon className="w-2.5 h-2.5 shrink-0" />
                            <span>{dest.shortLabel}</span>
                          </span>
                        </React.Fragment>
                      );
                    })}
                  </>
                )}
              </div>
            </div>,
            document.body
          );
        })()
      : null;

  return (
    <aside className="gls-panel overflow-hidden flex flex-col xl:h-full">
      <div className="h-[2px] w-full gls-rainbow-line shrink-0" />

      {/* Progress Header */}
      <div className="px-3.5 py-2.5 border-b border-[#222B36] flex items-center justify-between gap-2 shrink-0 bg-[#0D1219]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-xs font-semibold text-[#F0F2F5] truncate">
                Mapa da Escalada
              </span>
              {format && (
                <span
                  className={`font-mono text-[10px] font-semibold uppercase tracking-[0.04em] whitespace-nowrap ${
                    format === 'doubles' ? 'text-violet-300' : 'text-[#67E8F9]'
                  }`}
                >
                  · {format === 'doubles' ? 'Doubles' : 'Singles'}
                </span>
              )}
            </div>
            <span
              className={`font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                format === 'doubles' ? 'text-violet-300' : 'text-[#67E8F9]'
              }`}
            >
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
        {/* Node Type Legend Strip */}
        <div className="px-2.5 py-2 border-b border-[#1D2532] bg-[#0A0E15] shrink-0">
          <TowerSymbolLegend />
        </div>

        {mapBody}
      </div>
      {tooltipCard}
    </aside>
  );
};
