import pokemonShowdown from 'pokemon-showdown';

const { Dex } = pokemonShowdown;

export const REGULATION_EXCLUSION_TAG_IDS = [
  'no_restricted',
  'no_legendaries',
  'no_sub_legendaries',
  'no_mythicals',
  'no_ultra_beasts',
  'no_paradox',
  'no_pseudo_legendaries',
  'no_regional_forms',
];

const VALID_TAG_SET = new Set(REGULATION_EXCLUSION_TAG_IDS);

export const RESTRICTED_LEGENDARY_DEX_IDS = new Set([
  150, 249, 250, 382, 383, 384, 483, 484, 487, 643, 644, 646, 716, 717, 718, 789, 790,
  791, 792, 800, 888, 889, 890, 898, 1007, 1008, 1024,
]);

export const SUB_LEGENDARY_DEX_IDS = new Set([
  144, 145, 146, 243, 244, 245, 377, 378, 379, 380, 381, 480, 481, 482, 485, 486, 488,
  638, 639, 640, 641, 642, 645, 772, 773, 785, 786, 787, 788, 891, 892, 894, 895, 896,
  897, 905, 1001, 1002, 1003, 1004, 1014, 1015, 1016, 1017,
]);

export const MYTHICAL_DEX_IDS = new Set([
  151, 251, 385, 386, 489, 490, 491, 492, 493, 494, 647, 648, 649, 719, 720, 721, 801,
  802, 807, 808, 809, 893, 1025,
]);

export const ULTRA_BEAST_DEX_IDS = new Set([
  793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806,
]);

export const PARADOX_DEX_IDS = new Set([
  984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1005, 1006, 1009, 1010,
  1020, 1021, 1022, 1023,
]);

export const PSEUDO_LEGENDARY_DEX_IDS = new Set([
  149, 248, 373, 376, 445, 635, 706, 784, 887, 998,
]);

const POKEAPI_ALT_ID_TO_BASE_DEX = {
  10001: 386, 10002: 386, 10003: 386,
  10006: 492, 10007: 487, 10018: 648,
  10019: 641, 10020: 642, 10021: 645,
  10022: 646, 10023: 646, 10024: 647,
  10043: 150, 10044: 150, 10049: 248, 10058: 445,
  10062: 380, 10063: 381, 10075: 719, 10076: 376,
  10077: 382, 10078: 383, 10079: 384, 10086: 720, 10089: 373,
  10119: 718, 10120: 718, 10181: 718, 10147: 801,
  10155: 800, 10156: 800, 10157: 800,
  10169: 144, 10170: 145, 10171: 146,
  10188: 888, 10189: 889, 10190: 890, 10191: 892, 10192: 893,
  10193: 898, 10194: 898, 10226: 892, 10227: 892, 10228: 809,
  10242: 706, 10245: 483, 10246: 484, 10249: 905,
  10264: 1007, 10265: 1007, 10266: 1007, 10267: 1007,
  10268: 1008, 10269: 1008, 10270: 1008, 10271: 1008,
  10273: 1017, 10274: 1017, 10275: 1017,
  10276: 1024, 10277: 1024,
};

const SLUG_PREFIX_TO_BASE_DEX = [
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

export function sanitizeExcludedTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return Array.from(new Set(rawTags.filter((t) => typeof t === 'string' && VALID_TAG_SET.has(t))));
}

function resolveBaseDex(pokemonId, speciesName, dexSpecies) {
  if (dexSpecies && Number.isInteger(dexSpecies.num) && dexSpecies.num >= 1) {
    return dexSpecies.num;
  }
  if (Number.isInteger(pokemonId) && pokemonId >= 1 && pokemonId <= 1025) {
    return pokemonId;
  }
  if (POKEAPI_ALT_ID_TO_BASE_DEX[pokemonId]) {
    return POKEAPI_ALT_ID_TO_BASE_DEX[pokemonId];
  }
  const lower = String(speciesName || '').trim().toLowerCase();
  if (lower) {
    for (const [prefix, baseId] of SLUG_PREFIX_TO_BASE_DEX) {
      if (lower.startsWith(prefix)) return baseId;
    }
  }
  return pokemonId;
}

export function isPokemonExcludedByRegulationTags(pokemonId, speciesName, regulation, dexSpeciesInput = null) {
  const excludedTags = Array.isArray(regulation?.excludedTags) ? regulation.excludedTags : [];
  if (excludedTags.length === 0) return false;

  const dexSpecies =
    dexSpeciesInput ||
    (speciesName ? Dex.species.get(String(speciesName).replace(/-/g, ' ')) : null);
  const showdownTags = Array.isArray(dexSpecies?.tags) ? dexSpecies.tags : [];
  const baseDex = resolveBaseDex(pokemonId, speciesName, dexSpecies?.exists ? dexSpecies : null);
  const normalizedName = String(speciesName || dexSpecies?.name || '').toLowerCase();

  for (const tagId of excludedTags) {
    if (tagId === 'no_restricted') {
      if (RESTRICTED_LEGENDARY_DEX_IDS.has(baseDex) || showdownTags.includes('Restricted Legendary')) {
        return true;
      }
    } else if (tagId === 'no_sub_legendaries') {
      if (SUB_LEGENDARY_DEX_IDS.has(baseDex) || showdownTags.includes('Sub-Legendary')) {
        return true;
      }
    } else if (tagId === 'no_legendaries') {
      if (
        RESTRICTED_LEGENDARY_DEX_IDS.has(baseDex) ||
        SUB_LEGENDARY_DEX_IDS.has(baseDex) ||
        showdownTags.includes('Restricted Legendary') ||
        showdownTags.includes('Sub-Legendary')
      ) {
        return true;
      }
    } else if (tagId === 'no_mythicals') {
      if (MYTHICAL_DEX_IDS.has(baseDex) || showdownTags.includes('Mythical')) {
        return true;
      }
    } else if (tagId === 'no_ultra_beasts') {
      if (ULTRA_BEAST_DEX_IDS.has(baseDex) || showdownTags.includes('Ultra Beast')) {
        return true;
      }
    } else if (tagId === 'no_paradox') {
      if (PARADOX_DEX_IDS.has(baseDex) || showdownTags.includes('Paradox')) {
        return true;
      }
    } else if (tagId === 'no_pseudo_legendaries') {
      if (PSEUDO_LEGENDARY_DEX_IDS.has(baseDex)) {
        return true;
      }
    } else if (tagId === 'no_regional_forms') {
      if (
        REGIONAL_FORM_REGEX.test(normalizedName) ||
        ['Alola', 'Galar', 'Hisui', 'Paldea'].includes(dexSpecies?.forme)
      ) {
        return true;
      }
    }
  }
  return false;
}
