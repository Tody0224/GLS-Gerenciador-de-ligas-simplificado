import crypto from 'node:crypto';
import pokemonShowdown from 'pokemon-showdown';
import {
  isChampionsShowdownFormat,
  packPokePaste,
  validateTeamAgainstFormat,
} from './showdownLocalServer.js';
import { isPokemonExcludedByRegulationTags } from './regulationExclusionTags.js';

const { Dex, Teams, TeamValidator } = pokemonShowdown;

export const RANDOM_DOUBLES_TEAM_SIZE = 10;
export const RANDOM_DOUBLES_PICKED_SIZE = 4;

export const RANDOM_DOUBLES_CUSTOM_RULES =
  'Species Clause,Nickname Clause,Endless Battle Clause,HP Percentage Mod,Item Clause = 1,Adjust Level = 50,!! Max Team Size = 10,Picked Team Size = 4,Terastal Clause';

const SPECIAL_SHOWDOWN_TO_POKEAPI = {
  'ogerpon-wellspring': { id: 10273, slug: 'ogerpon-wellspring-mask' },
  'ogerpon-hearthflame': { id: 10274, slug: 'ogerpon-hearthflame-mask' },
  'ogerpon-cornerstone': { id: 10275, slug: 'ogerpon-cornerstone-mask' },
  'indeedee-f': { id: 10186, slug: 'indeedee-female' },
  'basculegion-f': { id: 10248, slug: 'basculegion-female' },
  'meowstic-f': { id: 10025, slug: 'meowstic-female' },
  'oinkologne-f': { id: 10254, slug: 'oinkologne-female' },
  'ursaluna-bloodmoon': { id: 10272, slug: 'ursaluna-bloodmoon' },
  'urshifu-rapid-strike': { id: 10191, slug: 'urshifu-rapid-strike' },
  'calyrex-ice': { id: 10193, slug: 'calyrex-ice' },
  'calyrex-shadow': { id: 10194, slug: 'calyrex-shadow' },
  'landorus-therian': { id: 10021, slug: 'landorus-therian' },
  'tornadus-therian': { id: 10019, slug: 'tornadus-therian' },
  'thundurus-therian': { id: 10020, slug: 'thundurus-therian' },
  'enamorus-therian': { id: 10249, slug: 'enamorus-therian' },
  'giratina-origin': { id: 10007, slug: 'giratina-origin' },
  'dialga-origin': { id: 10245, slug: 'dialga-origin' },
  'palkia-origin': { id: 10246, slug: 'palkia-origin' },
  'zacian-crowned': { id: 10188, slug: 'zacian-crowned' },
  'zamazenta-crowned': { id: 10189, slug: 'zamazenta-crowned' },
  'kyurem-black': { id: 10022, slug: 'kyurem-black' },
  'kyurem-white': { id: 10023, slug: 'kyurem-white' },
  'necrozma-dusk-mane': { id: 10155, slug: 'necrozma-dusk' },
  'necrozma-dawn-wings': { id: 10156, slug: 'necrozma-dawn' },
  'rotom-wash': { id: 10009, slug: 'rotom-wash' },
  'rotom-heat': { id: 10008, slug: 'rotom-heat' },
  'rotom-mow': { id: 10012, slug: 'rotom-mow' },
  'rotom-frost': { id: 10010, slug: 'rotom-frost' },
  'rotom-fan': { id: 10011, slug: 'rotom-fan' },
  'maushold-four': { id: 10257, slug: 'maushold-family-of-four' },
  'tatsugiri-droopy': { id: 10258, slug: 'tatsugiri-droopy' },
  'tatsugiri-stretchy': { id: 10259, slug: 'tatsugiri-stretchy' },
  'tauros-paldea-combat': { id: 10250, slug: 'tauros-paldea-combat-breed' },
  'tauros-paldea-blaze': { id: 10251, slug: 'tauros-paldea-blaze-breed' },
  'tauros-paldea-aqua': { id: 10252, slug: 'tauros-paldea-aqua-breed' },
  'raichu-alola': { id: 10100, slug: 'raichu-alola' },
  'sandslash-alola': { id: 10102, slug: 'sandslash-alola' },
  'ninetales-alola': { id: 10104, slug: 'ninetales-alola' },
  'dugtrio-alola': { id: 10106, slug: 'dugtrio-alola' },
  'persian-alola': { id: 10108, slug: 'persian-alola' },
  'golem-alola': { id: 10111, slug: 'golem-alola' },
  'muk-alola': { id: 10113, slug: 'muk-alola' },
  'exeggutor-alola': { id: 10114, slug: 'exeggutor-alola' },
  'marowak-alola': { id: 10115, slug: 'marowak-alola' },
  'weezing-galar': { id: 10167, slug: 'weezing-galar' },
  'slowbro-galar': { id: 10165, slug: 'slowbro-galar' },
  'slowking-galar': { id: 10172, slug: 'slowking-galar' },
  'articuno-galar': { id: 10169, slug: 'articuno-galar' },
  'zapdos-galar': { id: 10170, slug: 'zapdos-galar' },
  'moltres-galar': { id: 10171, slug: 'moltres-galar' },
  'darmanitan-galar': { id: 10177, slug: 'darmanitan-galar-standard' },
  'arcanine-hisui': { id: 10230, slug: 'arcanine-hisui' },
  'electrode-hisui': { id: 10232, slug: 'electrode-hisui' },
  'typhlosion-hisui': { id: 10233, slug: 'typhlosion-hisui' },
  'samurott-hisui': { id: 10236, slug: 'samurott-hisui' },
  'lilligant-hisui': { id: 10237, slug: 'lilligant-hisui' },
  'zoroark-hisui': { id: 10239, slug: 'zoroark-hisui' },
  'braviary-hisui': { id: 10240, slug: 'braviary-hisui' },
  'goodra-hisui': { id: 10242, slug: 'goodra-hisui' },
  'avalugg-hisui': { id: 10243, slug: 'avalugg-hisui' },
  'decidueye-hisui': { id: 10244, slug: 'decidueye-hisui' },
  'lycanroc-midnight': { id: 10126, slug: 'lycanroc-midnight' },
  'lycanroc-dusk': { id: 10152, slug: 'lycanroc-dusk' },
  'oricorio-pom-pom': { id: 10123, slug: 'oricorio-pom-pom' },
  'oricorio-pau': { id: 10124, slug: 'oricorio-pau' },
  'oricorio-sensu': { id: 10125, slug: 'oricorio-sensu' },
  'shaymin-sky': { id: 10006, slug: 'shaymin-sky' },
  'deoxys-attack': { id: 10001, slug: 'deoxys-attack' },
  'deoxys-defense': { id: 10002, slug: 'deoxys-defense' },
  'deoxys-speed': { id: 10003, slug: 'deoxys-speed' },
};

const POKEAPI_ALT_TO_SHOWDOWN = Object.fromEntries(
  Object.entries(SPECIAL_SHOWDOWN_TO_POKEAPI).map(([showdownKey, meta]) => [
    meta.id,
    { showdownKey, slug: meta.slug },
  ])
);

const COMPETITIVE_DOUBLES_SAFE_ITEMS = [
  'Sitrus Berry',
  'Focus Sash',
  'Life Orb',
  'Leftovers',
  'Safety Goggles',
  'Covert Cloak',
  'Clear Amulet',
  'Rocky Helmet',
  'Lum Berry',
  'Expert Belt',
  'Mental Herb',
  'Weakness Policy',
  'Light Clay',
  'Heavy-Duty Boots',
  'Throat Spray',
  'Wiki Berry',
  'Mago Berry',
  'Aguav Berry',
  'Iapapa Berry',
  'Figy Berry',
  'Bright Powder',
  'Protective Pads',
  'Scope Lens',
  'Wide Lens',
];

const DOUBLES_SUPPORT_PRIORITY = [
  'protect',
  'detect',
  'spikyshield',
  'banefulbunker',
  'kingsshield',
  'silkstrap',
  'obstruct',
  'fakeout',
  'tailwind',
  'trickroom',
  'helpinghand',
  'followme',
  'ragepowder',
  'icywind',
  'electroweb',
  'snarl',
  'partingshot',
  'uturn',
  'voltswitch',
  'flipturn',
  'willowisp',
  'thunderwave',
  'spore',
  'sleeppowder',
  'taunt',
  'encore',
  'wideguard',
  'quickguard',
  'pollenpuff',
  'healpulse',
  'auroraveil',
  'reflect',
  'lightscreen',
  'knockoff',
];

const STAT_KEY_SHOWDOWN_TO_TEAM = {
  hp: 'hp',
  atk: 'attack',
  def: 'defense',
  spa: 'specialAttack',
  spd: 'specialDefense',
  spe: 'speed',
};

const TEAM_TO_SHOWDOWN_EV_LABEL = {
  hp: 'HP',
  attack: 'Atk',
  defense: 'Def',
  specialAttack: 'SpA',
  specialDefense: 'SpD',
  speed: 'Spe',
};

const ORDERED_TEAM_STATS = [
  'hp',
  'attack',
  'defense',
  'specialAttack',
  'specialDefense',
  'speed',
];

function toSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/['’.:]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getOfficialSpriteUrl(pokemonId) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png`;
}

function shuffleInPlace(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function evToChampionsSp(ev) {
  const numeric = Number(ev ?? 0);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.min(32, Math.floor((numeric + 4) / 8));
}

function convertSpreadToChampionsSp(spread) {
  const result = {};
  let total = 0;
  for (const key of ORDERED_TEAM_STATS) {
    const val = evToChampionsSp(spread[key]);
    result[key] = val;
    total += val;
  }
  let overflow = total - 66;
  if (overflow > 0) {
    const ascending = [...ORDERED_TEAM_STATS].sort((a, b) => result[a] - result[b]);
    for (const key of ascending) {
      if (overflow <= 0) break;
      const cut = Math.min(result[key], overflow);
      result[key] -= cut;
      overflow -= cut;
    }
  }
  return result;
}

function buildCatalogLookup(catalogEntries = []) {
  const byId = new Map();
  const byShowdownKey = new Map();
  if (Array.isArray(catalogEntries)) {
    for (const entry of catalogEntries) {
      const id = Number(entry?.id);
      const rawName = typeof entry?.name === 'string' ? entry.name.trim().toLowerCase() : '';
      if (!Number.isInteger(id) || id < 1 || !rawName) continue;
      byId.set(id, rawName);
      byShowdownKey.set(rawName, { id, slug: rawName });
      const dexSpecies = Dex.species.get(rawName.replace(/-/g, ' '));
      if (dexSpecies?.exists) {
        byShowdownKey.set(toSlug(dexSpecies.name), { id, slug: rawName });
      }
    }
  }
  return { byId, byShowdownKey };
}

function resolvePokeApiMetaForSpecies(species, catalogLookup) {
  const showdownSlug = toSlug(species.name);
  const fromCatalog = catalogLookup.byShowdownKey.get(showdownSlug);
  if (fromCatalog) {
    return fromCatalog;
  }
  const fromSpecial = SPECIAL_SHOWDOWN_TO_POKEAPI[showdownSlug];
  if (fromSpecial) {
    return { id: fromSpecial.id, slug: fromSpecial.slug };
  }
  return {
    id: species.num,
    slug: showdownSlug,
  };
}

function resolveShowdownSpeciesForPokemonId(pokemonId, catalogLookup) {
  const catalogSlug = catalogLookup.byId.get(pokemonId);
  if (catalogSlug) {
    const mappedSpecial = Object.values(SPECIAL_SHOWDOWN_TO_POKEAPI).find(
      (entry) => entry.slug === catalogSlug
    );
    const direct = Dex.species.get(catalogSlug.replace(/-/g, ' '));
    if (direct?.exists) return direct;
    if (mappedSpecial) {
      const specialEntry = Object.entries(SPECIAL_SHOWDOWN_TO_POKEAPI).find(
        ([, val]) => val.slug === catalogSlug
      );
      if (specialEntry) {
        const s = Dex.species.get(specialEntry[0]);
        if (s?.exists) return s;
      }
    }
  }
  const specialById = POKEAPI_ALT_TO_SHOWDOWN[pokemonId];
  if (specialById) {
    const s = Dex.species.get(specialById.showdownKey);
    if (s?.exists) return s;
  }
  return (
    Dex.species.all().find((s) => s.exists && s.num === pokemonId && !s.forme) || null
  );
}

function isPokemonLegalInRegulation(pokemonId, speciesSlug, regulation, voteOverrides, dexSpeciesInput = null) {
  const override = voteOverrides?.[String(pokemonId)];
  if (override === 'ban') return false;

  if (Array.isArray(regulation?.allowedMechanics)) {
    const lowerSlug = String(speciesSlug || '').toLowerCase();
    if (lowerSlug.includes('-mega') && !regulation.allowedMechanics.includes('mega')) {
      return false;
    }
    if (lowerSlug.includes('-gmax') && !regulation.allowedMechanics.includes('gmax')) {
      return false;
    }
  }

  if (override === 'unban') return true;

  if (isPokemonExcludedByRegulationTags(pokemonId, speciesSlug, regulation, dexSpeciesInput)) {
    return false;
  }

  if (regulation?.ruleType === 'only_selected') {
    return Array.isArray(regulation.allowedPokemonIds) && regulation.allowedPokemonIds.includes(pokemonId);
  }
  return !(Array.isArray(regulation?.bannedPokemonIds) && regulation.bannedPokemonIds.includes(pokemonId));
}

function isSpeciesEligibleForTournament(species, regulation, voteOverrides, catalogLookup) {
  if (!species || !species.exists || species.num < 1) return false;
  if (species.isNonstandard && species.isNonstandard !== 'Past') {
    if (regulation?.versionGroup !== 'national-dex') return false;
  }
  // Excluir formas apenas de batalha exceto se explicitamente selecionada (ex.: Mega em Champions/only_selected)
  if (species.battleOnly && species.forme !== 'Mega') return false;

  const regGen = Number.isInteger(regulation?.generation) ? regulation.generation : 9;
  if (species.gen > regGen) return false;

  const meta = resolvePokeApiMetaForSpecies(species, catalogLookup);
  if (species.forme === 'Mega') {
    const allowedMegas = Array.isArray(regulation?.allowedMechanics)
      ? regulation.allowedMechanics.includes('mega')
      : false;
    if (!allowedMegas) return false;
  }
  if (species.forme === 'Gmax') {
    const allowedGmax = Array.isArray(regulation?.allowedMechanics)
      ? regulation.allowedMechanics.includes('gmax')
      : false;
    if (!allowedGmax) return false;
  }

  // Verificar também banimento pelo ID base da espécie (caso usuário tenha banido o # base)
  const baseOverride = voteOverrides?.[String(species.num)];
  if (baseOverride === 'ban' && meta.id !== species.num) return false;
  if (
    regulation?.ruleType !== 'only_selected' &&
    Array.isArray(regulation?.bannedPokemonIds) &&
    regulation.bannedPokemonIds.includes(species.num)
  ) {
    // Se forma alternativa está explicitamente desbanida por voto, permite; senão segue ban da espécie base
    if (voteOverrides?.[String(meta.id)] !== 'unban') {
      return false;
    }
  }

  return isPokemonLegalInRegulation(meta.id, meta.slug, regulation, voteOverrides, species);
}

export function buildRandomDoublesFormatString(regulation = {}) {
  const gen = Number.isInteger(regulation.generation) ? regulation.generation : 9;
  const isChampions = regulation.statSystem === 'champions_sp';
  const base = isChampions ? 'gen9championsdoublescustomgame' : `gen${gen}doublescustomgame`;
  return `${base}@@@${RANDOM_DOUBLES_CUSTOM_RULES}`;
}

function normalizeTeamMemberEvs(rawEvs, targetStatSystem) {
  const evs = {
    hp: Number(rawEvs?.hp ?? 0),
    attack: Number(rawEvs?.atk ?? rawEvs?.attack ?? 0),
    defense: Number(rawEvs?.def ?? rawEvs?.defense ?? 0),
    specialAttack: Number(rawEvs?.spa ?? rawEvs?.specialAttack ?? 0),
    specialDefense: Number(rawEvs?.spd ?? rawEvs?.specialDefense ?? 0),
    speed: Number(rawEvs?.spe ?? rawEvs?.speed ?? 0),
  };
  let total = ORDERED_TEAM_STATS.reduce((sum, key) => sum + evs[key], 0);
  if (total > 510) {
    let over = total - 510;
    for (const key of ORDERED_TEAM_STATS) {
      if (over <= 0) break;
      const cut = Math.min(evs[key], over);
      evs[key] -= cut;
      over -= cut;
    }
  }
  return targetStatSystem === 'champions_sp' ? convertSpreadToChampionsSp(evs) : evs;
}

function serializeMemberToPokePaste(member) {
  const lines = [];
  const speciesDisplay = member.showdownSpeciesName || member.speciesName;
  const itemDisplay = member.showdownItemName || null;
  let header = speciesDisplay;
  if (member.gender === 'M' || member.gender === 'F') {
    header = `${header} (${member.gender})`;
  }
  lines.push(itemDisplay ? `${header} @ ${itemDisplay}` : header);
  if (member.abilityDisplay) {
    lines.push(`Ability: ${member.abilityDisplay}`);
  }
  lines.push(`Level: ${member.level || 50}`);
  const evParts = ORDERED_TEAM_STATS.filter((k) => Number(member.evs[k] ?? 0) > 0).map(
    (k) => `${member.evs[k]} ${TEAM_TO_SHOWDOWN_EV_LABEL[k]}`
  );
  if (evParts.length > 0) {
    lines.push(`EVs: ${evParts.join(' / ')}`);
  }
  lines.push(`${member.nature || 'Serious'} Nature`);
  const ivParts = ORDERED_TEAM_STATS.filter((k) => Number(member.ivs[k] ?? 31) !== 31).map(
    (k) => `${member.ivs[k]} ${TEAM_TO_SHOWDOWN_EV_LABEL[k]}`
  );
  if (ivParts.length > 0) {
    lines.push(`IVs: ${ivParts.join(' / ')}`);
  }
  for (const moveDisplay of member.moveDisplays) {
    lines.push(`- ${moveDisplay}`);
  }
  return lines.join('\n');
}

function pickUniqueCompetitiveItem(species, usedItemIds, hasStatusMove, gen) {
  if (species.requiredItem) {
    const reqItem = Dex.items.get(species.requiredItem);
    if (reqItem?.exists && !usedItemIds.has(reqItem.id)) {
      usedItemIds.add(reqItem.id);
      return reqItem;
    }
    return null;
  }
  if (Array.isArray(species.requiredItems) && species.requiredItems.length > 0) {
    for (const itemName of species.requiredItems) {
      const reqItem = Dex.items.get(itemName);
      if (reqItem?.exists && !usedItemIds.has(reqItem.id)) {
        usedItemIds.add(reqItem.id);
        return reqItem;
      }
    }
    return null;
  }

  const candidates = shuffleInPlace([...COMPETITIVE_DOUBLES_SAFE_ITEMS]);
  if (!hasStatusMove && !usedItemIds.has('assaultvest')) {
    candidates.unshift('Assault Vest');
  }
  for (const candidateName of candidates) {
    const item = Dex.items.get(candidateName);
    if (!item?.exists || item.gen > gen || item.isNonstandard) continue;
    if (usedItemIds.has(item.id)) continue;
    usedItemIds.add(item.id);
    return item;
  }
  return null;
}

function buildFallbackDoublesMember({
  species,
  slot,
  regulation,
  targetStatSystem,
  usedItemIds,
  catalogLookup,
}) {
  const gen = Number.isInteger(regulation?.generation) ? regulation.generation : 9;
  const dex = Dex.forGen(gen);
  const learnsetData = dex.species.getLearnsetData
    ? dex.species.getLearnsetData(species.id)
    : Dex.species.getLearnsetData(species.id);
  const rawLearnset = learnsetData?.learnset ? Object.keys(learnsetData.learnset) : [];

  const moveCandidates = rawLearnset
    .map((moveId) => Dex.moves.get(moveId))
    .filter(
      (m) =>
        m?.exists &&
        !m.isNonstandard &&
        m.gen <= gen &&
        m.name !== 'Struggle' &&
        !m.isZ &&
        !m.isMax
    );

  const physicalAtk = species.baseStats?.atk ?? 70;
  const specialAtk = species.baseStats?.spa ?? 70;
  const preferPhysical = physicalAtk >= specialAtk;

  const chosenMoves = [];
  const chosenMoveIds = new Set();
  const pushMove = (move) => {
    if (!move || chosenMoveIds.has(move.id) || chosenMoves.length >= 4) return;
    chosenMoveIds.add(move.id);
    chosenMoves.push(move);
  };

  // 1. Priorizar Protect / movimento de proteção em Doubles
  for (const priorityId of ['protect', 'detect', 'spikyshield', 'banefulbunker', 'kingsshield']) {
    const found = moveCandidates.find((m) => m.id === priorityId);
    if (found) {
      pushMove(found);
      break;
    }
  }

  // 2. Golpes STAB principais com basePower alto e boa precisão
  const stabMoves = moveCandidates
    .filter(
      (m) =>
        m.category !== 'Status' &&
        species.types.includes(m.type) &&
        m.basePower >= 50 &&
        (m.category === (preferPhysical ? 'Physical' : 'Special') || m.basePower >= 80)
    )
    .sort((a, b) => (b.basePower || 0) - (a.basePower || 0));
  for (const move of stabMoves.slice(0, 2)) {
    pushMove(move);
  }

  // 3. Golpes de utilidade em Doubles
  const supportMoves = moveCandidates.filter((m) => DOUBLES_SUPPORT_PRIORITY.includes(m.id));
  for (const move of shuffleInPlace([...supportMoves])) {
    if (chosenMoves.length >= 3) break;
    pushMove(move);
  }

  // 4. Cobertura ofensiva
  const coverageMoves = moveCandidates
    .filter(
      (m) =>
        m.category !== 'Status' &&
        m.basePower >= 60 &&
        m.category === (preferPhysical ? 'Physical' : 'Special')
    )
    .sort((a, b) => (b.basePower || 0) - (a.basePower || 0));
  for (const move of coverageMoves) {
    if (chosenMoves.length >= 4) break;
    pushMove(move);
  }

  // 5. Preencher até 4 golpes se o pool for restrito
  for (const move of moveCandidates) {
    if (chosenMoves.length >= 4) break;
    pushMove(move);
  }

  if (chosenMoves.length === 0) return null;

  const hasStatusMove = chosenMoves.some((m) => m.category === 'Status');
  const item = pickUniqueCompetitiveItem(species, usedItemIds, hasStatusMove, gen);

  const abilities = Object.values(species.abilities || {}).filter(Boolean);
  const abilityName = abilities[0] || 'Pressure';
  const abilityObj = Dex.abilities.get(abilityName);

  const speedStat = species.baseStats?.spe ?? 60;
  const isFast = speedStat >= 75;
  const nature = preferPhysical
    ? isFast
      ? 'Jolly'
      : 'Adamant'
    : isFast
    ? 'Timid'
    : 'Modest';

  const rawEvs = preferPhysical
    ? isFast
      ? { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 }
      : { hp: 252, atk: 252, def: 0, spa: 0, spd: 4, spe: 0 }
    : isFast
    ? { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 }
    : { hp: 252, atk: 0, def: 0, spa: 252, spd: 4, spe: 0 };

  const evs = normalizeTeamMemberEvs(rawEvs, targetStatSystem);
  const ivs = {
    hp: 31,
    attack: targetStatSystem === 'champions_sp' ? 31 : preferPhysical ? 31 : 0,
    defense: 31,
    specialAttack: 31,
    specialDefense: 31,
    speed: 31,
  };

  const meta = resolvePokeApiMetaForSpecies(species, catalogLookup);
  const gender =
    species.gender === 'M' || species.gender === 'F'
      ? species.gender
      : species.gender === 'N'
      ? 'N'
      : undefined;

  return {
    slot,
    pokemonId: meta.id,
    speciesName: meta.slug,
    level: 50,
    heldItem: item ? toSlug(item.name) : null,
    ability: toSlug(abilityObj?.name || abilityName),
    isHiddenAbility: Boolean(species.abilities?.H && species.abilities.H === abilityName),
    nature,
    ...(gender ? { gender } : {}),
    evs,
    ivs,
    moves: chosenMoves.map((m) => toSlug(m.name)),
    showdownSpeciesName: species.name,
    showdownItemName: item ? item.name : null,
    abilityDisplay: abilityObj?.name || abilityName,
    moveDisplays: chosenMoves.map((m) => m.name),
  };
}

function convertRandomDoublesSetToMember({
  set,
  species,
  slot,
  regulation,
  targetStatSystem,
  usedItemIds,
  catalogLookup,
}) {
  const gen = Number.isInteger(regulation?.generation) ? regulation.generation : 9;
  const meta = resolvePokeApiMetaForSpecies(species, catalogLookup);

  const rawMoves = Array.isArray(set.moves) ? set.moves.slice(0, 4) : [];
  const moveObjects = rawMoves
    .map((m) => Dex.moves.get(m))
    .filter((m) => m?.exists && !m.isNonstandard && m.gen <= gen);
  if (moveObjects.length === 0) return null;

  const hasStatusMove = moveObjects.some((m) => m.category === 'Status');
  let item = set.item ? Dex.items.get(set.item) : null;
  if (!item?.exists || item.gen > gen || item.isNonstandard || usedItemIds.has(item.id)) {
    item = pickUniqueCompetitiveItem(species, usedItemIds, hasStatusMove, gen);
  } else {
    usedItemIds.add(item.id);
  }

  const abilityObj = Dex.abilities.get(set.ability || Object.values(species.abilities || {})[0] || '');
  const evs = normalizeTeamMemberEvs(set.evs, targetStatSystem);
  const ivs =
    targetStatSystem === 'champions_sp'
      ? { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 }
      : {
          hp: Number(set.ivs?.hp ?? 31),
          attack: Number(set.ivs?.atk ?? 31),
          defense: Number(set.ivs?.def ?? 31),
          specialAttack: Number(set.ivs?.spa ?? 31),
          specialDefense: Number(set.ivs?.spd ?? 31),
          speed: Number(set.ivs?.spe ?? 31),
        };

  const gender =
    set.gender === 'M' || set.gender === 'F'
      ? set.gender
      : species.gender === 'N'
      ? 'N'
      : undefined;

  return {
    slot,
    pokemonId: meta.id,
    speciesName: meta.slug,
    level: 50,
    heldItem: item ? toSlug(item.name) : null,
    ability: toSlug(abilityObj?.name || set.ability || 'pressure'),
    isHiddenAbility: Boolean(species.abilities?.H && species.abilities.H === (abilityObj?.name || set.ability)),
    nature: set.nature || 'Serious',
    ...(gender ? { gender } : {}),
    evs,
    ivs,
    moves: moveObjects.map((m) => toSlug(m.name)),
    showdownSpeciesName: species.name,
    showdownItemName: item ? item.name : null,
    abilityDisplay: abilityObj?.name || set.ability || '',
    moveDisplays: moveObjects.map((m) => m.name),
  };
}

export function generateRandomDoublesTeam({
  tournament,
  catalogEntries = [],
  teamName = 'Random Doubles (10)',
  ownerUserId,
}) {
  const regulation = tournament?.regulationSnapshot || {};
  const voteOverrides = tournament?.pokemonVoteOverrides || {};
  const catalogLookup = buildCatalogLookup(catalogEntries);
  const targetFormat = buildRandomDoublesFormatString(regulation);
  const targetStatSystem =
    isChampionsShowdownFormat(targetFormat) || regulation.statSystem === 'champions_sp'
      ? 'champions_sp'
      : 'ev';
  const validator = new TeamValidator(targetFormat);

  const selectedMembers = [];
  const usedBaseNums = new Set();
  const usedItemIds = new Set();
  const maxRandomBatches = regulation.ruleType === 'only_selected' ? 28 : 45;

  // 1. Tentar sets competitivos oficiais do gerador gen9randomdoublesbattle do Showdown
  for (let batch = 0; batch < maxRandomBatches && selectedMembers.length < RANDOM_DOUBLES_TEAM_SIZE; batch += 1) {
    const generatedSets = Teams.generate('gen9randomdoublesbattle');
    for (const set of generatedSets) {
      if (selectedMembers.length >= RANDOM_DOUBLES_TEAM_SIZE) break;
      const species = Dex.species.get(set.species || set.name);
      if (!isSpeciesEligibleForTournament(species, regulation, voteOverrides, catalogLookup)) {
        continue;
      }
      if (usedBaseNums.has(species.num)) continue;

      const tentativeUsedItems = new Set(usedItemIds);
      const member = convertRandomDoublesSetToMember({
        set,
        species,
        slot: selectedMembers.length + 1,
        regulation,
        targetStatSystem,
        usedItemIds: tentativeUsedItems,
        catalogLookup,
      });
      if (!member) continue;

      const testPaste = serializeMemberToPokePaste(member);
      const imported = Teams.import(testPaste);
      if (!imported?.length) continue;

      // Validar compatibilidade individual (ignorando aviso de mínimo de 4 Pokémon)
      const problems = (validator.validateTeam(imported) || []).filter(
        (msg) => !/You must bring at least/i.test(msg)
      );
      if (problems.length > 0) continue;

      usedBaseNums.add(species.num);
      if (member.showdownItemName) {
        usedItemIds.add(Dex.items.get(member.showdownItemName).id);
      }
      selectedMembers.push(member);
    }
  }

  // 2. Completar via catálogo da regulação quando o pool for restrito (ex.: only_selected)
  if (selectedMembers.length < RANDOM_DOUBLES_TEAM_SIZE) {
    let candidateSpeciesPool = [];
    if (regulation.ruleType === 'only_selected' && Array.isArray(regulation.allowedPokemonIds)) {
      const uniqueIds = [...new Set(regulation.allowedPokemonIds)];
      for (const pokemonId of uniqueIds) {
        const species = resolveShowdownSpeciesForPokemonId(pokemonId, catalogLookup);
        if (species && isSpeciesEligibleForTournament(species, regulation, voteOverrides, catalogLookup)) {
          candidateSpeciesPool.push(species);
        }
      }
    } else {
      candidateSpeciesPool = Dex.species
        .all()
        .filter((s) =>
          isSpeciesEligibleForTournament(s, regulation, voteOverrides, catalogLookup)
        );
    }

    shuffleInPlace(candidateSpeciesPool);
    for (const species of candidateSpeciesPool) {
      if (selectedMembers.length >= RANDOM_DOUBLES_TEAM_SIZE) break;
      if (usedBaseNums.has(species.num)) continue;

      const tentativeUsedItems = new Set(usedItemIds);
      const member = buildFallbackDoublesMember({
        species,
        slot: selectedMembers.length + 1,
        regulation,
        targetStatSystem,
        usedItemIds: tentativeUsedItems,
        catalogLookup,
      });
      if (!member) continue;

      const testPaste = serializeMemberToPokePaste(member);
      const imported = Teams.import(testPaste);
      if (!imported?.length) continue;

      const problems = (validator.validateTeam(imported) || []).filter(
        (msg) => !/You must bring at least/i.test(msg)
      );
      if (problems.length > 0) continue;

      usedBaseNums.add(species.num);
      if (member.showdownItemName) {
        usedItemIds.add(Dex.items.get(member.showdownItemName).id);
      }
      selectedMembers.push(member);
    }
  }

  if (selectedMembers.length < RANDOM_DOUBLES_TEAM_SIZE) {
    throw new Error(
      `A regulação "${regulation.name || 'atual'}" precisa de pelo menos ${RANDOM_DOUBLES_TEAM_SIZE} espécies elegíveis distintas para sortear equipes de Random Doubles (encontradas: ${selectedMembers.length}).`
    );
  }

  const fullPaste = selectedMembers.map(serializeMemberToPokePaste).join('\n\n');
  const finalProblems = validateTeamAgainstFormat(fullPaste, targetFormat);
  if (finalProblems.length > 0) {
    throw new Error(`Falha ao validar equipe sorteada: ${finalProblems[0]}`);
  }
  const packed = packPokePaste(fullPaste, targetFormat);
  if (!packed) {
    throw new Error('Falha ao empacotar equipe sorteada para batalha.');
  }

  const cleanMembers = selectedMembers.map((member, index) => ({
    slot: index + 1,
    pokemonId: member.pokemonId,
    speciesName: member.speciesName,
    level: member.level,
    heldItem: member.heldItem,
    ability: member.ability,
    isHiddenAbility: member.isHiddenAbility,
    nature: member.nature,
    ...(member.gender ? { gender: member.gender } : {}),
    evs: member.evs,
    ivs: member.ivs,
    moves: member.moves,
  }));

  const teamPreview = cleanMembers.map((member, index) => ({
    slot: index + 1,
    pokemonId: member.pokemonId,
    speciesName: member.speciesName,
    spriteUrl: getOfficialSpriteUrl(member.pokemonId),
  }));

  const teamSnapshot = {
    id: crypto.randomUUID(),
    ...(ownerUserId ? { ownerUserId } : {}),
    name: teamName,
    regulationId: regulation.id || '',
    statSystem: targetStatSystem,
    members: cleanMembers,
    updatedAt: new Date().toISOString(),
  };

  return {
    teamSnapshot,
    teamPreview,
    teamName,
  };
}

function buildRound1SwissMatches(participants, seriesFormat) {
  const pool = shuffleInPlace([...participants]);
  const byeWinGames = seriesFormat === 'MD3' ? 2 : 1;
  let byePlayer = null;
  if (pool.length % 2 === 1) {
    byePlayer = pool.pop();
  }

  const matches = [];
  for (let i = 0; i + 1 < pool.length; i += 2) {
    matches.push({
      id: crypto.randomUUID(),
      phase: 'swiss',
      round: 1,
      roundLabel: 'Rodada 1',
      matchIndex: matches.length,
      playerAId: pool[i].userId,
      playerBId: pool[i + 1].userId,
      scoreA: 0,
      scoreB: 0,
      winnerId: null,
      isBye: false,
      isCompleted: false,
    });
  }

  if (byePlayer) {
    matches.push({
      id: crypto.randomUUID(),
      phase: 'swiss',
      round: 1,
      roundLabel: 'Rodada 1',
      matchIndex: matches.length,
      playerAId: byePlayer.userId,
      playerBId: null,
      scoreA: byeWinGames,
      scoreB: 0,
      winnerId: byePlayer.userId,
      isBye: true,
      isCompleted: true,
    });
  }

  return matches;
}

export function startTournamentRandomDoubles(
  tournament,
  organizerUserId,
  { catalogEntries = [] } = {}
) {
  if (!tournament || tournament.format !== 'random_doubles') {
    return { ok: false, status: 400, error: 'Este campeonato não usa a modalidade Random Doubles.' };
  }
  if (tournament.organizerUserId !== organizerUserId) {
    return { ok: false, status: 403, error: 'Somente o organizador pode iniciar o campeonato.' };
  }
  if (tournament.status !== 'inscricoes_abertas') {
    return { ok: false, status: 409, error: 'Este campeonato já foi iniciado.' };
  }

  const activeParticipants = (tournament.participants || []).filter((p) => !p.isKicked);
  if (activeParticipants.length < 2) {
    return {
      ok: false,
      status: 400,
      error: 'São necessários pelo menos 2 participantes inscritos para iniciar o Random Doubles.',
    };
  }

  let effectiveTopCut = tournament.topCutSize || 4;
  while (effectiveTopCut > 2 && activeParticipants.length < effectiveTopCut) {
    effectiveTopCut = effectiveTopCut / 2;
  }
  const maxReasonableSwissRounds = Math.max(1, activeParticipants.length - 1);
  const effectiveSwissRounds = Math.min(
    tournament.totalSwissRounds || 3,
    maxReasonableSwissRounds
  );

  const drawnByUserId = new Map();
  try {
    for (const participant of activeParticipants) {
      const drawn = generateRandomDoublesTeam({
        tournament,
        catalogEntries,
        teamName: 'Random Doubles (10)',
        ownerUserId: participant.userId,
      });
      drawnByUserId.set(participant.userId, drawn);
    }
  } catch (err) {
    return {
      ok: false,
      status: 400,
      error:
        err instanceof Error
          ? err.message
          : 'Não foi possível sortear as equipes de Random Doubles com esta regulação.',
    };
  }

  const round1Matches = buildRound1SwissMatches(activeParticipants, tournament.seriesFormat);
  const byeUserId = round1Matches.find((m) => m.isBye)?.playerAId || null;
  const byeWinGames = tournament.seriesFormat === 'MD3' ? 2 : 1;

  tournament.participants = activeParticipants.map((participant) => {
    const drawn = drawnByUserId.get(participant.userId);
    const gotBye = byeUserId === participant.userId;
    return {
      ...participant,
      teamStatus: 'submitted',
      teamName: drawn.teamName,
      teamSnapshot: drawn.teamSnapshot,
      teamPreview: drawn.teamPreview,
      matchPoints: gotBye ? 3 : 0,
      wins: gotBye ? 1 : 0,
      losses: 0,
      ties: 0,
      gamesWon: gotBye ? byeWinGames : 0,
      gamesLost: 0,
      opponentIds: [],
      hadBye: gotBye,
    };
  });

  tournament.status = 'suico_em_andamento';
  tournament.currentSwissRound = 1;
  tournament.topCutSize = effectiveTopCut;
  tournament.totalSwissRounds = effectiveSwissRounds;
  tournament.matches = round1Matches;
  tournament.updatedAt = new Date().toISOString();

  return { ok: true, tournament };
}

function serializeEditedSnapshotFallback(teamSnapshot, targetStatSystem) {
  const blocks = [];
  for (const member of teamSnapshot?.members || []) {
    if (!member) continue;
    const speciesObj =
      Dex.species.get(String(member.speciesName || '').replace(/-/g, ' ')) ||
      Dex.species.all().find((s) => s.exists && s.num === Number(member.pokemonId) && !s.forme);
    const displaySpecies = speciesObj?.exists ? speciesObj.name : String(member.speciesName || '');
    const itemObj = member.heldItem
      ? Dex.items.get(String(member.heldItem).replace(/-/g, ' '))
      : null;
    const displayItem = itemObj?.exists ? itemObj.name : member.heldItem ? String(member.heldItem) : null;
    const abilityObj = member.ability
      ? Dex.abilities.get(String(member.ability).replace(/-/g, ' '))
      : null;
    const abilityDisplay = abilityObj?.exists ? abilityObj.name : String(member.ability || '');
    const trimmedNick = String(member.nickname || '').trim();
    const hasNick = trimmedNick.length > 0 && trimmedNick.toLowerCase() !== displaySpecies.toLowerCase();
    let header = hasNick ? `${trimmedNick} (${displaySpecies})` : displaySpecies;
    if (member.gender === 'M' || member.gender === 'F') {
      header = `${header} (${member.gender})`;
    }
    const lines = [displayItem ? `${header} @ ${displayItem}` : header];
    if (abilityDisplay) lines.push(`Ability: ${abilityDisplay}`);
    lines.push(`Level: ${targetStatSystem === 'champions_sp' ? 50 : Number(member.level || 50)}`);
    if (member.shiny) lines.push('Shiny: Yes');
    const sourceEvs =
      targetStatSystem === 'champions_sp' && teamSnapshot?.statSystem !== 'champions_sp'
        ? convertSpreadToChampionsSp(member.evs || {})
        : member.evs || {};
    const evParts = ORDERED_TEAM_STATS.filter((k) => Number(sourceEvs[k] ?? 0) > 0).map(
      (k) => `${sourceEvs[k]} ${TEAM_TO_SHOWDOWN_EV_LABEL[k]}`
    );
    if (evParts.length > 0) lines.push(`EVs: ${evParts.join(' / ')}`);
    if (member.nature) {
      const n = String(member.nature);
      lines.push(`${n.charAt(0).toUpperCase()}${n.slice(1).toLowerCase()} Nature`);
    }
    if (targetStatSystem === 'ev' && member.ivs) {
      const ivParts = ORDERED_TEAM_STATS.filter((k) => Number(member.ivs[k] ?? 31) !== 31).map(
        (k) => `${member.ivs[k]} ${TEAM_TO_SHOWDOWN_EV_LABEL[k]}`
      );
      if (ivParts.length > 0) lines.push(`IVs: ${ivParts.join(' / ')}`);
    }
    for (const moveSlug of member.moves || []) {
      if (!moveSlug) continue;
      const moveObj = Dex.moves.get(String(moveSlug).replace(/-/g, ' '));
      lines.push(`- ${moveObj?.exists ? moveObj.name : String(moveSlug)}`);
    }
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n\n');
}

export function updateRandomDoublesParticipantTeam({
  tournament,
  userId,
  teamSnapshot,
  serializeTeamSnapshot = null,
}) {
  if (!tournament || tournament.format !== 'random_doubles') {
    return {
      ok: false,
      status: 400,
      error: 'Este campeonato não usa a modalidade Random Doubles.',
    };
  }
  if (tournament.status === 'inscricoes_abertas') {
    return {
      ok: false,
      status: 409,
      error: 'As equipes são sorteadas quando o campeonato inicia.',
    };
  }
  if (tournament.status === 'finalizado') {
    return {
      ok: false,
      status: 409,
      error: 'Este campeonato já foi finalizado e não permite mais editar equipes.',
    };
  }

  const participant = (tournament.participants || []).find(
    (p) => p.userId === userId && !p.isKicked
  );
  if (!participant) {
    return {
      ok: false,
      status: 403,
      error: 'Apenas participantes inscritos podem editar esta equipe.',
    };
  }
  const currentMembers = (participant.teamSnapshot?.members || []).filter(Boolean);
  if (currentMembers.length !== RANDOM_DOUBLES_TEAM_SIZE) {
    return {
      ok: false,
      status: 409,
      error: 'Sua equipe sorteada de 10 Pokémon ainda não está disponível.',
    };
  }

  const incomingMembers = Array.isArray(teamSnapshot?.members)
    ? teamSnapshot.members.filter(Boolean)
    : [];
  if (incomingMembers.length !== RANDOM_DOUBLES_TEAM_SIZE) {
    return {
      ok: false,
      status: 400,
      error: `A equipe de Random Doubles deve conter exatamente ${RANDOM_DOUBLES_TEAM_SIZE} Pokémon.`,
    };
  }

  const drawnById = new Map(currentMembers.map((m) => [Number(m.pokemonId), m]));
  const seenPokemonIds = new Set();
  const seenItems = new Set();
  const regulation = tournament.regulationSnapshot || {};
  const targetFormat = buildRandomDoublesFormatString(regulation);
  const targetStatSystem =
    isChampionsShowdownFormat(targetFormat) || regulation.statSystem === 'champions_sp'
      ? 'champions_sp'
      : 'ev';
  const maxSingle = targetStatSystem === 'champions_sp' ? 32 : 252;
  const maxTotal = targetStatSystem === 'champions_sp' ? 66 : 510;

  const sanitizedMembers = [];
  for (let idx = 0; idx < incomingMembers.length; idx += 1) {
    const rawMember = incomingMembers[idx];
    const pokemonId = Number(rawMember?.pokemonId);
    if (!Number.isInteger(pokemonId) || !drawnById.has(pokemonId)) {
      return {
        ok: false,
        status: 400,
        error: 'Você só pode editar os builds dos 10 Pokémon sorteados originalmente para você.',
      };
    }
    if (seenPokemonIds.has(pokemonId)) {
      return {
        ok: false,
        status: 400,
        error: 'Não é permitido duplicar Pokémon na equipe (Species Clause).',
      };
    }
    seenPokemonIds.add(pokemonId);

    const original = drawnById.get(pokemonId);
    const heldItem =
      typeof rawMember?.heldItem === 'string' && rawMember.heldItem.trim()
        ? toSlug(rawMember.heldItem)
        : null;
    if (heldItem) {
      if (seenItems.has(heldItem)) {
        return {
          ok: false,
          status: 400,
          error: `Item "${heldItem.replace(/-/g, ' ')}" duplicado não é permitido em Doubles (Item Clause).`,
        };
      }
      seenItems.add(heldItem);
    }

    const moves = Array.isArray(rawMember?.moves)
      ? [...new Set(rawMember.moves.map((m) => toSlug(m)).filter(Boolean))].slice(0, 4)
      : [];
    if (moves.length === 0) {
      return {
        ok: false,
        status: 400,
        error: `${original.speciesName.replace(/-/g, ' ')} precisa ter pelo menos 1 golpe.`,
      };
    }

    const evs = {};
    let totalEv = 0;
    for (const key of ORDERED_TEAM_STATS) {
      const value = Math.floor(Number(rawMember?.evs?.[key] ?? 0));
      if (!Number.isFinite(value) || value < 0 || value > maxSingle) {
        return {
          ok: false,
          status: 400,
          error: `Distribuição de ${targetStatSystem === 'champions_sp' ? 'SP' : 'EVs'} inválida em ${original.speciesName.replace(/-/g, ' ')}.`,
        };
      }
      evs[key] = value;
      totalEv += value;
    }
    if (totalEv > maxTotal) {
      return {
        ok: false,
        status: 400,
        error: `A soma de ${targetStatSystem === 'champions_sp' ? 'SP' : 'EVs'} de ${original.speciesName.replace(/-/g, ' ')} ultrapassa o limite de ${maxTotal}.`,
      };
    }

    const ivs = {};
    for (const key of ORDERED_TEAM_STATS) {
      const rawIv =
        targetStatSystem === 'champions_sp'
          ? 31
          : Math.floor(Number(rawMember?.ivs?.[key] ?? 31));
      if (!Number.isFinite(rawIv) || rawIv < 0 || rawIv > 31) {
        return {
          ok: false,
          status: 400,
          error: `IVs inválidos em ${original.speciesName.replace(/-/g, ' ')}.`,
        };
      }
      ivs[key] = rawIv;
    }

    const level =
      targetStatSystem === 'champions_sp'
        ? 50
        : Math.max(1, Math.min(100, Math.floor(Number(rawMember?.level ?? 50) || 50)));
    const nickname =
      typeof rawMember?.nickname === 'string'
        ? rawMember.nickname.trim().slice(0, 20)
        : '';
    const ability =
      typeof rawMember?.ability === 'string' && rawMember.ability.trim()
        ? toSlug(rawMember.ability)
        : original.ability;
    const nature =
      typeof rawMember?.nature === 'string' && rawMember.nature.trim()
        ? rawMember.nature.trim().slice(0, 24)
        : original.nature || 'Serious';
    const gender =
      rawMember?.gender === 'M' || rawMember?.gender === 'F' || rawMember?.gender === 'N'
        ? rawMember.gender
        : original.gender;

    sanitizedMembers.push({
      slot: idx + 1,
      pokemonId: original.pokemonId,
      speciesName: original.speciesName,
      ...(nickname ? { nickname } : {}),
      level,
      shiny: Boolean(rawMember?.shiny),
      heldItem,
      ability,
      isHiddenAbility: Boolean(rawMember?.isHiddenAbility),
      nature,
      ...(gender ? { gender } : {}),
      evs,
      ivs,
      moves,
    });
  }

  const now = new Date().toISOString();
  const nextSnapshot = {
    id: participant.teamSnapshot.id || crypto.randomUUID(),
    ownerUserId: participant.userId,
    name: participant.teamSnapshot.name || 'Random Doubles (10)',
    regulationId: regulation.id || participant.teamSnapshot.regulationId || '',
    statSystem: targetStatSystem,
    members: sanitizedMembers,
    updatedAt: now,
  };

  const fullPaste =
    typeof serializeTeamSnapshot === 'function'
      ? serializeTeamSnapshot(nextSnapshot, { targetStatSystem })
      : serializeEditedSnapshotFallback(nextSnapshot, targetStatSystem);

  const problems = validateTeamAgainstFormat(fullPaste, targetFormat);
  if (problems.length > 0) {
    return {
      ok: false,
      status: 400,
      error: problems[0],
    };
  }

  const packed = packPokePaste(fullPaste, targetFormat);
  if (!packed) {
    return {
      ok: false,
      status: 400,
      error: 'Não foi possível validar esta configuração de equipe para batalha.',
    };
  }

  participant.teamSnapshot = nextSnapshot;
  participant.teamPreview = sanitizedMembers.map((member, idx) => ({
    slot: idx + 1,
    pokemonId: member.pokemonId,
    speciesName: member.speciesName,
    spriteUrl: getOfficialSpriteUrl(member.pokemonId),
  }));
  participant.teamStatus = 'submitted';
  tournament.updatedAt = now;

  return { ok: true, tournament };
}

