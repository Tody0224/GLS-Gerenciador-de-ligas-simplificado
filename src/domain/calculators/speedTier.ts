import {
  CHAMPIONS_FIXED_LEVEL,
  getNatureMultiplier,
  MAX_SINGLE_STAT_SP,
} from './statCalculator';
import { StatTrainingSystem } from '../models/regulation';

export type SpeedTierId = 'S+' | 'S' | 'A' | 'B' | 'TR';

export interface SpeedTierInfo {
  id: SpeedTierId;
  shortLabel: string;
  label: string;
  description: string;
  badgeClasses: string;
}

export interface EffectiveBattleSpeedResult {
  rawSpeed: number;
  effectiveSpeed: number;
  itemModifierLabel: string | null;
  tier: SpeedTierInfo;
  benchmarkText: string;
}

export const SPEED_TIER_ORDER: SpeedTierId[] = ['S+', 'S', 'A', 'B', 'TR'];

const TIER_DEFINITIONS: Record<SpeedTierId, SpeedTierInfo> = {
  'S+': {
    id: 'S+',
    shortLabel: 'S+',
    label: 'S+ • Ultra Rápido (120+)',
    description: 'Acima de Velocidade Base 120 (atacantes velozes / controle de ritmo)',
    badgeClasses: 'bg-fuchsia-950/80 text-fuchsia-300 border-fuchsia-600/60',
  },
  S: {
    id: 'S',
    shortLabel: 'S',
    label: 'S • Rápido (100–119)',
    description: 'Faixa de Velocidade Base 100–119 (controle competitivo de velocidade)',
    badgeClasses: 'bg-emerald-950/80 text-emerald-300 border-emerald-600/60',
  },
  A: {
    id: 'A',
    shortLabel: 'A',
    label: 'A • Médio-Rápido (80–99)',
    description: 'Faixa de Velocidade Base 80–99 (atacantes versáteis / Choice Scarf)',
    badgeClasses: 'bg-sky-950/80 text-sky-300 border-sky-600/60',
  },
  B: {
    id: 'B',
    shortLabel: 'B',
    label: 'B • Médio-Lento (56–79)',
    description: 'Faixa de Velocidade Base 56–79 (ofensiva resistente / trocas táticas)',
    badgeClasses: 'bg-amber-950/80 text-amber-300 border-amber-600/60',
  },
  TR: {
    id: 'TR',
    shortLabel: 'TR',
    label: 'TR • Trick Room (≤ 55)',
    description: 'Base ≤ 55 (Lento / Ideal para Trick Room)',
    badgeClasses: 'bg-purple-950/80 text-purple-300 border-purple-600/60',
  },
};

export function getSpeedTierInfo(id: SpeedTierId): SpeedTierInfo {
  return TIER_DEFINITIONS[id];
}

export function getBaseSpeedTier(baseSpeed: number): SpeedTierInfo {
  if (baseSpeed >= 120) return TIER_DEFINITIONS['S+'];
  if (baseSpeed >= 100) return TIER_DEFINITIONS['S'];
  if (baseSpeed >= 80) return TIER_DEFINITIONS['A'];
  if (baseSpeed >= 56) return TIER_DEFINITIONS['B'];
  return TIER_DEFINITIONS['TR'];
}

function calcBenchmarkSpeed(
  baseSpeed: number,
  level: number,
  ev: number,
  iv: number,
  natureMult: number
): number {
  const safeLevel = Math.max(1, Math.min(100, level));
  const raw = Math.floor(((2 * baseSpeed + iv + Math.floor(ev / 4)) * safeLevel) / 100) + 5;
  if (natureMult > 1) return Math.floor((raw * 11) / 10);
  if (natureMult < 1) return Math.floor((raw * 9) / 10);
  return raw;
}

function calcChampionsSpeed(baseSpeed: number, sp: number, natureMult: number): number {
  const safeSp = Math.max(0, Math.min(MAX_SINGLE_STAT_SP, Math.floor(Number(sp) || 0)));
  const raw = baseSpeed + 20 + safeSp;
  if (natureMult > 1) return Math.floor((raw * 11) / 10);
  if (natureMult < 1) return Math.floor((raw * 9) / 10);
  return raw;
}

const HALVING_SPEED_ITEMS = new Set<string>([
  'iron-ball',
  'macho-brace',
  'power-anklet',
  'power-band',
  'power-belt',
  'power-bracer',
  'power-lens',
  'power-weight',
]);

export function calculateEffectiveBattleSpeed(params: {
  baseSpeed: number;
  ev: number;
  iv: number;
  nature: string;
  level: number;
  heldItem: string | null;
  pokemonId?: number;
  generation?: number;
  statSystem?: StatTrainingSystem;
}): EffectiveBattleSpeedResult {
  const {
    baseSpeed,
    ev,
    iv,
    nature,
    level,
    heldItem,
    pokemonId,
    generation = 9,
    statSystem = 'ev',
  } = params;

  const isChampions = statSystem === 'champions_sp';
  const safeLevel = isChampions ? CHAMPIONS_FIXED_LEVEL : Math.max(1, Math.min(100, level));
  let rawSpeed: number;

  if (isChampions) {
    rawSpeed = calcChampionsSpeed(baseSpeed, ev, getNatureMultiplier(nature, 'speed'));
  } else if (generation <= 2) {
    rawSpeed =
      Math.floor(
        (((baseSpeed + iv) * 2 + Math.floor(Math.ceil(Math.sqrt(ev * 256)) / 4)) * safeLevel) /
          100
      ) + 5;
  } else {
    const preNature =
      Math.floor(((2 * baseSpeed + iv + Math.floor(ev / 4)) * safeLevel) / 100) + 5;
    const mult = getNatureMultiplier(nature, 'speed');
    rawSpeed =
      mult > 1
        ? Math.floor((preNature * 11) / 10)
        : mult < 1
        ? Math.floor((preNature * 9) / 10)
        : preNature;
  }

  let effectiveSpeed = rawSpeed;
  let itemModifierLabel: string | null = null;
  const normalizedItem = heldItem?.trim().toLowerCase() ?? null;

  if (normalizedItem === 'choice-scarf') {
    effectiveSpeed = Math.floor(rawSpeed * 1.5);
    itemModifierLabel = 'Choice Scarf (1.5x)';
  } else if (normalizedItem && HALVING_SPEED_ITEMS.has(normalizedItem)) {
    effectiveSpeed = Math.floor(rawSpeed * 0.5);
    itemModifierLabel =
      normalizedItem === 'iron-ball' ? 'Iron Ball (0.5x)' : 'Item Redutor (0.5x)';
  } else if (normalizedItem === 'quick-powder' && pokemonId === 132) {
    effectiveSpeed = rawSpeed * 2;
    itemModifierLabel = 'Quick Powder (2.0x)';
  }

  const bench120Max = isChampions
    ? calcChampionsSpeed(120, MAX_SINGLE_STAT_SP, 1.1)
    : calcBenchmarkSpeed(120, safeLevel, 252, 31, 1.1);
  const bench100Max = isChampions
    ? calcChampionsSpeed(100, MAX_SINGLE_STAT_SP, 1.1)
    : calcBenchmarkSpeed(100, safeLevel, 252, 31, 1.1);
  const bench80Max = isChampions
    ? calcChampionsSpeed(80, MAX_SINGLE_STAT_SP, 1.1)
    : calcBenchmarkSpeed(80, safeLevel, 252, 31, 1.1);
  const bench55Neutral = isChampions
    ? calcChampionsSpeed(55, 0, 1.0)
    : calcBenchmarkSpeed(55, safeLevel, 0, 31, 1.0);

  let tierId: SpeedTierId;
  let benchmarkText: string;

  if (effectiveSpeed >= bench120Max) {
    tierId = 'S+';
    benchmarkText = `Supera Base 120 Max (${bench120Max} Nv.${safeLevel})`;
  } else if (effectiveSpeed >= bench100Max) {
    tierId = 'S';
    benchmarkText = `Supera Base 100 Max (${bench100Max} Nv.${safeLevel})`;
  } else if (effectiveSpeed >= bench80Max) {
    tierId = 'A';
    benchmarkText = `Supera Base 80 Max (${bench80Max} Nv.${safeLevel})`;
  } else if (effectiveSpeed > bench55Neutral) {
    tierId = 'B';
    benchmarkText = `Faixa intermediária (${bench55Neutral + 1}–${bench80Max - 1} Nv.${safeLevel})`;
  } else {
    tierId = 'TR';
    benchmarkText = `Ideal para Trick Room (≤ ${bench55Neutral} Nv.${safeLevel})`;
  }

  return {
    rawSpeed,
    effectiveSpeed,
    itemModifierLabel,
    tier: TIER_DEFINITIONS[tierId],
    benchmarkText,
  };
}

export type OpponentSpeedBenchmark =
  | 'max-positive'
  | 'scarf-positive'
  | 'max-neutral'
  | 'uninvested-neutral'
  | 'min-trick-room';

export interface OpponentBenchmarkMeta {
  id: OpponentSpeedBenchmark;
  label: string;
  shortLabel: string;
  description: string;
}

export const OPPONENT_SPEED_BENCHMARKS: OpponentBenchmarkMeta[] = [
  {
    id: 'max-positive',
    label: 'Velocidade máxima (+natureza, 252 EV, 31 IV)',
    shortLabel: '252+ VEL',
    description: 'Padrão ofensivo veloz (Jolly / Timid 252 EVs)',
  },
  {
    id: 'scarf-positive',
    label: 'Choice Scarf (+natureza, 252 EV + 1,5x)',
    shortLabel: '252+ Scarf',
    description: 'Oponentes com Choice Scarf (1,5x Velocidade)',
  },
  {
    id: 'max-neutral',
    label: 'Máximo neutro (natureza neutra, 252 EV, 31 IV)',
    shortLabel: '252 Neutro',
    description: 'Atacantes com natureza neutra para velocidade (Adamant / Modest, 252 EV)',
  },
  {
    id: 'uninvested-neutral',
    label: 'Sem investimento (natureza neutra, 0 EV, 31 IV)',
    shortLabel: '0 EV Neutro',
    description: 'Pokémon defensivos ou de suporte sem EVs em velocidade',
  },
  {
    id: 'min-trick-room',
    label: 'Mínimo para Trick Room (-natureza, 0 EV, 0 IV)',
    shortLabel: '0- VEL (0 IV)',
    description: 'Configuração mais lenta possível (Brave / Quiet / Relaxed / Sassy)',
  },
];

export const CHAMPIONS_OPPONENT_SPEED_BENCHMARKS: OpponentBenchmarkMeta[] = [
  {
    id: 'max-positive',
    label: 'Velocidade máxima (+natureza, 32 EV, 31 IV)',
    shortLabel: '32+ EV',
    description: 'Padrão ofensivo veloz no modo Champions (Jolly / Timid 32 EV)',
  },
  {
    id: 'scarf-positive',
    label: 'Choice Scarf (+natureza, 32 EV + 1,5x)',
    shortLabel: '32+ Scarf',
    description: 'Oponentes com Choice Scarf no modo Champions (1,5x Velocidade)',
  },
  {
    id: 'max-neutral',
    label: 'Máximo neutro (natureza neutra, 32 EV, 31 IV)',
    shortLabel: '32 EV Neutro',
    description: 'Atacantes com natureza neutra para velocidade (Adamant / Modest, 32 EV)',
  },
  {
    id: 'uninvested-neutral',
    label: 'Sem investimento (natureza neutra, 0 EV, 31 IV)',
    shortLabel: '0 EV Neutro',
    description: 'Pokémon defensivos ou de suporte sem EVs em velocidade',
  },
  {
    id: 'min-trick-room',
    label: 'Mínimo para Trick Room (-natureza, 0 EV, 31 IV fixo)',
    shortLabel: '0- EV (31 IV)',
    description: 'Menor velocidade possível no modo Champions (IVs fixos em 31)',
  },
];

export function getOpponentSpeedBenchmarks(
  statSystem: StatTrainingSystem = 'ev'
): OpponentBenchmarkMeta[] {
  return statSystem === 'champions_sp'
    ? CHAMPIONS_OPPONENT_SPEED_BENCHMARKS
    : OPPONENT_SPEED_BENCHMARKS;
}

export function calculateOpponentBenchmarkSpeed(
  baseSpeed: number,
  level: number,
  benchmark: OpponentSpeedBenchmark,
  statSystem: StatTrainingSystem = 'ev'
): number {
  if (statSystem === 'champions_sp') {
    switch (benchmark) {
      case 'max-positive':
        return calcChampionsSpeed(baseSpeed, MAX_SINGLE_STAT_SP, 1.1);
      case 'scarf-positive':
        return Math.floor(calcChampionsSpeed(baseSpeed, MAX_SINGLE_STAT_SP, 1.1) * 1.5);
      case 'max-neutral':
        return calcChampionsSpeed(baseSpeed, MAX_SINGLE_STAT_SP, 1.0);
      case 'uninvested-neutral':
        return calcChampionsSpeed(baseSpeed, 0, 1.0);
      case 'min-trick-room':
        return calcChampionsSpeed(baseSpeed, 0, 0.9);
    }
  }

  const safeLevel = Math.max(1, Math.min(100, level));

  switch (benchmark) {
    case 'max-positive':
      return calcBenchmarkSpeed(baseSpeed, safeLevel, 252, 31, 1.1);
    case 'scarf-positive':
      return Math.floor(calcBenchmarkSpeed(baseSpeed, safeLevel, 252, 31, 1.1) * 1.5);
    case 'max-neutral':
      return calcBenchmarkSpeed(baseSpeed, safeLevel, 252, 31, 1.0);
    case 'uninvested-neutral':
      return calcBenchmarkSpeed(baseSpeed, safeLevel, 0, 31, 1.0);
    case 'min-trick-room':
      return calcBenchmarkSpeed(baseSpeed, safeLevel, 0, 0, 0.9);
  }
}
