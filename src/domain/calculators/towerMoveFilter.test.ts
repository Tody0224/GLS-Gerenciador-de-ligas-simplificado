import { describe, expect, it } from 'vitest';
import type { PvETowerShopMoveOption } from '../models/pve';
import {
  EMPTY_TOWER_MOVE_FILTER_STATE,
  applyTowerMoveSuggestion,
  buildTowerMoveFilterSuggestions,
  countActiveTowerMoveFilters,
  filterAndSortTowerMoves,
} from './towerMoveFilter';

const SAMPLE_MOVES: PvETowerShopMoveOption[] = [
  {
    name: 'Flare Blitz',
    type: 'Fire',
    category: 'Physical',
    basePower: 120,
    accuracy: 100,
    priority: 0,
    shortDesc: 'Has 33% recoil. 10% chance to burn.',
  },
  {
    name: 'Heat Wave',
    type: 'Fire',
    category: 'Special',
    basePower: 95,
    accuracy: 90,
    priority: 0,
    shortDesc: '10% chance to burn foes.',
  },
  {
    name: 'Fake Out',
    type: 'Normal',
    category: 'Physical',
    basePower: 40,
    accuracy: 100,
    priority: 3,
    shortDesc: 'Hits first. Flinches on first turn.',
  },
  {
    name: 'Protect',
    type: 'Normal',
    category: 'Status',
    basePower: 0,
    accuracy: 100,
    priority: 4,
    shortDesc: 'Prevents moves from affecting the user this turn.',
  },
  {
    name: 'Roar',
    type: 'Normal',
    category: 'Status',
    basePower: 0,
    accuracy: 100,
    priority: -6,
    shortDesc: 'Forces target to switch out.',
    isEvolutionMove: true,
  },
];

describe('towerMoveFilter', () => {
  it('filtra golpes por texto livre (nome em inglês ou tipo em português)', () => {
    const byName = filterAndSortTowerMoves(
      SAMPLE_MOVES,
      EMPTY_TOWER_MOVE_FILTER_STATE,
      'flare'
    );
    expect(byName.map((m) => m.name)).toEqual(['Flare Blitz']);

    const byPtType = filterAndSortTowerMoves(
      SAMPLE_MOVES,
      EMPTY_TOWER_MOVE_FILTER_STATE,
      'fogo'
    );
    expect(byPtType.map((m) => m.name)).toEqual(['Flare Blitz', 'Heat Wave']);
  });

  it('gera sugestões inteligentes e aplica tags de tipo, categoria, prioridade, poder e evolução', () => {
    const fireSugs = buildTowerMoveFilterSuggestions({
      query: 'fogo',
      state: EMPTY_TOWER_MOVE_FILTER_STATE,
      moves: SAMPLE_MOVES,
    });
    expect(fireSugs[0]?.kind).toBe('type');
    expect(fireSugs[0]?.value).toBe('Fire');

    let state = applyTowerMoveSuggestion(EMPTY_TOWER_MOVE_FILTER_STATE, fireSugs[0]);
    state = applyTowerMoveSuggestion(state, {
      id: 'category:Special',
      kind: 'category',
      value: 'Special',
      label: 'Especial',
      subtitle: 'Categoria',
      score: 90,
    });

    expect(filterAndSortTowerMoves(SAMPLE_MOVES, state).map((m) => m.name)).toEqual(['Heat Wave']);

    const prioPos = filterAndSortTowerMoves(SAMPLE_MOVES, {
      ...EMPTY_TOWER_MOVE_FILTER_STATE,
      priorities: ['positive'],
    });
    expect(prioPos.map((m) => m.name)).toEqual(['Fake Out', 'Protect']);

    const evoOnly = filterAndSortTowerMoves(SAMPLE_MOVES, {
      ...EMPTY_TOWER_MOVE_FILTER_STATE,
      onlyEvolutionMove: true,
    });
    expect(evoOnly.map((m) => m.name)).toEqual(['Roar']);

    const strongAccurate = filterAndSortTowerMoves(SAMPLE_MOVES, {
      ...EMPTY_TOWER_MOVE_FILTER_STATE,
      minPower: 100,
      minAccuracy: 100,
    });
    expect(strongAccurate.map((m) => m.name)).toEqual(['Flare Blitz']);
  });

  it('ordena golpes corretamente e conta filtros ativos', () => {
    const byPower = filterAndSortTowerMoves(
      SAMPLE_MOVES,
      EMPTY_TOWER_MOVE_FILTER_STATE,
      '',
      'power-desc'
    );
    expect(byPower.map((m) => m.name).slice(0, 3)).toEqual(['Flare Blitz', 'Heat Wave', 'Fake Out']);

    const count = countActiveTowerMoveFilters(
      {
        ...EMPTY_TOWER_MOVE_FILTER_STATE,
        types: ['Fire'],
        categories: ['Special'],
        minPower: 80,
      },
      'heat'
    );
    expect(count).toBe(4);
  });
});
