import { StatKey } from '../models/pokemon';
import { getNatureMultiplier } from './statCalculator';
import {
  calculateEffectiveBattleSpeed,
  calculateOpponentBenchmarkSpeed,
  OPPONENT_SPEED_BENCHMARKS,
  OpponentSpeedBenchmark,
} from './speedTier';

export const STAT_COMPARISON_ORDER: StatKey[] = [
  'hp',
  'attack',
  'defense',
  'specialAttack',
  'specialDefense',
  'speed',
];

export interface StatComparisonMeta {
  key: StatKey;
  shortLabel: string;
  label: string;
  fullLabel: string;
  accentTextClass: string;
  accentBgClass: string;
  higherDirectionLabel: string;
  lowerDirectionLabel: string;
  higherActionPhrase: string;
  tiesLabel: string;
  unitLabel: string;
}

export const STAT_COMPARISON_META: Record<StatKey, StatComparisonMeta> = {
  hp: {
    key: 'hp',
    shortLabel: 'HP',
    label: 'HP',
    fullLabel: 'Pontos de Vida (HP)',
    accentTextClass: 'text-emerald-300',
    accentBgClass: 'bg-emerald-400',
    higherDirectionLabel: 'Maior HP → Menor HP',
    lowerDirectionLabel: 'Menor HP → Maior HP',
    higherActionPhrase: 'Supera em HP',
    tiesLabel: 'Empate de HP',
    unitLabel: 'HP',
  },
  attack: {
    key: 'attack',
    shortLabel: 'Atk',
    label: 'Ataque',
    fullLabel: 'Ataque Físico (Atk)',
    accentTextClass: 'text-rose-300',
    accentBgClass: 'bg-rose-400',
    higherDirectionLabel: 'Maior Atk → Menor Atk',
    lowerDirectionLabel: 'Menor Atk → Maior Atk',
    higherActionPhrase: 'Supera em Atk',
    tiesLabel: 'Empate de Atk',
    unitLabel: 'Atk',
  },
  defense: {
    key: 'defense',
    shortLabel: 'Def',
    label: 'Defesa',
    fullLabel: 'Defesa Física (Def)',
    accentTextClass: 'text-amber-300',
    accentBgClass: 'bg-amber-400',
    higherDirectionLabel: 'Maior Def → Menor Def',
    lowerDirectionLabel: 'Menor Def → Maior Def',
    higherActionPhrase: 'Supera em Def',
    tiesLabel: 'Empate de Def',
    unitLabel: 'Def',
  },
  specialAttack: {
    key: 'specialAttack',
    shortLabel: 'SpA',
    label: 'Sp. Atk',
    fullLabel: 'Ataque Especial (SpA)',
    accentTextClass: 'text-[#38C8E8]',
    accentBgClass: 'bg-[#38C8E8]',
    higherDirectionLabel: 'Maior SpA → Menor SpA',
    lowerDirectionLabel: 'Menor SpA → Maior SpA',
    higherActionPhrase: 'Supera em SpA',
    tiesLabel: 'Empate de SpA',
    unitLabel: 'SpA',
  },
  specialDefense: {
    key: 'specialDefense',
    shortLabel: 'SpD',
    label: 'Sp. Def',
    fullLabel: 'Defesa Especial (SpD)',
    accentTextClass: 'text-violet-300',
    accentBgClass: 'bg-violet-400',
    higherDirectionLabel: 'Maior SpD → Menor SpD',
    lowerDirectionLabel: 'Menor SpD → Maior SpD',
    higherActionPhrase: 'Supera em SpD',
    tiesLabel: 'Empate de SpD',
    unitLabel: 'SpD',
  },
  speed: {
    key: 'speed',
    shortLabel: 'Spe',
    label: 'Velocidade',
    fullLabel: 'Velocidade (Spe)',
    accentTextClass: 'text-cyan-300',
    accentBgClass: 'bg-[#38C8E8]',
    higherDirectionLabel: 'Mais Rápido → Mais Lento',
    lowerDirectionLabel: 'Mais Lento → Mais Rápido',
    higherActionPhrase: 'Age antes de',
    tiesLabel: 'Speed Tie',
    unitLabel: 'Spe',
  },
};

export type StatBenchmarkId =
  | OpponentSpeedBenchmark
  | 'item-boosted'
  | 'min-negative'
  | 'min-zero';

export interface StatBenchmarkMeta {
  id: StatBenchmarkId;
  label: string;
  shortLabel: string;
  description: string;
}

export function getBenchmarksForStat(stat: StatKey): StatBenchmarkMeta[] {
  if (stat === 'speed') {
    return OPPONENT_SPEED_BENCHMARKS;
  }
  if (stat === 'hp') {
    return [
      {
        id: 'max-neutral',
        label: 'HP máximo (252 EV, 31 IV)',
        shortLabel: '252 HP',
        description: 'Investimento máximo em HP (defensivos e volumosos)',
      },
      {
        id: 'uninvested-neutral',
        label: 'Sem investimento (0 EV, 31 IV)',
        shortLabel: '0 EV HP',
        description: 'Atacantes sem investimento de EVs em HP',
      },
      {
        id: 'min-zero',
        label: 'Mínimo (0 EV, 0 IV)',
        shortLabel: '0 IV HP',
        description: 'Valor mínimo de HP (0 EV / 0 IV)',
      },
    ];
  }

  const meta = STAT_COMPARISON_META[stat];
  const boostInfo: Record<
    Exclude<StatKey, 'hp' | 'speed'>,
    { label: string; short: string; desc: string }
  > = {
    attack: {
      label: 'Choice Band (+natureza, 252 EV + 1,5x)',
      short: '252+ Band',
      desc: 'Atacantes físicos com Choice Band ou +1 estágio (1,5x)',
    },
    defense: {
      label: 'Eviolite / Neve (+natureza, 252 EV + 1,5x)',
      short: '252+ 1,5x',
      desc: 'Defensores físicos com Eviolite, Neve (Ice) ou +1 Def (1,5x)',
    },
    specialAttack: {
      label: 'Choice Specs (+natureza, 252 EV + 1,5x)',
      short: '252+ Specs',
      desc: 'Atacantes especiais com Choice Specs ou +1 estágio (1,5x)',
    },
    specialDefense: {
      label: 'Assault Vest / Areia (+natureza, 252 EV + 1,5x)',
      short: '252+ Vest',
      desc: 'Defensores especiais com Assault Vest, Eviolite ou Sandstorm (1,5x)',
    },
  };
  const b = boostInfo[stat];

  return [
    {
      id: 'max-positive',
      label: `${meta.label} máximo (+natureza, 252 EV, 31 IV)`,
      shortLabel: `252+ ${meta.shortLabel}`,
      description: `Investimento máximo com natureza favorável em ${meta.label}`,
    },
    {
      id: 'item-boosted',
      label: b.label,
      shortLabel: b.short,
      description: b.desc,
    },
    {
      id: 'max-neutral',
      label: `Máximo neutro (natureza neutra, 252 EV, 31 IV)`,
      shortLabel: `252 Neutro`,
      description: `252 EVs em ${meta.label} com natureza neutra`,
    },
    {
      id: 'uninvested-neutral',
      label: 'Sem investimento (natureza neutra, 0 EV, 31 IV)',
      shortLabel: '0 EV Neutro',
      description: `Pokémon sem EVs aplicados em ${meta.label}`,
    },
    {
      id: 'min-negative',
      label: `Mínimo (-natureza, 0 EV, 0 IV)`,
      shortLabel: `0- ${meta.shortLabel}`,
      description:
        stat === 'attack'
          ? 'Ataque mínimo possível (reduz dano de Foul Play / confusão)'
          : `Menor valor possível em ${meta.label}`,
    },
  ];
}

export interface StatConditionOption {
  id: string;
  label: string;
  tagLabel: string | null;
  multiplier: number;
}

export function getTeamConditionsForStat(stat: StatKey): StatConditionOption[] {
  if (stat === 'speed') {
    return [
      { id: 'normal', label: 'Normal (1x)', tagLabel: null, multiplier: 1 },
      { id: 'tailwind', label: 'Tailwind (2x)', tagLabel: 'Tailwind (2x)', multiplier: 2 },
      { id: 'scarf-boost', label: 'Scarf / +1 (1,5x)', tagLabel: '+1 / Scarf (1,5x)', multiplier: 1.5 },
      { id: 'paralyzed', label: 'Paralisia (0,5x)', tagLabel: 'Paralisia (0,5x)', multiplier: 0.5 },
    ];
  }
  if (stat === 'hp') {
    return [
      { id: 'normal', label: '100% HP', tagLabel: null, multiplier: 1 },
      { id: 'hp-75', label: '75% HP', tagLabel: '75% HP', multiplier: 0.75 },
      { id: 'hp-50', label: '50% HP', tagLabel: '50% HP', multiplier: 0.5 },
      { id: 'hp-25', label: '25% HP', tagLabel: '25% HP', multiplier: 0.25 },
    ];
  }
  if (stat === 'attack') {
    return [
      { id: 'normal', label: 'Normal (1x)', tagLabel: null, multiplier: 1 },
      { id: 'boost-1', label: '+1 / Band (1,5x)', tagLabel: '+1 / Band (1,5x)', multiplier: 1.5 },
      { id: 'boost-2', label: '+2 / SD (2x)', tagLabel: '+2 Atk (2x)', multiplier: 2 },
      { id: 'drop-1', label: 'Intimidate -1 (0,67x)', tagLabel: 'Intimidate -1', multiplier: 2 / 3 },
      { id: 'burn', label: 'Burn (0,5x)', tagLabel: 'Burn (0,5x)', multiplier: 0.5 },
    ];
  }
  if (stat === 'defense') {
    return [
      { id: 'normal', label: 'Normal (1x)', tagLabel: null, multiplier: 1 },
      { id: 'boost-1', label: '+1 / Neve (1,5x)', tagLabel: '+1 / Neve (1,5x)', multiplier: 1.5 },
      { id: 'boost-2', label: '+2 / Iron Def (2x)', tagLabel: '+2 Def (2x)', multiplier: 2 },
      { id: 'drop-1', label: '-1 Def (0,67x)', tagLabel: '-1 Def (0,67x)', multiplier: 2 / 3 },
    ];
  }
  if (stat === 'specialAttack') {
    return [
      { id: 'normal', label: 'Normal (1x)', tagLabel: null, multiplier: 1 },
      { id: 'boost-1', label: '+1 / Specs (1,5x)', tagLabel: '+1 / Specs (1,5x)', multiplier: 1.5 },
      { id: 'boost-2', label: '+2 / Nasty Plot (2x)', tagLabel: '+2 SpA (2x)', multiplier: 2 },
      { id: 'drop-1', label: '-1 SpA (0,67x)', tagLabel: '-1 SpA (0,67x)', multiplier: 2 / 3 },
    ];
  }
  return [
    { id: 'normal', label: 'Normal (1x)', tagLabel: null, multiplier: 1 },
    { id: 'boost-1', label: '+1 / Vest / Areia (1,5x)', tagLabel: '+1 / Vest (1,5x)', multiplier: 1.5 },
    { id: 'boost-2', label: '+2 / Amnesia (2x)', tagLabel: '+2 SpD (2x)', multiplier: 2 },
    { id: 'drop-1', label: '-1 SpD (0,67x)', tagLabel: '-1 SpD (0,67x)', multiplier: 2 / 3 },
  ];
}

export function getOpponentConditionsForStat(stat: StatKey): StatConditionOption[] {
  if (stat === 'speed') {
    return [
      { id: 'normal', label: 'Normal (1x)', tagLabel: null, multiplier: 1 },
      { id: 'tailwind', label: 'Tailwind (2x)', tagLabel: 'Tailwind (2x)', multiplier: 2 },
      { id: 'paralyzed', label: 'Paralisia (0,5x)', tagLabel: 'Paralisia (0,5x)', multiplier: 0.5 },
    ];
  }
  if (stat === 'hp') {
    return [
      { id: 'normal', label: '100% HP', tagLabel: null, multiplier: 1 },
      { id: 'hp-75', label: '75% HP', tagLabel: '75% HP', multiplier: 0.75 },
      { id: 'hp-50', label: '50% HP', tagLabel: '50% HP', multiplier: 0.5 },
    ];
  }
  return getTeamConditionsForStat(stat).slice(0, 4);
}

export function applyStatCondition(
  baseBattleStat: number,
  stat: StatKey,
  conditionId: string
): number {
  const options = getTeamConditionsForStat(stat);
  const match = options.find((o) => o.id === conditionId);
  if (!match || match.multiplier === 1) return baseBattleStat;
  return Math.max(1, Math.floor(baseBattleStat * match.multiplier));
}

function calcModernStat(
  stat: StatKey,
  base: number,
  level: number,
  ev: number,
  iv: number,
  natureMult: number,
  pokemonId?: number
): number {
  const safeLevel = Math.max(1, Math.min(100, level));
  if (stat === 'hp') {
    if (pokemonId === 292) return 1; // Shedinja
    return Math.floor(((2 * base + iv + Math.floor(ev / 4)) * safeLevel) / 100) + safeLevel + 10;
  }
  const raw = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * safeLevel) / 100) + 5;
  return Math.floor(raw * natureMult);
}

export interface EffectiveBattleStatResult {
  rawStat: number;
  effectiveStat: number;
  modifierLabel: string | null;
}

export function calculateEffectiveBattleStat(params: {
  stat: StatKey;
  baseStat: number;
  ev: number;
  iv: number;
  nature: string;
  level: number;
  heldItem: string | null;
  ability?: string | null;
  pokemonId?: number;
  generation?: number;
}): EffectiveBattleStatResult {
  const {
    stat,
    baseStat,
    ev,
    iv,
    nature,
    level,
    heldItem,
    ability,
    pokemonId,
    generation = 9,
  } = params;

  if (stat === 'speed') {
    const res = calculateEffectiveBattleSpeed({
      baseSpeed: baseStat,
      ev,
      iv,
      nature,
      level,
      heldItem,
      pokemonId,
      generation,
    });
    return {
      rawStat: res.rawSpeed,
      effectiveStat: res.effectiveSpeed,
      modifierLabel: res.itemModifierLabel,
    };
  }

  const safeLevel = Math.max(1, Math.min(100, level));
  let rawStat: number;
  if (generation <= 2) {
    const evTerm = Math.floor(Math.ceil(Math.sqrt(ev * 256)) / 4);
    rawStat =
      stat === 'hp'
        ? Math.floor((((baseStat + iv) * 2 + evTerm) * safeLevel) / 100) + safeLevel + 10
        : Math.floor((((baseStat + iv) * 2 + evTerm) * safeLevel) / 100) + 5;
  } else {
    const natureMult = stat === 'hp' ? 1 : getNatureMultiplier(nature, stat);
    rawStat = calcModernStat(stat, baseStat, safeLevel, ev, iv, natureMult, pokemonId);
  }

  let effectiveStat = rawStat;
  const labels: string[] = [];
  const item = heldItem?.trim().toLowerCase() ?? '';
  const ab = ability?.trim().toLowerCase().replace(/\s+/g, '-') ?? '';

  if (stat === 'attack') {
    if (ab === 'huge-power' || ab === 'pure-power') {
      effectiveStat *= 2;
      labels.push(`${ab === 'huge-power' ? 'Huge Power' : 'Pure Power'} (2x)`);
    } else if (ab === 'hustle') {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Hustle (1,5x)');
    }
    if (item === 'choice-band') {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Choice Band (1,5x)');
    } else if (item === 'light-ball' && pokemonId === 25) {
      effectiveStat *= 2;
      labels.push('Light Ball (2x)');
    } else if (item === 'thick-club' && (pokemonId === 104 || pokemonId === 105 || pokemonId === 10115)) {
      effectiveStat *= 2;
      labels.push('Thick Club (2x)');
    }
  } else if (stat === 'defense') {
    if (ab === 'fur-coat') {
      effectiveStat *= 2;
      labels.push('Fur Coat (2x)');
    }
    if (item === 'eviolite') {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Eviolite (1,5x)');
    } else if (item === 'metal-powder' && pokemonId === 132) {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Metal Powder (1,5x)');
    }
  } else if (stat === 'specialAttack') {
    if (item === 'choice-specs') {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Choice Specs (1,5x)');
    } else if (item === 'light-ball' && pokemonId === 25) {
      effectiveStat *= 2;
      labels.push('Light Ball (2x)');
    } else if (item === 'deep-sea-tooth' && pokemonId === 366) {
      effectiveStat *= 2;
      labels.push('Deep Sea Tooth (2x)');
    }
  } else if (stat === 'specialDefense') {
    if (item === 'assault-vest') {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Assault Vest (1,5x)');
    } else if (item === 'eviolite') {
      effectiveStat = Math.floor(effectiveStat * 1.5);
      labels.push('Eviolite (1,5x)');
    } else if (item === 'deep-sea-scale' && pokemonId === 366) {
      effectiveStat *= 2;
      labels.push('Deep Sea Scale (2x)');
    }
  }

  return {
    rawStat,
    effectiveStat: Math.max(1, effectiveStat),
    modifierLabel: labels.length > 0 ? labels.join(' + ') : null,
  };
}

export function calculateOpponentBenchmarkStat(
  stat: StatKey,
  baseStat: number,
  level: number,
  benchmark: StatBenchmarkId,
  pokemonId?: number
): number {
  if (stat === 'speed') {
    const safeSpeedBench: OpponentSpeedBenchmark =
      benchmark === 'max-positive' ||
      benchmark === 'scarf-positive' ||
      benchmark === 'max-neutral' ||
      benchmark === 'uninvested-neutral' ||
      benchmark === 'min-trick-room'
        ? benchmark
        : 'max-positive';
    return calculateOpponentBenchmarkSpeed(baseStat, level, safeSpeedBench);
  }

  const safeLevel = Math.max(1, Math.min(100, level));
  if (stat === 'hp') {
    if (benchmark === 'uninvested-neutral') {
      return calcModernStat('hp', baseStat, safeLevel, 0, 31, 1, pokemonId);
    }
    if (benchmark === 'min-zero' || benchmark === 'min-negative' || benchmark === 'min-trick-room') {
      return calcModernStat('hp', baseStat, safeLevel, 0, 0, 1, pokemonId);
    }
    return calcModernStat('hp', baseStat, safeLevel, 252, 31, 1, pokemonId);
  }

  switch (benchmark) {
    case 'max-positive':
      return calcModernStat(stat, baseStat, safeLevel, 252, 31, 1.1, pokemonId);
    case 'item-boosted':
    case 'scarf-positive':
      return Math.floor(calcModernStat(stat, baseStat, safeLevel, 252, 31, 1.1, pokemonId) * 1.5);
    case 'max-neutral':
      return calcModernStat(stat, baseStat, safeLevel, 252, 31, 1.0, pokemonId);
    case 'uninvested-neutral':
      return calcModernStat(stat, baseStat, safeLevel, 0, 31, 1.0, pokemonId);
    case 'min-negative':
    case 'min-trick-room':
    case 'min-zero':
      return calcModernStat(stat, baseStat, safeLevel, 0, 0, 0.9, pokemonId);
  }
}
