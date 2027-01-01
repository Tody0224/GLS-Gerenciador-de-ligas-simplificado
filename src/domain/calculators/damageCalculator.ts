import { BaseStats, MoveDetail, StatKey } from '../models/pokemon';
import { StatTrainingSystem } from '../models/regulation';
import { StatSpread } from '../models/team';
import { POKEMON_TYPES, PokemonType } from '../constants/types';
import { NATURES } from '../constants/natures';
import { calculateFinalStats, CHAMPIONS_FIXED_LEVEL } from './statCalculator';

export type BattleWeather = 'none' | 'sun' | 'rain' | 'sand' | 'snow';
export type BattleTerrain = 'none' | 'electric' | 'grassy' | 'psychic' | 'misty';
export type NonVolatileStatus =
  | 'none'
  | 'burn'
  | 'paralysis'
  | 'poison'
  | 'badly-poisoned'
  | 'sleep'
  | 'freeze';
export type TeraType = PokemonType | 'stellar';

export interface DamageSideConditions {
  reflect: boolean;
  lightScreen: boolean;
  auroraVeil: boolean;
  tailwind: boolean;
  helpingHand: boolean;
  friendGuard: boolean;
  stealthRock: boolean;
  spikes: 0 | 1 | 2 | 3;
  battery?: boolean;
  powerSpot?: boolean;
  steelySpirit?: boolean;
}

export const DEFAULT_SIDE_CONDITIONS: DamageSideConditions = {
  reflect: false,
  lightScreen: false,
  auroraVeil: false,
  tailwind: false,
  helpingHand: false,
  friendGuard: false,
  stealthRock: false,
  spikes: 0,
  battery: false,
  powerSpot: false,
  steelySpirit: false,
};

export interface RuinAuraToggles {
  tablets: boolean;
  vessel: boolean;
  sword: boolean;
  beads: boolean;
}

export interface DamageCombatantInput {
  pokemonId: number;
  speciesName: string;
  types: string[];
  baseStats: BaseStats;
  level: number;
  nature: string;
  evs: StatSpread;
  ivs: StatSpread;
  ability: string;
  heldItem: string | null;
  status?: NonVolatileStatus;
  statStages?: Partial<Record<Exclude<StatKey, 'hp'>, number>>;
  isFullHp?: boolean;
  currentHpPercent?: number;
  teraType?: TeraType | null;
  isTerastallized?: boolean;
  weightKg?: number;
  alliesFainted?: number;
  statSystem?: StatTrainingSystem;
}

export interface DamageFieldConditions {
  isDoubles: boolean;
  isSpreadMove: boolean;
  isCriticalHit: boolean;
  weather: BattleWeather;
  terrain: BattleTerrain;
  reflect: boolean;
  lightScreen: boolean;
  auroraVeil: boolean;
  trickRoom?: boolean;
  gravity?: boolean;
  ruinAuras?: Partial<RuinAuraToggles>;
  attackerSide?: Partial<DamageSideConditions>;
  defenderSide?: Partial<DamageSideConditions>;
}

export interface DamageMoveOverrides {
  isCriticalHit?: boolean;
  isSpreadMove?: boolean;
  hits?: number;
}

export interface DamageCalculationResult {
  moveName: string;
  moveType: string;
  damageClass: 'physical' | 'special' | 'status';
  effectivePower: number;
  rolls: number[];
  minDamage: number;
  maxDamage: number;
  defenderMaxHp: number;
  defenderCurrentHp: number;
  hazardDamage: number;
  minRemainingHp: number;
  maxRemainingHp: number;
  minRemainingPercent: number;
  maxRemainingPercent: number;
  minPercent: number;
  maxPercent: number;
  typeEffectiveness: number;
  hits: number;
  isSpreadApplied: boolean;
  isCriticalApplied: boolean;
  isVariableMultiHit: boolean;
  focusSashNote: string | null;
  koVerdict: string;
  koHits: number | null;
  koChancePercent: number;
  summaryText: string;
  appliedModifiers: string[];
}

export interface EffectiveSpeedResult {
  rawSpeed: number;
  effectiveSpeed: number;
  modifiers: string[];
}

export interface SpeedComparisonResult {
  p1: EffectiveSpeedResult;
  p2: EffectiveSpeedResult;
  firstMover: 'p1' | 'p2' | 'tie';
  trickRoomActive: boolean;
  verdictLabel: string;
}

const TYPE_EFFECTIVENESS_TABLE: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: {
    fire: 0.5,
    water: 2,
    grass: 0.5,
    poison: 0.5,
    ground: 2,
    flying: 0.5,
    bug: 0.5,
    rock: 2,
    dragon: 0.5,
    steel: 0.5,
  },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: {
    normal: 2,
    ice: 2,
    poison: 0.5,
    flying: 0.5,
    psychic: 0.5,
    bug: 0.5,
    rock: 2,
    ghost: 0,
    dark: 2,
    steel: 2,
    fairy: 0.5,
  },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: {
    fire: 0.5,
    grass: 2,
    fighting: 0.5,
    poison: 0.5,
    flying: 0.5,
    psychic: 2,
    ghost: 0.5,
    dark: 2,
    steel: 0.5,
    fairy: 0.5,
  },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

const TYPE_BOOST_ITEMS: Record<string, PokemonType> = {
  charcoal: 'fire',
  'flame-plate': 'fire',
  'mystic-water': 'water',
  'splash-plate': 'water',
  'sea-incense': 'water',
  'wave-incense': 'water',
  'miracle-seed': 'grass',
  'meadow-plate': 'grass',
  'rose-incense': 'grass',
  magnet: 'electric',
  'zap-plate': 'electric',
  'never-melt-ice': 'ice',
  'icicle-plate': 'ice',
  'black-belt': 'fighting',
  'fist-plate': 'fighting',
  'poison-barb': 'poison',
  'toxic-plate': 'poison',
  'soft-sand': 'ground',
  'earth-plate': 'ground',
  'sharp-beak': 'flying',
  'sky-plate': 'flying',
  'twisted-spoon': 'psychic',
  'mind-plate': 'psychic',
  'odd-incense': 'psychic',
  'silver-powder': 'bug',
  'insect-plate': 'bug',
  'hard-stone': 'rock',
  'stone-plate': 'rock',
  'rock-incense': 'rock',
  'spell-tag': 'ghost',
  'spooky-plate': 'ghost',
  'dragon-fang': 'dragon',
  'draco-plate': 'dragon',
  'black-glasses': 'dark',
  'dread-plate': 'dark',
  'metal-coat': 'steel',
  'iron-plate': 'steel',
  'silk-scarf': 'normal',
  'fairy-feather': 'fairy',
  'pixie-plate': 'fairy',
  'wellspring-mask': 'water',
  'hearthflame-mask': 'fire',
  'cornerstone-mask': 'rock',
};

const TYPE_RESIST_BERRIES: Record<string, PokemonType> = {
  'occa-berry': 'fire',
  'passho-berry': 'water',
  'wacan-berry': 'electric',
  'rindo-berry': 'grass',
  'yache-berry': 'ice',
  'chople-berry': 'fighting',
  'kebia-berry': 'poison',
  'shuca-berry': 'ground',
  'coba-berry': 'flying',
  'payapa-berry': 'psychic',
  'tanga-berry': 'bug',
  'charti-berry': 'rock',
  'kasib-berry': 'ghost',
  'haban-berry': 'dragon',
  'colbur-berry': 'dark',
  'babiri-berry': 'steel',
  'roseli-berry': 'fairy',
  'chilan-berry': 'normal',
};

const PUNCH_MOVES = new Set([
  'bullet-punch',
  'drain-punch',
  'dynamic-punch',
  'fire-punch',
  'focus-punch',
  'hammer-arm',
  'ice-hammer',
  'ice-punch',
  'jet-punch',
  'mach-punch',
  'mega-punch',
  'meteor-mash',
  'plasma-fists',
  'power-up-punch',
  'rage-fist',
  'shadow-punch',
  'sky-uppercut',
  'surging-strikes',
  'thunder-punch',
  'wicked-blow',
  'headlong-rush',
]);

const BITE_MOVES = new Set([
  'bite',
  'crunch',
  'fire-fang',
  'fishious-rend',
  'hyper-fang',
  'ice-fang',
  'jaw-lock',
  'poison-fang',
  'psychic-fangs',
  'thunder-fang',
]);

const PULSE_MOVES = new Set([
  'aura-sphere',
  'dark-pulse',
  'dragon-pulse',
  'origin-pulse',
  'terrain-pulse',
  'water-pulse',
]);

const SOUND_MOVES = new Set([
  'alluring-voice',
  'boomburst',
  'bug-buzz',
  'clanging-scales',
  'disarming-voice',
  'echoed-voice',
  'hyper-voice',
  'overdrive',
  'psychic-noise',
  'relic-song',
  'round',
  'snarl',
  'sparkling-aria',
  'torch-song',
  'uproar',
]);

const SLICING_MOVES = new Set([
  'aerial-ace',
  'air-cutter',
  'air-slash',
  'aqua-cutter',
  'behemoth-blade',
  'bitter-blade',
  'ceaseless-edge',
  'cross-poison',
  'fury-cutter',
  'kowtow-cleave',
  'leaf-blade',
  'mighty-cleave',
  'night-slash',
  'population-bomb',
  'psyblade',
  'psycho-cutter',
  'razor-leaf',
  'razor-shell',
  'sacred-sword',
  'secret-sword',
  'slash',
  'solar-blade',
  'stone-axe',
  'tachyon-cutter',
  'x-scissor',
]);

const RECOIL_MOVES = new Set([
  'brave-bird',
  'double-edge',
  'flare-blitz',
  'head-charge',
  'head-smash',
  'high-jump-kick',
  'jump-kick',
  'light-of-ruin',
  'submission',
  'take-down',
  'volt-tackle',
  'wave-crash',
  'wild-charge',
  'wood-hammer',
]);

const SPREAD_MOVES = new Set([
  'acid',
  'air-cutter',
  'astral-barrage',
  'bleakwind-storm',
  'blizzard',
  'boomburst',
  'breaking-swipe',
  'brutal-swing',
  'bulldoze',
  'clanging-scales',
  'core-enforcer',
  'dazzling-gleam',
  'diamond-storm',
  'discharge',
  'dragon-energy',
  'earthquake',
  'electroweb',
  'eruption',
  'fiery-wrath',
  'glacial-lance',
  'heat-wave',
  'hyper-voice',
  'icy-wind',
  'incinerate',
  'land-s-wrath',
  'lands-wrath',
  'lava-plume',
  'make-it-rain',
  'matcha-gotcha',
  'misty-explosion',
  'mortal-spin',
  'muddy-water',
  'origin-pulse',
  'overdrive',
  'parabolic-charge',
  'petal-blizzard',
  'powder-snow',
  'precipice-blades',
  'razor-leaf',
  'rock-slide',
  'sandsear-storm',
  'searing-shot',
  'sludge-wave',
  'snarl',
  'sparkling-aria',
  'springtide-storm',
  'struggle-bug',
  'surf',
  'swift',
  'thousand-arrows',
  'thousand-waves',
  'twister',
  'water-spout',
  'wildbolt-storm',
]);

const FIXED_MULTI_HITS: Record<string, { hits: number; alwaysCrit?: boolean }> = {
  'surging-strikes': { hits: 3, alwaysCrit: true },
  'wicked-blow': { hits: 1, alwaysCrit: true },
  'flower-trick': { hits: 1, alwaysCrit: true },
  'frost-breath': { hits: 1, alwaysCrit: true },
  'storm-throw': { hits: 1, alwaysCrit: true },
  'dual-wingbeat': { hits: 2 },
  'dragon-darts': { hits: 2 },
  'tachyon-cutter': { hits: 2 },
  'twin-beam': { hits: 2 },
  'double-hit': { hits: 2 },
  'double-kick': { hits: 2 },
  'gear-grind': { hits: 2 },
  bonemerang: { hits: 2 },
  'triple-axel': { hits: 3 },
  'triple-kick': { hits: 3 },
  'triple-dive': { hits: 3 },
  'population-bomb': { hits: 10 },
};

const VARIABLE_MULTI_HITS = new Set([
  'bullet-seed',
  'icicle-spear',
  'rock-blast',
  'scale-shot',
  'water-shuriken',
  'pin-missile',
  'bone-rush',
  'tail-slap',
  'arm-thrust',
  'fury-attack',
  'fury-swipes',
  'comet-punch',
  'spike-cannon',
  'barrage',
]);

function normalizeSlug(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, '-');
}

export function isVariableMultiHitMove(moveSlug: string): boolean {
  return VARIABLE_MULTI_HITS.has(normalizeSlug(moveSlug));
}

export function isSpreadMoveByDefault(
  moveSlug: string,
  options?: {
    terrain?: BattleTerrain;
    attackerGrounded?: boolean;
    isTerastallized?: boolean;
  }
): boolean {
  const slug = normalizeSlug(moveSlug);
  if (SPREAD_MOVES.has(slug)) return true;
  if (slug === 'expanding-force' && options?.terrain === 'psychic' && options?.attackerGrounded !== false) {
    return true;
  }
  if (slug === 'tera-starstorm' && options?.isTerastallized) {
    return true;
  }
  return false;
}

function clampStage(stage: number | undefined): number {
  if (typeof stage !== 'number' || Number.isNaN(stage)) return 0;
  return Math.max(-6, Math.min(6, Math.trunc(stage)));
}

function applyStatStage(statValue: number, stage: number): number {
  if (stage === 0) return statValue;
  if (stage > 0) return Math.floor((statValue * (2 + stage)) / 2);
  return Math.floor((statValue * 2) / (2 - stage));
}

function getEffectiveTypes(combatant: DamageCombatantInput): PokemonType[] {
  if (
    combatant.isTerastallized &&
    combatant.teraType &&
    combatant.teraType !== 'stellar' &&
    POKEMON_TYPES.includes(combatant.teraType)
  ) {
    return [combatant.teraType];
  }
  return combatant.types
    .map((t) => normalizeSlug(t) as PokemonType)
    .filter((t) => POKEMON_TYPES.includes(t));
}

function getOriginalTypes(combatant: DamageCombatantInput): PokemonType[] {
  return combatant.types
    .map((t) => normalizeSlug(t) as PokemonType)
    .filter((t) => POKEMON_TYPES.includes(t));
}

function isGrounded(
  combatant: DamageCombatantInput,
  field?: Pick<DamageFieldConditions, 'gravity'>
): boolean {
  if (field?.gravity) return true;
  const types = getEffectiveTypes(combatant);
  const ability = normalizeSlug(combatant.ability);
  const item = normalizeSlug(combatant.heldItem);
  if (item === 'iron-ball') return true;
  if (types.includes('flying')) return false;
  if (ability === 'levitate') return false;
  if (item === 'air-balloon') return false;
  return true;
}

function getHighestStatKey(stats: BaseStats): Exclude<StatKey, 'hp'> {
  const order: Exclude<StatKey, 'hp'>[] = [
    'attack',
    'defense',
    'specialAttack',
    'specialDefense',
    'speed',
  ];
  let best: Exclude<StatKey, 'hp'> = 'attack';
  for (const key of order) {
    if (stats[key] > stats[best]) {
      best = key;
    }
  }
  return best;
}

function getCurrentHpFromPercent(maxHp: number, combatant: DamageCombatantInput): number {
  if (typeof combatant.currentHpPercent === 'number' && !Number.isNaN(combatant.currentHpPercent)) {
    const pct = Math.max(1, Math.min(100, combatant.currentHpPercent));
    if (pct >= 100) return maxHp;
    return Math.max(1, Math.min(maxHp, Math.round((maxHp * pct) / 100)));
  }
  if (combatant.isFullHp === false) {
    return Math.max(1, maxHp - 1);
  }
  return maxHp;
}

function getWeightPower(weightKg: number): number {
  if (weightKg >= 200) return 120;
  if (weightKg >= 100) return 100;
  if (weightKg >= 50) return 80;
  if (weightKg >= 25) return 60;
  if (weightKg >= 10) return 40;
  return 20;
}

function getRelativeWeightPower(attackerKg: number, defenderKg: number): number {
  const ratio = attackerKg / Math.max(0.1, defenderKg);
  if (ratio >= 5) return 120;
  if (ratio >= 4) return 100;
  if (ratio >= 3) return 80;
  if (ratio >= 2) return 60;
  return 40;
}

export function calculateEffectiveSpeed(
  combatant: DamageCombatantInput,
  field: Pick<DamageFieldConditions, 'weather' | 'terrain'>,
  side?: Partial<DamageSideConditions>
): EffectiveSpeedResult {
  const stats = calculateFinalStats({
    pokemonId: combatant.pokemonId,
    baseStats: combatant.baseStats,
    evs: combatant.evs,
    ivs: combatant.ivs,
    nature: combatant.nature,
    level: combatant.level,
    statSystem: combatant.statSystem,
  });

  const ability = normalizeSlug(combatant.ability);
  const item = normalizeSlug(combatant.heldItem);
  const status = combatant.status ?? 'none';
  const stage = clampStage(combatant.statStages?.speed);
  const modifiers: string[] = [];

  let speed = applyStatStage(stats.speed, stage);
  if (stage !== 0) {
    modifiers.push(`Stage ${stage > 0 ? `+${stage}` : stage}`);
  }

  // Weather & Terrain speed doublers
  if (ability === 'swift-swim' && field.weather === 'rain') {
    speed *= 2;
    modifiers.push('Swift Swim (2x)');
  } else if (ability === 'chlorophyll' && field.weather === 'sun') {
    speed *= 2;
    modifiers.push('Chlorophyll (2x)');
  } else if (ability === 'sand-rush' && field.weather === 'sand') {
    speed *= 2;
    modifiers.push('Sand Rush (2x)');
  } else if (ability === 'slush-rush' && field.weather === 'snow') {
    speed *= 2;
    modifiers.push('Slush Rush (2x)');
  } else if (ability === 'surge-surfer' && field.terrain === 'electric') {
    speed *= 2;
    modifiers.push('Surge Surfer (2x)');
  }

  // Protosynthesis / Quark Drive Speed boost (1.5x)
  const protoActive =
    ability === 'protosynthesis' && (item === 'booster-energy' || field.weather === 'sun');
  const quarkActive =
    ability === 'quark-drive' && (item === 'booster-energy' || field.terrain === 'electric');
  if ((protoActive || quarkActive) && getHighestStatKey(stats) === 'speed') {
    speed = Math.floor(speed * 1.5);
    modifiers.push(protoActive ? 'Protosynthesis Spe (1,5x)' : 'Quark Drive Spe (1,5x)');
  }

  if (ability === 'quick-feet' && status !== 'none') {
    speed = Math.floor(speed * 1.5);
    modifiers.push('Quick Feet (1,5x)');
  }

  // Items
  if (item === 'choice-scarf') {
    speed = Math.floor(speed * 1.5);
    modifiers.push('Choice Scarf (1,5x)');
  } else if (item === 'iron-ball' || item === 'macho-brace' || item.startsWith('power-')) {
    speed = Math.floor(speed * 0.5);
    modifiers.push('Item reduz Spe (0,5x)');
  }

  // Tailwind
  if (side?.tailwind) {
    speed *= 2;
    modifiers.push('Tailwind (2x)');
  }

  // Paralysis (0.5x unless Quick Feet)
  if (status === 'paralysis' && ability !== 'quick-feet') {
    speed = Math.floor(speed * 0.5);
    modifiers.push('Paralisia (0,5x)');
  }

  return {
    rawSpeed: stats.speed,
    effectiveSpeed: Math.max(1, speed),
    modifiers,
  };
}

export function compareMatchupSpeed(params: {
  p1: DamageCombatantInput;
  p2: DamageCombatantInput;
  field: Pick<DamageFieldConditions, 'weather' | 'terrain' | 'trickRoom'>;
  p1Side?: Partial<DamageSideConditions>;
  p2Side?: Partial<DamageSideConditions>;
}): SpeedComparisonResult {
  const p1 = calculateEffectiveSpeed(params.p1, params.field, params.p1Side);
  const p2 = calculateEffectiveSpeed(params.p2, params.field, params.p2Side);
  const trickRoomActive = Boolean(params.field.trickRoom);

  let firstMover: 'p1' | 'p2' | 'tie' = 'tie';
  if (p1.effectiveSpeed !== p2.effectiveSpeed) {
    if (trickRoomActive) {
      firstMover = p1.effectiveSpeed < p2.effectiveSpeed ? 'p1' : 'p2';
    } else {
      firstMover = p1.effectiveSpeed > p2.effectiveSpeed ? 'p1' : 'p2';
    }
  }

  const verdictLabel =
    firstMover === 'tie'
      ? 'Empate de velocidade (Speed Tie)'
      : firstMover === 'p1'
        ? `${params.p1.speciesName} age primeiro${trickRoomActive ? ' (Trick Room)' : ''}`
        : `${params.p2.speciesName} age primeiro${trickRoomActive ? ' (Trick Room)' : ''}`;

  return {
    p1,
    p2,
    firstMover,
    trickRoomActive,
    verdictLabel,
  };
}

export function calculateHazardDamage(
  defender: DamageCombatantInput,
  defenderMaxHp: number,
  defenderSide?: Partial<DamageSideConditions>,
  field?: Pick<DamageFieldConditions, 'gravity'>
): { totalDamage: number; reasons: string[] } {
  const item = normalizeSlug(defender.heldItem);
  const ability = normalizeSlug(defender.ability);
  if (item === 'heavy-duty-boots' || ability === 'magic-guard') {
    return { totalDamage: 0, reasons: [] };
  }

  let totalDamage = 0;
  const reasons: string[] = [];

  if (defenderSide?.stealthRock) {
    const defTypes = getEffectiveTypes(defender);
    let rockMult = 1;
    for (const t of defTypes) {
      rockMult *= TYPE_EFFECTIVENESS_TABLE.rock?.[t] ?? 1;
    }
    const srDmg = Math.max(1, Math.floor((defenderMaxHp * rockMult) / 8));
    totalDamage += srDmg;
    reasons.push(`Stealth Rock (-${Math.round((srDmg / defenderMaxHp) * 1000) / 10}%)`);
  }

  const spikes = defenderSide?.spikes ?? 0;
  if (spikes > 0 && isGrounded(defender, field)) {
    const divisor = spikes === 1 ? 8 : spikes === 2 ? 6 : 4;
    const spDmg = Math.max(1, Math.floor(defenderMaxHp / divisor));
    totalDamage += spDmg;
    reasons.push(`Spikes ${spikes}x (-${Math.round((spDmg / defenderMaxHp) * 1000) / 10}%)`);
  }

  return { totalDamage, reasons };
}

function getMoveEffectiveness(
  moveSlug: string,
  moveType: PokemonType,
  defenderTypes: PokemonType[],
  defenderAbility: string,
  attackerAbility: string,
  gravityActive: boolean
): { multiplier: number; immunityReason?: string } {
  const ignoresDefenderAbility =
    attackerAbility === 'mold-breaker' ||
    attackerAbility === 'teravolt' ||
    attackerAbility === 'turboblaze' ||
    moveSlug === 'sunsteel-strike' ||
    moveSlug === 'moongeist-beam' ||
    moveSlug === 'photon-geyser';

  if (!ignoresDefenderAbility) {
    if (
      moveType === 'ground' &&
      ((defenderAbility === 'levitate' && !gravityActive) || defenderAbility === 'earth-eater')
    ) {
      return { multiplier: 0, immunityReason: defenderAbility };
    }
    if (
      moveType === 'fire' &&
      (defenderAbility === 'flash-fire' || defenderAbility === 'well-baked-body')
    ) {
      return { multiplier: 0, immunityReason: defenderAbility };
    }
    if (
      moveType === 'water' &&
      (defenderAbility === 'water-absorb' ||
        defenderAbility === 'storm-drain' ||
        defenderAbility === 'dry-skin')
    ) {
      return { multiplier: 0, immunityReason: defenderAbility };
    }
    if (
      moveType === 'electric' &&
      (defenderAbility === 'volt-absorb' ||
        defenderAbility === 'lightning-rod' ||
        defenderAbility === 'motor-drive')
    ) {
      return { multiplier: 0, immunityReason: defenderAbility };
    }
    if (moveType === 'grass' && defenderAbility === 'sap-sipper') {
      return { multiplier: 0, immunityReason: defenderAbility };
    }
    if (SOUND_MOVES.has(moveSlug) && defenderAbility === 'soundproof') {
      return { multiplier: 0, immunityReason: 'soundproof' };
    }
  }

  const scrappyActive = attackerAbility === 'scrappy' || attackerAbility === 'minds-eye';

  let multiplier = 1;
  for (const defType of defenderTypes) {
    if (moveSlug === 'freeze-dry' && defType === 'water') {
      multiplier *= 2;
      continue;
    }
    if ((moveSlug === 'thousand-arrows' || gravityActive) && moveType === 'ground' && defType === 'flying') {
      multiplier *= 1;
      continue;
    }
    if (scrappyActive && defType === 'ghost' && (moveType === 'normal' || moveType === 'fighting')) {
      multiplier *= 1;
      continue;
    }
    let factor = TYPE_EFFECTIVENESS_TABLE[moveType]?.[defType] ?? 1;
    if (moveSlug === 'flying-press') {
      const flyingFactor = TYPE_EFFECTIVENESS_TABLE.flying?.[defType] ?? 1;
      factor *= flyingFactor;
    }
    multiplier *= factor;
  }

  if (!ignoresDefenderAbility && defenderAbility === 'wonder-guard' && multiplier < 2) {
    return { multiplier: 0, immunityReason: 'wonder-guard' };
  }

  return { multiplier };
}

function getEndOfTurnNetRecovery(params: {
  defender: DamageCombatantInput;
  defenderMaxHp: number;
  defenderEffectiveTypes: PokemonType[];
  field: DamageFieldConditions;
}): { netPerTurn: number; hasSitrus: boolean; notes: string[] } {
  const { defender, defenderMaxHp, defenderEffectiveTypes, field } = params;
  const ability = normalizeSlug(defender.ability);
  const item = normalizeSlug(defender.heldItem);
  const status = defender.status ?? 'none';

  let netPerTurn = 0;
  const notes: string[] = [];

  if (item === 'leftovers') {
    netPerTurn += Math.max(1, Math.floor(defenderMaxHp / 16));
    notes.push('Leftovers');
  } else if (item === 'black-sludge') {
    if (defenderEffectiveTypes.includes('poison')) {
      netPerTurn += Math.max(1, Math.floor(defenderMaxHp / 16));
      notes.push('Black Sludge');
    } else if (ability !== 'magic-guard') {
      netPerTurn -= Math.max(1, Math.floor(defenderMaxHp / 8));
    }
  }

  if (field.terrain === 'grassy' && isGrounded(defender, field)) {
    netPerTurn += Math.max(1, Math.floor(defenderMaxHp / 16));
    notes.push('Grassy Terrain');
  }

  if (ability === 'poison-heal' && (status === 'poison' || status === 'badly-poisoned')) {
    netPerTurn += Math.max(1, Math.floor(defenderMaxHp / 8));
    notes.push('Poison Heal');
  } else if (ability !== 'magic-guard') {
    if (status === 'burn') {
      netPerTurn -= Math.max(1, Math.floor(defenderMaxHp / 16));
      notes.push('dano de Burn');
    } else if (status === 'poison') {
      netPerTurn -= Math.max(1, Math.floor(defenderMaxHp / 8));
      notes.push('dano de Poison');
    }
    if (
      field.weather === 'sand' &&
      !defenderEffectiveTypes.includes('rock') &&
      !defenderEffectiveTypes.includes('ground') &&
      !defenderEffectiveTypes.includes('steel') &&
      ability !== 'overcoat' &&
      ability !== 'sand-force' &&
      ability !== 'sand-rush' &&
      ability !== 'sand-veil' &&
      item !== 'safety-goggles'
    ) {
      netPerTurn -= Math.max(1, Math.floor(defenderMaxHp / 16));
      notes.push('dano de Sandstorm');
    }
  }

  const hasSitrus = item === 'sitrus-berry';
  if (hasSitrus) notes.push('Sitrus Berry');

  return { netPerTurn, hasSitrus, notes };
}

function simulateMultiHitKo(params: {
  rolls: number[];
  startHp: number;
  maxHp: number;
  netPerTurn: number;
  hasSitrus: boolean;
  contextSuffix: string;
}): {
  koHits: number | null;
  koChancePercent: number;
  koVerdict: string;
} {
  const { rolls, startHp, maxHp, netPerTurn, hasSitrus, contextSuffix } = params;
  const maxRoll = Math.max(...rolls);
  if (maxRoll <= 0 || startHp <= 0) {
    return {
      koHits: null,
      koChancePercent: 0,
      koVerdict: 'Sem dano (Imune / Status)',
    };
  }

  const suffix = contextSuffix ? ` (${contextSuffix})` : '';
  const totalRolls = rolls.length;
  const sitrusHeal = Math.max(1, Math.floor(maxHp / 4));

  // 1HKO check (before end-of-turn recovery)
  const oneHitKOs = rolls.filter((d) => d >= startHp).length;
  if (oneHitKOs > 0) {
    const pct = Math.round((oneHitKOs / totalRolls) * 1000) / 10;
    return {
      koHits: 1,
      koChancePercent: pct,
      koVerdict:
        oneHitKOs === totalRolls
          ? `OHKO garantido (100%)${suffix}`
          : `Chance de OHKO (${pct}%)${suffix}`,
    };
  }

  const stepTurn = (hp: number, dmg: number, sitrusAvailable: boolean): { nextHp: number; nextSitrus: boolean } => {
    let rem = hp - dmg;
    if (rem <= 0) return { nextHp: 0, nextSitrus: sitrusAvailable };
    let nextSitrus = sitrusAvailable;
    if (nextSitrus && rem <= Math.floor(maxHp / 2)) {
      rem = Math.min(maxHp, rem + sitrusHeal);
      nextSitrus = false;
    }
    rem = Math.min(maxHp, rem + netPerTurn);
    return { nextHp: rem, nextSitrus };
  };

  // 2HKO check
  let twoHitKOs = 0;
  for (const r1 of rolls) {
    const after1 = stepTurn(startHp, r1, hasSitrus);
    for (const r2 of rolls) {
      if (after1.nextHp - r2 <= 0) twoHitKOs++;
    }
  }
  if (twoHitKOs > 0) {
    const total2 = totalRolls * totalRolls;
    const pct = Math.round((twoHitKOs / total2) * 1000) / 10;
    return {
      koHits: 2,
      koChancePercent: pct,
      koVerdict:
        twoHitKOs === total2
          ? `2HKO garantido (100%)${suffix}`
          : `Chance de 2HKO (${pct}%)${suffix}`,
    };
  }

  // 3HKO check
  let threeHitKOs = 0;
  for (const r1 of rolls) {
    const after1 = stepTurn(startHp, r1, hasSitrus);
    for (const r2 of rolls) {
      const after2 = stepTurn(after1.nextHp, r2, after1.nextSitrus);
      for (const r3 of rolls) {
        if (after2.nextHp - r3 <= 0) threeHitKOs++;
      }
    }
  }
  if (threeHitKOs > 0) {
    const total3 = totalRolls * totalRolls * totalRolls;
    const pct = Math.round((threeHitKOs / total3) * 1000) / 10;
    return {
      koHits: 3,
      koChancePercent: pct,
      koVerdict:
        threeHitKOs === total3
          ? `3HKO garantido (100%)${suffix}`
          : `Chance de 3HKO (${pct}%)${suffix}`,
    };
  }

  const effectiveMaxPerTurn = maxRoll - netPerTurn;
  if (effectiveMaxPerTurn <= 0) {
    return {
      koHits: null,
      koChancePercent: 0,
      koVerdict: `Recuperação supera o dano${suffix}`,
    };
  }
  const minRoll = Math.min(...rolls);
  const effectiveMinPerTurn = Math.max(1, minRoll - netPerTurn);
  const minHits = Math.max(4, Math.ceil(startHp / effectiveMaxPerTurn));
  const maxHits = Math.max(minHits, Math.ceil(startHp / effectiveMinPerTurn));
  return {
    koHits: minHits,
    koChancePercent: 0,
    koVerdict:
      minHits === maxHits
        ? `${minHits}HKO garantido${suffix}`
        : `${minHits}-${maxHits}HKO${suffix}`,
  };
}

function formatSpreadSummary(
  evs: StatSpread,
  natureName: string,
  statKey: StatKey
): string {
  const ev = evs[statKey];
  if (statKey === 'hp') return `${ev} HP`;
  const nature = NATURES.find((n) => n.name.toLowerCase() === natureName.toLowerCase());
  const sign =
    nature?.increased === statKey ? '+' : nature?.decreased === statKey ? '-' : '';
  const labelMap: Record<Exclude<StatKey, 'hp'>, string> = {
    attack: 'Atk',
    defense: 'Def',
    specialAttack: 'SpA',
    specialDefense: 'SpD',
    speed: 'Spe',
  };
  return `${ev}${sign} ${labelMap[statKey]}`;
}

export function calculateBattleDamage(params: {
  attacker: DamageCombatantInput;
  defender: DamageCombatantInput;
  move: MoveDetail;
  field: DamageFieldConditions;
  moveOverrides?: DamageMoveOverrides;
}): DamageCalculationResult {
  const { attacker, defender, move, field, moveOverrides } = params;

  const moveSlug = normalizeSlug(move.name);
  const attackerAbility = normalizeSlug(attacker.ability);
  const defenderAbility = normalizeSlug(defender.ability);
  const attackerItem = normalizeSlug(attacker.heldItem);
  const defenderItem = normalizeSlug(defender.heldItem);
  const attackerStatus = attacker.status ?? 'none';

  const attackerSide: DamageSideConditions = {
    ...DEFAULT_SIDE_CONDITIONS,
    ...field.attackerSide,
  };
  const defenderSide: DamageSideConditions = {
    ...DEFAULT_SIDE_CONDITIONS,
    reflect: field.defenderSide?.reflect ?? field.reflect,
    lightScreen: field.defenderSide?.lightScreen ?? field.lightScreen,
    auroraVeil: field.defenderSide?.auroraVeil ?? field.auroraVeil,
    ...field.defenderSide,
  };

  const attackerStats = calculateFinalStats({
    pokemonId: attacker.pokemonId,
    baseStats: attacker.baseStats,
    evs: attacker.evs,
    ivs: attacker.ivs,
    nature: attacker.nature,
    level: attacker.level,
    statSystem: attacker.statSystem,
  });

  const defenderStats = calculateFinalStats({
    pokemonId: defender.pokemonId,
    baseStats: defender.baseStats,
    evs: defender.evs,
    ivs: defender.ivs,
    nature: defender.nature,
    level: defender.level,
    statSystem: defender.statSystem,
  });

  const attackerCurrentHp = getCurrentHpFromPercent(attackerStats.hp, attacker);
  const defenderCurrentHp = getCurrentHpFromPercent(defenderStats.hp, defender);
  const { totalDamage: hazardDamage, reasons: hazardReasons } = calculateHazardDamage(
    defender,
    defenderStats.hp,
    defenderSide,
    field
  );
  const defenderEffectiveStartHp = Math.max(1, defenderCurrentHp - hazardDamage);
  const isVariableMultiHit = VARIABLE_MULTI_HITS.has(moveSlug);

  // Special variable-BP moves that PokeAPI lists with power === null or 0
  const isWeightMove =
    moveSlug === 'low-kick' ||
    moveSlug === 'grass-knot' ||
    moveSlug === 'heavy-slam' ||
    moveSlug === 'heat-crash';
  const isSpeedMove = moveSlug === 'gyro-ball' || moveSlug === 'electro-ball';
  const isHpScalingMove =
    moveSlug === 'eruption' || moveSlug === 'water-spout' || moveSlug === 'dragon-energy';
  const isLowHpScalingMove = moveSlug === 'reversal' || moveSlug === 'flail';
  const hasDynamicPower = isWeightMove || isSpeedMove || isHpScalingMove || isLowHpScalingMove;

  if (move.damageClass === 'status' || (!hasDynamicPower && (!move.power || move.power <= 0))) {
    return {
      moveName: move.name,
      moveType: move.type,
      damageClass: move.damageClass,
      effectivePower: 0,
      rolls: Array(16).fill(0),
      minDamage: 0,
      maxDamage: 0,
      defenderMaxHp: defenderStats.hp,
      defenderCurrentHp,
      hazardDamage,
      minRemainingHp: defenderEffectiveStartHp,
      maxRemainingHp: defenderEffectiveStartHp,
      minRemainingPercent: Math.round((defenderEffectiveStartHp / defenderStats.hp) * 1000) / 10,
      maxRemainingPercent: Math.round((defenderEffectiveStartHp / defenderStats.hp) * 1000) / 10,
      minPercent: 0,
      maxPercent: 0,
      typeEffectiveness: 1,
      hits: 1,
      isSpreadApplied: false,
      isCriticalApplied: false,
      isVariableMultiHit: false,
      focusSashNote: null,
      koVerdict: 'Golpe de Status (0%)',
      koHits: null,
      koChancePercent: 0,
      summaryText: `${attacker.speciesName} ${move.name} vs. ${defender.speciesName}: 0 (0%)`,
      appliedModifiers: ['Golpe de status'],
    };
  }

  const appliedModifiers: string[] = [];
  let moveType = normalizeSlug(move.type) as PokemonType;
  if (!POKEMON_TYPES.includes(moveType)) {
    moveType = 'normal';
  }

  let effectiveDamageClass: 'physical' | 'special' =
    move.damageClass === 'physical' ? 'physical' : 'special';

  // Weather Ball & Terrain Pulse dynamic typing
  if (moveSlug === 'weather-ball' && field.weather !== 'none') {
    if (field.weather === 'sun') moveType = 'fire';
    else if (field.weather === 'rain') moveType = 'water';
    else if (field.weather === 'sand') moveType = 'rock';
    else if (field.weather === 'snow') moveType = 'ice';
    appliedModifiers.push(`Weather Ball (${moveType}, 100 BP)`);
  } else if (moveSlug === 'terrain-pulse' && field.terrain !== 'none' && isGrounded(attacker, field)) {
    if (field.terrain === 'electric') moveType = 'electric';
    else if (field.terrain === 'grassy') moveType = 'grass';
    else if (field.terrain === 'psychic') moveType = 'psychic';
    else if (field.terrain === 'misty') moveType = 'fairy';
    appliedModifiers.push(`Terrain Pulse (${moveType}, 100 BP)`);
  } else if (moveSlug === 'ivy-cudgel') {
    if (attackerItem === 'wellspring-mask') moveType = 'water';
    else if (attackerItem === 'hearthflame-mask') moveType = 'fire';
    else if (attackerItem === 'cornerstone-mask') moveType = 'rock';
  }

  // Tera Blast typing & Physical/Special shift
  const isTeraActive = Boolean(attacker.isTerastallized && attacker.teraType);
  if (moveSlug === 'tera-blast' && isTeraActive && attacker.teraType) {
    if (attacker.teraType !== 'stellar') {
      moveType = attacker.teraType;
    }
    const atkCheck = applyStatStage(attackerStats.attack, clampStage(attacker.statStages?.attack));
    const spaCheck = applyStatStage(
      attackerStats.specialAttack,
      clampStage(attacker.statStages?.specialAttack)
    );
    if (atkCheck > spaCheck) {
      effectiveDamageClass = 'physical';
      appliedModifiers.push('Tera Blast Físico');
    }
    appliedModifiers.push(`Tera Blast (${attacker.teraType})`);
  }

  // Conversões de tipo por habilidade
  let ateBoostApplied = false;
  if (moveType === 'normal') {
    if (attackerAbility === 'pixilate') {
      moveType = 'fairy';
      ateBoostApplied = true;
      appliedModifiers.push('Pixilate (1,2x)');
    } else if (attackerAbility === 'aerilate') {
      moveType = 'flying';
      ateBoostApplied = true;
      appliedModifiers.push('Aerilate (1,2x)');
    } else if (attackerAbility === 'refrigerate') {
      moveType = 'ice';
      ateBoostApplied = true;
      appliedModifiers.push('Refrigerate (1,2x)');
    } else if (attackerAbility === 'galvanize') {
      moveType = 'electric';
      ateBoostApplied = true;
      appliedModifiers.push('Galvanize (1,2x)');
    }
  } else if (attackerAbility === 'normalize') {
    moveType = 'normal';
    ateBoostApplied = true;
    appliedModifiers.push('Normalize (1,2x)');
  }

  const defenderEffectiveTypes = getEffectiveTypes(defender);
  const { multiplier: typeEffectiveness, immunityReason } = getMoveEffectiveness(
    moveSlug,
    moveType,
    defenderEffectiveTypes,
    defenderAbility,
    attackerAbility,
    Boolean(field.gravity)
  );

  if (typeEffectiveness === 0) {
    const reasonText = immunityReason ? `Imune (${immunityReason})` : 'Imunidade de tipo (0x)';
    return {
      moveName: move.name,
      moveType,
      damageClass: effectiveDamageClass,
      effectivePower: move.power ?? 0,
      rolls: Array(16).fill(0),
      minDamage: 0,
      maxDamage: 0,
      defenderMaxHp: defenderStats.hp,
      defenderCurrentHp,
      hazardDamage,
      minRemainingHp: defenderEffectiveStartHp,
      maxRemainingHp: defenderEffectiveStartHp,
      minRemainingPercent: Math.round((defenderEffectiveStartHp / defenderStats.hp) * 1000) / 10,
      maxRemainingPercent: Math.round((defenderEffectiveStartHp / defenderStats.hp) * 1000) / 10,
      minPercent: 0,
      maxPercent: 0,
      typeEffectiveness: 0,
      hits: 1,
      isSpreadApplied: false,
      isCriticalApplied: false,
      isVariableMultiHit,
      focusSashNote: null,
      koVerdict: 'Imune (0%)',
      koHits: null,
      koChancePercent: 0,
      summaryText: `${attacker.speciesName} ${move.name} vs. ${defender.speciesName}: 0 - 0 (0 - 0%) -- Imune`,
      appliedModifiers: [reasonText],
    };
  }

  // Poder Base Efetivo (inclui golpes dinâmicos por peso, velocidade e HP)
  let effectivePower = move.power ?? 60;
  if (moveSlug === 'low-kick' || moveSlug === 'grass-knot') {
    const targetKg = defender.weightKg ?? 60;
    effectivePower = getWeightPower(targetKg);
    appliedModifiers.push(`Peso alvo ${targetKg}kg (${effectivePower} BP)`);
  } else if (moveSlug === 'heavy-slam' || moveSlug === 'heat-crash') {
    const atkKg = attacker.weightKg ?? 100;
    const defKg = defender.weightKg ?? 50;
    effectivePower = getRelativeWeightPower(atkKg, defKg);
    appliedModifiers.push(`Razão de peso (${effectivePower} BP)`);
  } else if (moveSlug === 'gyro-ball') {
    const atkSpe = calculateEffectiveSpeed(attacker, field, attackerSide).effectiveSpeed;
    const defSpe = calculateEffectiveSpeed(defender, field, defenderSide).effectiveSpeed;
    effectivePower = Math.min(150, Math.floor((25 * defSpe) / Math.max(1, atkSpe)) + 1);
    appliedModifiers.push(`Gyro Ball (${effectivePower} BP)`);
  } else if (moveSlug === 'electro-ball') {
    const atkSpe = calculateEffectiveSpeed(attacker, field, attackerSide).effectiveSpeed;
    const defSpe = calculateEffectiveSpeed(defender, field, defenderSide).effectiveSpeed;
    const ratio = atkSpe / Math.max(1, defSpe);
    effectivePower = ratio >= 4 ? 150 : ratio >= 3 ? 120 : ratio >= 2 ? 80 : ratio >= 1 ? 60 : 40;
    appliedModifiers.push(`Electro Ball (${effectivePower} BP)`);
  } else if (isHpScalingMove) {
    effectivePower = Math.max(1, Math.floor((150 * attackerCurrentHp) / attackerStats.hp));
    if (attackerCurrentHp < attackerStats.hp) {
      appliedModifiers.push(`HP atual (${effectivePower} BP)`);
    }
  } else if (isLowHpScalingMove) {
    const ratio = Math.floor((48 * attackerCurrentHp) / attackerStats.hp);
    effectivePower =
      ratio <= 1 ? 200 : ratio <= 4 ? 150 : ratio <= 9 ? 100 : ratio <= 16 ? 80 : ratio <= 32 ? 40 : 20;
    appliedModifiers.push(`HP baixo (${effectivePower} BP)`);
  } else if (moveSlug === 'weather-ball' && field.weather !== 'none') {
    effectivePower = 100;
  } else if (moveSlug === 'terrain-pulse' && field.terrain !== 'none' && isGrounded(attacker, field)) {
    effectivePower = 100;
  } else if (moveSlug === 'tera-blast' && isTeraActive && attacker.teraType === 'stellar') {
    effectivePower = 100;
  }

  if (moveSlug === 'facade' && attackerStatus !== 'none') {
    effectivePower *= 2;
    appliedModifiers.push('Facade dobrado (140 BP)');
  } else if (moveSlug === 'knock-off' && defenderItem) {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Knock Off c/ item (1,5x)');
  } else if (moveSlug === 'acrobatics' && !attackerItem) {
    effectivePower *= 2;
    appliedModifiers.push('Acrobatics sem item (110 BP)');
  } else if (
    (moveSlug === 'solar-beam' || moveSlug === 'solar-blade') &&
    (field.weather === 'rain' || field.weather === 'sand' || field.weather === 'snow')
  ) {
    effectivePower = Math.floor(effectivePower * 0.5);
    appliedModifiers.push('Solar enfraquecido pelo clima (0,5x)');
  } else if (moveSlug === 'stored-power' || moveSlug === 'power-trip') {
    const stages = attacker.statStages ?? {};
    const positiveSum = Object.values(stages).reduce(
      (sum, s) => sum + (typeof s === 'number' && s > 0 ? s : 0),
      0
    );
    effectivePower = 20 + positiveSum * 20;
    if (positiveSum > 0) appliedModifiers.push(`Boosts +${positiveSum} (${effectivePower} BP)`);
  }

  if (ateBoostApplied) {
    effectivePower = Math.floor(effectivePower * 1.2);
  }

  if (attackerAbility === 'technician' && effectivePower <= 60) {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Technician (1,5x)');
  }
  if (attackerAbility === 'iron-fist' && PUNCH_MOVES.has(moveSlug)) {
    effectivePower = Math.floor(effectivePower * 1.2);
    appliedModifiers.push('Iron Fist (1,2x)');
  }
  if (attackerAbility === 'strong-jaw' && BITE_MOVES.has(moveSlug)) {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Strong Jaw (1,5x)');
  }
  if (attackerAbility === 'mega-launcher' && PULSE_MOVES.has(moveSlug)) {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Mega Launcher (1,5x)');
  }
  if (attackerAbility === 'sharpness' && SLICING_MOVES.has(moveSlug)) {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Sharpness (1,5x)');
  }
  if (attackerAbility === 'reckless' && RECOIL_MOVES.has(moveSlug)) {
    effectivePower = Math.floor(effectivePower * 1.2);
    appliedModifiers.push('Reckless (1,2x)');
  }
  if (attackerAbility === 'punk-rock' && SOUND_MOVES.has(moveSlug)) {
    effectivePower = Math.floor(effectivePower * 1.3);
    appliedModifiers.push('Punk Rock (1,3x)');
  }
  if (attackerAbility === 'tough-claws' && effectiveDamageClass === 'physical') {
    effectivePower = Math.floor(effectivePower * 1.3);
    appliedModifiers.push('Tough Claws (1,3x)');
  }
  if (attackerAbility === 'sheer-force') {
    effectivePower = Math.floor(effectivePower * 1.3);
    appliedModifiers.push('Sheer Force (1,3x)');
  }
  if (
    attackerAbility === 'sand-force' &&
    field.weather === 'sand' &&
    (moveType === 'rock' || moveType === 'ground' || moveType === 'steel')
  ) {
    effectivePower = Math.floor(effectivePower * 1.3);
    appliedModifiers.push('Sand Force (1,3x)');
  }
  if (attackerAbility === 'supreme-overlord' && (attacker.alliesFainted ?? 0) > 0) {
    const fainted = Math.min(5, Math.max(0, attacker.alliesFainted ?? 0));
    effectivePower = Math.floor(effectivePower * (1 + fainted * 0.1));
    appliedModifiers.push(`Supreme Overlord (${fainted} aliados)`);
  }

  // Side ally offensive boosts (Helping Hand, Battery, Power Spot, Steely Spirit)
  if (attackerSide.helpingHand) {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Helping Hand (1,5x)');
  }
  if (attackerSide.battery && effectiveDamageClass === 'special') {
    effectivePower = Math.floor(effectivePower * 1.3);
    appliedModifiers.push('Battery (1,3x)');
  }
  if (attackerSide.powerSpot) {
    effectivePower = Math.floor(effectivePower * 1.3);
    appliedModifiers.push('Power Spot (1,3x)');
  }
  if (attackerSide.steelySpirit && moveType === 'steel') {
    effectivePower = Math.floor(effectivePower * 1.5);
    appliedModifiers.push('Steely Spirit (1,5x)');
  }

  // Terrenos que alteram o poder do golpe + signature terrain moves
  const attackerGrounded = isGrounded(attacker, field);
  const defenderGrounded = isGrounded(defender, field);
  if (field.terrain === 'electric') {
    if (moveSlug === 'rising-voltage' && defenderGrounded) {
      effectivePower *= 2;
      appliedModifiers.push('Rising Voltage (2,0x)');
    } else if (moveSlug === 'psyblade') {
      effectivePower = Math.floor(effectivePower * 1.5);
      appliedModifiers.push('Psyblade Electric Terrain (1,5x)');
    }
    if (attackerGrounded && moveType === 'electric') {
      effectivePower = Math.floor(effectivePower * 1.3);
      appliedModifiers.push('Electric Terrain (1,3x)');
    }
  } else if (field.terrain === 'grassy') {
    if (attackerGrounded && moveType === 'grass') {
      effectivePower = Math.floor(effectivePower * 1.3);
      appliedModifiers.push('Grassy Terrain (1,3x)');
    } else if (defenderGrounded && ['earthquake', 'bulldoze', 'magnitude'].includes(moveSlug)) {
      effectivePower = Math.floor(effectivePower * 0.5);
      appliedModifiers.push('Grassy Terrain (0,5x)');
    }
  } else if (field.terrain === 'psychic') {
    if (moveSlug === 'expanding-force' && attackerGrounded) {
      effectivePower = Math.floor(effectivePower * 1.5);
      appliedModifiers.push('Expanding Force (1,5x)');
    }
    if (attackerGrounded && moveType === 'psychic') {
      effectivePower = Math.floor(effectivePower * 1.3);
      appliedModifiers.push('Psychic Terrain (1,3x)');
    }
  } else if (field.terrain === 'misty') {
    if (moveSlug === 'misty-explosion' && attackerGrounded) {
      effectivePower = Math.floor(effectivePower * 1.5);
      appliedModifiers.push('Misty Explosion (1,5x)');
    }
    if (defenderGrounded && moveType === 'dragon') {
      effectivePower = Math.floor(effectivePower * 0.5);
      appliedModifiers.push('Misty Terrain (0,5x)');
    }
  }

  // Gen 9 Tera 60 BP Floor (for matching Tera Type non-priority, non-multihit moves)
  const fixedMulti = FIXED_MULTI_HITS[moveSlug];
  const isMultiHitMove = Boolean((fixedMulti && fixedMulti.hits > 1) || isVariableMultiHit);
  if (
    isTeraActive &&
    attacker.teraType === moveType &&
    effectivePower < 60 &&
    move.priority <= 0 &&
    !isMultiHitMove
  ) {
    effectivePower = 60;
    appliedModifiers.push('Tera piso 60 BP');
  }

  // Golpes especiais que trocam o atributo ofensivo ou defensivo
  const usesDefenseAsAttack = moveSlug === 'body-press';
  const usesTargetAttack = moveSlug === 'foul-play';
  const isPhysicalDamage = effectiveDamageClass === 'physical';
  const hitsPhysicalDefense =
    isPhysicalDamage ||
    moveSlug === 'psyshock' ||
    moveSlug === 'psystrike' ||
    moveSlug === 'secret-sword';

  const isCritical = Boolean(
    moveOverrides?.isCriticalHit ?? (field.isCriticalHit || fixedMulti?.alwaysCrit)
  );
  if (isCritical) {
    appliedModifiers.push(
      attackerAbility === 'sniper' ? 'Acerto Crítico + Sniper (2,25x)' : 'Acerto Crítico (1,5x)'
    );
  }

  // Atributo Ofensivo (A)
  const offensiveStatKey: Exclude<StatKey, 'hp'> = usesDefenseAsAttack
    ? 'defense'
    : isPhysicalDamage
      ? 'attack'
      : 'specialAttack';

  let rawAtk = usesTargetAttack
    ? defenderStats.attack
    : usesDefenseAsAttack
      ? attackerStats.defense
      : isPhysicalDamage
        ? attackerStats.attack
        : attackerStats.specialAttack;

  if (usesDefenseAsAttack) appliedModifiers.push('Body Press (usa Def)');
  if (usesTargetAttack) appliedModifiers.push('Foul Play (usa Atk alvo)');

  let atkStage = usesTargetAttack
    ? clampStage(defender.statStages?.attack)
    : clampStage(attacker.statStages?.[offensiveStatKey]);

  if (defenderAbility === 'unaware') {
    atkStage = 0;
  } else if (isCritical && atkStage < 0) {
    atkStage = 0;
  }
  rawAtk = applyStatStage(rawAtk, atkStage);

  // Multiplicadores de ataque
  if (
    isPhysicalDamage &&
    !usesDefenseAsAttack &&
    (attackerAbility === 'huge-power' || attackerAbility === 'pure-power')
  ) {
    rawAtk *= 2;
    appliedModifiers.push('Huge/Pure Power (2,0x)');
  }
  if (isPhysicalDamage && !usesDefenseAsAttack && attackerAbility === 'hustle') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Hustle (1,5x)');
  }
  if (isPhysicalDamage && !usesDefenseAsAttack && attackerAbility === 'gorilla-tactics') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Gorilla Tactics (1,5x)');
  }
  if (!isPhysicalDamage && attackerAbility === 'solar-power' && field.weather === 'sun') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Solar Power (1,5x)');
  }
  if (isPhysicalDamage && attackerAbility === 'guts' && attackerStatus !== 'none') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Guts (1,5x)');
  }
  if (
    isPhysicalDamage &&
    attackerAbility === 'toxic-boost' &&
    (attackerStatus === 'poison' || attackerStatus === 'badly-poisoned')
  ) {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Toxic Boost (1,5x)');
  }
  if (!isPhysicalDamage && attackerAbility === 'flare-boost' && attackerStatus === 'burn') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Flare Boost (1,5x)');
  }
  if (attackerAbility === 'defeatist' && attackerCurrentHp <= Math.floor(attackerStats.hp / 2)) {
    rawAtk = Math.floor(rawAtk * 0.5);
    appliedModifiers.push('Defeatist (0,5x)');
  }
  if (attackerCurrentHp <= Math.floor(attackerStats.hp / 3)) {
    if (
      (attackerAbility === 'blaze' && moveType === 'fire') ||
      (attackerAbility === 'torrent' && moveType === 'water') ||
      (attackerAbility === 'overgrow' && moveType === 'grass') ||
      (attackerAbility === 'swarm' && moveType === 'bug')
    ) {
      rawAtk = Math.floor(rawAtk * 1.5);
      appliedModifiers.push(`${attackerAbility} ≤33% HP (1,5x)`);
    }
  }
  if (attackerAbility === 'transistor' && moveType === 'electric') {
    rawAtk = Math.floor(rawAtk * 1.3);
    appliedModifiers.push('Transistor (1,3x)');
  }
  if (attackerAbility === 'dragons-maw' && moveType === 'dragon') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push("Dragon's Maw (1,5x)");
  }
  if (attackerAbility === 'rocky-payload' && moveType === 'rock') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Rocky Payload (1,5x)');
  }
  if (attackerAbility === 'steelworker' && moveType === 'steel') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Steelworker (1,5x)');
  }
  if (attackerAbility === 'water-bubble' && moveType === 'water') {
    rawAtk *= 2;
    appliedModifiers.push('Water Bubble (2,0x)');
  }
  if (attackerAbility === 'orichalcum-pulse' && isPhysicalDamage && field.weather === 'sun') {
    rawAtk = Math.floor(rawAtk * 1.3333);
    appliedModifiers.push('Orichalcum Pulse (1,33x)');
  }
  if (attackerAbility === 'hadron-engine' && !isPhysicalDamage && field.terrain === 'electric') {
    rawAtk = Math.floor(rawAtk * 1.3333);
    appliedModifiers.push('Hadron Engine (1,33x)');
  }

  // Protosynthesis / Quark Drive (Atacante)
  const protoActive =
    attackerAbility === 'protosynthesis' &&
    (attackerItem === 'booster-energy' || field.weather === 'sun');
  const quarkActive =
    attackerAbility === 'quark-drive' &&
    (attackerItem === 'booster-energy' || field.terrain === 'electric');
  if (protoActive || quarkActive) {
    const highestKey = getHighestStatKey(attackerStats);
    if (highestKey === offensiveStatKey) {
      rawAtk = Math.floor(rawAtk * 1.3);
      appliedModifiers.push(
        protoActive ? 'Protosynthesis Atk/SpA (1,3x)' : 'Quark Drive Atk/SpA (1,3x)'
      );
    }
  }

  // Habilidades Ruin que reduzem ataque (próprias do defensor OU aura global de campo)
  const tabletsActive =
    (defenderAbility === 'tablets-of-ruin' || field.ruinAuras?.tablets) &&
    attackerAbility !== 'tablets-of-ruin';
  if (isPhysicalDamage && tabletsActive) {
    rawAtk = Math.floor(rawAtk * 0.75);
    appliedModifiers.push('Tablets of Ruin (0,75x Atk)');
  }
  const vesselActive =
    (defenderAbility === 'vessel-of-ruin' || field.ruinAuras?.vessel) &&
    attackerAbility !== 'vessel-of-ruin';
  if (!isPhysicalDamage && vesselActive) {
    rawAtk = Math.floor(rawAtk * 0.75);
    appliedModifiers.push('Vessel of Ruin (0,75x SpA)');
  }

  // Itens de escolha ofensivos
  if (isPhysicalDamage && !usesDefenseAsAttack && attackerItem === 'choice-band') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Choice Band (1,5x)');
  } else if (!isPhysicalDamage && attackerItem === 'choice-specs') {
    rawAtk = Math.floor(rawAtk * 1.5);
    appliedModifiers.push('Choice Specs (1,5x)');
  }

  // Atributo Defensivo (D)
  const defensiveStatKey: Exclude<StatKey, 'hp'> = hitsPhysicalDefense
    ? 'defense'
    : 'specialDefense';
  let rawDef = defenderStats[defensiveStatKey];

  let defStage = clampStage(defender.statStages?.[defensiveStatKey]);
  if (
    attackerAbility === 'unaware' ||
    moveSlug === 'sacred-sword' ||
    moveSlug === 'darkest-lariat' ||
    moveSlug === 'chip-away'
  ) {
    defStage = 0;
  } else if (isCritical && defStage > 0) {
    defStage = 0;
  }
  rawDef = applyStatStage(rawDef, defStage);

  if (!hitsPhysicalDefense && field.weather === 'sand' && defenderEffectiveTypes.includes('rock')) {
    rawDef = Math.floor(rawDef * 1.5);
    appliedModifiers.push('Sandstorm SpD Rock (1,5x)');
  }
  if (hitsPhysicalDefense && field.weather === 'snow' && defenderEffectiveTypes.includes('ice')) {
    rawDef = Math.floor(rawDef * 1.5);
    appliedModifiers.push('Snow Def Ice (1,5x)');
  }

  // Protosynthesis / Quark Drive (Defensor)
  const defProtoActive =
    defenderAbility === 'protosynthesis' &&
    (defenderItem === 'booster-energy' || field.weather === 'sun');
  const defQuarkActive =
    defenderAbility === 'quark-drive' &&
    (defenderItem === 'booster-energy' || field.terrain === 'electric');
  if (defProtoActive || defQuarkActive) {
    const defHighestKey = getHighestStatKey(defenderStats);
    if (defHighestKey === defensiveStatKey) {
      rawDef = Math.floor(rawDef * 1.3);
      appliedModifiers.push(
        defProtoActive ? 'Protosynthesis Def/SpD (1,3x)' : 'Quark Drive Def/SpD (1,3x)'
      );
    }
  }

  if (hitsPhysicalDefense && defenderAbility === 'fur-coat') {
    rawDef *= 2;
    appliedModifiers.push('Fur Coat (2,0x Def)');
  }
  if (
    hitsPhysicalDefense &&
    defenderAbility === 'marvel-scale' &&
    (defender.status ?? 'none') !== 'none'
  ) {
    rawDef = Math.floor(rawDef * 1.5);
    appliedModifiers.push('Marvel Scale (1,5x Def)');
  }

  const swordActive =
    (attackerAbility === 'sword-of-ruin' || field.ruinAuras?.sword) &&
    defenderAbility !== 'sword-of-ruin';
  if (hitsPhysicalDefense && swordActive) {
    rawDef = Math.floor(rawDef * 0.75);
    appliedModifiers.push('Sword of Ruin (0,75x Def)');
  }
  const beadsActive =
    (attackerAbility === 'beads-of-ruin' || field.ruinAuras?.beads) &&
    defenderAbility !== 'beads-of-ruin';
  if (!hitsPhysicalDefense && beadsActive) {
    rawDef = Math.floor(rawDef * 0.75);
    appliedModifiers.push('Beads of Ruin (0,75x SpD)');
  }

  if (!hitsPhysicalDefense && defenderItem === 'assault-vest') {
    rawDef = Math.floor(rawDef * 1.5);
    appliedModifiers.push('Assault Vest (1,5x SpD)');
  } else if (defenderItem === 'eviolite') {
    rawDef = Math.floor(rawDef * 1.5);
    appliedModifiers.push('Eviolite (1,5x)');
  }

  const effectiveAttackerLevel =
    attacker.statSystem === 'champions_sp'
      ? CHAMPIONS_FIXED_LEVEL
      : Math.max(1, Math.min(100, attacker.level));
  const levelFactor = Math.floor((2 * effectiveAttackerLevel) / 5) + 2;
  let baseDamage =
    Math.floor(
      Math.floor((levelFactor * effectivePower * Math.max(1, rawAtk)) / Math.max(1, rawDef)) / 50
    ) + 2;

  // Golpe em área (Doubles) — auto-detecção + override manual
  const defaultSpread = isSpreadMoveByDefault(moveSlug, {
    terrain: field.terrain,
    attackerGrounded,
    isTerastallized: isTeraActive,
  });
  const isSpreadApplied = Boolean(
    field.isDoubles && (moveOverrides?.isSpreadMove ?? (field.isSpreadMove || defaultSpread))
  );
  if (isSpreadApplied) {
    baseDamage = Math.floor((baseDamage * 3072) / 4096);
    appliedModifiers.push('Golpe em Área Doubles (0,75x)');
  }

  // Clima
  if (field.weather === 'sun') {
    if (moveType === 'fire' || moveSlug === 'hydro-steam') {
      baseDamage = Math.floor(baseDamage * 1.5);
      appliedModifiers.push(
        moveSlug === 'hydro-steam' ? 'Hydro Steam no Sol (1,5x)' : 'Sol Fogo (1,5x)'
      );
    } else if (moveType === 'water') {
      baseDamage = Math.floor(baseDamage * 0.5);
      appliedModifiers.push('Sol Água (0,5x)');
    }
  } else if (field.weather === 'rain') {
    if (moveType === 'water') {
      baseDamage = Math.floor(baseDamage * 1.5);
      appliedModifiers.push('Chuva Água (1,5x)');
    } else if (moveType === 'fire') {
      baseDamage = Math.floor(baseDamage * 0.5);
      appliedModifiers.push('Chuva Fogo (0,5x)');
    }
  }

  // Crítico
  if (isCritical) {
    baseDamage = Math.floor(baseDamage * 1.5);
  }

  // STAB (incluindo Terastallization 1.5x / 2.0x / 2.25x & Stellar!)
  const originalTypes = getOriginalTypes(attacker);
  const hasOriginalStab = originalTypes.includes(moveType);
  let stabMultiplier = 1.0;

  if (isTeraActive && attacker.teraType === 'stellar') {
    if (hasOriginalStab) {
      stabMultiplier = 2.0;
      appliedModifiers.push('Tera Stellar STAB (2,0x)');
    } else {
      stabMultiplier = 1.2;
      appliedModifiers.push('Tera Stellar (1,2x)');
    }
  } else if (isTeraActive && attacker.teraType === moveType) {
    if (hasOriginalStab) {
      stabMultiplier = attackerAbility === 'adaptability' ? 2.25 : 2.0;
      appliedModifiers.push(
        attackerAbility === 'adaptability'
          ? 'Tera STAB Adaptability (2,25x)'
          : 'Tera STAB duplo (2,0x)'
      );
    } else {
      stabMultiplier = attackerAbility === 'adaptability' ? 2.0 : 1.5;
      appliedModifiers.push(
        attackerAbility === 'adaptability' ? 'Tera Adaptability (2,0x)' : 'Tera STAB (1,5x)'
      );
    }
  } else if (hasOriginalStab) {
    stabMultiplier = attackerAbility === 'adaptability' ? 2.0 : 1.5;
    appliedModifiers.push(
      attackerAbility === 'adaptability' ? 'STAB Adaptability (2,0x)' : 'STAB (1,5x)'
    );
  }

  // Mitigações defensivas especiais & habilidades ofensivas finais
  let defensiveMultiplier = 1;
  if (isCritical && attackerAbility === 'sniper') {
    defensiveMultiplier *= 1.5;
  }
  if (
    typeEffectiveness > 1 &&
    (moveSlug === 'collision-course' || moveSlug === 'electro-drift')
  ) {
    defensiveMultiplier *= 1.3333;
    appliedModifiers.push('Super efetivo bônus (1,33x)');
  }
  if (defenderAbility === 'thick-fat' && (moveType === 'fire' || moveType === 'ice')) {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Thick Fat (0,5x)');
  }
  if (defenderAbility === 'heatproof' && moveType === 'fire') {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Heatproof (0,5x)');
  }
  if (defenderAbility === 'dry-skin' && moveType === 'fire') {
    defensiveMultiplier *= 1.25;
    appliedModifiers.push('Dry Skin Fogo (1,25x)');
  }
  if (defenderAbility === 'fluffy') {
    if (moveType === 'fire') {
      defensiveMultiplier *= 2;
      appliedModifiers.push('Fluffy Fogo (2,0x)');
    } else if (isPhysicalDamage) {
      defensiveMultiplier *= 0.5;
      appliedModifiers.push('Fluffy Contato (0,5x)');
    }
  }
  if (defenderAbility === 'punk-rock' && SOUND_MOVES.has(moveSlug)) {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Punk Rock Def (0,5x)');
  }
  if (defenderAbility === 'purifying-salt' && moveType === 'ghost') {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Purifying Salt (0,5x)');
  }
  if (defenderAbility === 'water-bubble' && moveType === 'fire') {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Water Bubble Def (0,5x)');
  }
  if (!hitsPhysicalDefense && defenderAbility === 'ice-scales') {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Ice Scales (0,5x)');
  }
  if (
    defenderEffectiveStartHp >= defenderStats.hp &&
    (defenderAbility === 'multiscale' || defenderAbility === 'shadow-shield')
  ) {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push('Multiscale/Shadow Shield (0,5x)');
  }
  if (
    typeEffectiveness > 1 &&
    (defenderAbility === 'filter' ||
      defenderAbility === 'solid-rock' ||
      defenderAbility === 'prism-armor')
  ) {
    defensiveMultiplier *= 0.75;
    appliedModifiers.push('Filter/Solid Rock (0,75x)');
  }
  if (typeEffectiveness < 1 && attackerAbility === 'tinted-lens') {
    defensiveMultiplier *= 2;
    appliedModifiers.push('Tinted Lens (2,0x)');
  }

  // Friend Guard (Doubles defender ally)
  if (field.isDoubles && defenderSide.friendGuard) {
    defensiveMultiplier *= 0.75;
    appliedModifiers.push('Friend Guard (0,75x)');
  }

  // Screens (Reflect / Light Screen / Aurora Veil — per defender side!)
  const screenActive =
    defenderSide.auroraVeil ||
    (hitsPhysicalDefense ? defenderSide.reflect : defenderSide.lightScreen);
  if (screenActive && !isCritical && attackerAbility !== 'infiltrator') {
    const screenFactor = field.isDoubles ? 2732 / 4096 : 0.5;
    defensiveMultiplier *= screenFactor;
    appliedModifiers.push(field.isDoubles ? 'Screen Doubles (0,67x)' : 'Screen Singles (0,5x)');
  }

  // Type-Resist Berries (0.5x on super-effective hit, or Normal for Chilan Berry)
  const resistBerryType = TYPE_RESIST_BERRIES[defenderItem];
  if (
    resistBerryType &&
    resistBerryType === moveType &&
    (typeEffectiveness > 1 || resistBerryType === 'normal')
  ) {
    defensiveMultiplier *= 0.5;
    appliedModifiers.push(`${defenderItem.replace(/-/g, ' ')} (0,5x)`);
  }

  // Queimadura (Burn)
  const isBurnedPenalty =
    isPhysicalDamage &&
    attackerStatus === 'burn' &&
    attackerAbility !== 'guts' &&
    moveSlug !== 'facade';
  if (isBurnedPenalty) {
    appliedModifiers.push('Queimadura (0,5x físico)');
  }

  // Itens multiplicadores finais
  let itemMultiplier = 1;
  if (attackerItem === 'life-orb') {
    itemMultiplier *= 1.3;
    appliedModifiers.push('Life Orb (1,3x)');
  } else if (attackerItem === 'expert-belt' && typeEffectiveness > 1) {
    itemMultiplier *= 1.2;
    appliedModifiers.push('Expert Belt (1,2x)');
  } else if (attackerItem === 'muscle-band' && isPhysicalDamage) {
    itemMultiplier *= 1.1;
    appliedModifiers.push('Muscle Band (1,1x)');
  } else if (attackerItem === 'wise-glasses' && !isPhysicalDamage) {
    itemMultiplier *= 1.1;
    appliedModifiers.push('Wise Glasses (1,1x)');
  } else if (TYPE_BOOST_ITEMS[attackerItem] === moveType) {
    itemMultiplier *= 1.2;
    appliedModifiers.push(`Item de tipo (${moveType} 1,2x)`);
  } else if (attackerItem === 'punching-glove' && PUNCH_MOVES.has(moveSlug)) {
    itemMultiplier *= 1.1;
    appliedModifiers.push('Punching Glove (1,1x)');
  }

  const defaultHits = fixedMulti
    ? fixedMulti.hits
    : isVariableMultiHit
      ? attackerItem === 'loaded-dice'
        ? 4
        : 3
      : 1;
  const hits =
    typeof moveOverrides?.hits === 'number' && moveOverrides.hits >= 1
      ? Math.min(10, Math.max(1, Math.trunc(moveOverrides.hits)))
      : defaultHits;

  if (hits > 1) {
    appliedModifiers.push(`${hits} acertos`);
  }
  if (hazardReasons.length > 0) {
    appliedModifiers.push(...hazardReasons);
  }

  const rolls: number[] = [];
  for (let randomFactor = 85; randomFactor <= 100; randomFactor++) {
    let dmg = Math.floor((baseDamage * randomFactor) / 100);
    dmg = Math.floor(dmg * stabMultiplier);
    dmg = Math.floor(dmg * typeEffectiveness);
    if (isBurnedPenalty) {
      dmg = Math.floor(dmg * 0.5);
    }
    dmg = Math.floor(dmg * defensiveMultiplier);
    dmg = Math.floor(dmg * itemMultiplier);
    const singleHitDamage = Math.max(1, dmg);
    rolls.push(singleHitDamage * hits);
  }

  const minDamage = Math.min(...rolls);
  const maxDamage = Math.max(...rolls);
  const minPercent = Math.round((minDamage / defenderStats.hp) * 1000) / 10;
  const maxPercent = Math.round((maxDamage / defenderStats.hp) * 1000) / 10;

  const minRemainingHp = Math.max(0, defenderEffectiveStartHp - maxDamage);
  const maxRemainingHp = Math.max(0, defenderEffectiveStartHp - minDamage);
  const minRemainingPercent = Math.round((minRemainingHp / defenderStats.hp) * 1000) / 10;
  const maxRemainingPercent = Math.round((maxRemainingHp / defenderStats.hp) * 1000) / 10;

  const { netPerTurn, hasSitrus, notes: eotNotes } = getEndOfTurnNetRecovery({
    defender,
    defenderMaxHp: defenderStats.hp,
    defenderEffectiveTypes,
    field,
  });

  const verdictContextParts: string[] = [];
  if (hazardDamage > 0) verdictContextParts.push('após hazards');
  if (defenderCurrentHp < defenderStats.hp) {
    verdictContextParts.push(`de ${Math.round((defenderCurrentHp / defenderStats.hp) * 100)}% HP`);
  }
  if (eotNotes.length > 0 && maxDamage < defenderEffectiveStartHp) {
    verdictContextParts.push(eotNotes[0]);
  }

  const { koHits, koChancePercent, koVerdict } = simulateMultiHitKo({
    rolls,
    startHp: defenderEffectiveStartHp,
    maxHp: defenderStats.hp,
    netPerTurn,
    hasSitrus,
    contextSuffix: verdictContextParts.join(', '),
  });

  // Focus Sash / Sturdy survival callout when target starts at 100% HP & single-hit OHKO
  let focusSashNote: string | null = null;
  if (
    hits === 1 &&
    defenderEffectiveStartHp >= defenderStats.hp &&
    maxDamage >= defenderStats.hp &&
    (defenderItem === 'focus-sash' ||
      (defenderAbility === 'sturdy' &&
        attackerAbility !== 'mold-breaker' &&
        attackerAbility !== 'teravolt' &&
        attackerAbility !== 'turboblaze'))
  ) {
    focusSashNote =
      defenderItem === 'focus-sash'
        ? 'Focus Sash garante sobrevivência com 1 HP'
        : 'Sturdy garante sobrevivência com 1 HP';
    appliedModifiers.push(defenderItem === 'focus-sash' ? 'Focus Sash (1 HP)' : 'Sturdy (1 HP)');
  }

  const atkSummary = formatSpreadSummary(attacker.evs, attacker.nature, offensiveStatKey);
  const defHpSummary = formatSpreadSummary(defender.evs, defender.nature, 'hp');
  const defDefSummary = formatSpreadSummary(defender.evs, defender.nature, defensiveStatKey);
  const atkTeraTag = isTeraActive && attacker.teraType ? ` Tera ${attacker.teraType}` : '';
  const defTeraTag =
    defender.isTerastallized && defender.teraType ? ` Tera ${defender.teraType}` : '';
  const hhTag = attackerSide.helpingHand ? ' Helping Hand' : '';
  const critTag = isCritical ? ' em acerto crítico' : '';
  const hitsLabel = hits > 1 ? ` (${hits} hits)` : '';

  const summaryText = `${atkSummary}${hhTag}${atkTeraTag} ${attacker.speciesName} ${move.name}${hitsLabel} vs. ${defHpSummary} / ${defDefSummary}${defTeraTag} ${defender.speciesName}${critTag}: ${minDamage}-${maxDamage} (${minPercent}% - ${maxPercent}%) -- ${koVerdict}`;

  return {
    moveName: move.name,
    moveType,
    damageClass: effectiveDamageClass,
    effectivePower,
    rolls,
    minDamage,
    maxDamage,
    defenderMaxHp: defenderStats.hp,
    defenderCurrentHp,
    hazardDamage,
    minRemainingHp,
    maxRemainingHp,
    minRemainingPercent,
    maxRemainingPercent,
    minPercent,
    maxPercent,
    typeEffectiveness,
    hits,
    isSpreadApplied,
    isCriticalApplied: isCritical,
    isVariableMultiHit,
    focusSashNote,
    koVerdict,
    koHits,
    koChancePercent,
    summaryText,
    appliedModifiers,
  };
}
