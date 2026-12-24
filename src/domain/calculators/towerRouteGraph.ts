import {
  PvEShopDivision,
  PvETowerEnemyOption,
  PvETowerMapLane,
  PvETowerMapNode,
} from '../models/pve';

export const TOWER_DIVISIONS: readonly PvEShopDivision[] = [
  'items',
  'moves',
  'abilities',
] as const;

export const nodeKey = (floor: number, laneIndex: number): string =>
  `${floor}-${laneIndex}`;

export const edgeKey = (
  fromFloor: number,
  fromLaneIndex: number,
  toLaneIndex: number
): string => `${fromFloor}-${fromLaneIndex}->${toLaneIndex}`;

export const getClearedNodeDivision = (
  node: PvETowerMapNode
): PvEShopDivision | null => {
  if (node.state !== 'cleared') return null;
  const div = node.historyEntry?.shopDivision;
  if (div === 'items' || div === 'moves' || div === 'abilities') return div;
  const legacyTier = node.historyEntry?.tier;
  if (legacyTier === 'easy') return 'items';
  if (legacyTier === 'hard') return 'abilities';
  return 'moves';
};

export const getClearedLaneIndex = (node: PvETowerMapNode): number | null => {
  const div = getClearedNodeDivision(node);
  if (!div) return null;
  const idx = TOWER_DIVISIONS.indexOf(div);
  return idx >= 0 ? idx : null;
};

export const getSafeNodeLanes = (node: PvETowerMapNode): PvETowerMapLane[] => {
  if (Array.isArray(node.lanes) && node.lanes.length === 3) {
    return node.lanes;
  }
  const clearedDiv = getClearedNodeDivision(node);
  return TOWER_DIVISIONS.map((div, laneIndex) => ({
    laneIndex,
    division: div,
    label:
      div === 'items'
        ? 'Loja de Itens'
        : div === 'moves'
          ? 'Dojo de Golpes'
          : 'Laboratório de Habilidades',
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

export interface ClearedTrailResult {
  clearedNodeKeys: Set<string>;
  clearedEdgeKeys: Set<string>;
  lastClearedFloor: number | null;
  lastClearedLaneIndex: number | null;
}

/**
 * Computes the exact historical trail of cleared floors and the edges linking
 * consecutive conquered nodes from Floor 1 upward.
 */
export const computeClearedTrail = (
  mapNodes: PvETowerMapNode[]
): ClearedTrailResult => {
  const clearedNodeKeys = new Set<string>();
  const clearedEdgeKeys = new Set<string>();
  const byFloor = new Map<number, PvETowerMapNode>();

  for (const node of mapNodes) {
    byFloor.set(node.floor, node);
  }

  const sorted = [...mapNodes].sort((a, b) => a.floor - b.floor);
  let lastClearedFloor: number | null = null;
  let lastClearedLaneIndex: number | null = null;

  for (const node of sorted) {
    const laneIdx = getClearedLaneIndex(node);
    if (laneIdx === null) continue;
    clearedNodeKeys.add(nodeKey(node.floor, laneIdx));
    lastClearedFloor = node.floor;
    lastClearedLaneIndex = laneIdx;

    const nextNode = byFloor.get(node.floor + 1);
    if (nextNode) {
      const nextLaneIdx = getClearedLaneIndex(nextNode);
      if (nextLaneIdx !== null) {
        clearedEdgeKeys.add(edgeKey(node.floor, laneIdx, nextLaneIdx));
      }
    }
  }

  return {
    clearedNodeKeys,
    clearedEdgeKeys,
    lastClearedFloor,
    lastClearedLaneIndex,
  };
};

export interface ForwardReachableResult {
  originKey: string;
  immediateNextKeys: Set<string>;
  immediateEdgeKeys: Set<string>;
  futureReachableKeys: Set<string>;
  upstreamEdgeKeys: Set<string>;
}

/**
 * Runs a forward BFS from a focal node (e.g., selected or inspected lane) so
 * the map can highlight both the immediate next destinations (Floor N+1) and
 * the broader reachable upstream cone all the way to the top of the Tower.
 */
export const computeForwardReachableSet = (
  mapNodes: PvETowerMapNode[],
  fromFloor: number,
  fromLaneIndex: number
): ForwardReachableResult => {
  const originKey = nodeKey(fromFloor, fromLaneIndex);
  const immediateNextKeys = new Set<string>();
  const immediateEdgeKeys = new Set<string>();
  const futureReachableKeys = new Set<string>();
  const upstreamEdgeKeys = new Set<string>();

  const byFloor = new Map<number, PvETowerMapNode>();
  for (const node of mapNodes) {
    byFloor.set(node.floor, node);
  }

  const visited = new Set<string>([originKey]);
  const queue: Array<{ floor: number; laneIndex: number }> = [
    { floor: fromFloor, laneIndex: fromLaneIndex },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = byFloor.get(current.floor);
    const nextNode = byFloor.get(current.floor + 1);
    if (!node || !nextNode) continue;

    const lanes = getSafeNodeLanes(node);
    const lane = lanes[current.laneIndex];
    if (!lane) continue;

    const nextIndices =
      Array.isArray(lane.nextLanes) && lane.nextLanes.length > 0
        ? lane.nextLanes
        : [lane.laneIndex];

    for (const targetIdx of nextIndices) {
      if (targetIdx < 0 || targetIdx > 2) continue;
      const eKey = edgeKey(current.floor, current.laneIndex, targetIdx);
      const tKey = nodeKey(current.floor + 1, targetIdx);

      if (current.floor === fromFloor && current.laneIndex === fromLaneIndex) {
        immediateEdgeKeys.add(eKey);
        immediateNextKeys.add(tKey);
      } else {
        upstreamEdgeKeys.add(eKey);
      }
      futureReachableKeys.add(tKey);

      if (!visited.has(tKey)) {
        visited.add(tKey);
        queue.push({ floor: current.floor + 1, laneIndex: targetIdx });
      }
    }
  }

  return {
    originKey,
    immediateNextKeys,
    immediateEdgeKeys,
    futureReachableKeys,
    upstreamEdgeKeys,
  };
};

export const isEliteLane = (
  node: Pick<PvETowerMapNode, 'isMilestone'>,
  lane: Pick<PvETowerMapLane, 'nodeKind' | 'tier'>
): boolean => !node.isMilestone && (lane.nodeKind === 'elite' || lane.tier === 'hard');

/**
 * Maps a lane's 5-track spatial slot (xSlot: 0..4) and deterministic horizontal
 * jitter into SVG X coordinates. Falls back gracefully to laneIndex * 2 for
 * legacy runs that predate organic topology metadata.
 */
export const computeLaneNodeX = (
  lane: Pick<PvETowerMapLane, 'laneIndex' | 'xSlot' | 'xJitter'>,
  svgWidth: number,
  isDetailed = false
): number => {
  const pad = isDetailed ? 26 : 22;
  const usableWidth = Math.max(40, svgWidth - pad * 2);
  const rawSlot =
    typeof lane.xSlot === 'number' && Number.isFinite(lane.xSlot)
      ? lane.xSlot
      : Math.max(0, Math.min(2, lane.laneIndex)) * 2;
  const clampedSlot = Math.max(0, Math.min(4, rawSlot));
  const baseX = pad + (clampedSlot / 4) * usableWidth;
  const rawJitter =
    typeof lane.xJitter === 'number' && Number.isFinite(lane.xJitter)
      ? lane.xJitter
      : 0;
  const scaledJitter = Math.round(rawJitter * (isDetailed ? 1 : 0.7));
  return Math.max(pad - 4, Math.min(svgWidth - pad + 4, Math.round(baseX + scaledJitter)));
};

export interface NodeRewardSummary {
  rewardHeadline: string;
  rewardDetail: string;
  coinsText: string | null;
  nextDivisions: PvEShopDivision[];
  isFinalFloor: boolean;
  bonusCues: Array<'milestone' | 'elite' | 'augment'>;
}

const DIVISION_REWARD_COPY: Record<
  PvEShopDivision,
  { headline: string; detail: string }
> = {
  items: {
    headline: 'Loja de Itens',
    detail: '1 item grátis e compras de equipamento',
  },
  moves: {
    headline: 'Dojo de Golpes',
    detail: '1 golpe grátis e treino de golpes',
  },
  abilities: {
    headline: 'Lab. de Habilidades',
    detail: '1 troca de habilidade grátis no time',
  },
};

export const getNodeRewardSummary = (
  node: PvETowerMapNode,
  lane: PvETowerMapLane,
  totalFloors: number,
  enemyOption?: PvETowerEnemyOption | null
): NodeRewardSummary => {
  const base = DIVISION_REWARD_COPY[lane.division];
  const isFinalFloor = node.floor >= totalFloors;

  const nextDivisions: PvEShopDivision[] = isFinalFloor
    ? []
    : (Array.isArray(lane.nextLanes) && lane.nextLanes.length > 0
        ? lane.nextLanes
        : [lane.laneIndex]
      )
        .filter((idx) => idx >= 0 && idx < TOWER_DIVISIONS.length)
        .map((idx) => TOWER_DIVISIONS[idx]);

  const bonusCues: Array<'milestone' | 'elite' | 'augment'> = [];
  if (node.isMilestone) bonusCues.push('milestone');
  if (isEliteLane(node, lane)) bonusCues.push('elite');
  if (node.hasAugment) bonusCues.push('augment');

  const coins =
    node.state === 'cleared' && lane.cleared && node.historyEntry?.coinsEarned
      ? node.historyEntry.coinsEarned
      : enemyOption?.estimatedCoins ?? null;

  const coinsText =
    coins && coins > 0
      ? node.state === 'cleared' && lane.cleared
        ? `+${coins} moedas ganhas`
        : `+${coins} moedas`
      : null;

  return {
    rewardHeadline: base.headline,
    rewardDetail: lane.gainLabel?.trim() || base.detail,
    coinsText,
    nextDivisions,
    isFinalFloor,
    bonusCues,
  };
};
