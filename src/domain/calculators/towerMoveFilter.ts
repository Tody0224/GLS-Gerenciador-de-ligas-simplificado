import { PvETowerShopMoveOption } from '../models/pve';
import { getPokemonTypeLabel } from '../constants/types';

export type TowerMoveCategory = 'Physical' | 'Special' | 'Status';
export type TowerMovePriorityTag = 'positive' | 'neutral' | 'negative';
export type TowerMoveSort = 'recommended' | 'name' | 'power-desc' | 'accuracy-desc' | 'type';

export interface TowerMoveTagFilterState {
  types: string[];
  categories: TowerMoveCategory[];
  priorities: TowerMovePriorityTag[];
  minPower: number | null;
  minAccuracy: number | null;
  onlyEvolutionMove: boolean;
  nameTerms: string[];
}

export const EMPTY_TOWER_MOVE_FILTER_STATE: TowerMoveTagFilterState = {
  types: [],
  categories: [],
  priorities: [],
  minPower: null,
  minAccuracy: null,
  onlyEvolutionMove: false,
  nameTerms: [],
};

export interface TowerMoveFilterSuggestion {
  id: string;
  kind: 'type' | 'category' | 'priority' | 'power' | 'accuracy' | 'evolution' | 'name';
  value: string;
  label: string;
  subtitle: string;
  score: number;
}

export const TOWER_MOVE_CATEGORY_LABELS: Record<TowerMoveCategory, string> = {
  Physical: 'Físico',
  Special: 'Especial',
  Status: 'Status',
};

export const TOWER_MOVE_PRIORITY_LABELS: Record<TowerMovePriorityTag, string> = {
  positive: 'Prioridade +',
  neutral: 'Prioridade 0',
  negative: 'Prioridade -',
};

function normalizeText(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function countActiveTowerMoveFilters(
  state: TowerMoveTagFilterState,
  liveText = ''
): number {
  let count =
    state.types.length +
    state.categories.length +
    state.priorities.length +
    state.nameTerms.length;
  if (state.minPower !== null) count += 1;
  if (state.minAccuracy !== null) count += 1;
  if (state.onlyEvolutionMove) count += 1;
  if (liveText.trim().length > 0) count += 1;
  return count;
}

export function applyTowerMoveSuggestion(
  state: TowerMoveTagFilterState,
  suggestion: TowerMoveFilterSuggestion
): TowerMoveTagFilterState {
  switch (suggestion.kind) {
    case 'type': {
      const val = suggestion.value;
      if (state.types.includes(val)) return state;
      return { ...state, types: [...state.types, val] };
    }
    case 'category': {
      const val = suggestion.value as TowerMoveCategory;
      if (state.categories.includes(val)) return state;
      return { ...state, categories: [...state.categories, val] };
    }
    case 'priority': {
      const val = suggestion.value as TowerMovePriorityTag;
      if (state.priorities.includes(val)) return state;
      return { ...state, priorities: [...state.priorities, val] };
    }
    case 'power': {
      const num = Number(suggestion.value);
      return Number.isFinite(num) ? { ...state, minPower: num } : state;
    }
    case 'accuracy': {
      const num = Number(suggestion.value);
      return Number.isFinite(num) ? { ...state, minAccuracy: num } : state;
    }
    case 'evolution':
      return { ...state, onlyEvolutionMove: true };
    case 'name': {
      const clean = suggestion.value.trim();
      if (!clean) return state;
      const lower = clean.toLowerCase();
      if (state.nameTerms.some((t) => t.toLowerCase() === lower)) return state;
      return { ...state, nameTerms: [...state.nameTerms, clean] };
    }
    default:
      return state;
  }
}

export function buildTowerMoveFilterSuggestions({
  query,
  state,
  moves,
  maxResults = 10,
}: {
  query: string;
  state: TowerMoveTagFilterState;
  moves: ReadonlyArray<PvETowerShopMoveOption>;
  maxResults?: number;
}): TowerMoveFilterSuggestion[] {
  const q = normalizeText(query);
  if (!q) return [];

  const suggestions: TowerMoveFilterSuggestion[] = [];

  // 1. Tipos presentes nos golpes disponíveis
  const availableTypes = Array.from(new Set(moves.map((m) => m.type).filter(Boolean)));
  for (const type of availableTypes) {
    if (state.types.includes(type)) continue;
    const ptLabel = getPokemonTypeLabel(type);
    const enNorm = normalizeText(type);
    const ptNorm = normalizeText(ptLabel);
    if (enNorm.includes(q) || ptNorm.includes(q)) {
      const exact = enNorm === q || ptNorm === q;
      const starts = enNorm.startsWith(q) || ptNorm.startsWith(q);
      suggestions.push({
        id: `type:${type}`,
        kind: 'type',
        value: type,
        label: ptLabel,
        subtitle: 'Tipo do golpe',
        score: exact ? 120 : starts ? 95 : 70,
      });
    }
  }

  // 2. Categorias
  const catSynonyms: Array<{ cat: TowerMoveCategory; terms: string[] }> = [
    { cat: 'Physical', terms: ['physical', 'fisico', 'fis', 'ataque fisico'] },
    { cat: 'Special', terms: ['special', 'especial', 'esp', 'ataque especial'] },
    { cat: 'Status', terms: ['status', 'estado', 'suporte', 'utilidade'] },
  ];
  for (const entry of catSynonyms) {
    if (state.categories.includes(entry.cat)) continue;
    if (entry.terms.some((t) => t.includes(q) || q.includes(t))) {
      suggestions.push({
        id: `category:${entry.cat}`,
        kind: 'category',
        value: entry.cat,
        label: TOWER_MOVE_CATEGORY_LABELS[entry.cat],
        subtitle: 'Categoria',
        score: 90,
      });
    }
  }

  // 3. Prioridade
  const prioSynonyms: Array<{ prio: TowerMovePriorityTag; terms: string[] }> = [
    { prio: 'positive', terms: ['prioridade', 'priority', 'prio', '+1', 'rapido'] },
    { prio: 'neutral', terms: ['prioridade 0', 'prio 0', 'normal'] },
    { prio: 'negative', terms: ['prioridade negativa', 'prio -', '-1', 'lento'] },
  ];
  for (const entry of prioSynonyms) {
    if (state.priorities.includes(entry.prio)) continue;
    if (entry.terms.some((t) => t.includes(q))) {
      suggestions.push({
        id: `priority:${entry.prio}`,
        kind: 'priority',
        value: entry.prio,
        label: TOWER_MOVE_PRIORITY_LABELS[entry.prio],
        subtitle: 'Prioridade',
        score: 80,
      });
    }
  }

  // 4. Poder e precisão comuns
  if (state.minPower !== 80 && ('poder >= 80'.includes(q) || q === '80' || 'forte'.includes(q))) {
    suggestions.push({
      id: 'power:80',
      kind: 'power',
      value: '80',
      label: 'Poder >= 80',
      subtitle: 'Base Power',
      score: 75,
    });
  }
  if (state.minPower !== 100 && ('poder >= 100'.includes(q) || q === '100' || 'nuke'.includes(q))) {
    suggestions.push({
      id: 'power:100',
      kind: 'power',
      value: '100',
      label: 'Poder >= 100',
      subtitle: 'Base Power',
      score: 76,
    });
  }
  if (state.minAccuracy !== 100 && ('precisao 100%'.includes(q) || '100%'.includes(q))) {
    suggestions.push({
      id: 'accuracy:100',
      kind: 'accuracy',
      value: '100',
      label: 'Precisão 100%',
      subtitle: 'Confiabilidade',
      score: 74,
    });
  }
  if (
    !state.onlyEvolutionMove &&
    moves.some((m) => m.isEvolutionMove) &&
    ('evolucao'.includes(q) || 'novo'.includes(q) || 'evo'.includes(q))
  ) {
    suggestions.push({
      id: 'evolution:only',
      kind: 'evolution',
      value: 'only',
      label: 'Golpes da evolução',
      subtitle: 'Liberados ao evoluir',
      score: 82,
    });
  }

  // 5. Nomes de golpes correspondentes
  for (const mv of moves) {
    const nameNorm = normalizeText(mv.name);
    if (!nameNorm.includes(q)) continue;
    const alreadyAdded = state.nameTerms.some((t) => normalizeText(t) === nameNorm);
    if (alreadyAdded) continue;
    const exact = nameNorm === q;
    const starts = nameNorm.startsWith(q);
    suggestions.push({
      id: `name:${mv.name}`,
      kind: 'name',
      value: mv.name,
      label: mv.name,
      subtitle: `${getPokemonTypeLabel(mv.type)} · ${TOWER_MOVE_CATEGORY_LABELS[mv.category as TowerMoveCategory] || mv.category}`,
      score: exact ? 130 : starts ? 105 : 65,
    });
  }

  suggestions.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
  return suggestions.slice(0, maxResults);
}

export function filterAndSortTowerMoves(
  moves: ReadonlyArray<PvETowerShopMoveOption>,
  state: TowerMoveTagFilterState,
  liveText = '',
  sortOrder: TowerMoveSort = 'recommended'
): PvETowerShopMoveOption[] {
  const liveNorm = normalizeText(liveText);

  const filtered = moves.filter((mv) => {
    if (state.types.length > 0) {
      const mvTypeLower = (mv.type || '').toLowerCase();
      if (!state.types.some((t) => t.toLowerCase() === mvTypeLower)) {
        return false;
      }
    }

    if (state.categories.length > 0) {
      if (!state.categories.includes(mv.category as TowerMoveCategory)) {
        return false;
      }
    }

    if (state.priorities.length > 0) {
      const prio = mv.priority || 0;
      const matchesPrio = state.priorities.some((tag) => {
        if (tag === 'positive') return prio > 0;
        if (tag === 'neutral') return prio === 0;
        return prio < 0;
      });
      if (!matchesPrio) return false;
    }

    if (state.minPower !== null && (mv.basePower || 0) < state.minPower) {
      return false;
    }

    if (state.minAccuracy !== null && (mv.accuracy ?? 100) < state.minAccuracy) {
      return false;
    }

    if (state.onlyEvolutionMove && !mv.isEvolutionMove) {
      return false;
    }

    if (state.nameTerms.length > 0) {
      const nameNorm = normalizeText(mv.name);
      const matchesTerm = state.nameTerms.some((term) => nameNorm.includes(normalizeText(term)));
      if (!matchesTerm) return false;
    }

    if (liveNorm) {
      const nameNorm = normalizeText(mv.name);
      const descNorm = normalizeText(mv.shortDesc || '');
      const typePtNorm = normalizeText(getPokemonTypeLabel(mv.type || ''));
      const typeEnNorm = normalizeText(mv.type || '');
      if (
        !nameNorm.includes(liveNorm) &&
        !descNorm.includes(liveNorm) &&
        !typePtNorm.includes(liveNorm) &&
        !typeEnNorm.includes(liveNorm)
      ) {
        return false;
      }
    }

    return true;
  });

  if (sortOrder === 'recommended') return filtered;

  const sorted = [...filtered];
  if (sortOrder === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortOrder === 'type') {
    sorted.sort(
      (a, b) => (a.type || '').localeCompare(b.type || '') || a.name.localeCompare(b.name)
    );
  } else if (sortOrder === 'power-desc') {
    sorted.sort((a, b) => (b.basePower || 0) - (a.basePower || 0) || a.name.localeCompare(b.name));
  } else if (sortOrder === 'accuracy-desc') {
    sorted.sort((a, b) => (b.accuracy ?? 100) - (a.accuracy ?? 100) || a.name.localeCompare(b.name));
  }
  return sorted;
}
