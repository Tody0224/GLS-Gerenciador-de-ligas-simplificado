import { BaseStats, StatKey } from '../models/pokemon';
import { Regulation, StatTrainingSystem } from '../models/regulation';
import { CompetitiveTeam, StatSpread, TeamMember } from '../models/team';
import { NATURES } from '../constants/natures';

export const MAX_TOTAL_EVS = 510;
export const MAX_SINGLE_STAT_EV = 252;
export const MAX_TOTAL_SP = 66;
export const MAX_SINGLE_STAT_SP = 32;
export const CHAMPIONS_FIXED_IV = 31;
export const CHAMPIONS_FIXED_LEVEL = 50;

export const CHAMPIONS_FIXED_IVS: StatSpread = {
  hp: 31,
  attack: 31,
  defense: 31,
  specialAttack: 31,
  specialDefense: 31,
  speed: 31,
};

const STAT_KEYS_ORDER: StatKey[] = [
  'hp',
  'attack',
  'defense',
  'specialAttack',
  'specialDefense',
  'speed',
];

export interface StatSystemLimits {
  statSystem: StatTrainingSystem;
  maxPerStat: number;
  maxTotal: number;
  unitLabel: 'EV' | 'SP';
  unitPluralLabel: 'EVs' | 'SP';
  fixedIv: number | null;
  fixedLevel: number | null;
}

export function normalizeStatSystem(value: unknown): StatTrainingSystem {
  return value === 'champions_sp' ? 'champions_sp' : 'ev';
}

export function resolveStatSystem(
  team?: Pick<CompetitiveTeam, 'statSystem'> | null,
  regulation?: Pick<Regulation, 'statSystem'> | null
): StatTrainingSystem {
  if (team?.statSystem === 'champions_sp' || team?.statSystem === 'ev') {
    return team.statSystem;
  }
  if (regulation?.statSystem === 'champions_sp' || regulation?.statSystem === 'ev') {
    return regulation.statSystem;
  }
  return 'ev';
}

export function getStatSystemLimits(statSystem: StatTrainingSystem): StatSystemLimits {
  if (statSystem === 'champions_sp') {
    return {
      statSystem: 'champions_sp',
      maxPerStat: MAX_SINGLE_STAT_SP,
      maxTotal: MAX_TOTAL_SP,
      unitLabel: 'EV',
      unitPluralLabel: 'EVs',
      fixedIv: CHAMPIONS_FIXED_IV,
      fixedLevel: CHAMPIONS_FIXED_LEVEL,
    };
  }
  return {
    statSystem: 'ev',
    maxPerStat: MAX_SINGLE_STAT_EV,
    maxTotal: MAX_TOTAL_EVS,
    unitLabel: 'EV',
    unitPluralLabel: 'EVs',
    fixedIv: null,
    fixedLevel: null,
  };
}

export function evToChampionsSp(ev: number): number {
  const safe = Math.max(0, Math.floor(Number(ev) || 0));
  if (safe <= 0) return 0;
  return Math.min(MAX_SINGLE_STAT_SP, Math.floor((safe + 4) / 8));
}

export function championsSpToEv(sp: number): number {
  const safe = Math.max(0, Math.min(MAX_SINGLE_STAT_SP, Math.floor(Number(sp) || 0)));
  if (safe <= 0) return 0;
  return Math.min(MAX_SINGLE_STAT_EV, safe * 8 - 4);
}

export function convertEvSpreadToChampionsSp(evs: StatSpread): StatSpread {
  const result: StatSpread = {
    hp: evToChampionsSp(evs.hp),
    attack: evToChampionsSp(evs.attack),
    defense: evToChampionsSp(evs.defense),
    specialAttack: evToChampionsSp(evs.specialAttack),
    specialDefense: evToChampionsSp(evs.specialDefense),
    speed: evToChampionsSp(evs.speed),
  };

  // Defensivo: caso um spread legado inválido ultrapasse 510 EVs, garante soma <= 66 SP
  let excess = getTotalEvs(result) - MAX_TOTAL_SP;
  while (excess > 0) {
    let targetKey: StatKey | null = null;
    for (let i = STAT_KEYS_ORDER.length - 1; i >= 0; i -= 1) {
      const k = STAT_KEYS_ORDER[i];
      if (result[k] > 0) {
        targetKey = k;
        break;
      }
    }
    if (!targetKey) break;
    const drop = Math.min(result[targetKey], excess);
    result[targetKey] -= drop;
    excess -= drop;
  }

  return result;
}

export interface SpToEvConversionResult {
  evs: StatSpread;
  totalEvs: number;
  overflowDetected: boolean;
  trimmedEvs: number;
}

export function convertChampionsSpSpreadToEv(
  sps: StatSpread,
  options: { fitTraditionalCap?: boolean } = {}
): SpToEvConversionResult {
  const fitTraditionalCap = options.fitTraditionalCap !== false;
  const evs: StatSpread = {
    hp: championsSpToEv(sps.hp),
    attack: championsSpToEv(sps.attack),
    defense: championsSpToEv(sps.defense),
    specialAttack: championsSpToEv(sps.specialAttack),
    specialDefense: championsSpToEv(sps.specialDefense),
    speed: championsSpToEv(sps.speed),
  };

  const rawTotal = getTotalEvs(evs);
  const overflowDetected = rawTotal > MAX_TOTAL_EVS;
  let trimmedEvs = 0;

  if (fitTraditionalCap && overflowDetected) {
    while (getTotalEvs(evs) > MAX_TOTAL_EVS) {
      // Reduz do menor atributo investido (em degraus de 8 EVs, ou 4 EVs quando resta 4)
      let candidateKey: StatKey | null = null;
      let smallestVal = Infinity;
      for (const key of STAT_KEYS_ORDER) {
        const val = evs[key];
        if (val > 0 && val <= smallestVal) {
          smallestVal = val;
          candidateKey = key;
        }
      }
      if (!candidateKey) break;
      const step = evs[candidateKey] <= 4 ? evs[candidateKey] : Math.min(8, evs[candidateKey] - 4);
      const effectiveStep = step > 0 ? step : evs[candidateKey];
      evs[candidateKey] -= effectiveStep;
      trimmedEvs += effectiveStep;
    }
  }

  return {
    evs,
    totalEvs: getTotalEvs(evs),
    overflowDetected,
    trimmedEvs,
  };
}

export function hasNonMaxIvs(ivs: StatSpread): boolean {
  return STAT_KEYS_ORDER.some((k) => (ivs[k] ?? 31) !== CHAMPIONS_FIXED_IV);
}

export function convertTeamMemberStatSystem(
  member: TeamMember,
  from: StatTrainingSystem,
  to: StatTrainingSystem
): { member: TeamMember; hadCustomIvs: boolean; trimmedEvs: number } {
  if (from === to) {
    if (to === 'champions_sp') {
      const hadCustomIvs = hasNonMaxIvs(member.ivs);
      return {
        member: {
          ...member,
          level: CHAMPIONS_FIXED_LEVEL,
          ivs: { ...CHAMPIONS_FIXED_IVS },
        },
        hadCustomIvs,
        trimmedEvs: 0,
      };
    }
    return { member, hadCustomIvs: false, trimmedEvs: 0 };
  }

  if (from === 'ev' && to === 'champions_sp') {
    const hadCustomIvs = hasNonMaxIvs(member.ivs);
    return {
      member: {
        ...member,
        level: CHAMPIONS_FIXED_LEVEL,
        evs: convertEvSpreadToChampionsSp(member.evs),
        ivs: { ...CHAMPIONS_FIXED_IVS },
      },
      hadCustomIvs,
      trimmedEvs: 0,
    };
  }

  const converted = convertChampionsSpSpreadToEv(member.evs, { fitTraditionalCap: true });
  return {
    member: {
      ...member,
      evs: converted.evs,
    },
    hadCustomIvs: false,
    trimmedEvs: converted.trimmedEvs,
  };
}

export function getNatureMultiplier(natureName: string, stat: Exclude<StatKey, 'hp'>): number {
  const nature = NATURES.find((n) => n.name.toLowerCase() === natureName.toLowerCase());
  if (!nature) return 1;
  if (nature.increased === stat) return 1.1;
  if (nature.decreased === stat) return 0.9;
  return 1;
}

export function calculateFinalStats(params: {
  pokemonId: number;
  baseStats: BaseStats;
  evs: StatSpread;
  ivs: StatSpread;
  nature: string;
  level: number;
  generation?: number;
  statSystem?: StatTrainingSystem;
}): BaseStats {
  const {
    pokemonId,
    baseStats,
    evs,
    ivs,
    nature,
    level,
    generation = 9,
    statSystem = 'ev',
  } = params;

  if (statSystem === 'champions_sp') {
    const clampSp = (v: number) =>
      Math.max(0, Math.min(MAX_SINGLE_STAT_SP, Math.floor(Number(v) || 0)));

    // Pokémon Champions: Nv. 50 fixo, IVs 31 fixos, 1 SP = +1 ponto bruto antes da natureza
    const hp = pokemonId === 292 ? 1 : baseStats.hp + 75 + clampSp(evs.hp);

    const calcChampionsOther = (stat: Exclude<StatKey, 'hp'>): number => {
      const raw = baseStats[stat] + 20 + clampSp(evs[stat]);
      const mult = getNatureMultiplier(nature, stat);
      if (mult > 1) return Math.floor((raw * 11) / 10);
      if (mult < 1) return Math.floor((raw * 9) / 10);
      return raw;
    };

    return {
      hp,
      attack: calcChampionsOther('attack'),
      defense: calcChampionsOther('defense'),
      specialAttack: calcChampionsOther('specialAttack'),
      specialDefense: calcChampionsOther('specialDefense'),
      speed: calcChampionsOther('speed'),
    };
  }

  const safeLevel = Math.max(1, Math.min(100, level));

  // Shedinja sempre possui 1 de HP
  const hp =
    pokemonId === 292
      ? 1
      : generation <= 2
      ? Math.floor(
          (((baseStats.hp + ivs.hp) * 2 + Math.floor(Math.ceil(Math.sqrt(evs.hp * 256)) / 4)) *
            safeLevel) /
            100
        ) +
        safeLevel +
        10
      : Math.floor(
          ((2 * baseStats.hp + ivs.hp + Math.floor(evs.hp / 4)) * safeLevel) / 100
        ) +
        safeLevel +
        10;

  const calcOther = (stat: Exclude<StatKey, 'hp'>): number => {
    const base = baseStats[stat];
    const iv = ivs[stat];
    const ev = evs[stat];

    if (generation <= 2) {
      return (
        Math.floor(
          (((base + iv) * 2 + Math.floor(Math.ceil(Math.sqrt(ev * 256)) / 4)) * safeLevel) / 100
        ) + 5
      );
    }

    const raw = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * safeLevel) / 100) + 5;
    const mult = getNatureMultiplier(nature, stat);
    if (mult > 1) return Math.floor((raw * 11) / 10);
    if (mult < 1) return Math.floor((raw * 9) / 10);
    return raw;
  };

  return {
    hp,
    attack: calcOther('attack'),
    defense: calcOther('defense'),
    specialAttack: calcOther('specialAttack'),
    specialDefense: calcOther('specialDefense'),
    speed: calcOther('speed'),
  };
}

export function getTotalEvs(evs: StatSpread): number {
  return (
    evs.hp +
    evs.attack +
    evs.defense +
    evs.specialAttack +
    evs.specialDefense +
    evs.speed
  );
}
