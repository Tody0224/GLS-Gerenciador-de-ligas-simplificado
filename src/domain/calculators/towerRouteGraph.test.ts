import { describe, expect, it } from 'vitest';
import {
  computeClearedTrail,
  computeForwardReachableSet,
  computeLaneNodeX,
  edgeKey,
  getNodeRewardSummary,
  isEliteLane,
  nodeKey,
} from './towerRouteGraph';
import { PvETowerMapNode } from '../models/pve';

const makeNode = (
  floor: number,
  state: 'cleared' | 'current' | 'upcoming',
  options?: {
    clearedDivision?: 'items' | 'moves' | 'abilities';
    isMilestone?: boolean;
    hasAugment?: boolean;
    nextLanes?: [number[], number[], number[]];
  }
): PvETowerMapNode => {
  const nextLanes = options?.nextLanes ?? [
    [0, 1],
    [0, 1, 2],
    [1, 2],
  ];
  const clearedDiv = options?.clearedDivision ?? null;
  return {
    floor,
    sectorId: `sector-${floor}`,
    sectorName: `Setor ${floor}`,
    isMilestone: Boolean(options?.isMilestone),
    hasAugment: Boolean(options?.hasAugment),
    state,
    historyEntry:
      state === 'cleared' && clearedDiv
        ? {
            floor,
            tier: clearedDiv === 'items' ? 'easy' : clearedDiv === 'abilities' ? 'hard' : 'normal',
            bossName: `Treinador ${floor}`,
            dominantType: 'fire',
            coinsEarned: 120,
            shopDivision: clearedDiv,
          }
        : null,
    lanes: (['items', 'moves', 'abilities'] as const).map((division, idx) => ({
      laneIndex: idx,
      division,
      label:
        division === 'items'
          ? 'Loja de Itens'
          : division === 'moves'
            ? 'Dojo de Golpes'
            : 'Laboratório de Habilidades',
      tier: division === 'items' ? 'easy' : division === 'abilities' ? 'hard' : 'normal',
      modifierId: null,
      gainLabel: '',
      limitationLabel: '',
      nextLanes: nextLanes[idx],
      reachable: true,
      selected: false,
      cleared: state === 'cleared' && clearedDiv === division,
    })),
  };
};

describe('towerRouteGraph', () => {
  it('traces cleared nodes and consecutive cleared edges accurately', () => {
    const nodes: PvETowerMapNode[] = [
      makeNode(1, 'cleared', { clearedDivision: 'items' }),
      makeNode(2, 'cleared', { clearedDivision: 'moves' }),
      makeNode(3, 'current'),
      makeNode(4, 'upcoming'),
    ];

    const trail = computeClearedTrail(nodes);
    expect(trail.clearedNodeKeys.has(nodeKey(1, 0))).toBe(true);
    expect(trail.clearedNodeKeys.has(nodeKey(2, 1))).toBe(true);
    expect(trail.clearedNodeKeys.size).toBe(2);
    expect(trail.clearedEdgeKeys.has(edgeKey(1, 0, 1))).toBe(true);
    expect(trail.clearedEdgeKeys.size).toBe(1);
    expect(trail.lastClearedFloor).toBe(2);
    expect(trail.lastClearedLaneIndex).toBe(1);
  });

  it('computes immediate next nodes and upstream reachable cone without leaking unreachable lanes', () => {
    const nodes: PvETowerMapNode[] = [
      makeNode(1, 'current', { nextLanes: [[0], [1], [2]] }),
      makeNode(2, 'upcoming', { nextLanes: [[0, 1], [1], [2]] }),
      makeNode(3, 'upcoming', { nextLanes: [[0], [1], [2]] }),
    ];

    const forward = computeForwardReachableSet(nodes, 1, 0);
    expect([...forward.immediateNextKeys]).toEqual([nodeKey(2, 0)]);
    expect([...forward.immediateEdgeKeys]).toEqual([edgeKey(1, 0, 0)]);

    // Floor 3 lane 0 and 1 are reachable from Floor 2 lane 0, while lane 2 is NOT reachable
    expect(forward.futureReachableKeys.has(nodeKey(3, 0))).toBe(true);
    expect(forward.futureReachableKeys.has(nodeKey(3, 1))).toBe(true);
    expect(forward.futureReachableKeys.has(nodeKey(3, 2))).toBe(false);
    expect(forward.upstreamEdgeKeys.has(edgeKey(2, 0, 0))).toBe(true);
    expect(forward.upstreamEdgeKeys.has(edgeKey(2, 0, 1))).toBe(true);
    expect(forward.upstreamEdgeKeys.has(edgeKey(2, 2, 2))).toBe(false);
  });

  it('produces descriptive reward summary, bonus cues, and destination divisions', () => {
    const milestoneNode = makeNode(5, 'upcoming', {
      isMilestone: true,
      hasAugment: true,
      nextLanes: [[0, 1], [1, 2], [2]],
    });
    const summary = getNodeRewardSummary(milestoneNode, milestoneNode.lanes![0], 15, {
      tier: 'easy',
      label: 'Itens',
      rewardShopDivision: 'items',
      rewardShopLabel: 'Loja de Itens',
      trainerName: 'Líder',
      trainerTitle: 'Especialista',
      specialty: 'Fogo',
      dominantType: 'fire',
      dominantTypeLabel: 'Fogo',
      keySprites: [],
      teamSize: 4,
      rewardMultiplier: 1,
      estimatedCoins: 180,
      difficulty: 'tactical',
      difficultyLabel: 'Normal',
      difficultyNote: '',
      isMilestone: true,
    });

    expect(summary.rewardHeadline).toBe('Chefe do Ato · Loja de Itens');
    expect(summary.coinsText).toBe('+180 moedas');
    expect(summary.nextDivisions).toEqual(['items', 'moves']);
    expect(summary.bonusCues).toEqual(['milestone', 'augment']);
    expect(summary.isFinalFloor).toBe(false);

    const finalNode = makeNode(15, 'upcoming', { isMilestone: true });
    const finalSummary = getNodeRewardSummary(finalNode, finalNode.lanes![2], 15);
    expect(finalSummary.isFinalFloor).toBe(true);
    expect(finalSummary.nextDivisions).toEqual([]);
    expect(finalSummary.bonusCues).toContain('milestone');
    expect(finalSummary.bonusCues).not.toContain('elite');

    // Non-milestone hard lane surfaces the Elite risk/reward cue
    const regularNode = makeNode(3, 'upcoming');
    const eliteSummary = getNodeRewardSummary(regularNode, regularNode.lanes![2], 15);
    expect(eliteSummary.bonusCues).toEqual(['elite']);
  });

  it('computes 5-track organic node coordinates with pinched milestones and legacy fallback', () => {
    const detailedWidth = 248;
    const x0 = computeLaneNodeX({ laneIndex: 0, xSlot: 0, xJitter: 0 }, detailedWidth, true);
    const x1 = computeLaneNodeX({ laneIndex: 1, xSlot: 1, xJitter: 0 }, detailedWidth, true);
    const x2 = computeLaneNodeX({ laneIndex: 1, xSlot: 2, xJitter: 0 }, detailedWidth, true);
    const x3 = computeLaneNodeX({ laneIndex: 2, xSlot: 3, xJitter: 0 }, detailedWidth, true);
    const x4 = computeLaneNodeX({ laneIndex: 2, xSlot: 4, xJitter: 0 }, detailedWidth, true);

    expect(x0).toBeLessThan(x1);
    expect(x1).toBeLessThan(x2);
    expect(x2).toBeLessThan(x3);
    expect(x3).toBeLessThan(x4);
    expect(x2).toBe(detailedWidth / 2);

    // Deterministic jitter shifts node cleanly within bounds
    const shifted = computeLaneNodeX({ laneIndex: 1, xSlot: 2, xJitter: 5 }, detailedWidth, true);
    expect(shifted).toBe(x2 + 5);

    // Legacy fallback without xSlot spreads laneIndex 0/1/2 across slots 0/2/4
    expect(computeLaneNodeX({ laneIndex: 0 }, detailedWidth, true)).toBe(x0);
    expect(computeLaneNodeX({ laneIndex: 1 }, detailedWidth, true)).toBe(x2);
    expect(computeLaneNodeX({ laneIndex: 2 }, detailedWidth, true)).toBe(x4);

    expect(isEliteLane({ isMilestone: false }, { tier: 'hard', nodeKind: 'elite' })).toBe(true);
    expect(isEliteLane({ isMilestone: true }, { tier: 'hard', nodeKind: 'milestone' })).toBe(false);
    expect(isEliteLane({ isMilestone: false }, { tier: 'hard', nodeKind: 'workshop' })).toBe(false);
  });

  it('supports variable-width 4->5->1 floors, laneIndex trails, and Workshop/Event node summaries', () => {
    const floor2: PvETowerMapNode = {
      floor: 2,
      sectorId: 's1',
      sectorName: 'Ato I',
      isMilestone: false,
      hasAugment: false,
      state: 'cleared',
      historyEntry: {
        floor: 2,
        tier: 'normal',
        laneIndex: 3,
        bossName: 'Evento Misterioso',
        dominantType: null,
        coinsEarned: 110,
        shopDivision: 'items',
      },
      lanes: [0, 1, 2, 3].map((idx) => ({
        laneIndex: idx,
        visualOrder: idx,
        xSlot: idx === 0 ? 0 : idx === 1 ? 1 : idx === 2 ? 3 : 4,
        nodeKind: idx === 3 ? 'event' : 'standard',
        division: idx % 2 === 0 ? 'items' : 'moves',
        label: idx === 3 ? 'Evento Misterioso' : 'Rota',
        tier: 'normal',
        gainLabel: '',
        limitationLabel: '',
        nextLanes: idx === 3 ? [3, 4] : [idx, idx + 1],
        reachable: true,
        selected: idx === 3,
        cleared: idx === 3,
      })),
    };
    const floor3: PvETowerMapNode = {
      floor: 3,
      sectorId: 's1',
      sectorName: 'Ato I',
      isMilestone: false,
      hasAugment: false,
      state: 'current',
      historyEntry: null,
      lanes: [0, 1, 2, 3, 4].map((idx) => ({
        laneIndex: idx,
        visualOrder: idx,
        xSlot: idx,
        nodeKind: idx === 4 ? 'workshop' : 'standard',
        division: 'abilities',
        label: idx === 4 ? 'Oficina de Campo' : 'Lab.',
        tier: 'normal',
        gainLabel: '',
        limitationLabel: '',
        nextLanes: [0],
        reachable: idx === 3 || idx === 4,
        selected: false,
        cleared: false,
      })),
    };
    const floor4Boss: PvETowerMapNode = {
      floor: 4,
      sectorId: 's1',
      sectorName: 'Ato I',
      isMilestone: true,
      hasAugment: false,
      state: 'upcoming',
      historyEntry: null,
      lanes: [
        {
          laneIndex: 0,
          visualOrder: 0,
          xSlot: 2,
          nodeKind: 'milestone',
          division: 'items',
          label: 'Chefe do Ato',
          tier: 'milestone',
          gainLabel: '',
          limitationLabel: '',
          nextLanes: [],
          reachable: true,
          selected: false,
          cleared: false,
        },
      ],
    };

    const trail = computeClearedTrail([floor2, floor3, floor4Boss]);
    expect(trail.clearedNodeKeys.has(nodeKey(2, 3))).toBe(true);
    expect(trail.lastClearedLaneIndex).toBe(3);

    const forward = computeForwardReachableSet([floor2, floor3, floor4Boss], 2, 3);
    expect([...forward.immediateNextKeys].sort()).toEqual([nodeKey(3, 3), nodeKey(3, 4)]);
    expect(forward.futureReachableKeys.has(nodeKey(4, 0))).toBe(true);

    const wsSummary = getNodeRewardSummary(floor3, floor3.lanes![4], 15, null, floor4Boss);
    expect(wsSummary.rewardHeadline).toBe('Oficina de Campo');
    expect(wsSummary.bonusCues).toContain('workshop');
    expect(wsSummary.nextDestinations[0]?.shortLabel).toBe('Chefe');

    const evSummary = getNodeRewardSummary(floor2, floor2.lanes![3], 15, null, floor3);
    expect(evSummary.rewardHeadline).toBe('Evento Misterioso');
    expect(evSummary.bonusCues).toContain('event');
    expect(evSummary.nextDestinations.map((d) => d.shortLabel)).toContain('Oficina');
  });
});
