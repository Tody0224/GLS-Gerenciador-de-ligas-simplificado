export type RegulationExclusionTagId =
  | 'no_restricted'
  | 'no_legendaries'
  | 'no_sub_legendaries'
  | 'no_mythicals'
  | 'no_ultra_beasts'
  | 'no_paradox'
  | 'no_pseudo_legendaries'
  | 'no_regional_forms';

export interface RegulationExclusionTagMeta {
  id: RegulationExclusionTagId;
  label: string;
  shortLabel: string;
  description: string;
}

export const REGULATION_EXCLUSION_TAGS: RegulationExclusionTagMeta[] = [
  {
    id: 'no_restricted',
    label: 'Sem Lendários de Capa',
    shortLabel: 'Sem Capa',
    description: 'Bloqueia os 27 Lendários Restritos/de capa (Mewtwo, Kyogre, Zacian, Calyrex, Koraidon, Miraidon, Terapagos etc.).',
  },
  {
    id: 'no_legendaries',
    label: 'Sem Lendários',
    shortLabel: 'Sem Lendários',
    description: 'Bloqueia todos os Lendários de Capa e Sub-Lendários (inclui Aves, Tapus, Urshifu, Ogerpon, Tesouros da Ruína etc.).',
  },
  {
    id: 'no_sub_legendaries',
    label: 'Sem Sub-Lendários',
    shortLabel: 'Sem Sub-Lend.',
    description: 'Bloqueia apenas os 44 Sub-Lendários (Articuno, Heatran, Landorus, Tapus, Urshifu, Ogerpon etc.).',
  },
  {
    id: 'no_mythicals',
    label: 'Sem Míticos',
    shortLabel: 'Sem Míticos',
    description: 'Bloqueia os 23 Pokémon Míticos (Mew, Celebi, Jirachi, Deoxys, Arceus, Darkrai, Magearna, Pecharunt etc.).',
  },
  {
    id: 'no_ultra_beasts',
    label: 'Sem Ultra Beasts',
    shortLabel: 'Sem UB',
    description: 'Bloqueia as 11 Ultra Beasts (Nihilego, Buzzwole, Kartana, Celesteela, Naganadel, Blacephalon etc.).',
  },
  {
    id: 'no_paradox',
    label: 'Sem Paradoxos',
    shortLabel: 'Sem Paradox',
    description: 'Bloqueia todos os 20 Pokémon Paradoxo (Flutter Mane, Iron Hands, Raging Bolt, Gouging Fire, Iron Crown etc.).',
  },
  {
    id: 'no_pseudo_legendaries',
    label: 'Sem Pseudo-Lendários',
    shortLabel: 'Sem Pseudo',
    description: 'Bloqueia os 10 Pseudo-Lendários de 600 BST (Dragonite, Tyranitar, Salamence, Metagross, Garchomp, Dragapult etc.).',
  },
  {
    id: 'no_regional_forms',
    label: 'Sem Formas Regionais',
    shortLabel: 'Sem Regionais',
    description: 'Bloqueia formas regionais de Alola, Galar, Hisui e Paldea.',
  },
];

export const RESTRICTED_LEGENDARY_DEX_IDS = new Set<number>([
  150, 249, 250, 382, 383, 384, 483, 484, 487, 643, 644, 646, 716, 717, 718, 789, 790,
  791, 792, 800, 888, 889, 890, 898, 1007, 1008, 1024,
]);

export const SUB_LEGENDARY_DEX_IDS = new Set<number>([
  144, 145, 146, 243, 244, 245, 377, 378, 379, 380, 381, 480, 481, 482, 485, 486, 488,
  638, 639, 640, 641, 642, 645, 772, 773, 785, 786, 787, 788, 891, 892, 894, 895, 896,
  897, 905, 1001, 1002, 1003, 1004, 1014, 1015, 1016, 1017,
]);

export const MYTHICAL_DEX_IDS = new Set<number>([
  151, 251, 385, 386, 489, 490, 491, 492, 493, 494, 647, 648, 649, 719, 720, 721, 801,
  802, 807, 808, 809, 893, 1025,
]);

export const ULTRA_BEAST_DEX_IDS = new Set<number>([
  793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806,
]);

export const PARADOX_DEX_IDS = new Set<number>([
  984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1005, 1006, 1009, 1010,
  1020, 1021, 1022, 1023,
]);

export const PSEUDO_LEGENDARY_DEX_IDS = new Set<number>([
  149, 248, 373, 376, 445, 635, 706, 784, 887, 998,
]);

const POKEAPI_ALT_ID_TO_BASE_DEX: Record<number, number> = {
  10001: 386, 10002: 386, 10003: 386, // Deoxys
  10006: 492, // Shaymin-Sky
  10007: 487, // Giratina-Origin
  10018: 648, // Meloetta-Pirouette
  10019: 641, 10020: 642, 10021: 645, // Therian Trio
  10022: 646, 10023: 646, // Kyurem Black/White
  10024: 647, // Keldeo-Resolute
  10043: 150, 10044: 150, // Mewtwo Mega X/Y
  10049: 248, // Tyranitar-Mega
  10058: 445, // Garchomp-Mega
  10062: 380, 10063: 381, // Lati@s-Mega
  10075: 719, // Diancie-Mega
  10076: 376, // Metagross-Mega
  10077: 382, 10078: 383, 10079: 384, // Primal & Mega Rayquaza
  10086: 720, // Hoopa-Unbound
  10089: 373, // Salamence-Mega
  10119: 718, 10120: 718, 10181: 718, // Zygarde forms
  10147: 801, // Magearna-Original
  10155: 800, 10156: 800, 10157: 800, // Necrozma forms
  10169: 144, 10170: 145, 10171: 146, // Galarian Birds
  10188: 888, 10189: 889, // Zacian/Zamazenta Crowned
  10190: 890, // Eternatus-Eternamax
  10191: 892, // Urshifu-Rapid-Strike
  10192: 893, // Zarude-Dada
  10193: 898, 10194: 898, // Calyrex Ice/Shadow
  10226: 892, 10227: 892, // Urshifu Gmax
  10228: 809, // Melmetal Gmax
  10242: 706, // Goodra-Hisui
  10245: 483, 10246: 484, // Origin Dialga/Palkia
  10249: 905, // Enamorus-Therian
  10264: 1007, 10265: 1007, 10266: 1007, 10267: 1007, // Koraidon builds
  10268: 1008, 10269: 1008, 10270: 1008, 10271: 1008, // Miraidon builds
  10273: 1017, 10274: 1017, 10275: 1017, // Ogerpon Masks
  10276: 1024, 10277: 1024, // Terapagos Terastal/Stellar
};

const SLUG_PREFIX_TO_BASE_DEX: Array<[string, number]> = [
  ['mewtwo-', 150], ['lugia-', 249], ['ho-oh-', 250], ['kyogre-', 382], ['groudon-', 383],
  ['rayquaza-', 384], ['dialga-', 483], ['palkia-', 484], ['giratina-', 487], ['reshiram-', 643],
  ['zekrom-', 644], ['kyurem-', 646], ['xerneas-', 716], ['yveltal-', 717], ['zygarde-', 718],
  ['solgaleo-', 791], ['lunala-', 792], ['necrozma-', 800], ['zacian-', 888], ['zamazenta-', 889],
  ['eternatus-', 890], ['calyrex-', 898], ['koraidon-', 1007], ['miraidon-', 1008], ['terapagos-', 1024],
  ['articuno-', 144], ['zapdos-', 145], ['moltres-', 146], ['latias-', 380], ['latios-', 381],
  ['tornadus-', 641], ['thundurus-', 642], ['landorus-', 645], ['enamorus-', 905],
  ['urshifu-', 892], ['ogerpon-', 1017], ['deoxys-', 386], ['shaymin-', 492], ['arceus-', 493],
  ['keldeo-', 647], ['meloetta-', 648], ['genesect-', 649], ['diancie-', 719], ['hoopa-', 720],
  ['magearna-', 801], ['zarude-', 893], ['melmetal-', 809],
  ['dragonite-', 149], ['tyranitar-', 248], ['salamence-', 373], ['metagross-', 376],
  ['garchomp-', 445], ['goodra-', 706], ['kommo-o-', 784], ['dragapult-', 887], ['baxcalibur-', 998],
];

const REGIONAL_FORM_REGEX = /(^|-)(alola|galar|hisui|paldea)(-|$)/i;

const VALID_EXCLUSION_TAG_SET = new Set<string>(
  REGULATION_EXCLUSION_TAGS.map((tag) => tag.id)
);

export function sanitizeRegulationExclusionTags(rawTags: unknown): RegulationExclusionTagId[] {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set<RegulationExclusionTagId>();
  for (const item of rawTags) {
    if (typeof item === 'string' && VALID_EXCLUSION_TAG_SET.has(item)) {
      seen.add(item as RegulationExclusionTagId);
    }
  }
  return Array.from(seen);
}

export function resolveBaseDexNumberForPokemon(
  pokemonId: number,
  pokemonName?: string,
  dexNumber?: number
): number {
  if (typeof dexNumber === 'number' && Number.isInteger(dexNumber) && dexNumber >= 1 && dexNumber <= 1025) {
    return dexNumber;
  }
  if (Number.isInteger(pokemonId) && pokemonId >= 1 && pokemonId <= 1025) {
    return pokemonId;
  }
  const mappedAlt = POKEAPI_ALT_ID_TO_BASE_DEX[pokemonId];
  if (mappedAlt) return mappedAlt;

  const lowerName = (pokemonName ?? '').trim().toLowerCase();
  if (lowerName) {
    for (const [prefix, baseId] of SLUG_PREFIX_TO_BASE_DEX) {
      if (lowerName.startsWith(prefix)) return baseId;
    }
  }
  return pokemonId;
}

export function isPokemonExcludedByTag(
  tagId: RegulationExclusionTagId,
  pokemonId: number,
  pokemonName?: string,
  dexNumber?: number
): boolean {
  const baseDex = resolveBaseDexNumberForPokemon(pokemonId, pokemonName, dexNumber);
  switch (tagId) {
    case 'no_restricted':
      return RESTRICTED_LEGENDARY_DEX_IDS.has(baseDex);
    case 'no_sub_legendaries':
      return SUB_LEGENDARY_DEX_IDS.has(baseDex);
    case 'no_legendaries':
      return RESTRICTED_LEGENDARY_DEX_IDS.has(baseDex) || SUB_LEGENDARY_DEX_IDS.has(baseDex);
    case 'no_mythicals':
      return MYTHICAL_DEX_IDS.has(baseDex);
    case 'no_ultra_beasts':
      return ULTRA_BEAST_DEX_IDS.has(baseDex);
    case 'no_paradox':
      return PARADOX_DEX_IDS.has(baseDex);
    case 'no_pseudo_legendaries':
      return PSEUDO_LEGENDARY_DEX_IDS.has(baseDex);
    case 'no_regional_forms':
      return Boolean(pokemonName && REGIONAL_FORM_REGEX.test(pokemonName));
    default:
      return false;
  }
}

export function isPokemonExcludedByTags(
  pokemonId: number,
  excludedTags: RegulationExclusionTagId[] | undefined,
  pokemonName?: string,
  dexNumber?: number
): boolean {
  if (!Array.isArray(excludedTags) || excludedTags.length === 0) return false;
  return excludedTags.some((tagId) =>
    isPokemonExcludedByTag(tagId, pokemonId, pokemonName, dexNumber)
  );
}

export function getRegulationExclusionTagMeta(
  tagId: RegulationExclusionTagId
): RegulationExclusionTagMeta | undefined {
  return REGULATION_EXCLUSION_TAGS.find((tag) => tag.id === tagId);
}
