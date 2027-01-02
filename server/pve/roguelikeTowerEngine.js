import showdownPkg from 'pokemon-showdown';
import { buildExtraRoguelikeLines } from './roguelikeExtraLines.js';
import { buildExtraRoguelikeLinesBatch2 } from './roguelikeExtraLinesBatch2.js';
import { buildExtraRoguelikeLinesBatch3 } from './roguelikeExtraLinesBatch3.js';
import { buildExtraRoguelikeLinesBatch4 } from './roguelikeExtraLinesBatch4.js';
import { buildExtraRoguelikeLinesBatch5 } from './roguelikeExtraLinesBatch5.js';
import { buildExtraRoguelikeLinesBatch6 } from './roguelikeExtraLinesBatch6.js';
import { buildExtraRoguelikeLinesBatch7 } from './roguelikeExtraLinesBatch7.js';
import { buildExtraRoguelikeLinesBatch8 } from './roguelikeExtraLinesBatch8.js';
import { buildExtraRoguelikeLinesBatch9 } from './roguelikeExtraLinesBatch9.js';
import { buildExtraRoguelikeLinesBatch10 } from './roguelikeExtraLinesBatch10.js';
import { buildExtraRoguelikeLinesBatch11 } from './roguelikeExtraLinesBatch11.js';
import { buildExtraRoguelikeLinesBatch12 } from './roguelikeExtraLinesBatch12.js';
import { buildExtraRoguelikeLinesBatch13 } from './roguelikeExtraLinesBatch13.js';
import { buildExtraRoguelikeLinesBatch14 } from './roguelikeExtraLinesBatch14.js';
import { buildRoguelikeMegaLines } from './roguelikeMegaBatch.js';
import { buildTowerEnemyExtraLines } from './towerEnemyRoster.js';
import { getMegaBuildOverrideForForm } from './megaBuildOverrides.js';
import {
  ANY_PROTECT_MOVE_IDS,
  DOUBLES_ONLY_ABILITIES,
  DOUBLES_ONLY_MOVES,
  enforceFormatProtectAndSupportMoves,
  getMegaFormInfoForItem,
  inferBuildAttackBias,
  isBadAutoMoveForSpecies,
  isItemCompatibleWithSet,
  isMoveCoherentForAutoSet,
  isSpecificSinglesProtectBuild,
  NO_PROTECT_ITEMS,
  NON_ATK_PHYSICAL_MOVES,
  resolveCoherentAbilityForSet,
  SINGLES_HAZARD_MOVES,
  stripProtectMovesCoherently,
  TRUE_PROTECT_MOVE_IDS,
  UNSAFE_AUTO_MOVES,
} from './pveSetRules.js';

const { Dex } = showdownPkg;
const CHAMPIONS_DEX = typeof Dex.mod === 'function' ? Dex.mod('champions') : null;

// ======================================================
// MOTOR ROGUELIKE DA TORRE DE CHEFES (BASE -> EVOLUÇÕES)
// Random seletivo por função/tipo + progressão evolutiva real
// ======================================================

export function createSeededRng(seedInput) {
  let state = (Number(seedInput) >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  const str = String(text || 'gls-roguelike');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTowerDailySeedKey(cycleKey, format = 'doubles') {
  const normalizedFormat = format === 'singles' ? 'singles' : 'doubles';
  return `daily-tower-${cycleKey}-${normalizedFormat}`;
}

const LEARNSET_CACHE = new Map();

const DISALLOWED_NONSTANDARD_MOVES = new Set(['CAP', 'Future', 'Custom', 'LGPE', 'Unobtainable']);

// Golpes de formas Mega de Legends: Z-A ainda não espelhados no Learnsets base do Showdown,
// mas válidos em Custom Game e coerentes com o novo tipo/papel da Mega (ex.: Mega Meganium Grass/Fairy).
const ZA_MEGA_EXTRA_LEARNSET_MOVES = {
  meganium: ['dazzlinggleam'],
};

function isAllowedNatDexMove(mv) {
  if (!mv || !mv.exists || mv.id === 'terablast' || mv.isZ || mv.isMax) return false;
  if (mv.isNonstandard && DISALLOWED_NONSTANDARD_MOVES.has(mv.isNonstandard)) return false;
  return true;
}

export function getLearnsetMoveIdsForSpecies(speciesName) {
  const sp = Dex.species.get(speciesName);
  if (!sp || !sp.exists) return new Set();
  if (LEARNSET_CACHE.has(sp.id)) return LEARNSET_CACHE.get(sp.id);

  const chain = [];
  const visited = new Set();
  const walkChain = (curr) => {
    if (!curr || !curr.exists || visited.has(curr.id)) return;
    visited.add(curr.id);
    chain.push(curr);
    if (curr.prevo) {
      walkChain(Dex.species.get(curr.prevo));
    }
    if (curr.changesFrom && curr.changesFrom !== curr.name) {
      walkChain(Dex.species.get(curr.changesFrom));
    }
    if (
      curr.baseSpecies &&
      curr.baseSpecies !== curr.name &&
      !curr.forme?.includes('Hisui') &&
      !curr.forme?.includes('Paldea') &&
      !curr.forme?.includes('Galar') &&
      !curr.forme?.includes('Alola')
    ) {
      walkChain(Dex.species.get(curr.baseSpecies));
    }
  };
  walkChain(sp);

  // Base National Dex + Champions: coleta golpes de todas as gerações em toda a cadeia evolutiva
  // (incluindo herança de pré-evoluções e golpes oficiais de Pokémon Champions / Legends: Z-A).
  const collected = new Set();
  for (const curr of chain) {
    const ls = Dex.data.Learnsets?.[curr.id]?.learnset;
    if (ls) {
      for (const moveId of Object.keys(ls)) {
        if (moveId === 'terablast') continue;
        const mv = Dex.moves.get(moveId);
        if (!isAllowedNatDexMove(mv)) continue;
        collected.add(moveId);
      }
    }
    const champLs = CHAMPIONS_DEX?.data?.Learnsets?.[curr.id]?.learnset;
    if (champLs) {
      for (const moveId of Object.keys(champLs)) {
        if (moveId === 'terablast' || collected.has(moveId)) continue;
        const mv = Dex.moves.get(moveId);
        if (!isAllowedNatDexMove(mv)) continue;
        collected.add(moveId);
      }
    }
    const extraMoves = ZA_MEGA_EXTRA_LEARNSET_MOVES[curr.id];
    if (Array.isArray(extraMoves)) {
      for (const moveId of extraMoves) {
        const mv = Dex.moves.get(moveId);
        if (isAllowedNatDexMove(mv)) collected.add(moveId);
      }
    }
  }

  LEARNSET_CACHE.set(sp.id, collected);
  return collected;
}

export function isMoveLegalForSpecies(speciesName, moveName) {
  const mv = Dex.moves.get(moveName);
  if (!isAllowedNatDexMove(mv)) {
    return false;
  }
  const legal = getLearnsetMoveIdsForSpecies(speciesName);
  return legal.has(mv.id);
}

const HIGH_VALUE_UTILITY_MOVES = new Set([
  'protect', 'fakeout', 'swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'bulkup',
  'quiverdance', 'shellsmash', 'agility', 'tailwind', 'trickroom', 'willowisp', 'thunderwave',
  'toxic', 'encore', 'taunt', 'recover', 'roost', 'slackoff', 'synthesis', 'moonlight', 'morningsun',
  'wish', 'stealthrock', 'spikes', 'toxicspikes', 'stickyweb', 'uturn', 'voltswitch', 'flipturn',
  'partingshot', 'knockoff', 'helpinghand', 'followme', 'ragepowder', 'icywind', 'electroweb',
  'snarl', 'haze', 'clearsmog', 'trick', 'switcheroo', 'reflect', 'lightscreen', 'auroraveil',
  'yawn', 'spore', 'sleeppowder', 'glare', 'nuzzle', 'leechseed', 'substitute', 'rapidspin',
  'mortalspin', 'defog', 'wideguard', 'quickguard', 'feint', 'detect', 'spikyshield', 'banefulbunker',
  'silktrap', 'burningbulwark', 'lifedew', 'shelter', 'irondefense', 'cottonguard', 'acidarmor',
  'amnesia', 'curse', 'rest', 'sleeptalk', 'bellydrum', 'chillyreception', 'tidyup', 'shiftgear',
  'victorydance', 'coil', 'clangoroussoul', 'noretreat', 'shedtail', 'filletaway', 'revivalblessing',
  'strengthsap', 'shoreup', 'softboiled', 'milkdrink', 'painsplit', 'pollenpuff', 'coaching',
  'healingwish', 'memento', 'roar', 'whirlwind', 'raindance', 'sunnyday', 'snowscape', 'sandstorm',
  'electricterrain', 'grassyterrain', 'psychicterrain', 'mistyterrain', 'dragoncheer', 'courtchange',
  'takeheart', 'lunarblessing', 'junglehealing',
]);

const HIGH_VALUE_PRIORITY_OR_MULTI_MOVES = new Set([
  'extremespeed', 'bulletpunch', 'aquajet', 'iceshard', 'machpunch', 'shadowsneak', 'suckerpunch',
  'firstimpression', 'vacuumwave', 'quickattack', 'accelerock', 'jetpunch', 'watershuriken',
  'thunderclap', 'upperhand', 'grassyglide', 'tripleaxel', 'scaleshot', 'bulletseed', 'rockblast',
  'iciclespear', 'dualwingbeat', 'populationbomb', 'tailslap', 'pinmissile', 'surgingstrikes',
  'wickedblow', 'tachyoncutter', 'twinbeam', 'bodypress', 'foulplay', 'superfang', 'ruination',
  'nightshade', 'seismictoss', 'ceaselessedge', 'stoneaxe', 'dragontail', 'whirlwind', 'saltcure',
  'storedpower', 'expandingforce', 'risingvoltage', 'poltergeist', 'kowtowcleave', 'bitterblade',
  'armorcannon', 'ragefist', 'electroshot', 'ficklebeam', 'syrupbomb', 'bloodmoon', 'matchagotcha',
  'ivycudgel', 'mightycleave', 'makeitrain', 'flowertrick', 'torchsong', 'aquastep', 'gigatonhammer',
  'wavecrash', 'headlongrush', 'luminacrash', 'triplearrows', 'direclaw', 'barbbarrage', 'esperwing',
  'mountaingale', 'infernalparade', 'bittermalice', 'lastrespects', 'glaiverush', 'orderup',
  'sacredsword', 'psychicnoise', 'scorchingsands', 'freezedry', 'malignantchain',
]);

export const FORBIDDEN_COMPLEX_AI_MOVES = new Set([
  'focuspunch', 'lastresort', 'bide', 'counter', 'mirrorcoat', 'explosion',
  'selfdestruct', 'destinybond', 'perishsong', 'metronome', 'splash', 'transform',
  'sketch', 'belch', 'stuffcheeks', 'naturalgift', 'dreameater', 'nightmare',
  'spitup', 'swallow', 'steelroller', 'synchronoise', 'snore',
]);

function pickVerifiedAltMoves(speciesName, primaryMoves, format = 'singles', buildMeta = null) {
  const sp = Dex.species.get(speciesName);
  if (!sp || !sp.exists) return primaryMoves.slice(0, 4);
  const legalIds = getLearnsetMoveIdsForSpecies(speciesName);
  const primaryIds = new Set(primaryMoves.map((m) => Dex.toID(m)));
  const attackBias = inferBuildAttackBias({
    species: speciesName,
    nature: buildMeta?.nature,
    evs: buildMeta?.evs,
    moves: primaryMoves,
  });

  const baseCoreMoves = primaryMoves.slice(0, 2);
  const scoredCandidates = [];
  for (const moveId of legalIds) {
    if (primaryIds.has(moveId)) continue;
    const mv = Dex.moves.get(moveId);
    if (!mv || !mv.exists || mv.isNonstandard || mv.id === 'terablast' || FORBIDDEN_COMPLEX_AI_MOVES.has(mv.id)) continue;
    if (
      !isMoveCoherentForAutoSet(moveId, {
        species: speciesName,
        format,
        attackBias,
        existingMoves: baseCoreMoves,
        ability: buildMeta?.ability || '',
        nature: buildMeta?.nature || '',
      })
    ) {
      continue;
    }
    if (mv.category !== 'Status' && mv.basePower < 40 && !HIGH_VALUE_PRIORITY_OR_MULTI_MOVES.has(mv.id)) continue;
    if (typeof mv.accuracy === 'number' && mv.accuracy < 75 && !['focusblast', 'hurricane', 'blizzard', 'hydropump', 'stoneedge', 'thunder'].includes(mv.id)) continue;

    let score = 0;
    const isStab = sp.types?.includes(mv.type);
    if (mv.category === 'Status') {
      if (!HIGH_VALUE_UTILITY_MOVES.has(mv.id)) continue;
      if (mv.id === 'protect' || mv.id === 'detect') {
        if (format !== 'doubles') continue;
        if (NO_PROTECT_ITEMS.has(buildMeta?.item || '')) continue;
      }
      score = format === 'doubles'
        ? (['protect', 'tailwind', 'trickroom', 'helpinghand', 'icywind', 'taunt', 'encore', 'willowisp', 'thunderwave', 'yawn', 'followme', 'wideguard', 'reflect', 'lightscreen'].includes(mv.id) ? 88 : 65)
        : (['swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'bulkup', 'stealthrock', 'spikes', 'roost', 'recover', 'slackoff', 'synthesis', 'moonlight', 'willowisp', 'thunderwave', 'encore', 'taunt', 'substitute', 'trick'].includes(mv.id) ? 86 : 62);
    } else {
      score = (mv.basePower || 50) + (isStab ? 26 : 0) + (mv.priority > 0 ? 22 : 0);
      if (mv.id === 'uturn' || mv.id === 'voltswitch' || mv.id === 'flipturn' || mv.id === 'knockoff' || mv.id === 'fakeout') score += 30;
      if (format === 'doubles' && (mv.target === 'allAdjacentFoes' || mv.id === 'icywind' || mv.id === 'snarl' || mv.id === 'electroweb' || mv.id === 'rockslide' || mv.id === 'heatwave' || mv.id === 'dazzlinggleam' || mv.id === 'muddywater')) {
        score += 24;
      }
      if (format === 'doubles' && mv.target === 'allAdjacent') score -= 18;
    }

    scoredCandidates.push({ name: mv.name, type: mv.type, category: mv.category, score });
  }

  scoredCandidates.sort((a, b) => b.score - a.score);

  // Mantém 2 golpes centrais do set primário e troca 2 slots por opções válidas distintas
  const result = [...baseCoreMoves];
  const usedIds = new Set(result.map((m) => Dex.toID(m)));
  const usedTypes = new Set(result.map((m) => Dex.moves.get(m).type));

  for (const cand of scoredCandidates) {
    if (result.length >= 4) break;
    const cid = Dex.toID(cand.name);
    if (usedIds.has(cid)) continue;
    if (cand.category !== 'Status' && usedTypes.has(cand.type) && result.length < 3) continue;
    result.push(cand.name);
    usedIds.add(cid);
    if (cand.category !== 'Status') usedTypes.add(cand.type);
  }

  // Garante 4 golpes mesmo em learnsets pequenos
  for (const fallback of primaryMoves) {
    if (result.length >= 4) break;
    const fid = Dex.toID(fallback);
    if (!usedIds.has(fid)) {
      result.push(fallback);
      usedIds.add(fid);
    }
  }
  return result.slice(0, 4);
}

function pickAlternateItem(primaryItem, format, isEvolved, hasStatusMove, speciesName = '', setMeta = null) {
  const candidates =
    !isEvolved
      ? ['Sitrus Berry', 'Life Orb', 'Eviolite', 'Focus Sash', 'Clear Amulet', 'Covert Cloak', 'Expert Belt', 'Lum Berry', 'Safety Goggles', 'Leftovers']
      : format === 'doubles'
        ? ['Sitrus Berry', 'Focus Sash', 'Clear Amulet', 'Covert Cloak', 'Life Orb', 'Safety Goggles', 'Leftovers', 'Wide Lens', 'Expert Belt', 'Lum Berry']
        : ['Life Orb', 'Leftovers', 'Heavy-Duty Boots', 'Choice Scarf', 'Expert Belt', 'Focus Sash', 'Rocky Helmet', 'Clear Amulet', 'Sitrus Berry', 'Lum Berry'];

  const compatMeta = {
    species: speciesName,
    ability: setMeta?.ability || '',
    moves: setMeta?.moves || [],
  };

  const startOffset = speciesName ? hashSeed(`${speciesName}:${format}:altItem`) % candidates.length : 0;
  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[(startOffset + i) % candidates.length];
    if (item === primaryItem) continue;
    if (item === 'Assault Vest' && hasStatusMove) continue;
    if (!isItemCompatibleWithSet(item, compatMeta)) continue;
    return item;
  }
  if (isItemCompatibleWithSet(primaryItem, compatMeta)) {
    return primaryItem;
  }
  return 'Sitrus Berry';
}

function normalizeBuildEntry(species, base, override, format, defaultLabel) {
  const merged = {
    label: override?.label || defaultLabel,
    ability: override?.ability || base.ability,
    item: override?.item || base.item,
    teraType: null,
    nature: override?.nature || base.nature,
    evs: override?.evs || base.evs,
    moves: (override?.moves || base.moves).slice(0, 4),
  };
  return merged;
}

const DOUBLES_HAZARD_REPLACEMENT_PRIORITY = [
  'protect',
  'helpinghand',
  'tailwind',
  'icywind',
  'electroweb',
  'strugglebug',
  'snarl',
  'wideguard',
  'taunt',
  'encore',
  'willowisp',
  'thunderwave',
  'knockoff',
  'rockslide',
  'uturn',
  'lunge',
  'skittersmack',
  'pollenpuff',
  'bugbite',
  'xscissor',
  'signalbeam',
  'stringshot',
  'infestation',
  'pounce',
  'substitute',
  'endure',
];

function sanitizeStageBuild(species, build, format, isFinal) {
  let moves = Array.isArray(build.moves) ? build.moves.slice(0, 4) : [];

  // Em Doubles, substitui entry hazards de Singles por golpes úteis em duplas
  if (format === 'doubles' && moves.some((m) => SINGLES_HAZARD_MOVES.has(Dex.toID(m)))) {
    const legalMoveIds = getLearnsetMoveIdsForSpecies(species);
    const attackBias = inferBuildAttackBias({
      species,
      nature: build.nature,
      evs: build.evs,
      moves,
    });
    const usedIds = new Set(
      moves.filter((m) => !SINGLES_HAZARD_MOVES.has(Dex.toID(m))).map((m) => Dex.toID(m))
    );
    const nextMoves = [];
    for (const mvName of moves) {
      const mvId = Dex.toID(mvName);
      if (!SINGLES_HAZARD_MOVES.has(mvId)) {
        nextMoves.push(mvName);
        continue;
      }
      let replacement = null;
      for (const candId of DOUBLES_HAZARD_REPLACEMENT_PRIORITY) {
        if (usedIds.has(candId) || !legalMoveIds.has(candId)) continue;
        if (
          candId === 'protect' &&
          NO_PROTECT_ITEMS.has(build.item || '')
        ) {
          continue;
        }
        const candObj = Dex.moves.get(candId);
        if (!candObj?.exists) continue;
        if (
          isMoveCoherentForAutoSet(candId, {
            species,
            format: 'doubles',
            attackBias,
            existingMoves: nextMoves,
            item: build.item || '',
            ability: build.ability || '',
            nature: build.nature || '',
          })
        ) {
          replacement = candObj.name;
          break;
        }
      }
      if (!replacement) {
        for (const candId of legalMoveIds) {
          if (usedIds.has(candId) || SINGLES_HAZARD_MOVES.has(candId)) continue;
          const candObj = Dex.moves.get(candId);
          if (!candObj?.exists || candObj.category === 'Status') continue;
          if (
            isMoveCoherentForAutoSet(candId, {
              species,
              format: 'doubles',
              attackBias,
              existingMoves: nextMoves,
              item: build.item || '',
              ability: build.ability || '',
              nature: build.nature || '',
            })
          ) {
            replacement = candObj.name;
            break;
          }
        }
      }
      if (replacement) {
        nextMoves.push(replacement);
        usedIds.add(Dex.toID(replacement));
      } else {
        nextMoves.push(mvName);
      }
    }
    moves = nextMoves;
  }

  const ability = resolveCoherentAbilityForSet({
    species,
    format,
    ability: build.ability,
    moves,
  });

  const moveObjs = moves.map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const hasStatus = moveObjs.some((m) => m.category === 'Status');
  const item = isItemCompatibleWithSet(build.item, { species, ability, moves })
    ? build.item
    : pickAlternateItem(build.item, format, isFinal, hasStatus, species, { ability, moves });

  let nature = build.nature;
  let evs = build.evs;
  const realPhys = moveObjs.filter(
    (m) => m.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(m.id)
  );
  const realSpec = moveObjs.filter((m) => m.category === 'Special');
  if (realPhys.length === 0 && realSpec.length > 0) {
    if (nature === 'Adamant') nature = 'Modest';
    else if (nature === 'Brave') nature = 'Quiet';
    if (typeof evs === 'string' && /252 Atk/.test(evs)) {
      evs = evs.replace(/252 Atk/g, '252 SpA');
    }
  } else if (realSpec.length === 0 && realPhys.length > 0) {
    if (nature === 'Modest') nature = 'Adamant';
    else if (nature === 'Quiet') nature = 'Brave';
    if (typeof evs === 'string' && /252 SpA/.test(evs)) {
      evs = evs.replace(/252 SpA/g, '252 Atk');
    }
  }

  return {
    ...build,
    ability,
    item,
    nature,
    evs,
    moves,
  };
}

function makeStage({
  species,
  ability,
  nature,
  evs,
  singlesItem,
  doublesItem,
  singlesMoves,
  doublesMoves,
  doublesAbility,
  doublesNature,
  doublesEvs,
  altSingles,
  altDoubles,
  singlesLabel = 'Padrão',
  doublesLabel = 'Padrão Doubles',
}) {
  const sp = Dex.species.get(species);
  const isFinal = !sp?.evos || sp.evos.length === 0;

  const primarySingles = sanitizeStageBuild(
    species,
    {
      label: singlesLabel,
      ability,
      item: singlesItem,
      teraType: null,
      nature,
      evs,
      moves: singlesMoves,
    },
    'singles',
    isFinal
  );

  const primaryDoubles = sanitizeStageBuild(
    species,
    {
      label: doublesLabel,
      ability: doublesAbility || ability,
      item: doublesItem || singlesItem,
      teraType: null,
      nature: doublesNature || nature,
      evs: doublesEvs || evs,
      moves: doublesMoves || singlesMoves,
    },
    'doubles',
    isFinal
  );

  const secondarySingles = sanitizeStageBuild(
    species,
    altSingles
      ? normalizeBuildEntry(species, primarySingles, altSingles, 'singles', altSingles.label || 'Variante Tática')
      : (() => {
          const altMoves = pickVerifiedAltMoves(species, primarySingles.moves, 'singles', primarySingles);
          const altAbility = resolveCoherentAbilityForSet({
            species,
            format: 'singles',
            ability: primarySingles.ability,
            moves: altMoves,
          });
          const hasStatus = altMoves.some((m) => Dex.moves.get(m).category === 'Status');
          return {
            ...primarySingles,
            ability: altAbility,
            label: 'Variante Tática',
            item: pickAlternateItem(primarySingles.item, 'singles', isFinal, hasStatus, species, {
              ability: altAbility,
              moves: altMoves,
            }),
            moves: altMoves,
          };
        })(),
    'singles',
    isFinal
  );

  const secondaryDoubles = sanitizeStageBuild(
    species,
    altDoubles
      ? normalizeBuildEntry(species, primaryDoubles, altDoubles, 'doubles', altDoubles.label || 'Variante Doubles')
      : (() => {
          const altMoves = pickVerifiedAltMoves(species, primaryDoubles.moves, 'doubles', primaryDoubles);
          const altAbility = resolveCoherentAbilityForSet({
            species,
            format: 'doubles',
            ability: primaryDoubles.ability,
            moves: altMoves,
          });
          const hasStatus = altMoves.some((m) => Dex.moves.get(m).category === 'Status');
          return {
            ...primaryDoubles,
            ability: altAbility,
            label: 'Variante Doubles',
            item: pickAlternateItem(primaryDoubles.item, 'doubles', isFinal, hasStatus, species, {
              ability: altAbility,
              moves: altMoves,
            }),
            moves: altMoves,
          };
        })(),
    'doubles',
    isFinal
  );

  return {
    species,
    singles: primarySingles,
    doubles: primaryDoubles,
    singlesSets: [primarySingles, secondarySingles],
    doublesSets: [primaryDoubles, secondaryDoubles],
  };
}

function makeBranchedStage(defaultBranchId, branches) {
  return {
    isBranched: true,
    defaultBranchId,
    branches,
  };
}

// 30 linhas evolutivas variadas (fora do meta saturado) com estágios Base -> Interm. -> Final
// Inclui evoluções ramificadas selecionáveis (Scyther->Scizor/Kleavor, Ralts->Gardevoir/Gallade,
// Slowpoke->Slowbro/Slowking, Charcadet->Ceruledge/Armarouge, Goomy->Goodra/Goodra-Hisui)
// e múltiplos movesets legais por Pokémon, 100% sem Terastallization.
export const ROGUELIKE_EVOLUTION_LINES = [
  // ---------- PHYSICAL LINES ----------
  {
    lineId: 'riolu',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Riolu',
        ability: 'Prankster',
        teraType: 'Fighting',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Close Combat', 'Bullet Punch', 'Crunch', 'Swords Dance'],
        doublesMoves: ['Close Combat', 'Bullet Punch', 'Helping Hand', 'Protect'],
      }),
      makeStage({
        species: 'Lucario',
        ability: 'Justified',
        doublesAbility: 'Inner Focus',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Life Orb',
        doublesItem: 'Focus Sash',
        singlesLabel: 'Swords Dance Físico',
        doublesLabel: 'Pressão Física',
        singlesMoves: ['Close Combat', 'Extreme Speed', 'Meteor Mash', 'Swords Dance'],
        doublesMoves: ['Close Combat', 'Extreme Speed', 'Meteor Mash', 'Protect'],
        altSingles: {
          label: 'Nasty Plot Especial',
          ability: 'Inner Focus',
          item: 'Focus Sash',
          nature: 'Timid',
          evs: '252 SpA / 4 SpD / 252 Spe',
          moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Nasty Plot'],
        },
        altDoubles: {
          label: 'Atacante Especial',
          ability: 'Inner Focus',
          item: 'Life Orb',
          nature: 'Timid',
          evs: '252 SpA / 4 SpD / 252 Spe',
          moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Protect'],
        },
      }),
    ],
  },
  {
    lineId: 'scyther',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Scyther',
        ability: 'Technician',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Eviolite',
        singlesMoves: ['Dual Wingbeat', 'U-turn', 'Close Combat', 'Swords Dance'],
        doublesMoves: ['Dual Wingbeat', 'Pounce', 'Tailwind', 'Protect'],
      }),
      makeBranchedStage('scizor', {
        scizor: makeStage({
          species: 'Scizor',
          ability: 'Technician',
          nature: 'Adamant',
          evs: '248 HP / 252 Atk / 8 SpD',
          singlesItem: 'Choice Band',
          doublesItem: 'Clear Amulet',
          singlesLabel: 'Choice Band Pivô',
          doublesLabel: 'Clear Amulet Priority',
          singlesMoves: ['Bullet Punch', 'U-turn', 'Close Combat', 'Knock Off'],
          doublesMoves: ['Bullet Punch', 'Pounce', 'Close Combat', 'Protect'],
          altSingles: {
            label: 'Swords Dance Bulky',
            item: 'Heavy-Duty Boots',
            nature: 'Adamant',
            evs: '248 HP / 112 Atk / 148 SpD',
            moves: ['Bullet Punch', 'Close Combat', 'Swords Dance', 'Knock Off'],
          },
          altDoubles: {
            label: 'Swords Dance Suporte',
            item: 'Sitrus Berry',
            nature: 'Adamant',
            evs: '252 HP / 252 Atk / 4 SpD',
            moves: ['Bullet Punch', 'U-turn', 'Swords Dance', 'Protect'],
          },
        }),
        kleavor: makeStage({
          species: 'Kleavor',
          ability: 'Sharpness',
          nature: 'Jolly',
          evs: '252 Atk / 4 SpD / 252 Spe',
          singlesItem: 'Choice Scarf',
          doublesItem: 'Focus Sash',
          singlesLabel: 'Sharpness Stone Axe',
          doublesLabel: 'Sharpness Lead',
          singlesMoves: ['Stone Axe', 'X-Scissor', 'Close Combat', 'U-turn'],
          doublesMoves: ['Stone Axe', 'X-Scissor', 'Close Combat', 'Protect'],
          altSingles: {
            label: 'Swords Dance Wallbreaker',
            item: 'Heavy-Duty Boots',
            nature: 'Adamant',
            evs: '252 Atk / 4 SpD / 252 Spe',
            moves: ['Stone Axe', 'X-Scissor', 'Night Slash', 'Swords Dance'],
          },
          altDoubles: {
            label: 'Rock Slide Pressão',
            item: 'Clear Amulet',
            nature: 'Jolly',
            evs: '252 Atk / 4 SpD / 252 Spe',
            moves: ['Rock Slide', 'X-Scissor', 'Close Combat', 'Protect'],
          },
        }),
      }),
    ],
  },
  {
    lineId: 'sneasel',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Sneasel',
        ability: 'Inner Focus',
        teraType: 'Ice',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Icicle Crash', 'Knock Off', 'Ice Shard', 'Swords Dance'],
        doublesMoves: ['Fake Out', 'Icicle Crash', 'Knock Off', 'Protect'],
      }),
      makeStage({
        species: 'Weavile',
        ability: 'Pressure',
        teraType: 'Ice',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Triple Axel', 'Knock Off', 'Ice Shard', 'Swords Dance'],
        doublesMoves: ['Fake Out', 'Icicle Crash', 'Knock Off', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'trapinch',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Trapinch',
        ability: 'Hyper Cutter',
        teraType: 'Ground',
        nature: 'Adamant',
        evs: '252 HP / 252 Atk / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Earthquake', 'Crunch', 'Rock Slide', 'First Impression'],
        doublesMoves: ['Earthquake', 'Rock Slide', 'First Impression', 'Protect'],
      }),
      makeStage({
        species: 'Vibrava',
        ability: 'Levitate',
        teraType: 'Ground',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Earthquake', 'Dragon Claw', 'U-turn', 'Rock Slide'],
        doublesMoves: ['Earthquake', 'Dragon Claw', 'Tailwind', 'Protect'],
      }),
      makeStage({
        species: 'Flygon',
        ability: 'Levitate',
        teraType: 'Ground',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Choice Scarf',
        doublesItem: 'Clear Amulet',
        singlesMoves: ['Earthquake', 'Outrage', 'U-turn', 'Stone Edge'],
        doublesMoves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'sandile',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Sandile',
        ability: 'Intimidate',
        teraType: 'Ground',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Earthquake', 'Crunch', 'Rock Tomb', 'Stealth Rock'],
        doublesMoves: ['Stomping Tantrum', 'Crunch', 'Rock Slide', 'Protect'],
      }),
      makeStage({
        species: 'Krokorok',
        ability: 'Intimidate',
        teraType: 'Dark',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Earthquake', 'Knock Off', 'Stone Edge', 'Stealth Rock'],
        doublesMoves: ['Stomping Tantrum', 'Knock Off', 'Rock Slide', 'Protect'],
      }),
      makeStage({
        species: 'Krookodile',
        ability: 'Intimidate',
        teraType: 'Dark',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Choice Scarf',
        doublesItem: 'Assault Vest',
        singlesMoves: ['Earthquake', 'Knock Off', 'Close Combat', 'Stone Edge'],
        doublesMoves: ['High Horsepower', 'Knock Off', 'Rock Slide', 'Close Combat'],
      }),
    ],
  },
  {
    lineId: 'swinub',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Swinub',
        ability: 'Thick Fat',
        teraType: 'Ice',
        nature: 'Adamant',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Icicle Crash', 'Earthquake', 'Ice Shard', 'Stealth Rock'],
        doublesMoves: ['Icicle Crash', 'High Horsepower', 'Ice Shard', 'Protect'],
      }),
      makeStage({
        species: 'Piloswine',
        ability: 'Thick Fat',
        teraType: 'Ground',
        nature: 'Adamant',
        evs: '252 HP / 252 Atk / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Icicle Crash', 'Earthquake', 'Ice Shard', 'Stealth Rock'],
        doublesMoves: ['Icicle Crash', 'High Horsepower', 'Ice Shard', 'Protect'],
      }),
      makeStage({
        species: 'Mamoswine',
        ability: 'Thick Fat',
        doublesAbility: 'Oblivious',
        teraType: 'Ice',
        nature: 'Adamant',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Life Orb',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Icicle Crash', 'Earthquake', 'Ice Shard', 'Knock Off'],
        doublesMoves: ['Icicle Crash', 'High Horsepower', 'Ice Shard', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'chimchar',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Chimchar',
        ability: 'Blaze',
        teraType: 'Fire',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Flare Blitz', 'U-turn', 'Stealth Rock', 'Encore'],
        doublesMoves: ['Fake Out', 'Flare Blitz', 'Helping Hand', 'Protect'],
      }),
      makeStage({
        species: 'Monferno',
        ability: 'Iron Fist',
        teraType: 'Fire',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Flare Blitz', 'Close Combat', 'Mach Punch', 'U-turn'],
        doublesMoves: ['Fake Out', 'Flare Blitz', 'Close Combat', 'Protect'],
      }),
      makeStage({
        species: 'Infernape',
        ability: 'Iron Fist',
        doublesAbility: 'Blaze',
        teraType: 'Fire',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Choice Band',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Flare Blitz', 'Close Combat', 'U-turn', 'Mach Punch'],
        doublesMoves: ['Fake Out', 'Flare Blitz', 'Close Combat', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'starly',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Starly',
        ability: 'Reckless',
        teraType: 'Flying',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Brave Bird', 'Double-Edge', 'Quick Attack', 'U-turn'],
        doublesMoves: ['Brave Bird', 'Quick Attack', 'Feather Dance', 'Protect'],
      }),
      makeStage({
        species: 'Staravia',
        ability: 'Intimidate',
        teraType: 'Flying',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Brave Bird', 'Double-Edge', 'U-turn', 'Quick Attack'],
        doublesMoves: ['Brave Bird', 'Tailwind', 'Feather Dance', 'Protect'],
      }),
      makeStage({
        species: 'Staraptor',
        ability: 'Reckless',
        doublesAbility: 'Intimidate',
        teraType: 'Flying',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Choice Scarf',
        doublesItem: 'Choice Scarf',
        singlesMoves: ['Brave Bird', 'Double-Edge', 'Close Combat', 'U-turn'],
        doublesMoves: ['Brave Bird', 'Close Combat', 'U-turn', 'Final Gambit'],
      }),
    ],
  },
  {
    lineId: 'axew',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Axew',
        ability: 'Mold Breaker',
        teraType: 'Dragon',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Dragon Dance', 'Dragon Claw', 'First Impression', 'Iron Tail'],
        doublesMoves: ['Dragon Claw', 'First Impression', 'Breaking Swipe', 'Protect'],
      }),
      makeStage({
        species: 'Fraxure',
        ability: 'Mold Breaker',
        teraType: 'Dragon',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Dragon Dance', 'Scale Shot', 'Stomping Tantrum', 'First Impression'],
        doublesMoves: ['Dragon Claw', 'Stomping Tantrum', 'Breaking Swipe', 'Protect'],
      }),
      makeStage({
        species: 'Haxorus',
        ability: 'Mold Breaker',
        teraType: 'Steel',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Loaded Dice',
        doublesItem: 'Clear Amulet',
        singlesMoves: ['Dragon Dance', 'Scale Shot', 'Earthquake', 'Iron Head'],
        doublesMoves: ['Dragon Claw', 'Stomping Tantrum', 'Iron Head', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'charcadet-ceruledge',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Charcadet',
        ability: 'Flash Fire',
        teraType: 'Fire',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Flare Blitz', 'Night Shade', 'Will-O-Wisp', 'Flame Charge'],
        doublesMoves: ['Flare Blitz', 'Will-O-Wisp', 'Clear Smog', 'Protect'],
      }),
      makeBranchedStage('ceruledge', {
        ceruledge: makeStage({
          species: 'Ceruledge',
          ability: 'Flash Fire',
          nature: 'Jolly',
          evs: '252 Atk / 4 SpD / 252 Spe',
          singlesItem: 'Heavy-Duty Boots',
          doublesItem: 'Clear Amulet',
          singlesLabel: 'Swords Dance Drain',
          doublesLabel: 'Bulk Up Clear Amulet',
          singlesMoves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Swords Dance'],
          doublesMoves: ['Bitter Blade', 'Shadow Sneak', 'Bulk Up', 'Protect'],
          altSingles: {
            label: 'Weak Armor Sweeper',
            ability: 'Weak Armor',
            item: 'Focus Sash',
            nature: 'Adamant',
            evs: '252 Atk / 4 SpD / 252 Spe',
            moves: ['Bitter Blade', 'Shadow Claw', 'Close Combat', 'Swords Dance'],
          },
          altDoubles: {
            label: 'Flash Fire Ofensivo',
            ability: 'Flash Fire',
            item: 'Focus Sash',
            nature: 'Jolly',
            evs: '252 Atk / 4 SpD / 252 Spe',
            moves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Protect'],
          },
        }),
        armarouge: makeStage({
          species: 'Armarouge',
          ability: 'Flash Fire',
          nature: 'Timid',
          evs: '252 SpA / 4 SpD / 252 Spe',
          singlesItem: 'Heavy-Duty Boots',
          doublesItem: 'Focus Sash',
          singlesLabel: 'Armor Cannon Especial',
          doublesLabel: 'Trick Room Especial',
          singlesMoves: ['Armor Cannon', 'Psyshock', 'Energy Ball', 'Calm Mind'],
          doublesMoves: ['Heat Wave', 'Psychic', 'Trick Room', 'Protect'],
          altSingles: {
            label: 'Weak Armor Sweeper',
            ability: 'Weak Armor',
            item: 'Focus Sash',
            nature: 'Modest',
            evs: '252 SpA / 4 SpD / 252 Spe',
            moves: ['Armor Cannon', 'Psychic', 'Shadow Ball', 'Aura Sphere'],
          },
          altDoubles: {
            label: 'Wide Guard Suporte',
            ability: 'Flash Fire',
            item: 'Sitrus Berry',
            nature: 'Modest',
            evs: '252 HP / 252 SpA / 4 SpD',
            moves: ['Armor Cannon', 'Psychic', 'Wide Guard', 'Protect'],
          },
        }),
      }),
    ],
  },
  {
    lineId: 'shroomish',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Shroomish',
        ability: 'Effect Spore',
        teraType: 'Grass',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Spore', 'Seed Bomb', 'Leech Seed', 'Substitute'],
        doublesMoves: ['Spore', 'Seed Bomb', 'Helping Hand', 'Protect'],
      }),
      makeStage({
        species: 'Breloom',
        ability: 'Technician',
        teraType: 'Fighting',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Spore', 'Bullet Seed', 'Mach Punch', 'Rock Tomb'],
        doublesMoves: ['Spore', 'Bullet Seed', 'Mach Punch', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'oshawott',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Oshawott',
        ability: 'Torrent',
        teraType: 'Water',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Razor Shell', 'Aqua Jet', 'Sacred Sword', 'Swords Dance'],
        doublesMoves: ['Razor Shell', 'Aqua Jet', 'Icy Wind', 'Protect'],
      }),
      makeStage({
        species: 'Dewott',
        ability: 'Torrent',
        teraType: 'Water',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Razor Shell', 'Aqua Jet', 'Sacred Sword', 'Knock Off'],
        doublesMoves: ['Razor Shell', 'Aqua Jet', 'Sacred Sword', 'Protect'],
      }),
      makeStage({
        species: 'Samurott-Hisui',
        ability: 'Sharpness',
        teraType: 'Water',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Mystic Water',
        singlesMoves: ['Ceaseless Edge', 'Razor Shell', 'Aqua Jet', 'Sacred Sword'],
        doublesMoves: ['Ceaseless Edge', 'Razor Shell', 'Sacred Sword', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'growlithe-hisui',
    role: 'physical',
    stages: [
      makeStage({
        species: 'Growlithe-Hisui',
        ability: 'Intimidate',
        teraType: 'Fire',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Flare Blitz', 'Rock Slide', 'Close Combat', 'Morning Sun'],
        doublesMoves: ['Flare Blitz', 'Rock Slide', 'Will-O-Wisp', 'Protect'],
      }),
      makeStage({
        species: 'Arcanine-Hisui',
        ability: 'Rock Head',
        doublesAbility: 'Intimidate',
        teraType: 'Fire',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Choice Band',
        doublesItem: 'Clear Amulet',
        singlesMoves: ['Flare Blitz', 'Head Smash', 'Extreme Speed', 'Close Combat'],
        doublesMoves: ['Flare Blitz', 'Rock Slide', 'Extreme Speed', 'Protect'],
      }),
    ],
  },

  // ---------- SPECIAL LINES ----------
  {
    lineId: 'ralts',
    role: 'special',
    stages: [
      makeStage({
        species: 'Ralts',
        ability: 'Trace',
        teraType: 'Fairy',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Psychic', 'Draining Kiss', 'Shadow Ball', 'Will-O-Wisp'],
        doublesMoves: ['Dazzling Gleam', 'Psychic', 'Icy Wind', 'Protect'],
      }),
      makeStage({
        species: 'Kirlia',
        ability: 'Trace',
        teraType: 'Fairy',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Psychic', 'Dazzling Gleam', 'Mystical Fire', 'Calm Mind'],
        doublesMoves: ['Dazzling Gleam', 'Psychic', 'Icy Wind', 'Protect'],
      }),
      makeBranchedStage('gardevoir', {
        gardevoir: makeStage({
          species: 'Gardevoir',
          ability: 'Trace',
          doublesAbility: 'Telepathy',
          nature: 'Timid',
          evs: '252 SpA / 4 SpD / 252 Spe',
          singlesItem: 'Choice Scarf',
          doublesItem: 'Choice Specs',
          singlesLabel: 'Choice Scarf Especial',
          doublesLabel: 'Choice Specs Spread',
          singlesMoves: ['Moonblast', 'Psychic', 'Mystical Fire', 'Trick'],
          doublesMoves: ['Dazzling Gleam', 'Moonblast', 'Psychic', 'Mystical Fire'],
          altSingles: {
            label: 'Calm Mind Wallbreaker',
            item: 'Leftovers',
            nature: 'Timid',
            evs: '252 SpA / 4 SpD / 252 Spe',
            moves: ['Moonblast', 'Psyshock', 'Focus Blast', 'Calm Mind'],
          },
          altDoubles: {
            label: 'Trick Room Suporte',
            item: 'Focus Sash',
            nature: 'Modest',
            evs: '252 HP / 252 SpA / 4 SpD',
            moves: ['Dazzling Gleam', 'Psychic', 'Trick Room', 'Protect'],
          },
        }),
        gallade: makeStage({
          species: 'Gallade',
          ability: 'Sharpness',
          nature: 'Jolly',
          evs: '252 Atk / 4 SpD / 252 Spe',
          singlesItem: 'Life Orb',
          doublesItem: 'Clear Amulet',
          singlesLabel: 'Sharpness Swords Dance',
          doublesLabel: 'Sharpness Wide Guard',
          singlesMoves: ['Sacred Sword', 'Psycho Cut', 'Leaf Blade', 'Swords Dance'],
          doublesMoves: ['Sacred Sword', 'Psycho Cut', 'Wide Guard', 'Protect'],
          altSingles: {
            label: 'Choice Scarf Corte',
            item: 'Choice Scarf',
            nature: 'Jolly',
            evs: '252 Atk / 4 SpD / 252 Spe',
            moves: ['Sacred Sword', 'Psycho Cut', 'Night Slash', 'Leaf Blade'],
          },
          altDoubles: {
            label: 'Trick Room Físico',
            item: 'Focus Sash',
            nature: 'Adamant',
            evs: '252 HP / 252 Atk / 4 SpD',
            moves: ['Sacred Sword', 'Psycho Cut', 'Trick Room', 'Protect'],
          },
        }),
      }),
    ],
  },
  {
    lineId: 'litwick',
    role: 'special',
    stages: [
      makeStage({
        species: 'Litwick',
        ability: 'Flash Fire',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Flamethrower', 'Shadow Ball', 'Energy Ball', 'Will-O-Wisp'],
        doublesMoves: ['Heat Wave', 'Shadow Ball', 'Trick Room', 'Protect'],
      }),
      makeStage({
        species: 'Lampent',
        ability: 'Flash Fire',
        teraType: 'Fire',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Flamethrower', 'Shadow Ball', 'Energy Ball', 'Will-O-Wisp'],
        doublesMoves: ['Heat Wave', 'Shadow Ball', 'Trick Room', 'Protect'],
      }),
      makeStage({
        species: 'Chandelure',
        ability: 'Flash Fire',
        teraType: 'Fire',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Choice Specs',
        doublesItem: 'Charcoal',
        singlesMoves: ['Fire Blast', 'Shadow Ball', 'Energy Ball', 'Trick'],
        doublesMoves: ['Heat Wave', 'Shadow Ball', 'Trick Room', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'deino',
    role: 'special',
    stages: [
      makeStage({
        species: 'Deino',
        ability: 'Hustle',
        teraType: 'Dark',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Crunch', 'Outrage', 'Body Slam', 'Thunder Wave'],
        doublesMoves: ['Crunch', 'Dragon Rush', 'Taunt', 'Protect'],
      }),
      makeStage({
        species: 'Zweilous',
        ability: 'Hustle',
        teraType: 'Dark',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Crunch', 'Outrage', 'Body Slam', 'Thunder Wave'],
        doublesMoves: ['Crunch', 'Snarl', 'Taunt', 'Protect'],
      }),
      makeStage({
        species: 'Hydreigon',
        ability: 'Levitate',
        teraType: 'Steel',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Life Orb',
        doublesItem: 'Safety Goggles',
        singlesMoves: ['Draco Meteor', 'Dark Pulse', 'Flash Cannon', 'Nasty Plot'],
        doublesMoves: ['Draco Meteor', 'Dark Pulse', 'Heat Wave', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'magnemite',
    role: 'special',
    stages: [
      makeStage({
        species: 'Magnemite',
        ability: 'Sturdy',
        teraType: 'Electric',
        nature: 'Modest',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Thunderbolt', 'Flash Cannon', 'Volt Switch', 'Thunder Wave'],
        doublesMoves: ['Thunderbolt', 'Flash Cannon', 'Electroweb', 'Protect'],
      }),
      makeStage({
        species: 'Magneton',
        ability: 'Analytic',
        doublesAbility: 'Sturdy',
        teraType: 'Steel',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Thunderbolt', 'Flash Cannon', 'Volt Switch', 'Tri Attack'],
        doublesMoves: ['Thunderbolt', 'Flash Cannon', 'Electroweb', 'Protect'],
      }),
      makeStage({
        species: 'Magnezone',
        ability: 'Analytic',
        doublesAbility: 'Sturdy',
        teraType: 'Water',
        nature: 'Modest',
        evs: '252 HP / 252 SpA / 4 SpD',
        singlesItem: 'Choice Specs',
        doublesItem: 'Assault Vest',
        singlesMoves: ['Thunderbolt', 'Flash Cannon', 'Volt Switch', 'Body Press'],
        doublesMoves: ['Thunderbolt', 'Flash Cannon', 'Volt Switch', 'Electroweb'],
      }),
    ],
  },
  {
    lineId: 'popplio',
    role: 'special',
    stages: [
      makeStage({
        species: 'Popplio',
        ability: 'Torrent',
        teraType: 'Water',
        nature: 'Modest',
        evs: '252 HP / 252 SpA / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Surf', 'Ice Beam', 'Disarming Voice', 'Encore'],
        doublesMoves: ['Hyper Voice', 'Icy Wind', 'Helping Hand', 'Protect'],
      }),
      makeStage({
        species: 'Brionne',
        ability: 'Liquid Voice',
        teraType: 'Water',
        nature: 'Modest',
        evs: '252 HP / 252 SpA / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Hyper Voice', 'Ice Beam', 'Draining Kiss', 'Encore'],
        doublesMoves: ['Hyper Voice', 'Icy Wind', 'Helping Hand', 'Protect'],
      }),
      makeStage({
        species: 'Primarina',
        ability: 'Liquid Voice',
        teraType: 'Steel',
        nature: 'Modest',
        evs: '252 HP / 252 SpA / 4 SpD',
        singlesItem: 'Leftovers',
        doublesItem: 'Throat Spray',
        singlesMoves: ['Hyper Voice', 'Moonblast', 'Psychic Noise', 'Calm Mind'],
        doublesMoves: ['Hyper Voice', 'Moonblast', 'Haze', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'gastly',
    role: 'special',
    stages: [
      makeStage({
        species: 'Gastly',
        ability: 'Levitate',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Shadow Ball', 'Sludge Bomb', 'Dazzling Gleam', 'Will-O-Wisp'],
        doublesMoves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Protect'],
      }),
      makeStage({
        species: 'Haunter',
        ability: 'Levitate',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Shadow Ball', 'Sludge Wave', 'Dazzling Gleam', 'Trick'],
        doublesMoves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Protect'],
      }),
      makeStage({
        species: 'Gengar',
        ability: 'Cursed Body',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Choice Scarf',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Shadow Ball', 'Sludge Wave', 'Focus Blast', 'Trick'],
        doublesMoves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'cyndaquil',
    role: 'special',
    stages: [
      makeStage({
        species: 'Cyndaquil',
        ability: 'Blaze',
        teraType: 'Fire',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Flamethrower', 'Extrasensory', 'Eruption', 'Will-O-Wisp'],
        doublesMoves: ['Heat Wave', 'Eruption', 'Extrasensory', 'Protect'],
      }),
      makeStage({
        species: 'Quilava',
        ability: 'Flash Fire',
        teraType: 'Fire',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Charcoal',
        singlesMoves: ['Flamethrower', 'Extrasensory', 'Overheat', 'Will-O-Wisp'],
        doublesMoves: ['Heat Wave', 'Eruption', 'Extrasensory', 'Protect'],
      }),
      makeStage({
        species: 'Typhlosion-Hisui',
        ability: 'Frisk',
        teraType: 'Fire',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Choice Scarf',
        doublesItem: 'Choice Scarf',
        singlesMoves: ['Eruption', 'Shadow Ball', 'Flamethrower', 'Focus Blast'],
        doublesMoves: ['Eruption', 'Heat Wave', 'Shadow Ball', 'Overheat'],
      }),
    ],
  },
  {
    lineId: 'wattrel',
    role: 'special',
    stages: [
      makeStage({
        species: 'Wattrel',
        ability: 'Volt Absorb',
        doublesAbility: 'Competitive',
        teraType: 'Electric',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Thunderbolt', 'Air Slash', 'Volt Switch', 'Roost'],
        doublesMoves: ['Thunderbolt', 'Air Slash', 'Tailwind', 'Protect'],
      }),
      makeStage({
        species: 'Kilowattrel',
        ability: 'Volt Absorb',
        doublesAbility: 'Competitive',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Thunderbolt', 'Hurricane', 'Volt Switch', 'Roost'],
        doublesMoves: ['Thunderbolt', 'Air Slash', 'Tailwind', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'zorua-hisui',
    role: 'special',
    stages: [
      makeStage({
        species: 'Zorua-Hisui',
        ability: 'Illusion',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Shadow Ball', 'Dark Pulse', 'Bitter Malice', 'U-turn'],
        doublesMoves: ['Bitter Malice', 'Shadow Ball', 'Icy Wind', 'Protect'],
      }),
      makeStage({
        species: 'Zoroark-Hisui',
        ability: 'Illusion',
        teraType: 'Ghost',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Choice Specs',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Shadow Ball', 'Hyper Voice', 'Flamethrower', 'U-turn'],
        doublesMoves: ['Hyper Voice', 'Shadow Ball', 'Icy Wind', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'sobble',
    role: 'special',
    stages: [
      makeStage({
        species: 'Sobble',
        ability: 'Torrent',
        teraType: 'Water',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Surf', 'Chilling Water', 'U-turn', 'Tearful Look'],
        doublesMoves: ['Muddy Water', 'Chilling Water', 'Tearful Look', 'Protect'],
      }),
      makeStage({
        species: 'Drizzile',
        ability: 'Torrent',
        teraType: 'Water',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Surf', 'Chilling Water', 'U-turn', 'Haze'],
        doublesMoves: ['Muddy Water', 'Chilling Water', 'Haze', 'Protect'],
      }),
      makeStage({
        species: 'Inteleon',
        ability: 'Torrent',
        doublesAbility: 'Sniper',
        teraType: 'Water',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Choice Specs',
        doublesItem: 'Scope Lens',
        singlesMoves: ['Hydro Pump', 'Ice Beam', 'Dark Pulse', 'U-turn'],
        doublesMoves: ['Snipe Shot', 'Ice Beam', 'Icy Wind', 'Protect'],
      }),
    ],
  },

  // ---------- BULKY LINES ----------
  {
    lineId: 'piplup',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Piplup',
        ability: 'Competitive',
        teraType: 'Water',
        nature: 'Modest',
        evs: '252 HP / 252 SpA / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Surf', 'Ice Beam', 'Flip Turn', 'Yawn'],
        doublesMoves: ['Surf', 'Icy Wind', 'Yawn', 'Protect'],
      }),
      makeStage({
        species: 'Prinplup',
        ability: 'Competitive',
        teraType: 'Water',
        nature: 'Calm',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Surf', 'Ice Beam', 'Flip Turn', 'Yawn'],
        doublesMoves: ['Surf', 'Icy Wind', 'Yawn', 'Protect'],
      }),
      makeStage({
        species: 'Empoleon',
        ability: 'Competitive',
        teraType: 'Fairy',
        nature: 'Calm',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Leftovers',
        doublesItem: 'Sitrus Berry',
        singlesMoves: ['Surf', 'Flash Cannon', 'Roost', 'Stealth Rock'],
        doublesMoves: ['Hydro Pump', 'Flash Cannon', 'Icy Wind', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'shellos',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Shellos',
        ability: 'Storm Drain',
        teraType: 'Ground',
        nature: 'Calm',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Earth Power', 'Surf', 'Recover', 'Yawn'],
        doublesMoves: ['Earth Power', 'Muddy Water', 'Yawn', 'Protect'],
      }),
      makeStage({
        species: 'Gastrodon',
        ability: 'Storm Drain',
        teraType: 'Fairy',
        nature: 'Calm',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Sitrus Berry',
        singlesMoves: ['Earth Power', 'Surf', 'Recover', 'Spikes'],
        doublesMoves: ['Earth Power', 'Muddy Water', 'Yawn', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'hippopotas',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Hippopotas',
        ability: 'Sand Stream',
        teraType: 'Water',
        nature: 'Impish',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Stealth Rock', 'Earthquake', 'Slack Off', 'Whirlwind'],
        doublesMoves: ['High Horsepower', 'Yawn', 'Slack Off', 'Protect'],
      }),
      makeStage({
        species: 'Hippowdon',
        ability: 'Sand Stream',
        teraType: 'Water',
        nature: 'Impish',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Rocky Helmet',
        doublesItem: 'Sitrus Berry',
        singlesMoves: ['Stealth Rock', 'Earthquake', 'Slack Off', 'Whirlwind'],
        doublesMoves: ['High Horsepower', 'Yawn', 'Slack Off', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'porygon',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Porygon',
        ability: 'Download',
        teraType: 'Ghost',
        nature: 'Bold',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Tri Attack', 'Ice Beam', 'Discharge', 'Recover'],
        doublesMoves: ['Tri Attack', 'Ice Beam', 'Trick Room', 'Recover'],
      }),
      makeStage({
        species: 'Porygon2',
        ability: 'Download',
        nature: 'Bold',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Ice Beam', 'Discharge', 'Recover', 'Tri Attack'],
        doublesMoves: ['Tri Attack', 'Ice Beam', 'Trick Room', 'Recover'],
      }),
      makeStage({
        species: 'Porygon-Z',
        ability: 'Adaptability',
        doublesAbility: 'Download',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Choice Scarf',
        doublesItem: 'Life Orb',
        singlesLabel: 'Adaptability Scarf',
        doublesLabel: 'Download Wallbreaker',
        singlesMoves: ['Tri Attack', 'Ice Beam', 'Shadow Ball', 'Trick'],
        doublesMoves: ['Tri Attack', 'Ice Beam', 'Shadow Ball', 'Protect'],
        altSingles: {
          label: 'Nasty Plot Sweeper',
          ability: 'Adaptability',
          item: 'Life Orb',
          nature: 'Timid',
          evs: '252 SpA / 4 SpD / 252 Spe',
          moves: ['Tri Attack', 'Shadow Ball', 'Thunderbolt', 'Nasty Plot'],
        },
        altDoubles: {
          label: 'Choice Specs Explosivo',
          ability: 'Adaptability',
          item: 'Choice Specs',
          nature: 'Modest',
          evs: '252 SpA / 4 SpD / 252 Spe',
          moves: ['Tri Attack', 'Ice Beam', 'Thunderbolt', 'Shadow Ball'],
        },
      }),
    ],
  },
  {
    lineId: 'goomy',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Goomy',
        ability: 'Sap Sipper',
        nature: 'Calm',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Dragon Pulse', 'Muddy Water', 'Sludge Bomb', 'Life Dew'],
        doublesMoves: ['Dragon Pulse', 'Muddy Water', 'Life Dew', 'Protect'],
      }),
      makeStage({
        species: 'Sliggoo',
        ability: 'Sap Sipper',
        nature: 'Calm',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Dragon Pulse', 'Muddy Water', 'Sludge Bomb', 'Life Dew'],
        doublesMoves: ['Dragon Pulse', 'Muddy Water', 'Life Dew', 'Protect'],
      }),
      makeBranchedStage('goodrahisui', {
        goodrahisui: makeStage({
          species: 'Goodra-Hisui',
          ability: 'Shell Armor',
          nature: 'Bold',
          evs: '252 HP / 252 Def / 4 SpD',
          singlesItem: 'Leftovers',
          doublesItem: 'Sitrus Berry',
          singlesLabel: 'Shelter Body Press',
          doublesLabel: 'Shelter Tank',
          singlesMoves: ['Shelter', 'Body Press', 'Heavy Slam', 'Dragon Tail'],
          doublesMoves: ['Heavy Slam', 'Body Press', 'Shelter', 'Protect'],
          altSingles: {
            label: 'Assault Vest Especial',
            ability: 'Sap Sipper',
            item: 'Assault Vest',
            nature: 'Modest',
            evs: '252 HP / 252 SpA / 4 SpD',
            moves: ['Draco Meteor', 'Flash Cannon', 'Flamethrower', 'Ice Beam'],
          },
          altDoubles: {
            label: 'Assault Vest Cobertura',
            ability: 'Sap Sipper',
            item: 'Assault Vest',
            nature: 'Modest',
            evs: '252 HP / 252 SpA / 4 SpD',
            moves: ['Dragon Pulse', 'Flash Cannon', 'Muddy Water', 'Ice Beam'],
          },
        }),
        goodra: makeStage({
          species: 'Goodra',
          ability: 'Sap Sipper',
          nature: 'Modest',
          evs: '252 HP / 252 SpA / 4 SpD',
          singlesItem: 'Assault Vest',
          doublesItem: 'Assault Vest',
          singlesLabel: 'Assault Vest Especial',
          doublesLabel: 'Assault Vest Doubles',
          singlesMoves: ['Draco Meteor', 'Flamethrower', 'Ice Beam', 'Sludge Bomb'],
          doublesMoves: ['Dragon Pulse', 'Muddy Water', 'Ice Beam', 'Flamethrower'],
          altSingles: {
            label: 'Leftovers Utilitário',
            ability: 'Gooey',
            item: 'Leftovers',
            nature: 'Calm',
            evs: '252 HP / 4 Def / 252 SpD',
            moves: ['Dragon Pulse', 'Flamethrower', 'Knock Off', 'Dragon Tail'],
          },
          altDoubles: {
            label: 'Life Dew Suporte',
            ability: 'Sap Sipper',
            item: 'Sitrus Berry',
            nature: 'Calm',
            evs: '252 HP / 128 Def / 128 SpD',
            moves: ['Dragon Pulse', 'Flamethrower', 'Life Dew', 'Protect'],
          },
        }),
      }),
    ],
  },
  {
    lineId: 'wooper-paldea',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Wooper-Paldea',
        ability: 'Water Absorb',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Earthquake', 'Poison Jab', 'Recover', 'Spikes'],
        doublesMoves: ['Earthquake', 'Poison Jab', 'Recover', 'Protect'],
      }),
      makeStage({
        species: 'Clodsire',
        ability: 'Water Absorb',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Black Sludge',
        singlesMoves: ['Earthquake', 'Poison Jab', 'Recover', 'Spikes'],
        doublesMoves: ['High Horsepower', 'Gunk Shot', 'Recover', 'Protect'],
        altSingles: {
          label: 'Unaware Muralha',
          ability: 'Unaware',
          item: 'Leftovers',
          nature: 'Impish',
          evs: '252 HP / 252 Def / 4 SpD',
          moves: ['Earthquake', 'Toxic', 'Recover', 'Stealth Rock'],
        },
        altDoubles: {
          label: 'Yawn Controle',
          ability: 'Water Absorb',
          item: 'Sitrus Berry',
          nature: 'Careful',
          evs: '252 HP / 4 Def / 252 SpD',
          moves: ['High Horsepower', 'Poison Jab', 'Yawn', 'Protect'],
        },
      }),
    ],
  },
  {
    lineId: 'slowpoke',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Slowpoke',
        ability: 'Regenerator',
        doublesAbility: 'Oblivious',
        nature: 'Bold',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Surf', 'Psychic', 'Slack Off', 'Thunder Wave'],
        doublesMoves: ['Surf', 'Yawn', 'Trick Room', 'Protect'],
      }),
      makeBranchedStage('slowbro', {
        slowbro: makeStage({
          species: 'Slowbro',
          ability: 'Regenerator',
          doublesAbility: 'Oblivious',
          nature: 'Bold',
          evs: '252 HP / 252 Def / 4 SpD',
          singlesItem: 'Rocky Helmet',
          doublesItem: 'Sitrus Berry',
          singlesLabel: 'Muralha Física',
          doublesLabel: 'Trick Room Defensivo',
          singlesMoves: ['Scald', 'Psychic Noise', 'Slack Off', 'Thunder Wave'],
          doublesMoves: ['Scald', 'Psychic', 'Trick Room', 'Protect'],
          altSingles: {
            label: 'Calm Mind Sweeper',
            ability: 'Regenerator',
            item: 'Heavy-Duty Boots',
            nature: 'Bold',
            evs: '252 HP / 252 Def / 4 SpD',
            moves: ['Scald', 'Psyshock', 'Calm Mind', 'Slack Off'],
          },
          altDoubles: {
            label: 'Yawn Controle',
            ability: 'Oblivious',
            item: 'Safety Goggles',
            nature: 'Relaxed',
            evs: '252 HP / 252 Def / 4 SpD',
            moves: ['Scald', 'Yawn', 'Trick Room', 'Slack Off'],
          },
        }),
        slowking: makeStage({
          species: 'Slowking',
          ability: 'Regenerator',
          doublesAbility: 'Oblivious',
          nature: 'Calm',
          evs: '252 HP / 4 Def / 252 SpD',
          singlesItem: 'Heavy-Duty Boots',
          doublesItem: 'Sitrus Berry',
          singlesLabel: 'Chilly Reception Pivô',
          doublesLabel: 'Trick Room Especial',
          singlesMoves: ['Scald', 'Future Sight', 'Chilly Reception', 'Slack Off'],
          doublesMoves: ['Scald', 'Psychic', 'Trick Room', 'Protect'],
          altSingles: {
            label: 'Calm Mind Especial',
            ability: 'Regenerator',
            item: 'Leftovers',
            nature: 'Calm',
            evs: '252 HP / 4 Def / 252 SpD',
            moves: ['Scald', 'Psychic Noise', 'Calm Mind', 'Slack Off'],
          },
          altDoubles: {
            label: 'Yawn Suporte',
            ability: 'Oblivious',
            item: 'Covert Cloak',
            nature: 'Sassy',
            evs: '252 HP / 4 Def / 252 SpD',
            moves: ['Scald', 'Yawn', 'Trick Room', 'Helping Hand'],
          },
        }),
      }),
    ],
  },
  {
    lineId: 'munchlax',
    role: 'bulky',
    stages: [
      makeStage({
        species: 'Munchlax',
        ability: 'Thick Fat',
        teraType: 'Ghost',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Body Slam', 'Curse', 'Rest', 'Sleep Talk'],
        doublesMoves: ['Body Slam', 'Stomping Tantrum', 'Curse', 'Protect'],
      }),
      makeStage({
        species: 'Snorlax',
        ability: 'Thick Fat',
        teraType: 'Fairy',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Chesto Berry',
        doublesItem: 'Sitrus Berry',
        singlesMoves: ['Curse', 'Body Slam', 'Earthquake', 'Rest'],
        doublesMoves: ['Body Slam', 'High Horsepower', 'Curse', 'Protect'],
      }),
    ],
  },

  // ---------- SUPPORT & SPEED CONTROL LINES ----------
  {
    lineId: 'tinkatink',
    role: 'support',
    stages: [
      makeStage({
        species: 'Tinkatink',
        ability: 'Mold Breaker',
        teraType: 'Water',
        nature: 'Jolly',
        evs: '252 HP / 4 Atk / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Play Rough', 'Knock Off', 'Stealth Rock', 'Thunder Wave'],
        doublesMoves: ['Fake Out', 'Play Rough', 'Feint', 'Protect'],
      }),
      makeStage({
        species: 'Tinkatuff',
        ability: 'Mold Breaker',
        teraType: 'Water',
        nature: 'Jolly',
        evs: '252 HP / 4 Atk / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Play Rough', 'Knock Off', 'Stealth Rock', 'Thunder Wave'],
        doublesMoves: ['Fake Out', 'Play Rough', 'Feint', 'Protect'],
      }),
      makeStage({
        species: 'Tinkaton',
        ability: 'Mold Breaker',
        teraType: 'Water',
        nature: 'Jolly',
        evs: '252 HP / 4 Atk / 252 Spe',
        singlesItem: 'Air Balloon',
        doublesItem: 'Sitrus Berry',
        singlesMoves: ['Gigaton Hammer', 'Knock Off', 'Stealth Rock', 'Thunder Wave'],
        doublesMoves: ['Fake Out', 'Gigaton Hammer', 'Feint', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'fletchling',
    role: 'support',
    stages: [
      makeStage({
        species: 'Fletchling',
        ability: 'Gale Wings',
        teraType: 'Flying',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Acrobatics', 'U-turn', 'Roost', 'Tailwind'],
        doublesMoves: ['Dual Wingbeat', 'Tailwind', 'Quick Guard', 'Protect'],
      }),
      makeStage({
        species: 'Fletchinder',
        ability: 'Flame Body',
        doublesAbility: 'Gale Wings',
        teraType: 'Flying',
        nature: 'Jolly',
        evs: '248 HP / 8 Atk / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Eviolite',
        singlesMoves: ['Dual Wingbeat', 'Will-O-Wisp', 'U-turn', 'Roost'],
        doublesMoves: ['Dual Wingbeat', 'Tailwind', 'Will-O-Wisp', 'Protect'],
      }),
      makeStage({
        species: 'Talonflame',
        ability: 'Flame Body',
        doublesAbility: 'Gale Wings',
        teraType: 'Ghost',
        nature: 'Jolly',
        evs: '248 HP / 8 Atk / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Covert Cloak',
        singlesMoves: ['Brave Bird', 'Will-O-Wisp', 'U-turn', 'Roost'],
        doublesMoves: ['Brave Bird', 'Tailwind', 'Will-O-Wisp', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'impidimp',
    role: 'support',
    stages: [
      makeStage({
        species: 'Impidimp',
        ability: 'Prankster',
        teraType: 'Ghost',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Light Clay',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Reflect', 'Light Screen', 'Foul Play', 'Parting Shot'],
        doublesMoves: ['Fake Out', 'Reflect', 'Light Screen', 'Parting Shot'],
      }),
      makeStage({
        species: 'Morgrem',
        ability: 'Prankster',
        teraType: 'Ghost',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Light Clay',
        singlesMoves: ['Reflect', 'Light Screen', 'Foul Play', 'Parting Shot'],
        doublesMoves: ['Fake Out', 'Reflect', 'Light Screen', 'Parting Shot'],
      }),
      makeStage({
        species: 'Grimmsnarl',
        ability: 'Prankster',
        teraType: 'Ghost',
        nature: 'Careful',
        evs: '252 HP / 4 Def / 252 SpD',
        singlesItem: 'Light Clay',
        doublesItem: 'Light Clay',
        singlesMoves: ['Reflect', 'Light Screen', 'Spirit Break', 'Parting Shot'],
        doublesMoves: ['Reflect', 'Light Screen', 'Spirit Break', 'Thunder Wave'],
      }),
    ],
  },
  {
    lineId: 'cleffa',
    role: 'support',
    stages: [
      makeStage({
        species: 'Cleffa',
        ability: 'Magic Guard',
        doublesAbility: 'Friend Guard',
        teraType: 'Water',
        nature: 'Bold',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Disarming Voice', 'Thunder Wave', 'Encore', 'Wish'],
        doublesMoves: ['Encore', 'Helping Hand', 'Icy Wind', 'Protect'],
      }),
      makeStage({
        species: 'Clefairy',
        ability: 'Magic Guard',
        doublesAbility: 'Friend Guard',
        teraType: 'Water',
        nature: 'Bold',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Moonblast', 'Moonlight', 'Stealth Rock', 'Thunder Wave'],
        doublesMoves: ['Follow Me', 'Helping Hand', 'Life Dew', 'Protect'],
      }),
      makeStage({
        species: 'Clefable',
        ability: 'Magic Guard',
        doublesAbility: 'Unaware',
        teraType: 'Water',
        nature: 'Bold',
        evs: '252 HP / 252 Def / 4 SpD',
        singlesItem: 'Leftovers',
        doublesItem: 'Sitrus Berry',
        singlesMoves: ['Moonblast', 'Moonlight', 'Stealth Rock', 'Thunder Wave'],
        doublesMoves: ['Follow Me', 'Moonblast', 'Helping Hand', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'tandemaus',
    role: 'support',
    stages: [
      makeStage({
        species: 'Tandemaus',
        ability: 'Pickup',
        teraType: 'Ghost',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Super Fang', 'Encore', 'U-turn', 'Crunch'],
        doublesMoves: ['Encore', 'Super Fang', 'Helping Hand', 'Protect'],
      }),
      makeStage({
        species: 'Maushold',
        ability: 'Technician',
        doublesAbility: 'Friend Guard',
        teraType: 'Ghost',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Wide Lens',
        doublesItem: 'Safety Goggles',
        singlesMoves: ['Population Bomb', 'Tidy Up', 'Bite', 'Encore'],
        doublesMoves: ['Follow Me', 'Super Fang', 'Helping Hand', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'bounsweet',
    role: 'support',
    stages: [
      makeStage({
        species: 'Bounsweet',
        ability: 'Leaf Guard',
        teraType: 'Grass',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Zen Headbutt', 'Play Rough', 'Rapid Spin', 'Synthesis'],
        doublesMoves: ['Play Rough', 'Helping Hand', 'Synthesis', 'Protect'],
      }),
      makeStage({
        species: 'Steenee',
        ability: 'Sweet Veil',
        teraType: 'Grass',
        nature: 'Jolly',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Eviolite',
        doublesItem: 'Eviolite',
        singlesMoves: ['Magical Leaf', 'Play Rough', 'Rapid Spin', 'Synthesis'],
        doublesMoves: ['Magical Leaf', 'Helping Hand', 'Play Rough', 'Protect'],
      }),
      makeStage({
        species: 'Tsareena',
        ability: 'Queenly Majesty',
        teraType: 'Water',
        nature: 'Adamant',
        evs: '252 Atk / 4 SpD / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Wide Lens',
        singlesMoves: ['Power Whip', 'Triple Axel', 'Rapid Spin', 'U-turn'],
        doublesMoves: ['Power Whip', 'Triple Axel', 'Helping Hand', 'Protect'],
      }),
    ],
  },
  {
    lineId: 'pichu',
    role: 'support',
    stages: [
      makeStage({
        species: 'Pichu',
        ability: 'Lightning Rod',
        teraType: 'Electric',
        nature: 'Timid',
        doublesNature: 'Jolly',
        evs: '252 SpA / 4 SpD / 252 Spe',
        doublesEvs: '252 HP / 4 Def / 252 Spe',
        singlesItem: 'Focus Sash',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Thunderbolt', 'Volt Switch', 'Nuzzle', 'Encore'],
        doublesMoves: ['Fake Out', 'Nuzzle', 'Encore', 'Protect'],
      }),
      makeStage({
        species: 'Pikachu',
        ability: 'Lightning Rod',
        teraType: 'Electric',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Light Ball',
        doublesItem: 'Light Ball',
        singlesMoves: ['Thunderbolt', 'Surf', 'Volt Switch', 'Fake Out'],
        doublesMoves: ['Fake Out', 'Thunderbolt', 'Nuzzle', 'Protect'],
      }),
      makeStage({
        species: 'Raichu',
        ability: 'Lightning Rod',
        teraType: 'Flying',
        nature: 'Timid',
        evs: '252 SpA / 4 SpD / 252 Spe',
        singlesItem: 'Heavy-Duty Boots',
        doublesItem: 'Focus Sash',
        singlesMoves: ['Thunderbolt', 'Surf', 'Volt Switch', 'Nasty Plot'],
        doublesMoves: ['Fake Out', 'Nuzzle', 'Volt Switch', 'Protect'],
      }),
    ],
  },
  ...buildExtraRoguelikeLines({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch2({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch3({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch4({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch5({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch6({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch7({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch8({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch9({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch10({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch11({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch12({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch13({ makeStage, makeBranchedStage }),
  ...buildExtraRoguelikeLinesBatch14({ makeStage, makeBranchedStage }),
  ...buildRoguelikeMegaLines({ makeStage, makeBranchedStage }),
];

export const TOWER_ENEMY_EXTRA_LINES = buildTowerEnemyExtraLines({ makeStage });

const LINE_BY_ID = new Map(
  [...ROGUELIKE_EVOLUTION_LINES, ...TOWER_ENEMY_EXTRA_LINES].map((l) => [l.lineId, l])
);
// Alias para compatibilidade com IDs curtos de linhas ramificadas
if (LINE_BY_ID.has('charcadet-ceruledge')) {
  LINE_BY_ID.set('charcadet', LINE_BY_ID.get('charcadet-ceruledge'));
}

const SAFE_UNIQUE_ITEMS = [
  'Sitrus Berry',
  'Leftovers',
  'Focus Sash',
  'Life Orb',
  'Rocky Helmet',
  'Covert Cloak',
  'Safety Goggles',
  'Expert Belt',
  'Lum Berry',
  'Mental Herb',
  'Clear Amulet',
  'Wide Lens',
  'Heavy-Duty Boots',
  'Assault Vest',
  'Choice Scarf',
  'Choice Band',
  'Choice Specs',
  'Muscle Band',
  'Wise Glasses',
  'Scope Lens',
  'Weakness Policy',
  'Salac Berry',
  'Yache Berry',
  'Shuca Berry',
];

export const TOWER_ITEMLESS_SENTINEL = '__none__';

export const TOWER_SHOP_COSTS = {
  itemSwap: 70,
  moveSwap: 90,
  abilitySwap: 80,
  megaStone: 140,
  signatureItem: 95,
  natureSwap: 20,
  evKitSwap: 20,
};

export const TOWER_SHOP_REROLL_COSTS = {
  items: { base: 20, step: 15 },
  special: { base: 30, step: 20 },
};

export function getTowerShopRerollCost(target = 'items', paidRerollsUsed = 0) {
  const cfg = target === 'special' ? TOWER_SHOP_REROLL_COSTS.special : TOWER_SHOP_REROLL_COSTS.items;
  const used = Math.max(0, Math.floor(Number(paidRerollsUsed) || 0));
  return cfg.base + cfg.step * used;
}

export const TOWER_SHOP_ITEMS = [
  { name: 'Life Orb', category: 'Ofensivo', description: '+30% de dano em golpes ofensivos (perde 10% HP por ataque).' },
  { name: 'Focus Sash', category: 'Defensivo', description: 'Sobrevive com 1 HP a um golpe que daria nocaute em vida cheia.' },
  { name: 'Leftovers', category: 'Sustentação', description: 'Recupera 1/16 do HP máximo ao final de cada turno.' },
  { name: 'Sitrus Berry', category: 'Sustentação', description: 'Recupera 25% do HP ao ficar com 50% ou menos de vida.' },
  { name: 'Choice Band', category: 'Ofensivo', description: '+50% Ataque físico, trava no primeiro golpe escolhido.' },
  { name: 'Choice Specs', category: 'Ofensivo', description: '+50% Ataque Especial, trava no primeiro golpe escolhido.' },
  { name: 'Choice Scarf', category: 'Velocidade', description: '+50% Velocidade, trava no primeiro golpe escolhido.' },
  { name: 'Assault Vest', category: 'Defensivo', description: '+50% Defesa Especial, impede o uso de golpes de Status.' },
  { name: 'Heavy-Duty Boots', category: 'Utilitário', description: 'Ignora dano e efeitos de hazards ao entrar em campo.' },
  { name: 'Rocky Helmet', category: 'Defensivo', description: 'Causa 1/6 de dano a atacantes que fizerem contato físico.' },
  { name: 'Clear Amulet', category: 'Doubles', description: 'Impede reduções de atributos causadas por oponentes (Intimidate, Icy Wind).' },
  { name: 'Covert Cloak', category: 'Doubles', description: 'Bloqueia efeitos secundários de ataques inimigos (Fake Out flinch, Icy Wind).' },
  { name: 'Safety Goggles', category: 'Doubles', description: 'Imune a golpes de pó/esporos (Spore, Rage Powder) e dano climático.' },
  { name: 'Expert Belt', category: 'Ofensivo', description: '+20% de dano em golpes super eficazes.' },
  { name: 'Lum Berry', category: 'Utilitário', description: 'Cura qualquer condição de status ou confusão uma vez.' },
  { name: 'Mental Herb', category: 'Utilitário', description: 'Remove Taunt, Encore, Torment ou Disable uma vez.' },
  { name: 'Wide Lens', category: 'Precisão', description: '+10% de precisão em todos os golpes.' },
  { name: 'Loaded Dice', category: 'Ofensivo', description: 'Golpes multi-hit (2-5x) acertam sempre 4 ou 5 vezes.' },
  { name: 'Light Clay', category: 'Suporte', description: 'Estende a duração de Reflect e Light Screen de 5 para 8 turnos.' },
  { name: 'Throat Spray', category: 'Ofensivo', description: '+1 Ataque Especial ao usar um golpe sonoro (Hyper Voice, Snarl).' },
  { name: 'Scope Lens', category: 'Ofensivo', description: 'Aumenta o estágio de acerto crítico.' },
  { name: 'Air Balloon', category: 'Defensivo', description: 'Garante imunidade a golpes Ground até sofrer um ataque.' },
  { name: 'Weakness Policy', category: 'Ofensivo', description: '+2 Atk e +2 SpA ao receber um ataque super eficaz (uso único).' },
  { name: 'White Herb', category: 'Utilitário', description: 'Restaura reduções de atributos imediatamente (uso único).' },
  { name: 'Mirror Herb', category: 'Ofensivo', description: 'Copia os aumentos de atributos do adversário uma vez.' },
  { name: 'Punching Glove', category: 'Ofensivo', description: '+10% de dano em golpes de soco e evita efeitos de contato.' },
  { name: 'Ability Shield', category: 'Utilitário', description: 'Protege a habilidade do usuário contra supressão ou troca.' },
  { name: 'Protective Pads', category: 'Ofensivo', description: 'Evita efeitos de contato (Rocky Helmet, Rough Skin, Flame Body).' },
  { name: 'Muscle Band', category: 'Ofensivo', description: '+10% de dano em todos os golpes físicos sem travar golpes.' },
  { name: 'Wise Glasses', category: 'Ofensivo', description: '+10% de dano em todos os golpes especiais sem travar golpes.' },
  { name: 'Eject Button', category: 'Suporte', description: 'Troca imediatamente de campo após sofrer um ataque.' },
  { name: 'Eject Pack', category: 'Suporte', description: 'Troca imediatamente de campo ao ter qualquer atributo reduzido.' },
  { name: 'Red Card', category: 'Defensivo', description: 'Força o atacante inimigo a sair de campo após causar dano.' },
  { name: 'Black Sludge', category: 'Sustentação', description: 'Recupera 1/16 do HP por turno em Pokémon do tipo Poison.' },
  { name: 'Flame Orb', category: 'Utilitário', description: 'Causa queimadura ao portador após 1 turno; ativa habilidades como Guts, Flare Boost e Marvel Scale.' },
  { name: 'Toxic Orb', category: 'Utilitário', description: 'Causa envenenamento grave após 1 turno; ativa Poison Heal e outros combos de status.' },
  { name: 'Yache Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Ice super eficaz.' },
  { name: 'Shuca Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Ground super eficaz.' },
  { name: 'Occa Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Fire super eficaz.' },
  { name: 'Chople Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Fighting super eficaz.' },
  { name: 'Colbur Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Dark super eficaz.' },
  { name: 'Roseli Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Fairy super eficaz.' },
  { name: 'Wacan Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Electric super eficaz.' },
  { name: 'Rindo Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Grass super eficaz.' },
  { name: 'Passho Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Water super eficaz.' },
  { name: 'Coba Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Flying super eficaz.' },
  { name: 'Babiri Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Steel super eficaz.' },
  { name: 'Charti Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Rock super eficaz.' },
  { name: 'Haban Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Dragon super eficaz.' },
  { name: 'Kasib Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Ghost super eficaz.' },
  { name: 'Payapa Berry', category: 'Resistência', description: 'Reduz pela metade o dano de um golpe Psychic super eficaz.' },
  { name: 'Electric Seed', category: 'Terreno', description: 'Consome em Electric Terrain para conceder +1 Defesa.' },
  { name: 'Grassy Seed', category: 'Terreno', description: 'Consome em Grassy Terrain para conceder +1 Defesa.' },
  { name: 'Psychic Seed', category: 'Terreno', description: 'Consome em Psychic Terrain para conceder +1 Defesa Especial.' },
  { name: 'Misty Seed', category: 'Terreno', description: 'Consome em Misty Terrain para conceder +1 Defesa Especial.' },
  { name: 'Terrain Extender', category: 'Terreno', description: 'Estende a duração de qualquer Terreno invocado de 5 para 8 turnos.' },
  { name: 'Heat Rock', category: 'Clima', description: 'Estende a duração de Sol intenso (Sunny Day/Drought) de 5 para 8 turnos.' },
  { name: 'Damp Rock', category: 'Clima', description: 'Estende a duração de Chuva (Rain Dance/Drizzle) de 5 para 8 turnos.' },
  { name: 'Smooth Rock', category: 'Clima', description: 'Estende a duração de Sandstorm de 5 para 8 turnos.' },
  { name: 'Icy Rock', category: 'Clima', description: 'Estende a duração de Neve (Snow) de 5 para 8 turnos.' },
  { name: 'Booster Energy', category: 'Utilitário', description: 'Ativa Protosynthesis ou Quark Drive imediatamente sem depender de clima ou terreno.' },
  { name: 'Room Service', category: 'Doubles', description: 'Reduz Velocidade em 1 estágio sob Trick Room para agir antes.' },
  { name: 'Blunder Policy', category: 'Velocidade', description: 'Concede +2 Velocidade se um golpe errar por precisão (uso único).' },
  { name: 'Adrenaline Orb', category: 'Velocidade', description: 'Concede +1 Velocidade ao sofrer Intimidate (uso único).' },
  { name: 'Utility Umbrella', category: 'Defensivo', description: 'Ignora efeitos climáticos de Sol e Chuva sobre o portador.' },
  { name: 'Power Herb', category: 'Ofensivo', description: 'Executa golpes de 2 turnos (Solar Beam, Meteor Beam) instantaneamente uma vez.' },
  { name: 'Iron Ball', category: 'Utilitário', description: 'Reduz Velocidade pela metade (útil em Trick Room) e aterra o portador.' },
  { name: 'Shed Shell', category: 'Utilitário', description: 'Permite trocar de campo livremente mesmo sob efeitos de aprisionamento.' },
  { name: 'Metronome', category: 'Ofensivo', description: 'Aumenta progressivamente o dano ao repetir o mesmo golpe em turnos seguidos.' },
  { name: 'Shell Bell', category: 'Sustentação', description: 'Recupera 1/8 do dano causado ao adversário a cada ataque.' },
  { name: 'Quick Claw', category: 'Velocidade', description: '20% de chance de agir primeiro dentro da mesma faixa de prioridade.' },
  { name: 'Razor Claw', category: 'Ofensivo', description: 'Aumenta em +1 o estágio de acerto crítico dos golpes.' },
  { name: "King's Rock", category: 'Utilitário', description: 'Concede 10% de chance de causar flinch em ataques sem efeito secundário.' },
  { name: 'Zoom Lens', category: 'Precisão', description: '+20% de precisão quando o portador age depois do alvo.' },
  { name: 'Salac Berry', category: 'Velocidade', description: 'Concede +1 Velocidade ao cair para 25% ou menos de HP.' },
  { name: 'Liechi Berry', category: 'Ofensivo', description: 'Concede +1 Ataque físico ao cair para 25% ou menos de HP.' },
  { name: 'Petaya Berry', category: 'Ofensivo', description: 'Concede +1 Ataque Especial ao cair para 25% ou menos de HP.' },
  { name: 'Custap Berry', category: 'Velocidade', description: 'Permite agir primeiro na faixa de prioridade ao ficar com 25% ou menos de HP.' },
  { name: 'Kee Berry', category: 'Defensivo', description: 'Concede +1 Defesa após sofrer um ataque físico (uso único).' },
  { name: 'Maranga Berry', category: 'Defensivo', description: 'Concede +1 Defesa Especial após sofrer um ataque especial (uso único).' },
  { name: 'Figy Berry', category: 'Sustentação', description: 'Recupera 33% do HP ao ficar com 25% ou menos de vida (evite naturezas -Atk).' },
  { name: 'Wiki Berry', category: 'Sustentação', description: 'Recupera 33% do HP ao ficar com 25% ou menos de vida (evite naturezas -SpA).' },
  { name: 'Mago Berry', category: 'Sustentação', description: 'Recupera 33% do HP ao ficar com 25% ou menos de vida (evite naturezas -Spe).' },
  { name: 'Aguav Berry', category: 'Sustentação', description: 'Recupera 33% do HP ao ficar com 25% ou menos de vida (evite naturezas -SpD).' },
  { name: 'Iapapa Berry', category: 'Sustentação', description: 'Recupera 33% do HP ao ficar com 25% ou menos de vida (evite naturezas -Def).' },
  { name: 'Fairy Feather', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Fairy.' },
  { name: 'Miracle Seed', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Grass.' },
  { name: 'Charcoal', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Fire.' },
  { name: 'Mystic Water', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Water.' },
  { name: 'Magnet', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Electric.' },
  { name: 'Never-Melt Ice', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Ice.' },
  { name: 'Black Belt', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Fighting.' },
  { name: 'Poison Barb', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Poison.' },
  { name: 'Soft Sand', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Ground.' },
  { name: 'Sharp Beak', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Flying.' },
  { name: 'Twisted Spoon', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Psychic.' },
  { name: 'Silver Powder', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Bug.' },
  { name: 'Hard Stone', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Rock.' },
  { name: 'Spell Tag', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Ghost.' },
  { name: 'Dragon Fang', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Dragon.' },
  { name: 'Black Glasses', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Dark.' },
  { name: 'Metal Coat', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Steel.' },
  { name: 'Silk Scarf', category: 'Ofensivo', description: '+20% de dano em golpes do tipo Normal.' },
  { name: 'Eviolite', category: 'Evolução', description: '+50% Def e SpD para Pokémon que ainda podem evoluir.', requiresNotFullyEvolved: true },
];

export const TOWER_SHOP_STOCK_SIZE = 9;
export const TOWER_ITEM_SELL_RATE = 0.3;

export function getTowerItemSellValue(itemName) {
  if (!itemName) return 0;
  if (getTowerMegaStoneByName(itemName)) {
    return Math.round(TOWER_SHOP_COSTS.megaStone * TOWER_ITEM_SELL_RATE);
  }
  if (getTowerSignatureItemByName(itemName)) {
    return Math.round(TOWER_SHOP_COSTS.signatureItem * TOWER_ITEM_SELL_RATE);
  }
  return Math.round(TOWER_SHOP_COSTS.itemSwap * TOWER_ITEM_SELL_RATE);
}

// ======================================================
// EVENTO ESPECIAL NA LOJA DE MOEDAS: MEGA PEDRAS
// Catálogo derivado do Dex para todas as linhas da Torre
// ======================================================

function buildTowerMegaStonesCatalog() {
  const towerSpeciesSet = new Set();
  for (const line of ROGUELIKE_EVOLUTION_LINES) {
    for (const stage of line.stages || []) {
      const variants = stage?.branches ? Object.values(stage.branches) : [stage];
      for (const variant of variants) {
        if (variant?.species) towerSpeciesSet.add(variant.species);
      }
    }
  }

  const catalog = [];
  const seenNames = new Set();
  for (const item of Dex.items.all()) {
    if (!item?.exists || !item.megaStone || typeof item.megaStone !== 'object') continue;
    if (seenNames.has(item.name)) continue;
    const entries = Object.entries(item.megaStone);
    const match = entries.find(([baseSpecies]) => towerSpeciesSet.has(baseSpecies));
    if (!match) continue;
    const [baseSpecies, megaFormSpecies] = match;
    const spMega = Dex.species.get(megaFormSpecies);
    if (!spMega?.exists) continue;
    seenNames.add(item.name);
    const megaAbility = spMega.abilities?.[0] || 'Mega';
    catalog.push({
      name: item.name,
      category: 'Mega Pedra',
      isMegaStone: true,
      megaTargetSpecies: baseSpecies,
      megaFormSpecies: spMega.name,
      megaTypes: Array.isArray(spMega.types) ? spMega.types : ['Normal'],
      megaAbility,
      megaDexNum: spMega.num || 0,
      megaSpriteId:
        spMega.spriteid || spMega.name.toLowerCase().replace(/[^a-z0-9-]/g, ''),
      description: `Permite Mega Evoluir ${baseSpecies} → ${spMega.name} (${megaAbility}) em batalha.`,
    });
  }

  catalog.sort((a, b) => a.name.localeCompare(b.name));
  return catalog;
}

export const TOWER_MEGA_STONES = buildTowerMegaStonesCatalog();
const MEGA_STONE_BY_ID = new Map(TOWER_MEGA_STONES.map((st) => [Dex.toID(st.name), st]));

export function getTowerMegaStoneByName(stoneName) {
  if (!stoneName) return null;
  const cached = MEGA_STONE_BY_ID.get(Dex.toID(stoneName));
  if (cached) return cached;
  const item = Dex.items.get(stoneName);
  if (!item?.exists || !item.megaStone || typeof item.megaStone !== 'object') return null;
  const entries = Object.entries(item.megaStone);
  if (entries.length === 0) return null;
  const [baseSpecies, megaFormSpecies] = entries[0];
  const spMega = Dex.species.get(megaFormSpecies);
  if (!spMega?.exists) return null;
  return {
    name: item.name,
    category: 'Mega Pedra',
    isMegaStone: true,
    megaTargetSpecies: baseSpecies,
    megaFormSpecies: spMega.name,
    megaTypes: Array.isArray(spMega.types) ? spMega.types : ['Normal'],
    megaAbility: spMega.abilities?.[0] || 'Mega',
    megaDexNum: spMega.num || 0,
    megaSpriteId:
      spMega.spriteid || spMega.name.toLowerCase().replace(/[^a-z0-9-]/g, ''),
    description: `Permite Mega Evoluir ${baseSpecies} → ${spMega.name} (${spMega.abilities?.[0] || 'Mega'}) em batalha.`,
  };
}

export function findBossMegaStoneForSpecies(speciesName, buildHints = null) {
  if (!speciesName) return null;
  const targetId = Dex.toID(speciesName);
  const candidates = [];
  const seenStoneIds = new Set();

  for (const st of TOWER_MEGA_STONES) {
    if (Dex.toID(st.megaTargetSpecies) === targetId && !seenStoneIds.has(Dex.toID(st.name))) {
      seenStoneIds.add(Dex.toID(st.name));
      candidates.push(st);
    }
  }
  for (const item of Dex.items.all()) {
    if (!item?.exists || !item.megaStone || typeof item.megaStone !== 'object') continue;
    if (item.isNonstandard === 'CAP' || seenStoneIds.has(item.id)) continue;
    for (const [baseSp, megaFormSp] of Object.entries(item.megaStone)) {
      if (Dex.toID(baseSp) === targetId) {
        const spMega = Dex.species.get(megaFormSp);
        if (!spMega?.exists) continue;
        seenStoneIds.add(item.id);
        candidates.push({
          name: item.name,
          category: 'Mega Pedra',
          isMegaStone: true,
          megaTargetSpecies: baseSp,
          megaFormSpecies: spMega.name,
          megaTypes: Array.isArray(spMega.types) ? spMega.types : ['Normal'],
          megaAbility: spMega.abilities?.[0] || 'Mega',
          megaDexNum: spMega.num || 0,
          megaSpriteId:
            spMega.spriteid || spMega.name.toLowerCase().replace(/[^a-z0-9-]/g, ''),
          description: `Permite Mega Evoluir ${baseSp} → ${spMega.name}.`,
        });
      }
    }
  }

  if (candidates.length === 0) return null;
  if (candidates.length === 1 || !buildHints?.moves) return candidates[0];

  const bias = inferBuildAttackBias({
    moves: buildHints.moves,
    ability: buildHints.ability || '',
    nature: buildHints.nature || '',
  });
  const scored = candidates.map((stone) => {
    const megaSp = Dex.species.get(stone.megaFormSpecies);
    const atk = megaSp?.baseStats?.atk || 0;
    const spa = megaSp?.baseStats?.spa || 0;
    let fit = 0;
    if (bias === 'physical') fit = atk >= spa ? 2 : -1;
    else if (bias === 'special') fit = spa >= atk ? 2 : -1;
    return { stone, fit };
  });
  scored.sort((a, b) => b.fit - a.fit);
  return scored[0].stone;
}

export const TOWER_SIGNATURE_ITEMS = [
  {
    name: 'Light Ball',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Pikachu'],
    description: 'Item assinatura de Pikachu: dobra Ataque e Ataque Especial em batalha.',
  },
  {
    name: 'Thick Club',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Cubone', 'Marowak', 'Marowak-Alola'],
    description: 'Item assinatura da linha Cubone/Marowak: dobra o Ataque físico.',
  },
  {
    name: 'Leek',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ["Farfetch'd", "Farfetch'd-Galar", "Sirfetch'd"],
    description: "Item assinatura de Farfetch'd e Sirfetch'd: +2 estágios de acerto crítico.",
  },
  {
    name: 'Lucky Punch',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Chansey'],
    description: 'Item assinatura de Chansey: +2 estágios de acerto crítico.',
  },
  {
    name: 'Deep Sea Tooth',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Clamperl'],
    description: 'Item assinatura de Clamperl: dobra o Ataque Especial.',
  },
  {
    name: 'Deep Sea Scale',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Clamperl'],
    description: 'Item assinatura de Clamperl: dobra a Defesa Especial.',
  },
  {
    name: 'Soul Dew',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Latias', 'Latios'],
    description: 'Item assinatura de Latias e Latios: +20% de dano em golpes Psychic e Dragon.',
  },
  {
    name: 'Wellspring Mask',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Ogerpon', 'Ogerpon-Wellspring'],
    description: 'Máscara assinatura de Ogerpon (Água): +20% de dano em todos os golpes.',
  },
  {
    name: 'Hearthflame Mask',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Ogerpon', 'Ogerpon-Hearthflame'],
    description: 'Máscara assinatura de Ogerpon (Fogo): +20% de dano em todos os golpes.',
  },
  {
    name: 'Cornerstone Mask',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: true,
    targetSpecies: ['Ogerpon', 'Ogerpon-Cornerstone'],
    description: 'Máscara assinatura de Ogerpon (Pedra): +20% de dano em todos os golpes.',
  },
  {
    name: 'Booster Energy',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Flutter Mane', 'Iron Hands', 'Roaring Moon', 'Iron Valiant', 'Great Tusk', 'Raging Bolt', 'Gouging Fire', 'Iron Crown'],
    targetAbilities: ['Protosynthesis', 'Quark Drive'],
    description: 'Item assinatura de Paradoxos: ativa Protosynthesis ou Quark Drive imediatamente.',
  },
  {
    name: 'Loaded Dice',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Baxcalibur', 'Breloom', 'Cinccino', 'Cloyster', 'Heracross', 'Maushold', 'Toucannon'],
    targetAbilities: ['Skill Link'],
    targetMoveKind: 'multihit',
    description: 'Assinatura Multi-Hit: garante 4–5 acertos em golpes de múltiplos impactos.',
  },
  {
    name: 'Punching Glove',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Urshifu', 'Urshifu-Rapid-Strike', 'Hitmonchan', 'Pawmot', 'Iron Hands', 'Annihilape', 'Infernape', 'Melmetal', 'Pangoro', 'Conkeldurr'],
    targetAbilities: ['Iron Fist'],
    targetMoveKind: 'punch',
    description: 'Assinatura de Socos: +10% de dano em golpes de soco e evita efeitos de contato.',
  },
  {
    name: 'Throat Spray',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Primarina', 'Skeledirge', 'Toxtricity', 'Toxtricity-Low-Key', 'Sylveon', 'Kommo-o', 'Gardevoir', 'Noivern', 'Exploud'],
    targetAbilities: ['Punk Rock', 'Liquid Voice'],
    targetMoveKind: 'sound',
    description: 'Assinatura Sonora: concede +1 SpA ao usar um golpe sonoro.',
  },
  {
    name: "King's Rock",
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Cloyster', 'Cinccino', 'Ambipom', 'Maushold', 'Togekiss', 'Jirachi'],
    targetAbilities: ['Skill Link', 'Serene Grace'],
    targetMoveKind: 'multihit',
    description: 'Assinatura de Pressão: adiciona chance de flinch em golpes ofensivos (brilha com multi-hit).',
  },
  {
    name: 'Razor Claw',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Kingdra', 'Inteleon', 'Drapion', 'Honchkrow', 'Absol', 'Gallade', 'Kleavor', 'Samurott-Hisui'],
    targetAbilities: ['Sniper', 'Super Luck'],
    targetMoveKind: 'crit',
    description: 'Assinatura de Crítico: eleva em +1 estágio a taxa de acerto crítico.',
  },
  {
    name: 'Power Herb',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Glimmora', 'Archaludon', 'Nihilego', 'Celesteela', 'Iron Crown', 'Hawlucha'],
    targetMoveKind: 'charge',
    description: 'Assinatura de Carga: executa golpes de 2 turnos (Meteor Beam, Solar Beam etc.) sem carregar.',
  },
  {
    name: 'White Herb',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Cloyster', 'Polteageist', 'Torterra', 'Minior', 'Blastoise', 'Omastar', 'Carracosta', 'Crustle', 'Barbaracle'],
    targetMoveKind: 'selfdrop',
    description: 'Assinatura de Setup: restaura imediatamente quedas de atributos (Shell Smash, Draco Meteor etc.).',
  },
  {
    name: 'Terrain Extender',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Rillaboom', 'Indeedee', 'Indeedee-F', 'Tapu Koko', 'Tapu Lele', 'Tapu Bulu', 'Tapu Fini', 'Pincurchin'],
    targetAbilities: ['Grassy Surge', 'Electric Surge', 'Psychic Surge', 'Misty Surge'],
    description: 'Assinatura de Terreno: estende Terrenos invocados de 5 para 8 turnos.',
  },
  {
    name: 'Mirror Herb',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Hawlucha', 'Sneasler', 'Drifblim', 'Hitmonlee', 'Slurpuff', 'Grafaiai'],
    targetAbilities: ['Unburden'],
    description: 'Assinatura de Contra-Setup: copia os aumentos de atributos do adversário e ativa Unburden.',
  },
  {
    name: 'Ability Shield',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Weezing-Galar', 'Mimikyu', 'Dragonite', 'Garganacl', 'Gliscor', 'Archaludon', 'Regigigas'],
    targetAbilities: ['Neutralizing Gas', 'Disguise', 'Multiscale', 'Purifying Salt'],
    description: 'Assinatura Protetora: impede que a habilidade do usuário seja ignorada ou suprimida.',
  },
  {
    name: 'Room Service',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Ursaluna', 'Ursaluna-Bloodmoon', 'Torkoal', 'Hatterene', 'Porygon2', 'Dusclops', 'Farigiraf', 'Amoonguss', 'Kingambit'],
    targetMoveKind: 'trickroom',
    description: 'Assinatura de Trick Room: reduz a Velocidade em -1 ao ativar Trick Room para agir primeiro.',
  },
  {
    name: 'Weakness Policy',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Dragonite', 'Metagross', 'Tyranitar', 'Armarouge', 'Coalossal', 'Goodra', 'Lapras', 'Aegislash'],
    targetAbilities: ['Multiscale', 'Weak Armor', 'Steam Engine', 'Solid Rock', 'Filter'],
    description: 'Assinatura de Virada: +2 Atk e +2 SpA ao sobreviver a um golpe super efetivo.',
  },
  {
    name: 'Blunder Policy',
    category: 'Item Assinatura',
    isSignatureItem: true,
    strictSpeciesLock: false,
    targetSpecies: ['Machamp', 'Gengar', 'Darkrai', 'Chandelure', 'Milotic', 'Hypno'],
    targetMoveKind: 'lowacc',
    description: 'Assinatura de Risco: +2 Velocidade se um golpe do usuário errar por precisão.',
  },
];

const SIGNATURE_ITEM_BY_ID = new Map(TOWER_SIGNATURE_ITEMS.map((it) => [Dex.toID(it.name), it]));

export function getTowerSignatureItemByName(itemName) {
  if (!itemName) return null;
  return SIGNATURE_ITEM_BY_ID.get(Dex.toID(itemName)) || null;
}

function matchesSignatureMoveKind(kind, moves) {
  if (!kind || !Array.isArray(moves)) return false;
  const moveObjs = moves.map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  if (kind === 'multihit') return moveObjs.some((m) => Array.isArray(m.multihit));
  if (kind === 'punch') return moveObjs.some((m) => Boolean(m.flags?.punch));
  if (kind === 'sound') return moveObjs.some((m) => Boolean(m.flags?.sound));
  if (kind === 'charge') return moveObjs.some((m) => Boolean(m.flags?.charge));
  if (kind === 'crit') return moveObjs.some((m) => (m.critRatio || 1) > 1 || m.willCrit || m.id === 'focusenergy');
  if (kind === 'selfdrop') return moveObjs.some((m) => m.id === 'shellsmash' || m.id === 'dracometeor' || m.id === 'overheat' || m.id === 'leafstorm' || m.id === 'closecombat');
  if (kind === 'trickroom') return moveObjs.some((m) => m.id === 'trickroom');
  if (kind === 'lowacc') return moveObjs.some((m) => typeof m.accuracy === 'number' && m.accuracy <= 75);
  return false;
}

export function isSignatureItemCompatibleWithMember(member, itemName, format = 'singles') {
  const sig = getTowerSignatureItemByName(itemName);
  if (!sig || !member) {
    return { compatible: false, readyNow: false, signatureItem: null, matchedSpecies: null };
  }
  const { currentSpecies, possibleSpecies } = getMemberPossibleTargetSpecies(member, format);
  const targetIds = new Set((sig.targetSpecies || []).map((s) => Dex.toID(s)));
  let readyNow = Boolean(currentSpecies && targetIds.has(Dex.toID(currentSpecies)));
  let matchedSpecies = readyNow ? currentSpecies : null;
  let compatible = readyNow;
  if (!compatible) {
    for (const spName of possibleSpecies) {
      if (targetIds.has(Dex.toID(spName))) {
        compatible = true;
        matchedSpecies = spName;
        break;
      }
    }
  }
  if (!compatible && !sig.strictSpeciesLock) {
    const built = getBuildForMember(member, format);
    if (built) {
      const abMatch =
        Array.isArray(sig.targetAbilities) && sig.targetAbilities.includes(built.ability);
      const mvMatch = matchesSignatureMoveKind(sig.targetMoveKind, built.moves);
      if (abMatch || mvMatch) {
        compatible = true;
        readyNow = true;
        matchedSpecies = currentSpecies || built.stage?.species || null;
      }
    }
  }
  return {
    compatible,
    readyNow,
    signatureItem: sig,
    matchedSpecies,
    targetSpecies: sig.targetSpecies,
  };
}

function getMemberPossibleTargetSpecies(member, format = 'singles') {
  const resolved = getBuildForMember(member, format);
  if (!resolved) return { currentSpecies: null, possibleSpecies: new Set() };
  const currentSpecies = resolved.stage.species;
  const possibleSpecies = new Set([currentSpecies]);
  const line = getEvolutionLine(member.lineId);
  if (line && Array.isArray(line.stages)) {
    for (let idx = resolved.stageIdx; idx < line.stages.length; idx++) {
      const stageEntry = line.stages[idx];
      if (!stageEntry) continue;
      if (stageEntry.isBranched && stageEntry.branches) {
        if (member.branchId && stageEntry.branches[member.branchId]) {
          possibleSpecies.add(stageEntry.branches[member.branchId].species);
        } else if (idx > resolved.stageIdx) {
          for (const branchStage of Object.values(stageEntry.branches)) {
            if (branchStage?.species) possibleSpecies.add(branchStage.species);
          }
        }
      } else if (stageEntry.species) {
        possibleSpecies.add(stageEntry.species);
      }
    }
  }
  return { currentSpecies, possibleSpecies };
}

export function isMegaStoneCompatibleWithMember(member, stoneName, format = 'singles') {
  const stone = getTowerMegaStoneByName(stoneName);
  if (!stone || !member) {
    return { compatible: false, readyNow: false, stone: null };
  }
  const { currentSpecies, possibleSpecies } = getMemberPossibleTargetSpecies(member, format);
  const readyNow = currentSpecies === stone.megaTargetSpecies;
  const compatible = readyNow || possibleSpecies.has(stone.megaTargetSpecies);
  return {
    compatible,
    readyNow,
    stone,
    targetSpecies: stone.megaTargetSpecies,
    megaFormSpecies: stone.megaFormSpecies,
  };
}

export function rollTowerMegaEventForFloor({
  seedKey = '',
  floorNumber = 1,
  floorsCleared = 0,
  format = 'singles',
  party = [],
  inventoryItems = [],
  count = 3,
  forceActive = false,
} = {}) {
  const cleared = Math.max(0, Number(floorsCleared) || 0);
  const floor = Math.max(1, Number(floorNumber) || 1);

  const ownedItemIds = new Set();
  for (const m of party || []) {
    const built = getBuildForMember(m, format);
    if (built?.item && built.item !== TOWER_ITEMLESS_SENTINEL) ownedItemIds.add(Dex.toID(built.item));
    if (m?.customItem && m.customItem !== TOWER_ITEMLESS_SENTINEL) ownedItemIds.add(Dex.toID(m.customItem));
  }
  for (const invItem of inventoryItems || []) {
    if (invItem && invItem !== TOWER_ITEMLESS_SENTINEL) ownedItemIds.add(Dex.toID(invItem));
  }

  const partyMatchingSignatureItems = [];
  const otherSignatureItems = [];
  const seenSigNames = new Set();
  for (const sig of TOWER_SIGNATURE_ITEMS) {
    if (ownedItemIds.has(Dex.toID(sig.name))) continue;
    const matchMember = (party || []).find(
      (m) => isSignatureItemCompatibleWithMember(m, sig.name, format).compatible
    );
    if (matchMember && !seenSigNames.has(sig.name)) {
      seenSigNames.add(sig.name);
      const compat = isSignatureItemCompatibleWithMember(matchMember, sig.name, format);
      partyMatchingSignatureItems.push({
        ...sig,
        isMegaStone: false,
        signatureTargetSpecies: sig.targetSpecies,
        signatureMatchSpecies: compat.matchedSpecies || sig.targetSpecies[0],
      });
    } else if (!seenSigNames.has(sig.name)) {
      seenSigNames.add(sig.name);
      otherSignatureItems.push({
        ...sig,
        isMegaStone: false,
        signatureTargetSpecies: sig.targetSpecies,
        signatureMatchSpecies: sig.targetSpecies[0],
      });
    }
  }

  const isEveryThreeTurns = cleared > 0 && cleared % 3 === 0;
  const isMilestoneShop = cleared === 5 || cleared === 10;
  const active = Boolean(forceActive || isEveryThreeTurns || isMilestoneShop);

  if (!active) {
    return {
      active: false,
      title: 'Mercado Mega',
      subtitle: '',
      items: [],
    };
  }

  const partyMatchingStones = [];
  const seenPartyStoneNames = new Set();
  for (const stone of TOWER_MEGA_STONES) {
    if (ownedItemIds.has(Dex.toID(stone.name))) continue;
    const hasMatch = (party || []).some(
      (m) => isMegaStoneCompatibleWithMember(m, stone.name, format).compatible
    );
    if (hasMatch && !seenPartyStoneNames.has(stone.name)) {
      seenPartyStoneNames.add(stone.name);
      partyMatchingStones.push({ ...stone, isSignatureItem: false });
    }
  }

  const stockRng = createSeededRng(hashSeed(`mega-event-stock:${seedKey}:f${floor}:c${cleared}`));
  const shuffle = (arr) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(stockRng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const targetTotal = Math.max(3, Number(count) || 3);
  const megaQuota = Math.max(1, Math.round(targetTotal / 3));
  const sigQuota = Math.max(1, Math.round(targetTotal / 3));
  const itemQuota = Math.max(1, targetTotal - megaQuota - sigQuota);

  const pickedMegas = [];
  const pickedSigs = [];
  const pickedRegulars = [];
  const usedNames = new Set();
  const usedTargetSpecies = new Set();

  // 1. Mega Pedras (prioriza compatíveis com a equipe atual)
  for (const st of shuffle(partyMatchingStones)) {
    if (pickedMegas.length >= megaQuota) break;
    if (usedNames.has(st.name)) continue;
    pickedMegas.push(st);
    usedNames.add(st.name);
    usedTargetSpecies.add(st.megaTargetSpecies);
  }
  const remainingMegaPool = shuffle(
    TOWER_MEGA_STONES.filter((st) => !usedNames.has(st.name) && !ownedItemIds.has(Dex.toID(st.name)))
  );
  for (const st of remainingMegaPool) {
    if (pickedMegas.length >= megaQuota) break;
    if (usedTargetSpecies.has(st.megaTargetSpecies) && remainingMegaPool.length > megaQuota) continue;
    pickedMegas.push({ ...st, isSignatureItem: false });
    usedNames.add(st.name);
    usedTargetSpecies.add(st.megaTargetSpecies);
  }

  // 2. Itens Assinatura (prioriza exclusivos da espécie compatíveis com a equipe, depois sinergias e catálogo)
  const strictMatchingSigs = partyMatchingSignatureItems.filter((s) => s.strictSpeciesLock);
  const thematicMatchingSigs = partyMatchingSignatureItems.filter((s) => !s.strictSpeciesLock);
  for (const sig of [...shuffle(strictMatchingSigs), ...shuffle(thematicMatchingSigs)]) {
    if (pickedSigs.length >= sigQuota) break;
    if (usedNames.has(sig.name)) continue;
    pickedSigs.push(sig);
    usedNames.add(sig.name);
  }
  for (const sig of shuffle(otherSignatureItems)) {
    if (pickedSigs.length >= sigQuota) break;
    if (usedNames.has(sig.name)) continue;
    pickedSigs.push(sig);
    usedNames.add(sig.name);
  }

  // 3. Itens competitivos regulares (inclui Eviolite para compra em pré-evo ou na Mochila)
  let regularPool = TOWER_SHOP_ITEMS.filter((it) => !usedNames.has(it.name));
  const nonOwnedRegulars = regularPool.filter((it) => !ownedItemIds.has(Dex.toID(it.name)));
  if (nonOwnedRegulars.length >= itemQuota) {
    regularPool = nonOwnedRegulars;
  }
  for (const reg of shuffle(regularPool)) {
    if (pickedRegulars.length >= itemQuota) break;
    if (usedNames.has(reg.name)) continue;
    pickedRegulars.push({
      ...reg,
      isMegaStone: false,
      isSignatureItem: false,
      isRegularShopItem: true,
    });
    usedNames.add(reg.name);
  }

  const picked = [...pickedMegas, ...pickedSigs, ...pickedRegulars];
  for (const reg of shuffle(regularPool)) {
    if (picked.length >= targetTotal) break;
    if (usedNames.has(reg.name)) continue;
    picked.push({
      ...reg,
      isMegaStone: false,
      isSignatureItem: false,
      isRegularShopItem: true,
    });
    usedNames.add(reg.name);
  }
  for (const st of remainingMegaPool) {
    if (picked.length >= targetTotal) break;
    if (usedNames.has(st.name)) continue;
    picked.push({ ...st, isSignatureItem: false });
    usedNames.add(st.name);
  }

  return {
    active: true,
    isMilestoneSpecial: isMilestoneShop,
    isThreeTurnSpecial: isEveryThreeTurns,
    title: isMilestoneShop
      ? 'Loja Especial de Marco · Mega, Assinaturas & Itens'
      : 'Loja Especial (A cada 3 vitórias)',
    subtitle:
      'Mega Pedras, Itens Assinatura e Itens competitivos (com 20% de desconto) para equipar ou guardar na Mochila!',
    items: picked,
  };
}

export function rollTowerShopItems({
  seedKey = '',
  format = 'singles',
  party = [],
  inventoryItems = [],
  count = TOWER_SHOP_STOCK_SIZE,
} = {}) {
  const rng = createSeededRng(hashSeed(`shop-items:${seedKey}:${format}`));
  const hasPreEvo = (party || []).some((m) => {
    const line = getEvolutionLine(m.lineId);
    if (!line) return false;
    if ((Number(m.stageIndex) || 0) < line.stages.length - 1) return true;
    const stage = resolveStageFromLine(line, m.stageIndex, m.branchId);
    const sp = stage ? Dex.species.get(stage.species) : null;
    return Boolean(sp?.evos && sp.evos.length > 0);
  });

  const ownedItemIds = new Set();
  const uniquePartyBuilds = resolveUniqueTeamBuilds(party || [], format);
  for (const entry of uniquePartyBuilds) {
    const itemName = entry?.resolved?.item;
    if (itemName && itemName !== TOWER_ITEMLESS_SENTINEL) {
      ownedItemIds.add(Dex.toID(itemName));
    }
  }
  for (const m of party || []) {
    if (m?.customItem && m.customItem !== TOWER_ITEMLESS_SENTINEL) {
      ownedItemIds.add(Dex.toID(m.customItem));
    }
  }
  for (const invItem of inventoryItems || []) {
    if (invItem && invItem !== TOWER_ITEMLESS_SENTINEL) {
      ownedItemIds.add(Dex.toID(invItem));
    }
  }

  const SINGLES_ONLY_EXCLUDED_IN_DOUBLES = new Set(['heavydutyboots', 'redcard']);
  let pool = TOWER_SHOP_ITEMS.filter((it) => {
    const id = Dex.toID(it.name);
    if (format === 'singles' && it.category === 'Doubles') return false;
    if (format === 'doubles' && SINGLES_ONLY_EXCLUDED_IN_DOUBLES.has(id)) return false;
    return true;
  });
  const nonDuplicate = pool.filter((it) => !ownedItemIds.has(Dex.toID(it.name)));
  if (nonDuplicate.length > 0) {
    pool = nonDuplicate;
  }

  // Embaralha com Fisher-Yates determinístico e prioriza diversidade de categorias competitivas
  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const picked = [];
  const usedNames = new Set();
  // Prioriza diversidade entre categorias com múltiplos itens; destaca Evolução (Eviolite) quando há pré-evolução na equipe
  const desiredCategories =
    format === 'doubles'
      ? hasPreEvo
        ? ['Ofensivo', 'Doubles', 'Defensivo', 'Evolução', 'Sustentação', 'Utilitário', 'Resistência']
        : ['Ofensivo', 'Doubles', 'Defensivo', 'Sustentação', 'Utilitário', 'Resistência']
      : hasPreEvo
        ? ['Ofensivo', 'Defensivo', 'Evolução', 'Sustentação', 'Utilitário', 'Suporte', 'Resistência']
        : ['Ofensivo', 'Defensivo', 'Sustentação', 'Utilitário', 'Suporte', 'Resistência'];

  for (const cat of desiredCategories) {
    if (picked.length >= count) break;
    const match = shuffled.find((it) => it.category === cat && !usedNames.has(it.name));
    if (match) {
      picked.push(match);
      usedNames.add(match.name);
    }
  }

  for (const it of shuffled) {
    if (picked.length >= count) break;
    if (!usedNames.has(it.name)) {
      picked.push(it);
      usedNames.add(it.name);
    }
  }

  // Embaralha a vitrine final para que nenhuma categoria ou item fique preso no mesmo slot da grade
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  return picked;
}

export function getTowerCoinsRewardForFloor(floorNumber, isMilestone = false) {
  const floor = Math.max(1, Number(floorNumber) || 1);
  return 75 + floor * 15 + (isMilestone ? 60 : 0);
}

export const TOWER_ENEMY_TIERS = ['easy', 'normal', 'hard'];

export const TOWER_SHOP_DIVISIONS = ['items', 'moves', 'abilities'];

export const TOWER_ENEMY_TIER_CONFIG = {
  easy: {
    tier: 'easy',
    label: 'Fácil',
    rewardMultiplier: 0.8,
    bstWeightDelta: -0.015,
    evoOffset: -1,
    difficulty: 'tactical',
    difficultyLabel: 'Tático',
    levelDelta: -1,
    difficultyNote: 'Elenco mais brando · 0,8x moedas',
  },
  normal: {
    tier: 'normal',
    label: 'Normal',
    rewardMultiplier: 1.0,
    bstWeightDelta: 0,
    evoOffset: 0,
    difficulty: 'advanced',
    difficultyLabel: 'Avançado',
    levelDelta: 0,
    difficultyNote: 'Equilíbrio padrão da Torre · 1,0x moedas',
  },
  hard: {
    tier: 'hard',
    label: 'Difícil',
    rewardMultiplier: 1.35,
    bstWeightDelta: 0.018,
    evoOffset: 1,
    difficulty: 'master',
    difficultyLabel: 'Mestre',
    levelDelta: 1,
    difficultyNote: 'Maior poder e sinergia · 1,35x moedas',
  },
  milestone: {
    tier: 'milestone',
    label: 'Chefe de Marco',
    rewardMultiplier: 1.0,
    bstWeightDelta: 0.01,
    evoOffset: 0,
    difficulty: 'master',
    difficultyLabel: 'Marco',
    levelDelta: 0,
    difficultyNote: 'Convergência do setor · recompensa de marco',
  },
};

export const TOWER_SHOP_DIVISION_META = {
  items: { division: 'items', label: 'Loja de Itens', shortLabel: 'Itens' },
  moves: { division: 'moves', label: 'Dojo de Golpes', shortLabel: 'Golpes' },
  abilities: { division: 'abilities', label: 'Laboratório de Habilidades', shortLabel: 'Habilidades' },
};

const TOWER_IMPLICIT_TIER_PERMUTATIONS = [
  ['easy', 'normal', 'hard'],
  ['easy', 'hard', 'normal'],
  ['normal', 'easy', 'hard'],
  ['normal', 'hard', 'easy'],
  ['hard', 'easy', 'normal'],
  ['hard', 'normal', 'easy'],
];

export function getFloorShopDivisionAssignments(seedKey = '', floorNumber = 1) {
  const floor = Math.max(1, Number(floorNumber) || 1);
  const idx = hashSeed(`shop-div-perm:${seedKey}:f${floor}`) % TOWER_IMPLICIT_TIER_PERMUTATIONS.length;
  const perm = TOWER_IMPLICIT_TIER_PERMUTATIONS[idx] || TOWER_IMPLICIT_TIER_PERMUTATIONS[0];
  return TOWER_SHOP_DIVISIONS.map((division, i) => ({
    division,
    label: TOWER_SHOP_DIVISION_META[division].label,
    shortLabel: TOWER_SHOP_DIVISION_META[division].shortLabel,
    tier: perm[i] || 'normal',
  }));
}

export function getShopDivisionForTier(seedKey = '', floorNumber = 1, tier = 'normal') {
  const safeTier = TOWER_ENEMY_TIERS.includes(tier) ? tier : 'normal';
  const assignments = getFloorShopDivisionAssignments(seedKey, floorNumber);
  const match = assignments.find((a) => a.tier === safeTier);
  return match ? match.division : 'moves';
}

export function getTierForShopDivision(seedKey = '', floorNumber = 1, division = 'moves') {
  const safeDiv = TOWER_SHOP_DIVISIONS.includes(division) ? division : 'moves';
  const assignments = getFloorShopDivisionAssignments(seedKey, floorNumber);
  const match = assignments.find((a) => a.division === safeDiv);
  return match ? match.tier : 'normal';
}

export function rollBonusShopDivision(seedKey = '', excludeDivision = null, itemShopBlocked = false) {
  const allowed = TOWER_SHOP_DIVISIONS.filter(
    (div) => !(itemShopBlocked && div === 'items')
  );
  const distinct = allowed.filter((div) => div !== excludeDivision);
  const pool = distinct.length > 0 ? distinct : allowed.length > 0 ? allowed : ['moves'];
  const idx = hashSeed(`bonus-shop-div:${seedKey}`) % pool.length;
  return pool[idx] || pool[0];
}

export const TOWER_PATH_MODIFIERS = [
  {
    id: 'standard_path',
    gainLabel: '',
    limitationLabel: '',
    effects: {},
  },
];

const TOWER_ACT_WIDTH_SILHOUETTES = {
  // Início de Ato (Andares 1, 6, 11): 3 rotas abertas
  actStart: [[0, 2, 4]],
  // Expansão (Andares 2, 7, 12): 4 rotas distribuídas na grade 0..4
  expand: [
    [0, 1, 3, 4],
    [0, 1, 2, 4],
    [0, 2, 3, 4],
  ],
  // Pico do diamante (Andares 3, 8, 13): 4 a 5 rotas
  peak: [
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3, 4],
    [0, 1, 3, 4],
  ],
  // Funil pré-chefe (Andares 4, 9, 14): 3 a 4 rotas convergindo ao centro
  funnel: [
    [0, 2, 4],
    [0, 1, 3, 4],
    [1, 2, 3],
  ],
  // Chefe único de Ato (Andares 5, 10, 15): 1 único nó central
  boss: [[2]],
};

export const TOWER_SPECIAL_NODE_META = {
  workshop: {
    nodeKind: 'workshop',
    label: 'Oficina de Campo',
    shortLabel: 'Oficina',
    subtitle: 'Parada segura · Sem batalha',
    description:
      'Parada segura antes do próximo combate: receba moedas reduzidas de provisão (30%) e 1 melhoria grátis na divisão da Oficina.',
  },
  event: {
    nodeKind: 'event',
    label: 'Evento Misterioso',
    shortLabel: 'Evento',
    subtitle: 'Encontro de risco e recompensa · Sem batalha',
    description:
      'Um encontro inesperado na Torre oferece escolhas com risco e recompensa imediata antes de seguir adiante.',
  },
};

export const TOWER_EVENT_DEBUFF_TYPES = [
  'block_extra_route',
  'shop_price_markup',
  'skip_recruit',
  'no_rerolls',
  'lock_item_shop',
  'limit_shop_one',
  'coin_penalty_next',
];

export const TOWER_EVENT_CATALOG = [
  {
    id: 'black_market_crate',
    title: 'Caixa do Mercado Sombrio',
    subtitle: 'Um contrabandista oferece uma maleta selada da Liga. Toda vantagem exige uma concessão fora de batalha.',
    options: [
      {
        id: 'gamble_item',
        label: 'Abrir Maleta Rara',
        detail: 'Receba 2 itens competitivos aleatórios direto na Mochila, mas 1 rota extra ficará bloqueada no próximo andar.',
        buffLabel: '+2 itens competitivos aleatórios na Mochila',
        debuffLabel: 'Bloqueia 1 rota extra no próximo andar',
        debuffType: 'block_extra_route',
        coinCost: 0,
        coinReward: 0,
        grantRandomItems: 2,
        grantShopRerolls: 0,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: null,
        riskTag: 'Bônus · Rota Restrita',
      },
      {
        id: 'safe_coins',
        label: 'Vender Coordenadas',
        detail: 'Receba +150 moedas e +2 rolls grátis de loja, mas os preços das lojas sobem +35% nesta parada.',
        buffLabel: '+150 moedas imediatas • +2 rolls grátis de loja',
        debuffLabel: '+35% nos preços das lojas nesta parada',
        debuffType: 'shop_price_markup',
        coinCost: 0,
        coinReward: 150,
        grantRandomItems: 0,
        grantShopRerolls: 2,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: null,
        riskTag: 'Moedas · Rolls',
      },
      {
        id: 'free_dojo',
        label: 'Estudar Manuais Táticos',
        detail: 'Receba +70 moedas, 1 golpe grátis no Dojo e +1 troca grátis de EVs e Natureza, mas sem recrutamento nesta parada.',
        buffLabel: '+70 moedas • 1 golpe grátis • +1 troca grátis de EVs e Natureza',
        debuffLabel: 'Sem recrutamento de Pokémon nesta parada',
        debuffType: 'skip_recruit',
        coinCost: 0,
        coinReward: 70,
        grantRandomItems: 0,
        grantShopRerolls: 0,
        grantFreeEvSwaps: 1,
        grantFreeNatureSwaps: 1,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: 'moves',
        riskTag: 'Dojo · EVs/Nat',
      },
    ],
  },
  {
    id: 'ancient_shrine',
    title: 'Santuário do Treinador',
    subtitle: 'Relíquias antigas oferecem atalhos de progressão em troca de restrições no planejamento.',
    options: [
      {
        id: 'mega_cache',
        label: 'Ativar Relíquia Especial',
        detail: 'Abre a Loja Especial/Mega + 1 item competitivo na Mochila + 2 rolls grátis de loja, mas bloqueia 1 rota extra no próximo andar.',
        buffLabel: 'Loja Especial/Mega aberta • +1 item raro • +2 rolls grátis de loja',
        debuffLabel: 'Bloqueia 1 rota extra no próximo andar',
        debuffType: 'block_extra_route',
        coinCost: 0,
        coinReward: 0,
        grantRandomItems: 1,
        grantShopRerolls: 2,
        openMegaEvent: true,
        evoTrainingDelta: 0,
        rewardDivision: 'items',
        riskTag: 'Especial · Rolls',
      },
      {
        id: 'training_camp',
        label: 'Treino Intensivo da Equipe',
        detail: 'Evolução +1 para o time, +50 moedas e +2 trocas grátis de EVs e Natureza, mas fecha a Loja de Itens nesta parada.',
        buffLabel: 'Evolução +1 • +50 moedas • +2 trocas grátis de EVs e Natureza',
        debuffLabel: 'Loja de Itens bloqueada nesta parada',
        debuffType: 'lock_item_shop',
        coinCost: 0,
        coinReward: 50,
        grantRandomItems: 0,
        grantShopRerolls: 0,
        grantFreeEvSwaps: 2,
        grantFreeNatureSwaps: 2,
        openMegaEvent: false,
        evoTrainingDelta: 1,
        rewardDivision: 'moves',
        riskTag: 'Evolução · Treino',
      },
      {
        id: 'loot_coins',
        label: 'Coletar Oferendas',
        detail: 'Receba +160 moedas imediatas, mas sem reroll de loja ou recrutamento nesta parada.',
        buffLabel: '+160 moedas imediatas',
        debuffLabel: 'Sem reroll de loja ou recrutamento nesta parada',
        debuffType: 'no_rerolls',
        coinCost: 0,
        coinReward: 160,
        grantRandomItems: 0,
        grantShopRerolls: 0,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: null,
        riskTag: 'Moedas · Sem Reroll',
      },
    ],
  },
  {
    id: 'wandering_merchant',
    title: 'Mercador Errante',
    subtitle: 'Um colecionador itinerante propõe acordos de logística com vantagens e limitações fora da arena.',
    options: [
      {
        id: 'mystery_bundle',
        label: 'Pacote do Colecionador',
        detail: 'Receba 2 itens competitivos aleatórios na Mochila, mas ganhe -35% de moedas na próxima batalha.',
        buffLabel: '+2 itens competitivos aleatórios na Mochila',
        debuffLabel: '-35% nas moedas ganhas na próxima batalha',
        debuffType: 'coin_penalty_next',
        coinCost: 0,
        coinReward: 0,
        grantRandomItems: 2,
        grantShopRerolls: 0,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: null,
        riskTag: '2 Itens · Imposto',
      },
      {
        id: 'ability_study',
        label: 'Trocar Notas de Pesquisa',
        detail: 'Receba +75 moedas, 1 troca grátis de Habilidade, +1 roll grátis e +1 troca grátis de EVs e Natureza, mas limite de 1 compra por divisão.',
        buffLabel: '+75 moedas • 1 Habil. grátis • +1 roll • +1 troca grátis de EVs e Natureza',
        debuffLabel: 'Máximo de 1 compra por divisão nesta loja',
        debuffType: 'limit_shop_one',
        coinCost: 0,
        coinReward: 75,
        grantRandomItems: 0,
        grantShopRerolls: 1,
        grantFreeEvSwaps: 1,
        grantFreeNatureSwaps: 1,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: 'abilities',
        riskTag: 'Habil. · EVs/Nat',
      },
      {
        id: 'sell_intel',
        label: 'Vender Mapa da Rota',
        detail: 'Receba +145 moedas imediatas e +2 rolls grátis de loja, mas bloqueia 1 rota extra no próximo andar.',
        buffLabel: '+145 moedas imediatas • +2 rolls grátis de loja',
        debuffLabel: 'Bloqueia 1 rota extra no próximo andar',
        debuffType: 'block_extra_route',
        coinCost: 0,
        coinReward: 145,
        grantRandomItems: 0,
        grantShopRerolls: 2,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: null,
        riskTag: 'Moedas · Rolls',
      },
    ],
  },
  {
    id: 'tactical_academy',
    title: 'Academia Tática da Torre',
    subtitle: 'Escolha um treino acelerado para a equipe — cada opção cobra uma contrapartida.',
    options: [
      {
        id: 'evo_bootcamp',
        label: 'Campo de Evolução',
        detail: 'Toda a equipe ganha +1 vitória de evolução, 1 golpe grátis e +2 trocas grátis de EVs e Natureza, sem recrutamento nesta parada.',
        buffLabel: 'Evolução +1 • 1 golpe grátis • +2 trocas grátis de EVs e Natureza',
        debuffLabel: 'Sem recrutamento de Pokémon nesta parada',
        debuffType: 'skip_recruit',
        coinCost: 0,
        coinReward: 0,
        grantRandomItems: 0,
        grantShopRerolls: 0,
        grantFreeEvSwaps: 2,
        grantFreeNatureSwaps: 2,
        openMegaEvent: false,
        evoTrainingDelta: 1,
        rewardDivision: 'moves',
        riskTag: 'Evolução · Treino',
      },
      {
        id: 'free_supply',
        label: 'Kit de Suprimentos',
        detail: 'Receba 1 item competitivo na Mochila, +60 moedas e +2 rolls grátis de loja, mas preços das lojas +35% nesta parada.',
        buffLabel: '+1 item competitivo na Mochila • +60 moedas • +2 rolls grátis de loja',
        debuffLabel: '+35% nos preços das lojas nesta parada',
        debuffType: 'shop_price_markup',
        coinCost: 0,
        coinReward: 60,
        grantRandomItems: 1,
        grantShopRerolls: 2,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: 'items',
        riskTag: 'Item · Rolls',
      },
      {
        id: 'bounty_coins',
        label: 'Bolsa de Pesquisa',
        detail: 'Receba +140 moedas, 1 troca grátis de Habilidade e +1 troca grátis de Natureza, mas ganhe -35% de moedas na próxima batalha.',
        buffLabel: '+140 moedas • 1 Habil. grátis • +1 troca grátis de Natureza',
        debuffLabel: '-35% nas moedas ganhas na próxima batalha',
        debuffType: 'coin_penalty_next',
        coinCost: 0,
        coinReward: 140,
        grantRandomItems: 0,
        grantShopRerolls: 0,
        grantFreeNatureSwaps: 1,
        openMegaEvent: false,
        evoTrainingDelta: 0,
        rewardDivision: 'abilities',
        riskTag: 'Moedas · Nat',
      },
    ],
  },
];

export function getTowerEventForNode(seedKey = '', floorNumber = 1, laneIndex = 0) {
  const idx =
    hashSeed(`tower-event:${seedKey}:f${floorNumber}:l${laneIndex}`) % TOWER_EVENT_CATALOG.length;
  const tpl = TOWER_EVENT_CATALOG[idx] || TOWER_EVENT_CATALOG[0];
  return {
    ...tpl,
    hidden: false,
    options: tpl.options.map((opt) => ({ ...opt })),
  };
}

export function getMysteryEventPreview() {
  return {
    id: 'mystery_event',
    title: 'Evento Misterioso',
    subtitle:
      'As 3 cartas só são reveladas após entrar no evento. Cada carta combina 1 bônus e 1 penalidade fora de batalha.',
    hidden: true,
    options: [],
  };
}

export function getTowerWorkshopRewardPreview(floorNumber = 1, division = 'items') {
  const safeDiv = TOWER_SHOP_DIVISIONS.includes(division) ? division : 'items';
  const divLabel = TOWER_SHOP_DIVISION_META[safeDiv]?.label || 'Loja de Itens';
  const bonusCoins = Math.max(20, Math.round(getTowerCoinsRewardForFloor(floorNumber, false) * 0.3));
  const bonusShopRerolls = 1;
  const bonusFreeEvSwaps = 1;
  const bonusFreeNatureSwaps = 1;
  return {
    title: 'Oficina de Campo',
    subtitle: 'Parada segura · Sem batalha',
    bonusCoins,
    bonusShopRerolls,
    bonusFreeEvSwaps,
    bonusFreeNatureSwaps,
    freeDivision: safeDiv,
    freeDivisionLabel: divLabel,
    opensSpecialShop: false,
    perks: [
      `+${bonusCoins} moedas de provisão (30%)`,
      `1 melhoria grátis em ${divLabel}`,
      `+${bonusShopRerolls} roll grátis para Loja de Itens ou Especial`,
      `+1 troca grátis de EVs e +1 de Natureza`,
    ],
  };
}

/**
 * Generates strictly planar (zero crossing) edges between lowerSlots (length L)
 * and upperSlots (length U), both sorted left-to-right by xSlot.
 * Guarantees:
 *  - Every lower node has >= 1 outgoing edge (1–2 on forks, all -> 0 into Boss, 0 -> all out of Boss)
 *  - Every upper node has >= 1 incoming edge (zero orphans)
 *  - For all i < j: max(edges[i]) <= min(edges[j]) (mathematically zero crossing edges)
 */
function buildPlanarEdges(lowerSlots, upperSlots, rng) {
  const L = lowerSlots.length;
  const U = upperSlots.length;
  if (L === 0 || U === 0) return Array.from({ length: L }, () => []);

  // Convergência total para Chefe único
  if (U === 1) {
    return Array.from({ length: L }, () => [0]);
  }
  // Abertura total saindo de Chefe único para início de Ato
  if (L === 1) {
    return [Array.from({ length: U }, (_, u) => u)];
  }

  // Passo 1: atribui a cada nó inferior i um intervalo contíguo [lo[i], hi[i]] cobrindo 0..U-1 sem lacunas nem cruzamentos
  const lo = new Array(L).fill(0);
  const hi = new Array(L).fill(0);

  if (U >= L) {
    // Mapeia cada nó inferior a um âncora crescente em 0..U-1
    const anchors = new Array(L).fill(0);
    for (let i = 0; i < L; i++) {
      anchors[i] = Math.round((i * (U - 1)) / (L - 1));
    }
    for (let i = 1; i < L; i++) {
      if (anchors[i] <= anchors[i - 1]) {
        anchors[i] = Math.min(U - 1, anchors[i - 1] + 1);
      }
    }
    for (let i = L - 2; i >= 0; i--) {
      if (anchors[i] >= anchors[i + 1]) {
        anchors[i] = Math.max(0, anchors[i + 1] - 1);
      }
    }
    for (let i = 0; i < L; i++) {
      lo[i] = anchors[i];
      hi[i] = anchors[i];
    }
    // Absorve quaisquer nós superiores extras entre anchors[i] e anchors[i+1] pelo dono mais próximo
    for (let i = 0; i < L - 1; i++) {
      for (let u = hi[i] + 1; u < lo[i + 1]; u++) {
        const distLeft = Math.abs(upperSlots[u] - lowerSlots[i]);
        const distRight = Math.abs(upperSlots[u] - lowerSlots[i + 1]);
        if (distLeft <= distRight) {
          hi[i] = u;
        } else {
          lo[i + 1] = Math.min(lo[i + 1], u);
        }
      }
    }
    lo[0] = 0;
    hi[L - 1] = U - 1;
  } else {
    // Funil (L > U): mapeamento monotônico de cada i para seu nó superior mais próximo
    for (let i = 0; i < L; i++) {
      const target = Math.round((i * (U - 1)) / (L - 1));
      lo[i] = target;
      hi[i] = target;
    }
    lo[0] = 0;
    hi[0] = 0;
    lo[L - 1] = U - 1;
    hi[L - 1] = U - 1;
  }

  // Passo 2: adiciona ramificações (até grau 2) preservando estritamente hi[i] <= lo[i+1] (zero cruzamentos)
  const order = Array.from({ length: L }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  for (const i of order) {
    const currentCount = hi[i] - lo[i] + 1;
    if (currentCount >= 2) continue;

    const canRight =
      hi[i] + 1 < U &&
      (i === L - 1 || hi[i] + 1 <= lo[i + 1]) &&
      Math.abs(upperSlots[hi[i] + 1] - lowerSlots[i]) <= 2;

    const canLeft =
      lo[i] - 1 >= 0 &&
      (i === 0 || lo[i] - 1 >= hi[i - 1]) &&
      Math.abs(upperSlots[lo[i] - 1] - lowerSlots[i]) <= 2;

    // No funil (U < L), permite bifurcar nós internos mas mantém as bordas com ~60% de chance de funil direto para sensação de compromisso
    const isEdgeFunnel = U < L && (i === 0 || i === L - 1);
    if (isEdgeFunnel && rng() < 0.55) continue;

    if (canRight && canLeft) {
      if (rng() < 0.5) {
        hi[i] += 1;
      } else {
        lo[i] -= 1;
      }
    } else if (canRight) {
      hi[i] += 1;
    } else if (canLeft) {
      lo[i] -= 1;
    }
  }

  return Array.from({ length: L }, (_, i) => {
    const list = [];
    for (let u = lo[i]; u <= hi[i]; u++) {
      list.push(u);
    }
    return list;
  });
}

export function buildTowerRouteGraph({ seedKey = '', totalFloors = 15 } = {}) {
  const floors = Math.max(1, Number(totalFloors) || 15);
  const slotsByFloor = new Map();
  const lanesMetaByFloor = new Map();

  // Define afinidades de ramo por Ato para permitir especialização livre (esquerda vs direita)
  const actBranchThemes = [0, 1, 2].map((actIdx) => {
    const rng = createSeededRng(hashSeed(`act-theme:${seedKey}:a${actIdx}`));
    const divs = [...TOWER_SHOP_DIVISIONS];
    for (let i = divs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [divs[i], divs[j]] = [divs[j], divs[i]];
    }
    return { leftDiv: divs[0], centerDiv: divs[1], rightDiv: divs[2] };
  });

  // 1) Define silhueta (2..5 nós em andares normais, 1 Chefe único nos marcos 5/10/15) e tipos de nó
  let lastSpecialSide = 0; // -1 esquerda, +1 direita (alterna para espalhar Oficina/Evento)

  for (let f = 1; f <= floors; f++) {
    const isMilestoneFloor = f % 5 === 0 || f === floors;
    const actIndex = Math.min(2, Math.floor((f - 1) / 5));
    const actOffset = (f - 1) % 5; // 0=start, 1=expand, 2=peak, 3=funnel, 4=boss
    const rng = createSeededRng(hashSeed(`route-floor-v2:${seedKey}:f${f}`));
    const theme = actBranchThemes[actIndex] || actBranchThemes[0];

    let floorSlots;
    if (isMilestoneFloor) {
      floorSlots = TOWER_ACT_WIDTH_SILHOUETTES.boss[0];
    } else if (actOffset === 0) {
      floorSlots = TOWER_ACT_WIDTH_SILHOUETTES.actStart[0];
    } else if (actOffset === 1) {
      const pool = TOWER_ACT_WIDTH_SILHOUETTES.expand;
      floorSlots = pool[Math.floor(rng() * pool.length)] || pool[0];
    } else if (actOffset === 2) {
      const pool = TOWER_ACT_WIDTH_SILHOUETTES.peak;
      floorSlots = pool[Math.floor(rng() * pool.length)] || pool[0];
    } else {
      const pool = TOWER_ACT_WIDTH_SILHOUETTES.funnel;
      floorSlots = pool[Math.floor(rng() * pool.length)] || pool[0];
    }

    slotsByFloor.set(f, floorSlots);
    const count = floorSlots.length;

    // Chefe único de Ato (Andares 5, 10, 15)
    if (isMilestoneFloor) {
      const bossDiv = TOWER_SHOP_DIVISIONS[Math.floor(rng() * TOWER_SHOP_DIVISIONS.length)] || 'items';
      lanesMetaByFloor.set(f, [
        {
          laneIndex: 0,
          visualOrder: 0,
          xSlot: 2,
          xJitter: 0,
          nodeKind: 'milestone',
          division: bossDiv,
          label: f >= floors ? 'Campeão da Torre' : 'Chefe do Ato',
          shortLabel: f >= floors ? 'Final' : 'Chefe',
          tier: 'milestone',
        },
      ]);
      continue;
    }

    // Início de Ato (Andares 1, 6, 11): 3 batalhas com divisões distintas (Andar 1 abre com easy/normal/hard)
    if (actOffset === 0) {
      const shuffledDivs = [...TOWER_SHOP_DIVISIONS];
      for (let i = shuffledDivs.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [shuffledDivs[i], shuffledDivs[j]] = [shuffledDivs[j], shuffledDivs[i]];
      }
      const startTiers = ['easy', 'normal', 'hard'];
      for (let i = startTiers.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [startTiers[i], startTiers[j]] = [startTiers[j], startTiers[i]];
      }

      lanesMetaByFloor.set(
        f,
        floorSlots.map((xSlot, idx) => {
          const div = shuffledDivs[idx] || 'moves';
          const tier = startTiers[idx] || 'normal';
          const xJitter = (hashSeed(`route-jitter:${seedKey}:f${f}:l${idx}`) % 7) - 3;
          return {
            laneIndex: idx,
            visualOrder: idx,
            xSlot,
            xJitter,
            nodeKind: tier === 'hard' ? 'elite' : 'standard',
            division: div,
            label: TOWER_SHOP_DIVISION_META[div].label,
            shortLabel: TOWER_SHOP_DIVISION_META[div].shortLabel,
            tier,
          };
        })
      );
      continue;
    }

    // Andares intermediários do Ato (actOffset 1, 2, 3): especialização livre + 1 nó especial (Evento ou Oficina) + 1–2 Elites
    const nodeKinds = new Array(count).fill('standard');

    // Escolhe 1 nó especial (actOffset 1 -> Evento, actOffset 2 -> Oficina, actOffset 3 -> alterna Evento/Oficina)
    const specialKind =
      actOffset === 1
        ? 'event'
        : actOffset === 2
          ? 'workshop'
          : actIndex % 2 === 0
            ? 'event'
            : 'workshop';

    // Coloca o nó especial alternando lado esquerdo/direito para nunca empilhar dois nós não-combate em sequência
    const candidateSpecialIndices =
      lastSpecialSide >= 0
        ? Array.from({ length: count }, (_, i) => i).filter((i) => i < Math.ceil(count / 2))
        : Array.from({ length: count }, (_, i) => i).filter((i) => i >= Math.floor(count / 2));
    const specialIdx =
      candidateSpecialIndices[Math.floor(rng() * candidateSpecialIndices.length)] ??
      Math.floor(count / 2);
    nodeKinds[specialIdx] = specialKind;
    lastSpecialSide = specialIdx < count / 2 ? -1 : 1;

    // Coloca 1 Elite (ou 2 Elites no pico de 5 nós) em posições diferentes do nó especial
    const battleIndices = Array.from({ length: count }, (_, i) => i).filter(
      (i) => nodeKinds[i] === 'standard'
    );
    const desiredElites = count >= 5 ? 2 : 1;
    for (let e = 0; e < desiredElites && battleIndices.length > 0; e++) {
      const pickPos = Math.floor(rng() * battleIndices.length);
      const eliteIdx = battleIndices.splice(pickPos, 1)[0];
      nodeKinds[eliteIdx] = 'elite';
    }

    // Atribui divisões de recompensa com afinidade de ramo (permite especialização livre sem forçar 1+1+1)
    const pickBranchDivision = (xSlot, isSpecial) => {
      if (isSpecial) {
        return TOWER_SHOP_DIVISIONS[Math.floor(rng() * TOWER_SHOP_DIVISIONS.length)] || 'items';
      }
      const roll = rng();
      if (xSlot <= 1) {
        return roll < 0.62 ? theme.leftDiv : roll < 0.85 ? theme.centerDiv : theme.rightDiv;
      }
      if (xSlot >= 3) {
        return roll < 0.62 ? theme.rightDiv : roll < 0.85 ? theme.centerDiv : theme.leftDiv;
      }
      return roll < 0.5 ? theme.centerDiv : roll < 0.75 ? theme.leftDiv : theme.rightDiv;
    };

    lanesMetaByFloor.set(
      f,
      floorSlots.map((xSlot, idx) => {
        const kind = nodeKinds[idx];
        const div = pickBranchDivision(xSlot, kind === 'workshop' || kind === 'event');
        const tier =
          kind === 'elite'
            ? 'hard'
            : kind === 'workshop' || kind === 'event'
              ? 'normal'
              : rng() < 0.42
                ? 'easy'
                : 'normal';
        const xJitter =
          count >= 5
            ? 0
            : (hashSeed(`route-jitter:${seedKey}:f${f}:l${idx}`) % 7) - 3;
        const label =
          kind === 'workshop'
            ? TOWER_SPECIAL_NODE_META.workshop.label
            : kind === 'event'
              ? TOWER_SPECIAL_NODE_META.event.label
              : TOWER_SHOP_DIVISION_META[div].label;
        const shortLabel =
          kind === 'workshop'
            ? TOWER_SPECIAL_NODE_META.workshop.shortLabel
            : kind === 'event'
              ? TOWER_SPECIAL_NODE_META.event.shortLabel
              : TOWER_SHOP_DIVISION_META[div].shortLabel;

        return {
          laneIndex: idx,
          visualOrder: idx,
          xSlot,
          xJitter,
          nodeKind: kind,
          division: div,
          label,
          shortLabel,
          tier,
        };
      })
    );
  }

  // 2) Constrói arestas estritamente planares entre andar f e andar f+1
  const graph = [];
  for (let f = 1; f <= floors; f++) {
    const floorLanes = lanesMetaByFloor.get(f) || [];
    const upperLanes = f < floors ? lanesMetaByFloor.get(f + 1) || [] : [];
    const lowerSlots = slotsByFloor.get(f) || [];
    const upperSlots = f < floors ? slotsByFloor.get(f + 1) || [] : [];
    const edgeRng = createSeededRng(hashSeed(`route-edges-v2:${seedKey}:f${f}`));
    const edgesByLane = f < floors ? buildPlanarEdges(lowerSlots, upperSlots, edgeRng) : [];

    const laneNodes = floorLanes.map((meta, laneIdx) => {
      const nextLanes =
        f < floors && Array.isArray(edgesByLane[laneIdx]) ? [...edgesByLane[laneIdx]] : [];
      const nextDivisions = nextLanes
        .map((nIdx) => upperLanes[nIdx]?.division)
        .filter(Boolean);

      return {
        floor: f,
        laneIndex: laneIdx,
        visualOrder: meta.visualOrder,
        xSlot: meta.xSlot,
        xJitter: meta.xJitter,
        nodeKind: meta.nodeKind,
        division: meta.division,
        label: meta.label,
        shortLabel: meta.shortLabel,
        tier: meta.tier,
        modifierId: 'standard_path',
        gainLabel: '',
        limitationLabel: '',
        modifiers: {},
        nextLanes,
        nextDivisions,
      };
    });

    graph.push({
      floor: f,
      lanes: laneNodes,
    });
  }

  return graph;
}

export function getRouteNodeForFloor(routeGraph = [], floorNumber = 1, divisionOrTier = {}) {
  const floorRow = (routeGraph || []).find((row) => Number(row.floor) === Number(floorNumber));
  if (!floorRow || !Array.isArray(floorRow.lanes)) return null;
  if (typeof divisionOrTier?.laneIndex === 'number') {
    const byLane = floorRow.lanes[divisionOrTier.laneIndex];
    if (byLane) return byLane;
  }
  if (divisionOrTier?.division) {
    const byDiv = floorRow.lanes.find((l) => l.division === divisionOrTier.division);
    if (byDiv) return byDiv;
  }
  if (divisionOrTier?.tier) {
    const byTier = floorRow.lanes.find((l) => l.tier === divisionOrTier.tier);
    if (byTier) return byTier;
  }
  return floorRow.lanes[0] || null;
}

export function getTowerCoinsRewardForTier(floorNumber, isMilestone = false, tier = 'normal') {
  const base = Math.round(getTowerCoinsRewardForFloor(floorNumber, isMilestone) * 1.1);
  const safeTier =
    tier === 'milestone' ? 'milestone' : TOWER_ENEMY_TIERS.includes(tier) ? tier : 'normal';
  const cfg = TOWER_ENEMY_TIER_CONFIG[safeTier] || TOWER_ENEMY_TIER_CONFIG.normal;
  return Math.max(20, Math.round(base * cfg.rewardMultiplier));
}

const TOWER_TYPE_LABELS_PT = {
  Normal: 'Normal',
  Fire: 'Fogo',
  Water: 'Água',
  Electric: 'Elétrico',
  Grass: 'Grama',
  Ice: 'Gelo',
  Fighting: 'Lutador',
  Poison: 'Venenoso',
  Ground: 'Terra',
  Flying: 'Voador',
  Psychic: 'Psíquico',
  Bug: 'Inseto',
  Rock: 'Pedra',
  Ghost: 'Fantasma',
  Dragon: 'Dragão',
  Dark: 'Sombrio',
  Steel: 'Aço',
  Fairy: 'Fada',
};

const TOWER_TIER_TRAINER_POOLS = {
  easy: [
    { name: 'Novato Caio', title: 'Estudante da Torre' },
    { name: 'Escoteira Livia', title: 'Viajante Regional' },
    { name: 'Aprendiz Tomás', title: 'Desafiante em Treino' },
    { name: 'Técnica Bia', title: 'Pesquisadora Júnior' },
    { name: 'Corredor Igor', title: 'Velocista Amador' },
    { name: 'Guardiã Nina', title: 'Observadora do Setor' },
  ],
  normal: [
    { name: 'Estrategista Mateus', title: 'Competidor da Torre' },
    { name: 'Duelista Sofia', title: 'Especialista Tática' },
    { name: 'Capitão Diego', title: 'Veterano Regional' },
    { name: 'Analista Clara', title: 'Tática do Circuito' },
    { name: 'Mestre Rafael', title: 'Desafiante Avançado' },
    { name: 'Tática Camila', title: 'Comandante de Campo' },
  ],
  hard: [
    { name: 'Executor Viktor', title: 'Elite da Torre' },
    { name: 'Soberana Helena', title: 'Carrasco do Setor' },
    { name: 'Comandante Nereo', title: 'Estrategista Implacável' },
    { name: 'Oráculo Mirella', title: 'Mestra das Leituras' },
    { name: 'Inquisidor Solano', title: 'Vanguarda de Elite' },
    { name: 'General Íris', title: 'Líder de Alto Risco' },
  ],
};

export function getTowerTrainerForTier({
  floorNumber = 1,
  tier = 'normal',
  seedKey = '',
  laneIndex = null,
  usedNames = null,
  baseBossName = 'Desafiante',
  baseBossTitle = 'Treinador da Torre',
}) {
  if (tier === 'milestone') {
    return { name: baseBossName, title: baseBossTitle };
  }
  const safeTier = TOWER_ENEMY_TIERS.includes(tier) ? tier : 'normal';
  const usedSet = usedNames instanceof Set ? usedNames : null;
  if (
    safeTier === 'normal' &&
    baseBossName &&
    (!usedSet || !usedSet.has(baseBossName)) &&
    (laneIndex === null || laneIndex === 0)
  ) {
    return { name: baseBossName, title: baseBossTitle };
  }
  const pool = TOWER_TIER_TRAINER_POOLS[safeTier] || TOWER_TIER_TRAINER_POOLS.normal;
  const available = usedSet ? pool.filter((p) => !usedSet.has(p.name)) : pool;
  const finalPool = available.length > 0 ? available : pool;
  const laneSalt = typeof laneIndex === 'number' ? `:l${laneIndex}` : '';
  const rng = createSeededRng(hashSeed(`trainer:${seedKey}:f${floorNumber}:${safeTier}${laneSalt}`));
  const picked = finalPool[Math.floor(rng() * finalPool.length)];
  return picked || { name: baseBossName, title: baseBossTitle };
}

export function computeEnemyTeamSummary(members = [], format = 'singles', maxKeySprites = 6) {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const typeCounts = new Map();
  const roleCounts = { physical: 0, special: 0, bulky: 0, support: 0 };
  const keySprites = [];

  for (const member of members) {
    const line = getEvolutionLine(member.lineId);
    const resolved = getBuildForMember(member, normalizedFormat);
    if (!resolved) continue;
    const sp = Dex.species.get(resolved.stage.species);
    if (sp?.exists && Array.isArray(sp.types)) {
      sp.types.forEach((t, idx) => {
        const weight = idx === 0 ? 1.2 : 1;
        typeCounts.set(t, (typeCounts.get(t) || 0) + weight);
      });
    }
    if (line?.role && Object.prototype.hasOwnProperty.call(roleCounts, line.role)) {
      roleCounts[line.role] += 1;
    }
    if (keySprites.length < maxKeySprites) {
      keySprites.push({
        species: resolved.stage.species,
        spriteId: sp?.exists && sp.spriteid ? sp.spriteid : resolved.stage.species.toLowerCase(),
        dexNum: sp?.exists ? sp.num : 0,
      });
    }
  }

  let dominantType = 'Normal';
  let bestTypeScore = -1;
  for (const [typeName, score] of typeCounts.entries()) {
    if (score > bestTypeScore) {
      bestTypeScore = score;
      dominantType = typeName;
    }
  }

  const sortedRoles = Object.entries(roleCounts).sort((a, b) => b[1] - a[1]);
  const [topRole, topCount] = sortedRoles[0] || ['physical', 0];
  const [, secondCount] = sortedRoles[1] || ['special', 0];
  let specialty = 'Equilibrado';
  if (topCount >= secondCount + 1 && topCount >= 2) {
    if (topRole === 'physical') specialty = 'Ofensiva Física';
    else if (topRole === 'special') specialty = 'Pressão Especial';
    else if (topRole === 'bulky') specialty = 'Defensivo';
    else if (topRole === 'support') specialty = 'Controle & Suporte';
  }

  return {
    dominantType,
    dominantTypeLabel: TOWER_TYPE_LABELS_PT[dominantType] || dominantType,
    specialty,
    keySprites,
  };
}

export function getEvolutionLine(lineId) {
  return LINE_BY_ID.get(lineId) || null;
}

export function getStageBranches(line, stageIndex) {
  if (!line) return [];
  const clamped = Math.max(0, Math.min(line.stages.length - 1, Number(stageIndex) || 0));
  const entry = line.stages[clamped];
  if (!entry || !entry.isBranched || !entry.branches) return [];
  return Object.entries(entry.branches).map(([branchId, stage]) => ({ branchId, stage }));
}

export function resolveStageFromLine(line, stageIndex, branchId = null) {
  if (!line) return null;
  const clamped = Math.max(0, Math.min(line.stages.length - 1, Number(stageIndex) || 0));
  const entry = line.stages[clamped];
  if (!entry) return null;
  if (entry.isBranched && entry.branches) {
    if (branchId && entry.branches[branchId]) {
      return entry.branches[branchId];
    }
    return entry.branches[entry.defaultBranchId] || Object.values(entry.branches)[0] || null;
  }
  return entry;
}

export function getStageForMember(lineId, stageIndex, branchId = null) {
  const line = getEvolutionLine(lineId);
  if (!line) return null;
  return resolveStageFromLine(line, stageIndex, branchId);
}

export const TOWER_MAX_SINGLE_SP = 32;
export const TOWER_MAX_TOTAL_SP = 66;

export const TOWER_EV_KITS = {
  physical_fast: {
    id: 'physical_fast',
    label: 'Atacante Físico',
    shortDesc: 'Atk + Spe',
    evs: '2 HP / 32 Atk / 32 Spe',
    roleCategory: 'physical',
  },
  physical_bulky: {
    id: 'physical_bulky',
    label: 'Atk HP',
    shortDesc: 'HP + Atk',
    evs: '32 HP / 32 Atk / 2 SpD',
    roleCategory: 'physical',
  },
  physical_def: {
    id: 'physical_def',
    label: 'Atk Def',
    shortDesc: 'Atk + Def',
    evs: '2 HP / 32 Atk / 32 Def',
    roleCategory: 'physical',
  },
  special_fast: {
    id: 'special_fast',
    label: 'Atacante Especial',
    shortDesc: 'SpA + Spe',
    evs: '2 HP / 32 SpA / 32 Spe',
    roleCategory: 'special',
  },
  special_bulky: {
    id: 'special_bulky',
    label: 'SpA HP',
    shortDesc: 'HP + SpA',
    evs: '32 HP / 32 SpA / 2 SpD',
    roleCategory: 'special',
  },
  special_spd: {
    id: 'special_spd',
    label: 'SpA SpD',
    shortDesc: 'SpA + SpD',
    evs: '2 HP / 32 SpA / 32 SpD',
    roleCategory: 'special',
  },
  defensive_physical: {
    id: 'defensive_physical',
    label: 'Defensivo Físico',
    shortDesc: 'HP + Def',
    evs: '32 HP / 32 Def / 2 SpD',
    roleCategory: 'bulky',
  },
  defensive_special: {
    id: 'defensive_special',
    label: 'Defensivo Especial',
    shortDesc: 'HP + SpD',
    evs: '32 HP / 2 Def / 32 SpD',
    roleCategory: 'bulky',
  },
  defensive_mixed: {
    id: 'defensive_mixed',
    label: 'Defensivo Misto',
    shortDesc: 'HP + Def + SpD',
    evs: '32 HP / 17 Def / 17 SpD',
    roleCategory: 'bulky',
  },
  support_fast: {
    id: 'support_fast',
    label: 'HP Velocidade',
    shortDesc: 'HP + Spe',
    evs: '32 HP / 2 Def / 32 Spe',
    roleCategory: 'support',
  },
};

function calcChampionsHpStat(baseHp, hpSp) {
  if (baseHp === 1) return 1;
  return baseHp + 75 + Math.max(0, Math.min(TOWER_MAX_SINGLE_SP, Number(hpSp) || 0));
}

function formatEvSpreadFromMap(map) {
  const parts = [];
  if (map.hp > 0) parts.push(`${map.hp} HP`);
  if (map.atk > 0) parts.push(`${map.atk} Atk`);
  if (map.def > 0) parts.push(`${map.def} Def`);
  if (map.spa > 0) parts.push(`${map.spa} SpA`);
  if (map.spd > 0) parts.push(`${map.spd} SpD`);
  if (map.spe > 0) parts.push(`${map.spe} Spe`);
  return parts.join(' / ') || '0 HP';
}

export function sanitizeTowerSpMap(rawMap) {
  const keys = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const out = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  let remaining = TOWER_MAX_TOTAL_SP;
  for (const key of keys) {
    const val = Math.max(0, Math.min(TOWER_MAX_SINGLE_SP, Math.floor(Number(rawMap?.[key]) || 0)));
    const applied = Math.min(val, remaining);
    out[key] = applied;
    remaining -= applied;
  }
  return out;
}

export function normalizeTowerSpreadToSpMap(evsStr) {
  const map = parseStatSpreadString(evsStr, 0);
  const keys = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const total = keys.reduce((acc, k) => acc + map[k], 0);
  const maxVal = Math.max(...keys.map((k) => map[k]));

  if (maxVal <= TOWER_MAX_SINGLE_SP && total <= TOWER_MAX_TOTAL_SP) {
    return sanitizeTowerSpMap(map);
  }

  // Converte spread clássico (0..252 EVs) para Champions SP (0..32 SP, teto 66 SP)
  const sp = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  for (const k of keys) {
    const ev = map[k];
    sp[k] = ev <= 0 ? 0 : Math.min(TOWER_MAX_SINGLE_SP, Math.floor((ev + 4) / 8));
  }
  let spTotal = keys.reduce((acc, k) => acc + sp[k], 0);

  // Aproveita 66 SP completos quando veio de spread clássico 508/510 (65 SP -> 66 SP)
  if (total >= 500 && spTotal < TOWER_MAX_TOTAL_SP) {
    let bonus = TOWER_MAX_TOTAL_SP - spTotal;
    const fillerOrder = ['hp', 'spd', 'def', 'spe', 'atk', 'spa'];
    const preferred = fillerOrder.find((k) => sp[k] > 0 && sp[k] < TOWER_MAX_SINGLE_SP);
    if (preferred) {
      const add = Math.min(bonus, TOWER_MAX_SINGLE_SP - sp[preferred]);
      sp[preferred] += add;
      bonus -= add;
    }
    for (const k of fillerOrder) {
      if (bonus <= 0) break;
      if (sp[k] < TOWER_MAX_SINGLE_SP) {
        const add = Math.min(bonus, TOWER_MAX_SINGLE_SP - sp[k]);
        sp[k] += add;
        bonus -= add;
      }
    }
    spTotal = keys.reduce((acc, k) => acc + sp[k], 0);
  }

  if (spTotal > TOWER_MAX_TOTAL_SP) {
    return sanitizeTowerSpMap(sp);
  }
  return sp;
}

/**
 * Garante que o stat final de HP do Pokémon em Champions SP (Nv. 50, IV 31) seja sempre PAR,
 * ajustando 1 SP em HP e realocando em SpD/Def mantendo o teto de 66 SP.
 */
export function ensureEvenHpSpread(speciesName, evsStr, _level = 50) {
  const sp = Dex.species.get(speciesName || '');
  const baseHp = sp?.baseStats?.hp;
  const spMap = normalizeTowerSpreadToSpMap(evsStr);
  if (!baseHp || baseHp === 1) return formatEvSpreadFromMap(spMap);

  if (calcChampionsHpStat(baseHp, spMap.hp) % 2 === 0) {
    return formatEvSpreadFromMap(spMap);
  }

  const next = { ...spMap };
  const total = next.hp + next.atk + next.def + next.spa + next.spd + next.spe;

  // 1) Se houver folga abaixo de 66 SP e HP < 32, sobe +1 SP em HP
  if (next.hp < TOWER_MAX_SINGLE_SP && total < TOWER_MAX_TOTAL_SP) {
    next.hp += 1;
    return formatEvSpreadFromMap(next);
  }

  // 2) Se HP SP está em 1..32, reduz -1 SP em HP e transfere +1 SP para SpD/Def (mantém 66 SP)
  if (next.hp >= 1) {
    const candidate = { ...next };
    candidate.hp -= 1;
    const receiverOrder = ['spd', 'def', 'spe', 'atk', 'spa'];
    const smallFiller = receiverOrder.find(
      (k) => candidate[k] > 0 && candidate[k] < TOWER_MAX_SINGLE_SP
    );
    const fallback = receiverOrder.find((k) => candidate[k] < TOWER_MAX_SINGLE_SP);
    const target = smallFiller || fallback;
    if (target) candidate[target] += 1;
    return formatEvSpreadFromMap(candidate);
  }

  // 3) Se HP SP está em 0 e total === 66, pega 1 SP de um stat filler e coloca em HP
  const donorOrder = ['spd', 'def', 'spe', 'spa', 'atk'];
  const smallDonor = donorOrder.find((k) => next[k] > 0 && next[k] <= 4);
  const donor = smallDonor || donorOrder.find((k) => next[k] > 0);
  if (donor) {
    next[donor] -= 1;
    next.hp += 1;
  }
  return formatEvSpreadFromMap(next);
}

export function inferEvKitFromEvs(evsStr, fallbackRole = 'physical') {
  const map = normalizeTowerSpreadToSpMap(evsStr);
  if (map.hp >= 22) {
    if (map.atk >= 22 && map.def < 20 && map.spd < 20) return TOWER_EV_KITS.physical_bulky;
    if (map.spa >= 22 && map.def < 20 && map.spd < 20) return TOWER_EV_KITS.special_bulky;
    if (map.spe >= 22) return TOWER_EV_KITS.support_fast;
    if (map.def >= 22 && map.spd < 15) return TOWER_EV_KITS.defensive_physical;
    if (map.spd >= 22 && map.def < 15) return TOWER_EV_KITS.defensive_special;
    if (map.def > 0 || map.spd > 0) return TOWER_EV_KITS.defensive_mixed;
  }
  if (map.atk >= 22 && map.def >= 22) return TOWER_EV_KITS.physical_def;
  if (map.spa >= 22 && map.spd >= 22) return TOWER_EV_KITS.special_spd;
  if (map.atk >= 22 && map.spe >= 22) return TOWER_EV_KITS.physical_fast;
  if (map.spa >= 22 && map.spe >= 22) return TOWER_EV_KITS.special_fast;
  if (fallbackRole === 'special') return TOWER_EV_KITS.special_fast;
  if (fallbackRole === 'bulky') return TOWER_EV_KITS.defensive_physical;
  if (fallbackRole === 'support') return TOWER_EV_KITS.support_fast;
  return TOWER_EV_KITS.physical_fast;
}

export function resolveEvKitForMember({ customEvKit = null, customSp = null, evs = '', role = 'physical' } = {}) {
  if (customSp && typeof customSp === 'object') {
    const sanitized = sanitizeTowerSpMap(customSp);
    const formatted = formatEvSpreadFromMap(sanitized);
    const inferred = inferEvKitFromEvs(formatted, role);
    return {
      evKitId: inferred.id,
      evKitLabel: 'Personalizado',
      evs: formatted,
      isCustomSp: true,
      roleCategory: inferred.roleCategory,
    };
  }
  if (customEvKit && TOWER_EV_KITS[customEvKit]) {
    const preset = TOWER_EV_KITS[customEvKit];
    return {
      evKitId: preset.id,
      evKitLabel: preset.label,
      evs: preset.evs,
      isCustomSp: false,
      roleCategory: preset.roleCategory,
    };
  }
  const normalizedSpStr = evs ? formatEvSpreadFromMap(normalizeTowerSpreadToSpMap(evs)) : '';
  const inferred = inferEvKitFromEvs(normalizedSpStr, role);
  return {
    evKitId: inferred.id,
    evKitLabel: inferred.label,
    evs: normalizedSpStr || inferred.evs,
    isCustomSp: false,
    roleCategory: inferred.roleCategory,
  };
}

export function replaceProtectMovesForSpecies(
  speciesName,
  moves = [],
  format = 'singles',
  item = '',
  ability = '',
  options = {}
) {
  return stripProtectMovesCoherently({
    species: speciesName,
    format,
    item: item || '',
    ability: ability || '',
    nature: options.nature || '',
    evs: options.evs || '',
    moves,
    legalMoveIds: getLearnsetMoveIdsForSpecies(speciesName),
    stripIds: ANY_PROTECT_MOVE_IDS,
  });
}

export function getBuildForMember(member, format = 'singles', options = {}) {
  const line = getEvolutionLine(member.lineId);
  if (!line) return null;
  const stageIdx = Math.max(0, Math.min(line.stages.length - 1, Number(member.stageIndex) || 0));
  const stage = resolveStageFromLine(line, stageIdx, member.branchId);
  if (!stage) return null;

  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const sets = normalizedFormat === 'doubles'
    ? (Array.isArray(stage.doublesSets) && stage.doublesSets.length > 0 ? stage.doublesSets : [stage.doubles])
    : (Array.isArray(stage.singlesSets) && stage.singlesSets.length > 0 ? stage.singlesSets : [stage.singles]);

  const setIdx = Math.abs(Number(member.setIndex) || 0) % sets.length;
  const baseBuild = sets[setIdx] || sets[0];
  const isFinal = stageIdx >= line.stages.length - 1;

  const isEnemyBuild = Boolean(options.isEnemy || options.forbidProtect || member.forbidProtect);
  const isItemless = member.customItem === TOWER_ITEMLESS_SENTINEL;
  let item = isItemless ? null : (member.customItem || baseBuild.item);
  // Apenas inimigos gerados automaticamente trocam Eviolite se estiverem no estágio final;
  // Pokémon da equipe do jogador sempre preservam exatamente o item equipado ao evoluir.
  if (item === 'Eviolite' && isFinal && isEnemyBuild) {
    item = baseBuild.item === 'Eviolite' ? 'Sitrus Berry' : baseBuild.item;
  }

  // Quando o Pokémon segura sua Mega Pedra compatível, adota automaticamente o build da forma Mega
  // (moveset, Natureza, EVs e papel adequados à Mega), respeitando customizações explícitas do jogador.
  const megaSp = item ? getMegaFormInfoForItem(stage.species, item) : null;
  const megaOverride = megaSp ? getMegaBuildOverrideForForm(megaSp.name, normalizedFormat) : null;
  const effectiveRole = megaOverride?.role || line.role || 'physical';

  let ability = baseBuild.ability;
  if (member.customAbility && isAbilityLegalForSpecies(stage.species, member.customAbility)) {
    const canonicalAbility = Dex.abilities.get(member.customAbility);
    if (canonicalAbility?.exists) {
      ability = canonicalAbility.name;
    }
  }

  let effectiveNature = megaOverride?.nature || baseBuild.nature;
  if (member.customNature) {
    const customNat = Dex.natures.get(member.customNature);
    if (customNat && customNat.exists) {
      effectiveNature = customNat.name;
    }
  }

  const evKitResolved = resolveEvKitForMember({
    customEvKit: member.customEvKit || null,
    customSp: member.customSp || null,
    evs: megaOverride?.evs || baseBuild.evs,
    role: effectiveRole,
  });
  const effectiveEvs = evKitResolved.evs;
  const legalMoveIds = getLearnsetMoveIdsForSpecies(stage.species);
  const forbidProtect = Boolean(options.forbidProtect || member.forbidProtect);
  const hasExplicitCustomMoves = Array.isArray(member.customMoves) && member.customMoves.length === 4;
  const defaultMoves = megaOverride?.moves ? [...megaOverride.moves] : baseBuild.moves;

  let moves;
  if (hasExplicitCustomMoves) {
    moves = sanitizeCustomMovesForStage(stage.species, member.customMoves, defaultMoves);
    if (forbidProtect) {
      moves = replaceProtectMovesForSpecies(stage.species, moves, normalizedFormat, item || '', ability, {
        nature: effectiveNature,
        evs: effectiveEvs,
      });
    }
  } else {
    // Jogador: equipar Assault Vest nunca deve remover Protect ou alterar os golpes do Pokémon
    const ruleCheckItem =
      !isEnemyBuild && member.customItem && item === 'Assault Vest'
        ? ''
        : item || '';
    moves = enforceFormatProtectAndSupportMoves({
      species: stage.species,
      role: effectiveRole,
      format: normalizedFormat,
      item: ruleCheckItem,
      ability,
      nature: effectiveNature,
      evs: effectiveEvs,
      moves: defaultMoves,
      legalMoveIds,
      forbidProtect,
    });
  }

  // Apenas sets inimigos / IA mantêm a trava de trocar Assault Vest quando há golpe de Status
  if (
    isEnemyBuild &&
    !hasExplicitCustomMoves &&
    !member.customItem &&
    item === 'Assault Vest' &&
    moves.some((mv) => Dex.moves.get(mv)?.category === 'Status')
  ) {
    item = baseBuild.item !== 'Assault Vest' ? baseBuild.item : 'Sitrus Berry';
    moves = enforceFormatProtectAndSupportMoves({
      species: stage.species,
      role: effectiveRole,
      format: normalizedFormat,
      item: item || '',
      ability,
      nature: effectiveNature,
      evs: effectiveEvs,
      moves: defaultMoves,
      legalMoveIds,
      forbidProtect,
    });
  }

  return {
    stage,
    stageIdx,
    setIndex: setIdx,
    setLabel: baseBuild.label || (setIdx === 0 ? 'Padrão' : 'Variante'),
    ability,
    item,
    teraType: null,
    nature: effectiveNature,
    evs: effectiveEvs,
    evKitId: evKitResolved.evKitId,
    evKitLabel: evKitResolved.evKitLabel,
    isCustomSp: Boolean(evKitResolved.isCustomSp),
    ivs: null,
    moves,
  };
}

export function getLegalAbilitiesForSpecies(speciesName) {
  const sp = Dex.species.get(speciesName);
  if (!sp || !sp.exists || !sp.abilities) return [];
  const entries = [];
  const seen = new Set();
  for (const [slot, abName] of Object.entries(sp.abilities)) {
    if (!abName) continue;
    const ab = Dex.abilities.get(abName);
    if (!ab || !ab.exists || ab.isNonstandard) continue;
    if (seen.has(ab.id)) continue;
    seen.add(ab.id);
    entries.push({
      name: ab.name,
      slot,
      isHidden: slot === 'H',
      shortDesc: ab.shortDesc || ab.desc || '',
    });
  }
  return entries;
}

export function isAbilityLegalForSpecies(speciesName, abilityName) {
  const ab = Dex.abilities.get(abilityName);
  if (!ab || !ab.exists) return false;
  return getLegalAbilitiesForSpecies(speciesName).some((entry) => Dex.toID(entry.name) === ab.id);
}

export function getLegalAbilitiesForMember(member, format = 'singles') {
  const resolved = getBuildForMember(member, format);
  if (!resolved) return [];
  const all = getLegalAbilitiesForSpecies(resolved.stage.species);
  if (format === 'doubles') return all;
  const singlesFriendly = all.filter((ab) => !DOUBLES_ONLY_ABILITIES.has(ab?.name ?? ab));
  return singlesFriendly.length > 0 ? singlesFriendly : all;
}

/**
 * Sorteia aleatoriamente uma habilidade regular (slots '0' ou '1') legal para a espécie,
 * evitando que todo Pokémon inicial ou recrutado venha sempre com sua melhor habilidade competitiva
 * (especialmente Habilidades Ocultas, que ficam reservadas ao Laboratório e ao Mentor).
 */
export const TOWER_NATURES_LIST = Array.from(Dex.natures.all()).filter(
  (nature) => Boolean(nature?.exists && nature?.name)
);

/**
 * Sorteia aleatoriamente uma entre as 25 naturezas oficiais para Pokémon iniciais,
 * recrutados nos andares ou recebidos por eventos especiais, incentivando o uso
 * estratégico da troca de natureza na loja.
 */
export function pickRandomNature(rng = Math.random, fallbackNature = null) {
  if (TOWER_NATURES_LIST.length === 0) return fallbackNature || null;
  const rand = typeof rng === 'function' ? rng() : Math.random();
  const idx = Math.min(
    TOWER_NATURES_LIST.length - 1,
    Math.max(0, Math.floor(rand * TOWER_NATURES_LIST.length))
  );
  return TOWER_NATURES_LIST[idx]?.name || fallbackNature || null;
}

export function pickRandomRegularAbilityForSpecies(
  speciesName,
  rng = Math.random,
  format = 'singles',
  fallbackAbility = null
) {
  const all = getLegalAbilitiesForSpecies(speciesName);
  if (all.length === 0) return fallbackAbility || null;
  const formatFiltered =
    format === 'doubles'
      ? all
      : all.filter((ab) => !DOUBLES_ONLY_ABILITIES.has(ab?.name ?? ab));
  const pool = formatFiltered.length > 0 ? formatFiltered : all;
  const regularPool = pool.filter((ab) => !ab.isHidden);
  const candidates = regularPool.length > 0 ? regularPool : pool;
  const rand = typeof rng === 'function' ? rng() : Math.random();
  const idx = Math.min(candidates.length - 1, Math.max(0, Math.floor(rand * candidates.length)));
  return candidates[idx]?.name || fallbackAbility || null;
}

/**
 * Resolve qual habilidade um Pokémon deve manter/herdar ao evoluir:
 * - Se já desbloqueou Habilidade Oculta ('H'), preserva o status de Habilidade Oculta na evolução.
 * - Se possuía habilidade regular ('0'/'1'), mantém a mesma habilidade se ainda for regular na evolução,
 *   ou mapeia para o mesmo slot regular ('0'/'1') da forma evoluída (como nos jogos oficiais),
 *   sem nunca conceder gratuitamente a Habilidade Oculta ao evoluir.
 */
export function resolveEvolvedCustomAbility(
  fromSpecies,
  toSpecies,
  currentAbility,
  format = 'singles',
  seedKey = ''
) {
  const toAll = getLegalAbilitiesForSpecies(toSpecies);
  if (toAll.length === 0) return null;
  const fromAll = getLegalAbilitiesForSpecies(fromSpecies);
  const curId = currentAbility ? Dex.toID(currentAbility) : '';
  const fromEntry = curId ? fromAll.find((entry) => Dex.toID(entry.name) === curId) : null;

  if (fromEntry?.isHidden) {
    const toHidden = toAll.find((entry) => entry.isHidden);
    if (toHidden) return toHidden.name;
  }

  if (curId) {
    const sameRegular = toAll.find((entry) => !entry.isHidden && Dex.toID(entry.name) === curId);
    if (sameRegular) return sameRegular.name;
  }

  if (fromEntry && !fromEntry.isHidden) {
    const sameSlot = toAll.find((entry) => !entry.isHidden && entry.slot === fromEntry.slot);
    if (sameSlot) {
      if (format === 'doubles' || !DOUBLES_ONLY_ABILITIES.has(sameSlot.name)) {
        return sameSlot.name;
      }
    }
  }

  const rng = createSeededRng(hashSeed(`evolve-ability|${seedKey}|${fromSpecies}|${toSpecies}|${curId}`));
  return pickRandomRegularAbilityForSpecies(toSpecies, rng, format, null);
}

export function sanitizeCustomMovesForStage(speciesName, customMoves, fallbackMoves) {
  const result = [];
  const used = new Set();
  for (const mv of customMoves || []) {
    const mvObj = Dex.moves.get(mv);
    if (mvObj && mvObj.exists && !FORBIDDEN_COMPLEX_AI_MOVES.has(mvObj.id) && isMoveLegalForSpecies(speciesName, mv)) {
      const id = Dex.toID(mv);
      if (!used.has(id)) {
        result.push(mvObj.name);
        used.add(id);
      }
    }
  }
  for (const fb of fallbackMoves || []) {
    if (result.length >= 4) break;
    const mvObj = Dex.moves.get(fb);
    if (!mvObj || !mvObj.exists || FORBIDDEN_COMPLEX_AI_MOVES.has(mvObj.id)) continue;
    const id = Dex.toID(fb);
    if (!used.has(id)) {
      result.push(mvObj.name);
      used.add(id);
    }
  }
  return result.slice(0, 4);
}

let SIGNATURE_MOVE_FAMILIES_CACHE = null;

function getEvolutionFamilyKey(sp) {
  let curr = sp;
  const seen = new Set();
  while (curr && curr.exists && curr.prevo && !seen.has(curr.id)) {
    seen.add(curr.id);
    const parent = Dex.species.get(curr.prevo);
    if (!parent || !parent.exists) break;
    curr = parent;
  }
  const baseName = curr?.baseSpecies || curr?.name || sp?.name || '';
  return Dex.toID(baseName);
}

function getSignatureMoveFamiliesMap() {
  if (SIGNATURE_MOVE_FAMILIES_CACHE) return SIGNATURE_MOVE_FAMILIES_CACHE;
  const moveFamilies = new Map();

  const registerSpecies = (speciesName) => {
    const sp = Dex.species.get(speciesName);
    if (!sp || !sp.exists) return;
    const famKey = getEvolutionFamilyKey(sp);
    const ls = Dex.data.Learnsets?.[sp.id]?.learnset;
    if (!ls) return;
    for (const moveId of Object.keys(ls)) {
      if (!moveFamilies.has(moveId)) moveFamilies.set(moveId, new Set());
      moveFamilies.get(moveId).add(famKey);
    }
  };

  for (const line of ROGUELIKE_EVOLUTION_LINES) {
    const stages = line.stages || [];
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      if (stage?.species) registerSpecies(stage.species);
      const branches = getStageBranches(line, i);
      for (const b of branches) {
        if (b?.stage?.species) registerSpecies(b.stage.species);
      }
    }
  }

  SIGNATURE_MOVE_FAMILIES_CACHE = moveFamilies;
  return moveFamilies;
}

const SHARED_FINAL_SIGNATURE_MOVES = new Set(['revivalblessing', 'lastrespects']);

/**
 * Detecta golpes assinatura exclusivos da linha evolutiva quando o Pokémon atinge
 * a forma final (priorizando golpes exclusivos do estágio final).
 */
export function getSignatureMovesForFinalSpecies(
  speciesName,
  prevoSpeciesName = null,
  existingMoves = [],
  format = 'singles',
  limit = 3
) {
  const sp = Dex.species.get(speciesName);
  if (!sp || !sp.exists) return [];

  const learnset = Dex.data.Learnsets?.[sp.id]?.learnset;
  if (!learnset) return [];

  const moveFamilies = getSignatureMoveFamiliesMap();
  const knownIds = new Set((existingMoves || []).map((m) => Dex.toID(m)));

  const prevoIds = new Set();
  const prevoSource = prevoSpeciesName || sp.prevo || null;
  if (prevoSource) {
    const prevoSp = Dex.species.get(prevoSource);
    if (prevoSp && prevoSp.exists) {
      const prevoLs = getLearnsetMoveIdsForSpecies(prevoSp.name);
      for (const id of prevoLs) prevoIds.add(id);
    }
  }

  const finalExclusive = [];
  const familyExclusive = [];

  for (const moveId of Object.keys(learnset)) {
    if (knownIds.has(moveId)) continue;
    if (moveId === 'terablast') continue;
    if (FORBIDDEN_COMPLEX_AI_MOVES.has(moveId)) continue;

    const isFinalOnly = prevoIds.size > 0 && !prevoIds.has(moveId);
    const fams = moveFamilies.get(moveId);
    const isExclusiveFamily = Boolean(fams && fams.size === 1);
    const isSharedFinalSig = SHARED_FINAL_SIGNATURE_MOVES.has(moveId);
    if (!isExclusiveFamily && !isSharedFinalSig) continue;

    const mv = Dex.moves.get(moveId);
    if (!isAllowedNatDexMove(mv)) continue;
    // Golpes assinatura exclusivos com charge/recharge (ex.: Electro Shot, Meteor Assault) são permitidos na evolução.
    if (mv.ohko || mv.selfdestruct) continue;
    if (format !== 'doubles' && DOUBLES_ONLY_MOVES.has(mv.id)) continue;

    const entry = {
      name: mv.name,
      type: mv.type,
      category: mv.category,
      basePower: mv.basePower || 0,
      accuracy: mv.accuracy === true ? 100 : mv.accuracy || 100,
      priority: mv.priority || 0,
      shortDesc: mv.shortDesc || mv.desc || '',
      isFinalExclusive: isFinalOnly,
    };

    if (isFinalOnly) {
      finalExclusive.push(entry);
    } else {
      familyExclusive.push(entry);
    }
  }

  const sortByPower = (a, b) => (b.basePower || 0) - (a.basePower || 0) || a.name.localeCompare(b.name);
  finalExclusive.sort(sortByPower);
  familyExclusive.sort(sortByPower);

  return [...finalExclusive, ...familyExclusive].slice(0, Math.max(1, Number(limit) || 3));
}

export function getCuratedShopMovesForMember(member, format = 'singles', limit = 30) {
  const resolved = getBuildForMember(member, format);
  if (!resolved) return [];
  const sp = Dex.species.get(resolved.stage.species);
  if (!sp || !sp.exists) return [];

  const line = getEvolutionLine(member.lineId);
  const legalIds = getLearnsetMoveIdsForSpecies(sp.name);
  const currentMoveIds = new Set(resolved.moves.map((m) => Dex.toID(m)));

  // Golpes recomendados dos builds oficiais do estágio atual (respeitando Singles vs Doubles)
  const recommendedStageMoveIds = new Set();
  const formatSetList =
    format === 'doubles' ? resolved.stage.doublesSets : resolved.stage.singlesSets;
  for (const setObj of formatSetList || []) {
    for (const mv of setObj?.moves || []) {
      recommendedStageMoveIds.add(Dex.toID(mv));
    }
  }

  // Identifica golpes desbloqueados pela evolução (presentes na espécie atual, ausentes na pré-evolução)
  let prevoMoveIds = null;
  if (line && resolved.stageIdx > 0) {
    const prevStage = resolveStageFromLine(line, resolved.stageIdx - 1, member.branchId);
    if (prevStage?.species && prevStage.species !== sp.name) {
      prevoMoveIds = getLearnsetMoveIdsForSpecies(prevStage.species);
    }
  } else if (sp.prevo) {
    prevoMoveIds = getLearnsetMoveIdsForSpecies(sp.prevo);
  }

  const stats = sp.baseStats || { atk: 80, spa: 80 };
  const preferPhysical = stats.atk >= stats.spa + 15;
  const preferSpecial = stats.spa >= stats.atk + 15;

  const moveFamilies = getSignatureMoveFamiliesMap();
  const list = [];
  for (const moveId of legalIds) {
    if (currentMoveIds.has(moveId)) continue;
    if (FORBIDDEN_COMPLEX_AI_MOVES.has(moveId)) continue;
    const mv = Dex.moves.get(moveId);
    if (!isAllowedNatDexMove(mv)) continue;
    if (mv.ohko || mv.selfdestruct) continue;
    if (format !== 'doubles' && DOUBLES_ONLY_MOVES.has(mv.id)) continue;
    if (format === 'doubles' && SINGLES_HAZARD_MOVES.has(mv.id)) continue;

    const isEvolutionMove = Boolean(prevoMoveIds && prevoMoveIds.size > 0 && !prevoMoveIds.has(mv.id));
    const fams = moveFamilies.get(moveId);
    const isSignatureMove = Boolean(
      (fams && fams.size === 1) || (SHARED_FINAL_SIGNATURE_MOVES.has(moveId) && isEvolutionMove)
    );
    if (!isSignatureMove && (mv.flags?.charge || mv.flags?.recharge)) continue;

    const isRecommendedForStage = recommendedStageMoveIds.has(mv.id);
    if (UNSAFE_AUTO_MOVES.has(mv.id) && !isRecommendedForStage && !isSignatureMove) continue;
    if (isBadAutoMoveForSpecies(mv, { species: sp.name, ability: resolved.ability, format }) && !isRecommendedForStage && !isSignatureMove) continue;

    let score = 0;
    const isStab = sp.types?.includes(mv.type);

    if (mv.category === 'Status') {
      if (!HIGH_VALUE_UTILITY_MOVES.has(mv.id) && !isRecommendedForStage) continue;
      score = 82;
      if (format === 'doubles' && ['protect', 'tailwind', 'trickroom', 'helpinghand', 'followme', 'wideguard', 'taunt', 'encore', 'willowisp', 'thunderwave', 'yawn', 'auroraveil'].includes(mv.id)) {
        score += 24;
      } else if (format !== 'doubles' && ['swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'bulkup', 'quiverdance', 'shellsmash', 'shiftgear', 'victorydance', 'coil', 'roost', 'recover', 'slackoff', 'stealthrock', 'spikes', 'stickyweb', 'willowisp', 'thunderwave', 'encore', 'taunt', 'substitute', 'trick', 'strengthsap'].includes(mv.id)) {
        score += 22;
      }
    } else {
      if (mv.basePower < 45 && !HIGH_VALUE_PRIORITY_OR_MULTI_MOVES.has(mv.id) && !isRecommendedForStage) continue;
      if (
        typeof mv.accuracy === 'number' &&
        mv.accuracy < 75 &&
        !isRecommendedForStage &&
        !['focusblast', 'hurricane', 'blizzard', 'hydropump', 'stoneedge', 'tripleaxel', 'populationbomb', 'thunder', 'zapcannon', 'dynamicpunch', 'inferno'].includes(mv.id)
      ) {
        continue;
      }
      score = (mv.basePower || 60) + (isStab ? 26 : 0) + (mv.priority > 0 ? 22 : 0);
      if (HIGH_VALUE_PRIORITY_OR_MULTI_MOVES.has(mv.id)) score += 20;
      if (preferPhysical && mv.category === 'Special' && !['icywind', 'snarl', 'electroweb'].includes(mv.id)) score -= 35;
      if (preferSpecial && mv.category === 'Physical' && !['fakeout', 'uturn', 'knockoff', 'rapidspin', 'bodypress', 'mortalspin'].includes(mv.id)) score -= 35;
      if (['uturn', 'voltswitch', 'flipturn', 'knockoff', 'fakeout', 'icywind', 'snarl', 'electroweb'].includes(mv.id)) score += 26;
      if (format === 'doubles' && mv.target === 'allAdjacentFoes') score += 16;
    }

    if (isRecommendedForStage) {
      score = Math.max(score + 34, 118);
    }
    if (isEvolutionMove) {
      score += 36;
    }

    if (score < 58 && !isRecommendedForStage) continue;

    list.push({
      name: mv.name,
      type: mv.type,
      category: mv.category,
      basePower: mv.basePower || 0,
      accuracy: mv.accuracy === true ? 100 : (mv.accuracy || 100),
      priority: mv.priority || 0,
      shortDesc: mv.shortDesc || '',
      isEvolutionMove,
      score,
    });
  }

  list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return list.slice(0, limit).map(({ score: _score, ...rest }) => rest);
}

/**
 * A partir do Andar 9 (ou antes com Augments), todas as ofertas de recrutamento são 100% estágio final evoluído.
 */
export function getRecruitStageForFloor(line, floorNumber, options = {}) {
  if (!line) return 0;
  const maxIdx = line.stages.length - 1;
  const forceFinalFloor = Math.max(1, Number(options.forceFinalFloor) || 9);
  if (options.forceFinal || floorNumber >= forceFinalFloor) return maxIdx;
  const baseStage = floorNumber <= 3 ? 0 : Math.min(maxIdx, maxIdx === 2 ? 1 : 0);
  const boost = Math.max(0, Number(options.stageBoost) || 0);
  return Math.min(maxIdx, baseStage + boost);
}

const HIGH_POWER_EVOLUTION_BST = 550;

export function getEvolutionStageRequirement(lineOrId, stageIndex) {
  const line = typeof lineOrId === 'string' ? getEvolutionLine(lineOrId) : lineOrId;
  if (!line) return null;
  const maxIdx = line.stages.length - 1;
  if (stageIndex >= maxIdx) return null;

  const isPowerLine = getLineFinalBst(line) >= HIGH_POWER_EVOLUTION_BST;
  if (maxIdx === 2) {
    if (stageIndex === 0) {
      return { requiredBattles: 2, requiredClearedFloor: 3, isHighPower: isPowerLine };
    }
    return {
      requiredBattles: isPowerLine ? 4 : 3,
      requiredClearedFloor: isPowerLine ? 7 : 6,
      isHighPower: isPowerLine,
    };
  }
  // Linhas de 2 estágios saltam direto da forma Base para a Final:
  // exigem o mesmo ritmo acumulado de 5-6 vitórias / Andar 7-8 das linhas de 3 estágios
  return {
    requiredBattles: isPowerLine ? 6 : 5,
    requiredClearedFloor: isPowerLine ? 8 : 7,
    isHighPower: isPowerLine,
  };
}

export function getNextEvolutionInfo(lineId, stageIndex, battlesWon) {
  const line = getEvolutionLine(lineId);
  if (!line) return null;
  const maxIdx = line.stages.length - 1;
  if (stageIndex >= maxIdx) return null;

  const targetStage = stageIndex + 1;
  const branches = getStageBranches(line, targetStage);
  const nextSpecies =
    branches.length > 0
      ? branches.map((b) => b.stage.species).join(' / ')
      : line.stages[targetStage].species;
  const req = getEvolutionStageRequirement(line, stageIndex);
  const requiredBattles = req ? req.requiredBattles : 6;
  return {
    nextSpecies,
    branchSpecies: branches.map((b) => b.stage.species),
    isBranched: branches.length > 0,
    battlesRemaining: Math.max(0, requiredBattles - (Number(battlesWon) || 0)),
    requiredBattles,
  };
}

export function getSpeciesDexKey(speciesName) {
  const sp = Dex.species.get(speciesName);
  if (sp && sp.exists) {
    if (sp.num > 0) return `dex:${sp.num}`;
    return `base:${Dex.toID(sp.baseSpecies || sp.name)}`;
  }
  return `raw:${Dex.toID(speciesName)}`;
}

export function getLineDexKey(lineOrId) {
  const line = typeof lineOrId === 'string' ? getEvolutionLine(lineOrId) : lineOrId;
  if (!line || !Array.isArray(line.stages) || line.stages.length === 0) return null;
  const baseStage = resolveStageFromLine(line, 0);
  return baseStage?.species ? getSpeciesDexKey(baseStage.species) : null;
}

const CHOICE_ITEMS_SET = new Set(['choiceband', 'choicespecs', 'choicescarf']);

function pickSafeUniqueItemForBuild(member, resolved, usedItemIds, options = {}) {
  const allowAssaultVestWithStatus = Boolean(options.allowAssaultVestWithStatus);
  const line = getEvolutionLine(member.lineId);
  const isFinal = line ? resolved.stageIdx >= line.stages.length - 1 : true;
  const hasStatus = Array.isArray(resolved.moves)
    ? resolved.moves.some((mv) => Dex.moves.get(mv)?.category === 'Status')
    : false;

  const isSafe = (itemName) => {
    const id = Dex.toID(itemName);
    if (!id || usedItemIds.has(id)) return false;
    if (id === 'eviolite' && isFinal) return false;
    if (id === 'assaultvest' && hasStatus && !allowAssaultVestWithStatus) return false;
    if (CHOICE_ITEMS_SET.has(id) && hasStatus) return false;
    return true;
  };

  const preferred = SAFE_UNIQUE_ITEMS.find(isSafe);
  if (preferred) return preferred;
  return (
    SAFE_UNIQUE_ITEMS.find((item) => {
      const id = Dex.toID(item);
      if (!id || usedItemIds.has(id)) return false;
      if (id === 'eviolite' && isFinal) return false;
      if (id === 'assaultvest' && hasStatus && !allowAssaultVestWithStatus) return false;
      return true;
    }) || resolved.item
  );
}

/**
 * Resolve builds de uma equipe inteira garantindo:
 * - Item Clause estrito (zero itens repetidos entre os Pokémon da equipe, Singles e Doubles)
 * - Prioriza itens comprados/customizados (customItem) antes de itens padrão que colidam
 * - Species Clause estrito (zero espécies repetidas, inclusive formas regionais)
 */
export function resolveUniqueTeamBuilds(party = [], format = 'singles') {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const rawBuilds = party
    .map((member, index) => {
      const resolved = getBuildForMember(member, normalizedFormat);
      if (!resolved) return null;
      return { member, resolved, index };
    })
    .filter(Boolean);

  // Deduplica espécies mantendo a primeira ocorrência
  const seenSpeciesKeys = new Set();
  const deduped = [];
  for (const entry of rawBuilds) {
    const speciesKey = getSpeciesDexKey(entry.resolved.stage.species);
    if (seenSpeciesKeys.has(speciesKey)) continue;
    seenSpeciesKeys.add(speciesKey);
    deduped.push(entry);
  }

  // Reserva itens customizados (comprados na Loja / Augments) primeiro para respeitar a escolha do jogador
  const usedItemIds = new Set();
  const assignedItems = new Map();

  for (const entry of deduped) {
    if (entry.member.customItem === TOWER_ITEMLESS_SENTINEL) {
      assignedItems.set(entry.index, null);
      continue;
    }
    if (!entry.member.customItem) continue;
    const itemId = Dex.toID(entry.resolved.item);
    if (itemId && !usedItemIds.has(itemId)) {
      usedItemIds.add(itemId);
      assignedItems.set(entry.index, entry.resolved.item);
    }
  }

  // Depois atribui itens padrão ou fallbacks seguros únicos para o restante da equipe
  for (const entry of deduped) {
    if (assignedItems.has(entry.index)) continue;
    const itemId = Dex.toID(entry.resolved.item);
    let chosenItem = entry.resolved.item;
    if (!itemId || usedItemIds.has(itemId)) {
      chosenItem = pickSafeUniqueItemForBuild(entry.member, entry.resolved, usedItemIds, {
        allowAssaultVestWithStatus: !entry.member.forbidProtect,
      });
    }
    usedItemIds.add(Dex.toID(chosenItem));
    assignedItems.set(entry.index, chosenItem);
  }

  return deduped.map((entry) => {
    const finalItem = assignedItems.has(entry.index)
      ? assignedItems.get(entry.index)
      : entry.resolved.item;
    const itemChanged = finalItem !== entry.resolved.item;
    const hasExplicitCustomMoves =
      Array.isArray(entry.member.customMoves) && entry.member.customMoves.length === 4;
    let finalMoves = entry.resolved.moves;
    if (itemChanged && !hasExplicitCustomMoves && finalItem !== 'Assault Vest') {
      const line = getEvolutionLine(entry.member.lineId);
      finalMoves = enforceFormatProtectAndSupportMoves({
        species: entry.resolved.stage.species,
        role: line?.role || 'physical',
        format: normalizedFormat,
        item: finalItem || '',
        ability: entry.resolved.ability,
        nature: entry.resolved.nature,
        evs: entry.resolved.evs,
        moves: entry.resolved.moves,
        legalMoveIds: getLearnsetMoveIdsForSpecies(entry.resolved.stage.species),
        forbidProtect: Boolean(entry.member.forbidProtect),
      });
    }
    return {
      member: entry.member,
      resolved: {
        ...entry.resolved,
        item: finalItem,
        moves: finalMoves,
      },
    };
  });
}

const STAT_PARSE_MAP = {
  hp: 'hp',
  atk: 'atk',
  attack: 'atk',
  def: 'def',
  defense: 'def',
  spa: 'spa',
  specialattack: 'spa',
  spatk: 'spa',
  spd: 'spd',
  specialdefense: 'spd',
  spdef: 'spd',
  spe: 'spe',
  speed: 'spe',
};

export function parseStatSpreadString(rawStr, fallbackValue = 0) {
  const result = {
    hp: fallbackValue,
    atk: fallbackValue,
    def: fallbackValue,
    spa: fallbackValue,
    spd: fallbackValue,
    spe: fallbackValue,
  };
  if (typeof rawStr === 'string' && rawStr.trim()) {
    for (const part of rawStr.split('/')) {
      const m = part.trim().match(/^(\d+)\s+([A-Za-z.]+)$/);
      if (!m) continue;
      const val = Math.max(0, Number(m[1]) || 0);
      const key = STAT_PARSE_MAP[m[2].toLowerCase().replace(/[^a-z]/g, '')];
      if (key) result[key] = val;
    }
  } else if (rawStr && typeof rawStr === 'object') {
    for (const k of ['hp', 'atk', 'def', 'spa', 'spd', 'spe']) {
      if (typeof rawStr[k] === 'number' && Number.isFinite(rawStr[k])) {
        result[k] = Math.max(0, rawStr[k]);
      }
    }
  }
  return result;
}

export function computeCompetitiveStatsForSpecies(sp, { evsMap, natureName }) {
  const base = sp?.baseStats || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
  const nat = Dex.natures.get(natureName || 'Serious');
  const plus = nat?.exists && nat.plus ? nat.plus : null;
  const minus = nat?.exists && nat.minus ? nat.minus : null;

  const isShedinja = sp?.id === 'shedinja' || sp?.num === 292;
  const hpSp = Math.max(0, Math.min(TOWER_MAX_SINGLE_SP, Number(evsMap?.hp) || 0));
  const hp = isShedinja ? 1 : base.hp + 75 + hpSp;

  const calcOther = (stat) => {
    const statSp = Math.max(0, Math.min(TOWER_MAX_SINGLE_SP, Number(evsMap?.[stat]) || 0));
    const raw = base[stat] + 20 + statSp;
    if (plus === stat) return Math.floor((raw * 11) / 10);
    if (minus === stat) return Math.floor((raw * 9) / 10);
    return raw;
  };

  const baseStats = {
    hp: base.hp,
    atk: base.atk,
    def: base.def,
    spa: base.spa,
    spd: base.spd,
    spe: base.spe,
  };

  return {
    stats: {
      hp,
      atk: calcOther('atk'),
      def: calcOther('def'),
      spa: calcOther('spa'),
      spd: calcOther('spd'),
      spe: calcOther('spe'),
    },
    baseStats,
    bst:
      baseStats.hp +
      baseStats.atk +
      baseStats.def +
      baseStats.spa +
      baseStats.spd +
      baseStats.spe,
    naturePlus: plus,
    natureMinus: minus,
  };
}

export function buildMemberPreview(member, format = 'singles', options = {}) {
  const line = getEvolutionLine(member.lineId);
  if (!line) return null;
  const resolved = options.resolvedBuild || getBuildForMember(member, format);
  if (!resolved) return null;
  const { stage, stageIdx } = resolved;
  const sp = Dex.species.get(stage.species);
  const nextEvo = getNextEvolutionInfo(member.lineId, stageIdx, member.battlesWon || 0);
  const explicitLevelBase =
    typeof options.explicitLevelBase === 'number' ? options.explicitLevelBase : null;
  const teamLevelBonus = Number(options.teamLevelBonus) || 0;
  const computedLevel =
    explicitLevelBase !== null
      ? Math.max(
          1,
          Math.min(100, explicitLevelBase + teamLevelBonus + (Number(member.levelOffset) || 0))
        )
      : undefined;

  const effectiveItem = Object.prototype.hasOwnProperty.call(options, 'overrideItem')
    ? options.overrideItem
    : resolved.item;
  const effectiveNature = resolved.nature || 'Serious';
  const statsLevel = computedLevel ?? 50;
  const effectiveEvs = resolved.isCustomSp
    ? formatEvSpreadFromMap(normalizeTowerSpreadToSpMap(resolved.evs || '0 HP'))
    : ensureEvenHpSpread(stage.species, resolved.evs || '0 HP', statsLevel);
  const evsMap = normalizeTowerSpreadToSpMap(effectiveEvs);
  const ivsMap = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
  const statBundle = computeCompetitiveStatsForSpecies(sp, {
    evsMap,
    ivsMap,
    natureName: effectiveNature,
    level: statsLevel,
  });
  const megaSp = effectiveItem ? getMegaFormInfoForItem(stage.species, effectiveItem) : null;
  const megaBundle = megaSp
    ? computeCompetitiveStatsForSpecies(megaSp, {
        evsMap,
        ivsMap,
        natureName: effectiveNature,
        level: statsLevel,
      })
    : null;
  const megaForm =
    megaSp && megaBundle
      ? {
          species: megaSp.name,
          types: megaSp.types || sp.types || ['Normal'],
          ability: megaSp.abilities?.[0] || resolved.ability,
          baseStats: megaBundle.baseStats,
          bst: megaBundle.bst,
          stats: megaBundle.stats,
        }
      : null;
  const effectiveMoves = Array.isArray(options.overrideMoves) ? options.overrideMoves : resolved.moves;
  const movesMeta = effectiveMoves.map((mvName) => {
    const mv = Dex.moves.get(mvName);
    if (!mv || !mv.exists) {
      return {
        name: mvName,
        type: 'Normal',
        category: 'Status',
        basePower: 0,
        accuracy: null,
        priority: 0,
      };
    }
    return {
      name: mv.name,
      type: mv.type || 'Normal',
      category: mv.category || 'Status',
      basePower: mv.basePower || 0,
      accuracy: mv.accuracy === true ? null : typeof mv.accuracy === 'number' ? mv.accuracy : null,
      priority: mv.priority || 0,
    };
  });

  return {
    lineId: line.lineId,
    role: line.role,
    evKitId: resolved.evKitId,
    evKitLabel: resolved.evKitLabel,
    freeEvSwapUsed: Boolean(member.freeEvSwapUsed),
    stageIndex: stageIdx,
    maxStageIndex: line.stages.length - 1,
    isFinalStage: stageIdx >= line.stages.length - 1,
    branchId: member.branchId || null,
    setIndex: resolved.setIndex,
    setLabel: resolved.setLabel,
    battlesWon: member.battlesWon || 0,
    nextEvolutionSpecies: nextEvo?.nextSpecies || null,
    nextEvolutionIsBranched: Boolean(nextEvo?.isBranched),
    battlesUntilEvolution: nextEvo?.battlesRemaining ?? null,
    ...(typeof computedLevel === 'number' ? { level: computedLevel } : {}),
    species: sp && sp.exists ? sp.name : stage.species,
    speciesId: sp && sp.exists ? sp.id : stage.species.toLowerCase().replace(/[^a-z0-9]/g, ''),
    spriteId: sp && sp.exists && sp.spriteid ? sp.spriteid : stage.species.toLowerCase().replace(/[^a-z0-9-]/g, ''),
    dexNum: sp && sp.exists ? sp.num : 0,
    types: sp && sp.exists && sp.types ? sp.types : ['Normal'],
    item: effectiveItem,
    ability: resolved.ability,
    teraType: null,
    nature: effectiveNature,
    naturePlus: statBundle.naturePlus,
    natureMinus: statBundle.natureMinus,
    evs: effectiveEvs,
    evsMap,
    ivsMap,
    statsLevel,
    stats: statBundle.stats,
    baseStats: statBundle.baseStats,
    bst: statBundle.bst,
    ...(megaForm ? { megaForm } : {}),
    moves: effectiveMoves,
    movesMeta,
  };
}

export function buildRoguelikePartyPreviews(party = [], format = 'singles', options = {}) {
  return resolveUniqueTeamBuilds(party, format)
    .map(({ member, resolved }) =>
      buildMemberPreview(member, format, {
        ...options,
        resolvedBuild: resolved,
        overrideItem: resolved.item,
        overrideMoves: resolved.moves,
      })
    )
    .filter(Boolean);
}

/**
 * Resolve as opções de draft/recrutamento garantindo que:
 * - Cada opção tenha um item ÚNICO entre todas as opções exibidas (ex.: 6 itens diferentes nos 6 iniciais)
 * - Nenhuma opção colida com os itens já equipados na equipe atual (party)
 * - Funciona também para runs antigas salvas sem `customItem` gravado em `pendingChoices`
 */
export function resolveUniqueChoicePreviews(
  choices = [],
  party = [],
  format = 'singles',
  options = {}
) {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const usedItemIds = new Set(
    resolveUniqueTeamBuilds(party, normalizedFormat).map(({ resolved }) => Dex.toID(resolved.item))
  );

  return choices
    .map((choice) => {
      const member = {
        lineId: choice.lineId,
        stageIndex: choice.stageIndex || 0,
        branchId: choice.branchId || null,
        setIndex: choice.setIndex || 0,
        levelOffset: Number(choice.levelOffset) || 0,
        customItem: choice.customItem || null,
        customAbility: choice.customAbility || null,
        customNature: choice.customNature || null,
        battlesWon: 0,
      };
      const resolved = getBuildForMember(member, normalizedFormat);
      if (!resolved) return null;

      const isItemlessChoice = choice.customItem === TOWER_ITEMLESS_SENTINEL;
      let chosenItem = isItemlessChoice ? null : resolved.item;
      if (!isItemlessChoice) {
        const itemId = Dex.toID(chosenItem);
        if (!itemId || usedItemIds.has(itemId)) {
          chosenItem = pickSafeUniqueItemForBuild(member, resolved, usedItemIds);
        }
        if (chosenItem) usedItemIds.add(Dex.toID(chosenItem));
      }

      const preview = buildMemberPreview(
        {
          ...member,
          customItem: isItemlessChoice ? TOWER_ITEMLESS_SENTINEL : (chosenItem || TOWER_ITEMLESS_SENTINEL),
        },
        normalizedFormat,
        {
          ...options,
          ...(isItemlessChoice ? {} : { overrideItem: chosenItem }),
        }
      );
      if (!preview) return null;

      return {
        choiceId: choice.choiceId,
        lineId: choice.lineId,
        stageIndex: choice.stageIndex || 0,
        branchId: choice.branchId || null,
        setIndex: choice.setIndex || 0,
        levelOffset: Number(choice.levelOffset) || 0,
        customItem: isItemlessChoice ? TOWER_ITEMLESS_SENTINEL : chosenItem,
        customAbility: choice.customAbility || preview.ability || null,
        customNature: choice.customNature || preview.nature || null,
        preview,
      };
    })
    .filter(Boolean);
}

/**
 * Converte a equipe atual da run roguelike em PokéPaste válido para Showdown,
 * garantindo Item Clause (itens únicos) em Doubles e 0 Terastallization.
 * No modo Augments, aplica nível explícito por Pokémon (ex.: Nv. 50 + bônus de Augment).
 */
export function buildRoguelikePartyPokePaste(party, format = 'singles', options = {}) {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const explicitLevelBase =
    typeof options.explicitLevelBase === 'number' ? options.explicitLevelBase : null;
  const teamLevelBonus = Number(options.teamLevelBonus) || 0;

  const blocks = resolveUniqueTeamBuilds(party, normalizedFormat).map(({ member, resolved }) => {
    const { stage } = resolved;

    const lines = [
      resolved.item ? `${stage.species} @ ${resolved.item}` : stage.species,
      `Ability: ${resolved.ability}`,
    ];
    let effectiveLevel = 50;
    if (explicitLevelBase !== null) {
      const memberLevel = Math.max(
        1,
        Math.min(100, explicitLevelBase + teamLevelBonus + (Number(member.levelOffset) || 0))
      );
      effectiveLevel = memberLevel;
      lines.push(`Level: ${memberLevel}`);
    } else {
      lines.push('Level: 50');
    }
    const evenHpEvs = resolved.isCustomSp
      ? formatEvSpreadFromMap(normalizeTowerSpreadToSpMap(resolved.evs))
      : ensureEvenHpSpread(stage.species, resolved.evs, effectiveLevel);
    lines.push(`EVs: ${evenHpEvs}`);
    lines.push(`${resolved.nature} Nature`);
    for (const mv of resolved.moves) {
      lines.push(`- ${mv}`);
    }
    return lines.join('\n');
  });

  return blocks.join('\n\n');
}

/**
 * Random Seletivo: sorteia opções distintas de Pokémon garantindo:
 * - Nenhuma linha evolutiva repetida com a equipe atual
 * - Papéis variados (prioriza papéis que faltam na equipe)
 * - Tipos primários distintos entre as escolhas
 * - A partir do Andar 7 (ou antes com Augments), apenas Pokémon totalmente evoluídos (estágio final)
 * - Sorteia também variante de moveset (setIndex) e ramo evolutivo quando já no estágio final
 */
const DOUBLES_STARTER_ARCHETYPE_SLOT_ORDER = [
  'trick_room',
  'fake_out',
  'tailwind',
  'setup',
  'support',
  'random',
];

const SINGLES_STARTER_ARCHETYPE_SLOT_ORDER = [
  'hazards',
  'pivot',
  'setup',
  'support',
  'priority',
  'random',
];

const STARTER_HAZARDS_MOVE_IDS = new Set(
  [
    'stealthrock',
    'spikes',
    'toxicspikes',
    'stickyweb',
    'rapidspin',
    'defog',
    'mortalspin',
    'tidyup',
    'courtchange',
  ].map((m) => Dex.toID(m))
);

const STARTER_PIVOT_MOVE_IDS = new Set(
  [
    'uturn',
    'voltswitch',
    'flipturn',
    'partingshot',
    'teleport',
    'chillyreception',
    'shedtail',
    'batonpass',
  ].map((m) => Dex.toID(m))
);

const STARTER_PRIORITY_MOVE_IDS = new Set(
  [
    'suckerpunch',
    'iceshard',
    'aquajet',
    'bulletpunch',
    'machpunch',
    'shadowsneak',
    'extremespeed',
    'quickattack',
    'vacuumwave',
    'firstimpression',
    'accelerock',
    'jetpunch',
    'grassyglide',
    'watershuriken',
    'thunderclap',
  ].map((m) => Dex.toID(m))
);

const STARTER_SETUP_MOVE_IDS = new Set(
  [
    'swordsdance',
    'nastyplot',
    'dragondance',
    'quiverdance',
    'calmmind',
    'bulkup',
    'shellsmash',
    'bellydrum',
    'tailglow',
    'irondefense',
    'shiftgear',
    'agility',
    'rockpolish',
    'trailblaze',
    'flamecharge',
    'curse',
    'workup',
    'honeclaws',
    'coil',
    'victorydance',
    'noretreat',
    'filletaway',
    'growth',
    'meteorbeam',
    'clangoroussoul',
    'acidarmor',
    'amnesia',
    'cottonguard',
    'tidyup',
    'geomancy',
    'cosmicpower',
    'poweruppunch',
    'chargebeam',
  ].map((m) => Dex.toID(m))
);

const STARTER_SUPPORT_MOVE_IDS = new Set(
  [
    'helpinghand',
    'followme',
    'ragepowder',
    'reflect',
    'lightscreen',
    'auroraveil',
    'willowisp',
    'thunderwave',
    'spore',
    'sleeppowder',
    'yawn',
    'toxic',
    'stealthrock',
    'spikes',
    'stickyweb',
    'toxicspikes',
    'taunt',
    'encore',
    'wideguard',
    'quickguard',
    'allyswitch',
    'pollenpuff',
    'healpulse',
    'lifedew',
    'lunarblessing',
    'roost',
    'recover',
    'slackoff',
    'softboiled',
    'moonlight',
    'morningsun',
    'synthesis',
    'wish',
    'partingshot',
    'uturn',
    'voltswitch',
    'flipturn',
    'defog',
    'rapidspin',
    'icywind',
    'electroweb',
    'snarl',
    'breakingswipe',
    'chillingwater',
    'haze',
    'clearsmog',
    'trick',
    'switcheroo',
    'coaching',
    'instruct',
    'afteryou',
    'knockoff',
    'leechseed',
    'strengthsap',
    'glare',
    'nuzzle',
    'stunspore',
    'safeguard',
    'healbell',
    'aromatherapy',
    'featherdance',
    'charm',
    'faketears',
    'scaryface',
    'strugglebug',
  ].map((m) => Dex.toID(m))
);

function doesMoveMatchStarterArchetype(moveId, archetype) {
  if (!moveId) return false;
  if (archetype === 'tailwind') return moveId === 'tailwind';
  if (archetype === 'trick_room') return moveId === 'trickroom';
  if (archetype === 'fake_out') return moveId === 'fakeout';
  if (archetype === 'hazards') return STARTER_HAZARDS_MOVE_IDS.has(moveId);
  if (archetype === 'pivot') return STARTER_PIVOT_MOVE_IDS.has(moveId);
  if (archetype === 'priority') return STARTER_PRIORITY_MOVE_IDS.has(moveId);
  if (archetype === 'setup') return STARTER_SETUP_MOVE_IDS.has(moveId);
  if (archetype === 'support') return STARTER_SUPPORT_MOVE_IDS.has(moveId);
  return false;
}

function getStageMovesetsForFormat(stage, format) {
  if (!stage) return [];
  if (format === 'doubles') {
    if (Array.isArray(stage.doublesSets) && stage.doublesSets.length > 0) {
      return stage.doublesSets;
    }
    return stage.doubles ? [stage.doubles] : [];
  }
  if (Array.isArray(stage.singlesSets) && stage.singlesSets.length > 0) {
    return stage.singlesSets;
  }
  return stage.singles ? [stage.singles] : [];
}

function evaluateStarterArchetype(line, format, archetype) {
  if (archetype === 'random') {
    return { tier: 1, matchingSetIndices: [] };
  }

  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const otherFormat = normalizedFormat === 'doubles' ? 'singles' : 'doubles';

  // Tier 4: move exists directly in one of stage 0's curated sets for the current format
  const baseStage = resolveStageFromLine(line, 0);
  const baseSets = getStageMovesetsForFormat(baseStage, normalizedFormat);
  const matchingSetIndices = [];
  for (let sIdx = 0; sIdx < baseSets.length; sIdx++) {
    const builtSet = getBuildForMember(
      { lineId: line.lineId, stageIndex: 0, branchId: null, setIndex: sIdx },
      normalizedFormat
    );
    const moves = builtSet?.moves || baseSets[sIdx]?.moves || [];
    if (moves.some((mv) => doesMoveMatchStarterArchetype(Dex.toID(mv), archetype))) {
      matchingSetIndices.push(sIdx);
    }
  }
  if (matchingSetIndices.length > 0) {
    return { tier: 4, matchingSetIndices };
  }

  // Tier 3: move exists on a later evolution stage (including branches) in the current format
  for (let stIdx = 1; stIdx < (line.stages?.length || 0); stIdx++) {
    const candidates = [resolveStageFromLine(line, stIdx)];
    for (const branch of getStageBranches(line, stIdx)) {
      if (branch?.stage) candidates.push(branch.stage);
    }
    for (const st of candidates) {
      const sets = getStageMovesetsForFormat(st, normalizedFormat);
      if (
        sets.some((set) =>
          (set?.moves || []).some((mv) =>
            doesMoveMatchStarterArchetype(Dex.toID(mv), archetype)
          )
        )
      ) {
        return { tier: 3, matchingSetIndices: [] };
      }
    }
  }

  // Tier 2: natural support role OR move present in the other format's curated sets
  if (archetype === 'support' && line.role === 'support') {
    return { tier: 2, matchingSetIndices: [] };
  }
  for (let stIdx = 0; stIdx < (line.stages?.length || 0); stIdx++) {
    const candidates = [resolveStageFromLine(line, stIdx)];
    for (const branch of getStageBranches(line, stIdx)) {
      if (branch?.stage) candidates.push(branch.stage);
    }
    for (const st of candidates) {
      const sets = getStageMovesetsForFormat(st, otherFormat);
      if (
        sets.some((set) =>
          (set?.moves || []).some((mv) =>
            doesMoveMatchStarterArchetype(Dex.toID(mv), archetype)
          )
        )
      ) {
        return { tier: 2, matchingSetIndices: [] };
      }
    }
  }

  // Tier 1: stage 0 species can legally learn a matching move in Showdown learnset
  if (baseStage?.species) {
    const learnset = getLearnsetMoveIdsForSpecies(baseStage.species);
    if (archetype === 'tailwind' && learnset.has('tailwind')) {
      return { tier: 1, matchingSetIndices: [] };
    }
    if (archetype === 'trick_room' && learnset.has('trickroom')) {
      return { tier: 1, matchingSetIndices: [] };
    }
    if (archetype === 'fake_out' && learnset.has('fakeout')) {
      return { tier: 1, matchingSetIndices: [] };
    }
    if (archetype === 'setup') {
      for (const mvId of STARTER_SETUP_MOVE_IDS) {
        if (learnset.has(mvId)) return { tier: 1, matchingSetIndices: [] };
      }
    }
    if (archetype === 'support') {
      for (const mvId of STARTER_SUPPORT_MOVE_IDS) {
        if (learnset.has(mvId)) return { tier: 1, matchingSetIndices: [] };
      }
    }
  }

  return { tier: 0, matchingSetIndices: [] };
}

export function isRestrictedLegendaryLine(line) {
  if (!line || !Array.isArray(line.stages)) return false;
  return line.stages.some((stage) => {
    const variants = stage?.branches ? Object.values(stage.branches) : [stage];
    return variants.some((v) =>
      Dex.species.get(v?.species || '')?.tags?.includes('Restricted Legendary')
    );
  });
}

export function isRareLegendaryLine(line) {
  if (!line || !Array.isArray(line.stages)) return false;
  if (line.isRareLegendary) return true;
  return line.stages.some((stage) => {
    const variants = stage?.branches ? Object.values(stage.branches) : [stage];
    return variants.some((v) =>
      (Dex.species.get(v?.species || '')?.tags || []).some(
        (t) =>
          t === 'Sub-Legendary' ||
          t === 'Mythical' ||
          t === 'Restricted Legendary' ||
          t === 'Ultra Beast' ||
          t === 'Paradox'
      )
    );
  });
}

export function hasEvolutionLine(line) {
  return Boolean(line && Array.isArray(line.stages) && line.stages.length >= 2);
}

/**
 * Identifica linhas que não têm evolução (estágio único, ex.: Spinda) ou cuja forma base
 * já foi uma espécie completa/sem evolução em gerações anteriores (ex.: Duraludon, Scyther,
 * Stantler, Girafarig, Dunsparce, formas regionais de espécies originalmente sem evolução).
 */
export function isDeferredUntilFloor3(line) {
  if (!line || !Array.isArray(line.stages) || line.stages.length === 0) return false;
  if (!hasEvolutionLine(line)) return true;

  const firstStage = line.stages[0];
  const sp = Dex.species.get(firstStage?.species || '');
  if (!sp || !sp.exists) return false;

  const evoNames = Array.isArray(sp.evos) ? sp.evos : [];
  if (evoNames.length > 0) {
    const evoGens = evoNames.map((e) => Dex.species.get(e)?.gen || 0).filter((g) => g > 0);
    if (evoGens.length > 0 && Math.min(...evoGens) > sp.gen) return true;
  }

  if (sp.forme && sp.baseSpecies && sp.baseSpecies !== sp.name) {
    const base = Dex.species.get(sp.baseSpecies);
    if (base && base.exists) {
      const baseEvos = Array.isArray(base.evos) ? base.evos : [];
      if (baseEvos.length === 0) return true;
      const baseEvoGens = baseEvos.map((e) => Dex.species.get(e)?.gen || 0).filter((g) => g > 0);
      if (baseEvoGens.length > 0 && Math.min(...baseEvoGens) > base.gen) return true;
    }
  }

  return false;
}

function getFirstStagePowerBst(line) {
  const firstStage = line?.stages?.[0];
  const sp = Dex.species.get(firstStage?.species || '');
  if (!sp || !sp.exists || !sp.baseStats) return 0;
  // Wishiwashi ativa Schooling (BST 620) imediatamente em batalha
  if (sp.id === 'wishiwashi') return 620;
  const s = sp.baseStats;
  return (s.hp || 0) + (s.atk || 0) + (s.def || 0) + (s.spa || 0) + (s.spd || 0) + (s.spe || 0);
}

export function getPlayerLineMinFloor(line) {
  if (isRareLegendaryLine(line)) {
    return Math.max(11, Number(line?.minFloor) || 11);
  }
  let baseMin = 1;
  if (isDeferredUntilFloor3(line)) {
    const bst = getFirstStagePowerBst(line);
    if (bst >= 490) {
      // Estágio único / espécie já completa de alto poder (ex.: Dracozolt, Duraludon, Lapras, Dondozo, Rotom-W/H, Flamigo)
      baseMin = 8;
    } else if (bst >= 450) {
      // Estágio único de poder intermediário (ex.: Mimikyu, Indeedee, Spiritomb, Torkoal, Skarmory, Klefki)
      baseMin = 6;
    } else {
      // Estágio único de baixo/médio poder (ex.: Spinda, Delibird, Pachirisu, Morpeko, Dunsparce)
      baseMin = 3;
    }
  }
  return Math.max(baseMin, Number(line?.minFloor) || 1);
}

export function rollSelectiveRandomChoices({
  party = [],
  floorNumber = 1,
  format = 'singles',
  seedKey = '',
  count = 3,
  excludeLineIds = [],
  forceFinalFloor = 9,
  stageBoost = 0,
  forceFinal = false,
  bonusLevel = 0,
  explicitLevelBase = null,
  teamLevelBonus = 0,
  useStarterArchetypes = null,
  requireEvolution = null,
}) {
  if (count <= 0) return [];
  const rng = createSeededRng(hashSeed(`${seedKey}:${format}:${floorNumber}:${party.length}`));
  const mustHaveEvolution =
    typeof requireEvolution === 'boolean'
      ? requireEvolution
      : party.length === 0 && floorNumber === 1;
  const ownedLines = new Set([...party.map((m) => m.lineId), ...(excludeLineIds || [])]);
  const ownedDexKeys = new Set(
    [...party.map((m) => getLineDexKey(m.lineId)), ...(excludeLineIds || []).map((id) => getLineDexKey(id))]
      .filter(Boolean)
  );
  // Pool do jogador nunca oferece Pokémon lendários, míticos, Ultra Beasts ou Paradoxos
  let available = ROGUELIKE_EVOLUTION_LINES.filter(
    (line) =>
      !isRestrictedLegendaryLine(line) &&
      !isRareLegendaryLine(line) &&
      (!mustHaveEvolution || hasEvolutionLine(line)) &&
      floorNumber >= getPlayerLineMinFloor(line) &&
      !ownedLines.has(line.lineId) &&
      !ownedDexKeys.has(getLineDexKey(line))
  );
  if (available.length < count) {
    const strictlyOwned = new Set(party.map((m) => m.lineId));
    const strictlyOwnedDex = new Set(party.map((m) => getLineDexKey(m.lineId)).filter(Boolean));
    available = ROGUELIKE_EVOLUTION_LINES.filter(
      (line) =>
        !isRestrictedLegendaryLine(line) &&
        !isRareLegendaryLine(line) &&
        (!mustHaveEvolution || hasEvolutionLine(line)) &&
        floorNumber >= getPlayerLineMinFloor(line) &&
        !strictlyOwned.has(line.lineId) &&
        !strictlyOwnedDex.has(getLineDexKey(line))
    );
  }

  const allowRareLegendaryThisDraft = false;
  const rareLegendarySlotIndex = -1;
  let rareLegendaryOffered = 0;

  const chosenEntries = [];
  const chosenDexKeys = new Set();
  const chosenPrimaryTypes = new Set();
  const stageOpts = { forceFinalFloor, stageBoost, forceFinal };
  const applyStarterArchetypes =
    typeof useStarterArchetypes === 'boolean'
      ? useStarterArchetypes
      : party.length === 0 && count === 6;

  if (applyStarterArchetypes) {
    const slotArchetypes =
      format === 'singles'
        ? SINGLES_STARTER_ARCHETYPE_SLOT_ORDER
        : DOUBLES_STARTER_ARCHETYPE_SLOT_ORDER;
    for (let i = 0; i < count; i++) {
      const archetype = slotArchetypes[i] || 'random';
      const baseRemaining = available.filter(
        (l) =>
          !chosenEntries.some((c) => c.line.lineId === l.lineId) &&
          !chosenDexKeys.has(getLineDexKey(l))
      );
      if (baseRemaining.length === 0) break;
      const canOfferRare = allowRareLegendaryThisDraft && rareLegendaryOffered < 1;
      const rarityFiltered = baseRemaining.filter((l) => canOfferRare || !isRareLegendaryLine(l));
      const remaining = rarityFiltered.length > 0 ? rarityFiltered : baseRemaining;

      const evaluated = remaining.map((line) => ({
        line,
        ...evaluateStarterArchetype(line, format, archetype),
      }));
      const maxTier = evaluated.reduce((acc, item) => Math.max(acc, item.tier), 0);
      const topCandidates = evaluated.filter((item) => item.tier === maxTier);

      let best = null;
      let bestScore = -Infinity;
      for (const candidate of topCandidates) {
        const stageIdx = getRecruitStageForFloor(candidate.line, floorNumber, stageOpts);
        const stage = resolveStageFromLine(candidate.line, stageIdx);
        const sp = Dex.species.get(stage.species);
        const primaryType = sp?.types?.[0] || 'Normal';
        let score = rng() * 2.0;
        if (!chosenPrimaryTypes.has(primaryType)) score += 1.5;
        if (score > bestScore) {
          bestScore = score;
          best = candidate;
        }
      }

      if (best) {
        const preferredSetIndex =
          best.matchingSetIndices.length > 0
            ? best.matchingSetIndices[Math.floor(rng() * best.matchingSetIndices.length)]
            : null;
        chosenEntries.push({ line: best.line, preferredSetIndex });
        if (isRareLegendaryLine(best.line)) rareLegendaryOffered += 1;
        const dk = getLineDexKey(best.line);
        if (dk) chosenDexKeys.add(dk);
        const stageIdx = getRecruitStageForFloor(best.line, floorNumber, stageOpts);
        const stage = resolveStageFromLine(best.line, stageIdx);
        const sp = Dex.species.get(stage.species);
        if (sp?.types?.[0]) chosenPrimaryTypes.add(sp.types[0]);
      }
    }

    // Fisher-Yates para não expor ordem fixa dos arquétipos
    for (let i = chosenEntries.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = chosenEntries[i];
      chosenEntries[i] = chosenEntries[j];
      chosenEntries[j] = tmp;
    }
  } else {
    const roleCount = { physical: 0, special: 0, bulky: 0, support: 0 };
    for (const m of party) {
      const line = getEvolutionLine(m.lineId);
      if (line && roleCount[line.role] !== undefined) {
        roleCount[line.role] += 1;
      }
    }

    const sortedRoles = Object.keys(roleCount).sort((a, b) => {
      if (roleCount[a] !== roleCount[b]) return roleCount[a] - roleCount[b];
      return rng() - 0.5;
    });

    for (let i = 0; i < count; i++) {
      const preferredRole = sortedRoles[i % sortedRoles.length];
      const baseRemaining = available.filter(
        (l) =>
          !chosenEntries.some((c) => c.line.lineId === l.lineId) &&
          !chosenDexKeys.has(getLineDexKey(l))
      );
      if (baseRemaining.length === 0) break;
      const canOfferRare = allowRareLegendaryThisDraft && rareLegendaryOffered < 1;
      const rareSlotMatches =
        canOfferRare && i === rareLegendarySlotIndex
          ? baseRemaining.filter((l) => isRareLegendaryLine(l))
          : [];
      const rarityFiltered =
        rareSlotMatches.length > 0
          ? rareSlotMatches
          : baseRemaining.filter((l) => canOfferRare || !isRareLegendaryLine(l));
      const remaining = rarityFiltered.length > 0 ? rarityFiltered : baseRemaining;

      let best = null;
      let bestScore = -Infinity;
      for (const line of remaining) {
        const stageIdx = getRecruitStageForFloor(line, floorNumber, stageOpts);
        const stage = resolveStageFromLine(line, stageIdx);
        const sp = Dex.species.get(stage.species);
        const primaryType = sp?.types?.[0] || 'Normal';
        let score = rng() * 2.0;
        if (line.role === preferredRole) score += 2.5;
        if (!chosenPrimaryTypes.has(primaryType)) score += 1.8;
        if (score > bestScore) {
          bestScore = score;
          best = line;
        }
      }

      if (best) {
        chosenEntries.push({ line: best, preferredSetIndex: null });
        if (isRareLegendaryLine(best)) rareLegendaryOffered += 1;
        const dk = getLineDexKey(best);
        if (dk) chosenDexKeys.add(dk);
        const stageIdx = getRecruitStageForFloor(best, floorNumber, stageOpts);
        const stage = resolveStageFromLine(best, stageIdx);
        const sp = Dex.species.get(stage.species);
        if (sp?.types?.[0]) chosenPrimaryTypes.add(sp.types[0]);
      }
    }
  }

  const usedChoiceItemIds = new Set(
    resolveUniqueTeamBuilds(party, format).map(({ resolved }) => Dex.toID(resolved.item))
  );

  return chosenEntries.map(({ line, preferredSetIndex }, idx) => {
    const stageIndex = getRecruitStageForFloor(line, floorNumber, stageOpts);
    const branches = getStageBranches(line, stageIndex);
    const branchId =
      branches.length > 0 ? branches[Math.floor(rng() * branches.length)].branchId : null;
    const setIndex =
      typeof preferredSetIndex === 'number' ? preferredSetIndex : Math.floor(rng() * 2);
    const levelOffset = Number(bonusLevel) || 0;
    const memberDraft = {
      lineId: line.lineId,
      stageIndex,
      branchId,
      setIndex,
      battlesWon: 0,
      levelOffset,
    };
    const resolved = getBuildForMember(memberDraft, format);
    const chosenAbility = resolved?.stage?.species
      ? pickRandomRegularAbilityForSpecies(resolved.stage.species, rng, format, resolved.ability)
      : null;
    const chosenNature = pickRandomNature(rng, resolved?.nature || null);
    let chosenItem = resolved?.item || 'Sitrus Berry';
    const itemId = Dex.toID(chosenItem);
    if (resolved && (!itemId || usedChoiceItemIds.has(itemId))) {
      chosenItem = pickSafeUniqueItemForBuild(memberDraft, resolved, usedChoiceItemIds);
    }
    usedChoiceItemIds.add(Dex.toID(chosenItem));

    const preview = buildMemberPreview(
      {
        ...memberDraft,
        customItem: chosenItem,
        customAbility: chosenAbility,
        customNature: chosenNature,
      },
      format,
      { explicitLevelBase, teamLevelBonus, overrideItem: chosenItem }
    );
    return {
      choiceId: `${line.lineId}-s${stageIndex}${branchId ? `-${branchId}` : ''}-v${setIndex}-${idx}`,
      lineId: line.lineId,
      stageIndex,
      branchId,
      setIndex,
      levelOffset,
      customItem: chosenItem,
      customAbility: chosenAbility,
      customNature: chosenNature,
      preview,
    };
  });
}

export function buildPendingEvolutionEntryForMember(
  member,
  partyIndex,
  targetStage,
  format = 'singles',
  overrideBattlesWon = null
) {
  const line = getEvolutionLine(member?.lineId);
  if (!line) return null;
  const prevStage = Math.max(0, Math.min(line.stages.length - 1, member.stageIndex || 0));
  const maxStage = line.stages.length - 1;
  const safeTargetStage = Math.max(prevStage, Math.min(maxStage, Number(targetStage) || prevStage));
  if (safeTargetStage <= prevStage) return null;

  const nextBattles =
    typeof overrideBattlesWon === 'number' ? overrideBattlesWon : member.battlesWon || 0;
  const branches = getStageBranches(line, safeTargetStage);
  const fromStageObj = resolveStageFromLine(line, prevStage, member.branchId);
  const currentPreview = buildMemberPreview(member, format);
  const existingMoves = currentPreview?.moves || [];
  const fromSp = Dex.species.get(fromStageObj.species);
  const isBranched = branches.length > 0 && !member.branchId;

  const buildOptionPreview = (branchIdVal) => {
    const effectiveBranchId = branchIdVal === '__linear__' ? null : branchIdVal;
    const toStageObj = resolveStageFromLine(line, safeTargetStage, effectiveBranchId);
    const targetBuild = format === 'doubles' ? toStageObj.doubles : toStageObj.singles;
    const preservedMoves = sanitizeCustomMovesForStage(
      toStageObj.species,
      existingMoves,
      targetBuild.moves
    );
    const nextCustomItem =
      member.customItem === TOWER_ITEMLESS_SENTINEL
        ? TOWER_ITEMLESS_SENTINEL
        : member.customItem || currentPreview?.item || TOWER_ITEMLESS_SENTINEL;
    const nextCustomAbility = resolveEvolvedCustomAbility(
      fromStageObj.species,
      toStageObj.species,
      member.customAbility || currentPreview?.ability || null,
      format,
      `${member.lineId}:${safeTargetStage}:${effectiveBranchId || ''}`
    );
    return buildMemberPreview(
      {
        ...member,
        stageIndex: safeTargetStage,
        branchId: effectiveBranchId,
        battlesWon: nextBattles,
        customItem: nextCustomItem,
        customMoves: preservedMoves,
        customAbility: nextCustomAbility,
      },
      format
    );
  };

  const buildOptionEntry = (branchIdVal) => {
    const preview = buildOptionPreview(branchIdVal);
    const isFinal = safeTargetStage >= maxStage;
    const freeSignatureMoves =
      isFinal && preview
        ? getSignatureMovesForFinalSpecies(
            preview.species,
            fromStageObj.species,
            preview.moves || [],
            format,
            3
          ).map((m) => m.name)
        : [];
    return {
      branchId: branchIdVal,
      preview,
      freeSignatureMoves,
    };
  };

  const options = isBranched
    ? branches.map(({ branchId }) => buildOptionEntry(branchId))
    : [buildOptionEntry(member.branchId || '__linear__')];

  return {
    partyIndex,
    lineId: member.lineId,
    fromSpecies: fromStageObj.species,
    fromSpriteId:
      fromSp?.exists && fromSp.spriteid ? fromSp.spriteid : fromStageObj.species.toLowerCase(),
    fromDexNum: fromSp?.exists ? fromSp.num : 0,
    targetStageIndex: safeTargetStage,
    isBranched,
    autoTriggeredByFloor7: false,
    options,
  };
}

/**
 * Aplica XP de vitória à equipe atual e identifica evoluções OPCIONAIS elegíveis.
 * - Os Pokémon do jogador NUNCA evoluem automaticamente (nem no Andar 7, que se aplica aos inimigos).
 * - Sempre que um Pokémon atinge o marco de batalhas/andar (ou o marco antecipado por Augment),
 *   ele entra em `pendingBranchEvolutions` (tanto evoluções lineares quanto ramificadas) para que
 *   o jogador escolha se deseja evoluir ou manter a forma atual.
 */
export function advancePartyEvolutions({
  party = [],
  clearedFloor = 1,
  format = 'singles',
  forceFinalFloor = 9,
}) {
  const evolutions = [];
  const pendingBranchEvolutions = [];
  const safeForceFinalFloor = Math.max(1, Number(forceFinalFloor) || 9);
  // Augments que antecipam a forma final (< 9) liberam a evolução final opcional mais cedo
  const augmentUnlocksFinal = safeForceFinalFloor < 9 && clearedFloor >= safeForceFinalFloor - 1;

  const nextParty = party.map((member, partyIndex) => {
    const line = getEvolutionLine(member.lineId);
    if (!line) return member;

    const prevStage = Math.max(0, Math.min(line.stages.length - 1, member.stageIndex || 0));
    const maxStage = line.stages.length - 1;
    const nextBattles = (member.battlesWon || 0) + 1;
    let targetStage = prevStage;

    if (prevStage < maxStage) {
      if (augmentUnlocksFinal) {
        targetStage = maxStage;
      } else {
        const req = getEvolutionStageRequirement(line, prevStage);
        if (req && (nextBattles >= req.requiredBattles || clearedFloor >= req.requiredClearedFloor)) {
          targetStage = prevStage + 1;
        }
      }
    }

    if (targetStage > prevStage) {
      const entry = buildPendingEvolutionEntryForMember(
        member,
        partyIndex,
        targetStage,
        format,
        nextBattles
      );
      if (entry) pendingBranchEvolutions.push(entry);
    }

    return {
      ...member,
      battlesWon: nextBattles,
    };
  });

  return { nextParty, evolutions, pendingBranchEvolutions };
}

function getLineFinalBst(line) {
  const maxIdx = line.stages.length - 1;
  const branches = getStageBranches(line, maxIdx);
  if (branches.length > 0) {
    return Math.max(...branches.map((b) => Dex.species.get(b.stage.species)?.bst || 500));
  }
  const sp = Dex.species.get(line.stages[maxIdx].species);
  return sp?.bst || 500;
}

/**
 * Gera a equipe do chefe do andar escalada progressivamente em dificuldade na Torre Roguelike:
 * - Andar 1: 4 Pokémon Base (4v4)
 * - Andar 2: 5 Pokémon Base (5v5)
 * - Andar 3: 6 Pokémon (2 Interm. + 4 Base)
 * - Andar 4: 6 Pokémon (4 Interm. + 2 Base)
 * - Andar 5 (Marco): 6 Pokémon (2 Finais + 4 Interm.)
 * - Andar 6: 6 Pokémon (4 Finais + 2 Interm.)
 * - Andares 7–15: 6 Pokémon 100% ESTÁGIO FINAL (zero Pokémon não evoluídos),
 *   escalando BST médio e variedade de movesets competitivos até o topo (Andar 15).
 */
/**
 * Detecta se a equipe do jogador é efetivamente mono-tipo (mesmo tipo presente
 * em pelo menos 4 membros ou em 2/3+ do time).
 */
export function detectTeamMonoType(party, format = 'singles') {
  if (!Array.isArray(party) || party.length < 3) return null;
  const counts = new Map();
  let validMembers = 0;

  for (const member of party) {
    if (!member) continue;
    let speciesName = member.species || '';
    if (!speciesName && member.lineId) {
      const line = getEvolutionLine(member.lineId);
      if (line) {
        const stage = resolveStageFromLine(line, Number(member.stageIndex) || 0, member.branchId);
        speciesName = stage?.species || '';
      }
    }
    if (!speciesName) continue;

    let sp = Dex.species.get(speciesName);
    if (member.customItem && member.customItem !== TOWER_ITEMLESS_SENTINEL) {
      const megaSp = getMegaFormInfoForItem(speciesName, member.customItem);
      if (megaSp?.exists) sp = megaSp;
    }
    if (!sp?.exists || !Array.isArray(sp.types)) continue;
    validMembers += 1;
    const seen = new Set();
    for (const t of sp.types) {
      if (seen.has(t)) continue;
      seen.add(t);
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }

  if (validMembers < 3) return null;
  const threshold = Math.max(3, Math.min(validMembers, Math.ceil(validMembers * 0.67)));
  let bestType = null;
  let bestCount = 0;
  for (const [typeName, count] of counts.entries()) {
    if (count >= threshold && count > bestCount) {
      bestType = typeName;
      bestCount = count;
    }
  }
  void format;
  return bestType;
}

/**
 * Retorna true quando dois tipos mono-tipo são incompatíveis para confronto na Torre:
 * - Mesmo tipo (espelho: ex. Grama vs Grama)
 * - Desvantagem/vantagem direta de 2x em qualquer direção (ex. Grama vs Fogo ou Fogo vs Grama)
 */
export function areMonoTypesIncompatible(typeA, typeB) {
  if (!typeA || !typeB) return false;
  if (typeA === typeB) return true;
  const defA = Dex.types.get(typeA);
  const defB = Dex.types.get(typeB);
  if (!defA?.exists || !defB?.exists) return false;
  // damageTaken[attackingType] === 1 significa super efetivo (2x)
  const bHitsASuper = defA.damageTaken?.[typeB] === 1;
  const aHitsBSuper = defB.damageTaken?.[typeA] === 1;
  return Boolean(bHitsASuper || aHitsBSuper);
}

export function buildRoguelikeBossForFloor({
  floorNumber = 1,
  format = 'singles',
  seedKey = '',
  excludeLineIds = [],
  transformMembers = null,
  explicitLevelBase = null,
  teamLevelBonus = 0,
  tier = 'normal',
  laneIndex = null,
  allowMega = undefined,
  playerParty = null,
}) {
  const effectiveTier =
    tier === 'milestone'
      ? 'milestone'
      : TOWER_ENEMY_TIERS.includes(tier)
        ? tier
        : 'normal';
  const tierConfig = TOWER_ENEMY_TIER_CONFIG[effectiveTier] || TOWER_ENEMY_TIER_CONFIG.normal;
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const tierSalt =
    effectiveTier === 'normal' || effectiveTier === 'milestone' ? '' : `:t-${effectiveTier}`;
  const laneSalt = typeof laneIndex === 'number' && effectiveTier !== 'milestone' ? `:l-${laneIndex}` : '';
  const rng = createSeededRng(
    hashSeed(`boss:${seedKey}:${normalizedFormat}:f${floorNumber}${tierSalt}${laneSalt}`)
  );
  const teamSize = Math.min(6, Math.max(4, floorNumber + 3));
  const excluded = new Set(excludeLineIds);
  const baseRolePools =
    normalizedFormat === 'singles'
      ? effectiveTier === 'hard'
        ? [
            ['bulky', 'physical', 'special', 'physical', 'support', 'special'],
            ['physical', 'bulky', 'special', 'bulky', 'physical', 'special'],
            ['special', 'physical', 'bulky', 'support', 'special', 'physical'],
          ]
        : effectiveTier === 'easy'
          ? [
              ['bulky', 'physical', 'special', 'support', 'bulky', 'physical'],
              ['physical', 'special', 'bulky', 'support', 'physical', 'special'],
            ]
          : [
              ['physical', 'bulky', 'special', 'support', 'physical', 'special'],
              ['bulky', 'special', 'physical', 'support', 'bulky', 'special'],
            ]
      : effectiveTier === 'hard'
        ? [
            ['support', 'physical', 'special', 'support', 'bulky', 'special'],
            ['special', 'support', 'bulky', 'physical', 'support', 'special'],
            ['physical', 'support', 'special', 'bulky', 'physical', 'support'],
          ]
        : effectiveTier === 'easy'
          ? [
              ['support', 'bulky', 'physical', 'special', 'support', 'bulky'],
              ['bulky', 'support', 'special', 'physical', 'bulky', 'support'],
            ]
          : [
              ['support', 'special', 'physical', 'bulky', 'support', 'physical'],
              ['physical', 'support', 'special', 'bulky', 'special', 'support'],
            ];
  const roleOrder = baseRolePools[Math.floor(rng() * baseRolePools.length)];

  let pickedMembers = [];
  const usedLineIds = new Set();
  const usedDexKeys = new Set();
  const excludedDexKeys = new Set(
    excludeLineIds.map((id) => getLineDexKey(id)).filter(Boolean)
  );
  const typeCounts = new Map();
  const maxDragons = floorNumber <= 3 ? 1 : 2;
  const maxSameType = 2;

  const getLineFinalTypes = (line) => {
    const maxIdx = line.stages.length - 1;
    const branches = getStageBranches(line, maxIdx);
    if (branches.length > 0) {
      const types = new Set();
      for (const { stage } of branches) {
        const sp = Dex.species.get(stage?.species || '');
        if (Array.isArray(sp?.types)) {
          for (const t of sp.types) types.add(t);
        }
      }
      return types.size > 0 ? Array.from(types) : ['Normal'];
    }
    const sp = Dex.species.get(line.stages[maxIdx]?.species || '');
    return Array.isArray(sp?.types) ? sp.types : ['Normal'];
  };

  const violatesTypeCap = (line) => {
    const types = getLineFinalTypes(line);
    for (const t of types) {
      const count = typeCounts.get(t) || 0;
      const cap = t === 'Dragon' ? maxDragons : maxSameType;
      if (count >= cap) return true;
    }
    return false;
  };

  const weightedPick = (pool) => {
    if (!pool || pool.length === 0) return null;
    if (pool.length === 1) return pool[0];
    const weights = pool.map((cand) => {
      const bst = getLineFinalBst(cand);
      if (effectiveTier === 'easy') {
        // Prefere levemente faixas 430–530 mantendo grande variedade
        return bst <= 500 ? 1.5 : bst <= 545 ? 1.0 : 0.45;
      }
      if (effectiveTier === 'hard') {
        // Suaviza o peso de BST para impedir que Dragões 600 BST monopolizem o time
        const clamped = Math.min(575, Math.max(460, bst));
        const baseW = 0.6 + ((clamped - 460) / 115) * 1.4;
        return getLineFinalTypes(cand).includes('Dragon') ? baseW * 0.55 : baseW;
      }
      // Normal / Marco: distribuição ampla com leve viés positivo nos andares altos
      if (floorNumber >= 9) {
        return bst >= 510 ? 1.25 : 0.85;
      }
      return 1.0;
    });
    const total = weights.reduce((acc, w) => acc + w, 0);
    if (total <= 0) return pool[Math.floor(rng() * pool.length)];
    let roll = rng() * total;
    for (let k = 0; k < pool.length; k++) {
      roll -= weights[k];
      if (roll <= 0) return pool[k];
    }
    return pool[pool.length - 1];
  };

  // Andares 1-9: proibido Pokémon de estágio único ou já completamente evoluído (somente no Andar 10+)
  const eligibleEnemyExtra =
    floorNumber >= 10
      ? TOWER_ENEMY_EXTRA_LINES.filter((l) => floorNumber >= Math.max(1, Number(l.minFloor) || 1))
      : [];
  const rawPool =
    eligibleEnemyExtra.length > 0
      ? [...ROGUELIKE_EVOLUTION_LINES, ...eligibleEnemyExtra]
      : ROGUELIKE_EVOLUTION_LINES;
  const fullEnemyPool =
    floorNumber < 10
      ? rawPool.filter(
          (l) => l.stages.length >= 2 && (floorNumber >= 3 || !isDeferredUntilFloor3(l))
        )
      : rawPool;

  const playerMonoType = detectTeamMonoType(playerParty, format);
  const isLineIncompatibleWithPlayerMono = (line) => {
    if (!playerMonoType) return false;
    const types = getLineFinalTypes(line);
    return types.some((t) => areMonoTypesIncompatible(t, playerMonoType));
  };

  for (let i = 0; i < teamSize; i++) {
    const desiredRole = roleOrder[i % roleOrder.length];
    // Reserva vagas preferenciais para o elenco exclusivo de inimigos apenas a partir do Andar 10
    const preferEnemyExclusive =
      eligibleEnemyExtra.length > 0 && floorNumber >= 10 && (i === 0 || i === 2 || i === 4);
    const sourcePool = preferEnemyExclusive ? eligibleEnemyExtra : fullEnemyPool;

    let candidates = sourcePool.filter(
      (l) =>
        !usedLineIds.has(l.lineId) &&
        !usedDexKeys.has(getLineDexKey(l)) &&
        !excluded.has(l.lineId) &&
        !excludedDexKeys.has(getLineDexKey(l))
    );
    if (candidates.length === 0) {
      candidates = fullEnemyPool.filter(
        (l) =>
          !usedLineIds.has(l.lineId) &&
          !usedDexKeys.has(getLineDexKey(l)) &&
          !excluded.has(l.lineId) &&
          !excludedDexKeys.has(getLineDexKey(l))
      );
    }
    if (candidates.length === 0) {
      candidates = fullEnemyPool.filter(
        (l) => !usedLineIds.has(l.lineId) && !usedDexKeys.has(getLineDexKey(l))
      );
    }

    // Nos andares 5-9, prioriza fortemente linhas de 3 estágios (para usar formas intermediárias verdadeiras)
    let tierFilteredCandidates = candidates;
    if (floorNumber >= 5 && floorNumber <= 9) {
      const threeStageCandidates = candidates.filter((l) => l.stages.length >= 3);
      if (threeStageCandidates.length >= 2) {
        tierFilteredCandidates = threeStageCandidates;
      }
    }

    // Proteção mono-tipo: evita espelho ou hard-counter contra equipe mono-tipo do jogador
    if (playerMonoType) {
      const monoSafeCandidates = tierFilteredCandidates.filter(
        (l) => !isLineIncompatibleWithPlayerMono(l)
      );
      if (monoSafeCandidates.length > 0) {
        tierFilteredCandidates = monoSafeCandidates;
      }
    }

    const diverseCandidates = tierFilteredCandidates.filter((l) => !violatesTypeCap(l));
    const basePool = diverseCandidates.length > 0 ? diverseCandidates : tierFilteredCandidates;
    const roleMatches = basePool.filter((l) => l.role === desiredRole);
    const pool = roleMatches.length > 0 ? roleMatches : basePool;

    const chosen = weightedPick(pool);
    if (!chosen) break;

    usedLineIds.add(chosen.lineId);
    const chosenDexKey = getLineDexKey(chosen);
    if (chosenDexKey) usedDexKeys.add(chosenDexKey);
    for (const t of getLineFinalTypes(chosen)) {
      typeCounts.set(t, (typeCounts.get(t) || 0) + 1);
    }

    const maxIdx = chosen.stages.length - 1;
    let stageIndex = 0;
    if (floorNumber <= 4) {
      // Andares 1-4: exclusivamente formas base (nunca evoluídas)
      stageIndex = 0;
    } else if (floorNumber <= 9) {
      // Andares 5-9: apenas formas intermediárias / pré-evoluções (nunca estágio final)
      stageIndex = maxIdx >= 2 ? 1 : 0;
    } else {
      // Andar 10+: 100% Pokémon completamente evoluídos!
      stageIndex = maxIdx;
    }

    const branches = getStageBranches(chosen, stageIndex);
    const branchId =
      branches.length > 0 ? branches[Math.floor(rng() * branches.length)].branchId : null;
    const setIndex = floorNumber === 1 && effectiveTier !== 'hard' ? 0 : Math.floor(rng() * 2);

    pickedMembers.push({
      lineId: chosen.lineId,
      stageIndex,
      branchId,
      setIndex,
      battlesWon: 0,
      forbidProtect: true,
    });
  }

  if (typeof transformMembers === 'function') {
    const transformed = transformMembers(pickedMembers);
    if (Array.isArray(transformed) && transformed.length > 0) {
      pickedMembers = transformed;
    }
  }

  // Mega Evoluções na Torre para chefes e treinadores com formas finais (Andares 10 a 15)
  const effectiveAllowMega = allowMega === undefined ? floorNumber >= 10 : Boolean(allowMega);
  let megaAce = null;
  if (!effectiveAllowMega || floorNumber < 10) {
    pickedMembers = pickedMembers.map((m) => {
      if (m.customItem && getTowerMegaStoneByName(m.customItem)) {
        return { ...m, customItem: null };
      }
      return m;
    });
  } else {
    const findFinalMegaCandidate = (members) => {
      for (let idx = 0; idx < members.length; idx++) {
        const m = members[idx];
        const line = getEvolutionLine(m.lineId);
        if (!line) continue;
        const maxIdx = line.stages.length - 1;
        if ((Number(m.stageIndex) || 0) < maxIdx) continue;
        const built = getBuildForMember(m, format, { forbidProtect: true });
        if (!built) continue;
        const stone = findBossMegaStoneForSpecies(built.stage.species, {
          moves: built.moves,
          ability: built.ability,
          nature: built.nature,
        });
        if (stone) return { idx, stone, species: built.stage.species };
      }
      return null;
    };

    let candidate = findFinalMegaCandidate(pickedMembers);
    if (!candidate) {
      const rawMegaLines = fullEnemyPool.filter((l) => {
        if (usedLineIds.has(l.lineId) || usedDexKeys.has(getLineDexKey(l))) return false;
        const maxIdx = l.stages.length - 1;
        const branches = getStageBranches(l, maxIdx);
        if (branches.length > 0) {
          return branches.some((b) => Boolean(findBossMegaStoneForSpecies(b.stage.species)));
        }
        return Boolean(findBossMegaStoneForSpecies(l.stages[maxIdx]?.species));
      });
      const safeMegaLines = playerMonoType
        ? rawMegaLines.filter((l) => !isLineIncompatibleWithPlayerMono(l))
        : rawMegaLines;
      const megaLines = safeMegaLines.length > 0 ? safeMegaLines : rawMegaLines;
      if (megaLines.length > 0) {
        const pickedMegaLine = megaLines[Math.floor(rng() * megaLines.length)];
        const maxIdx = pickedMegaLine.stages.length - 1;
        const branches = getStageBranches(pickedMegaLine, maxIdx);
        let branchId = null;
        if (branches.length > 0) {
          const megaBranch = branches.find((b) => Boolean(findBossMegaStoneForSpecies(b.stage.species)));
          branchId = megaBranch ? megaBranch.branchId : branches[0].branchId;
        }
        const replaceIdx = Math.max(
          0,
          pickedMembers.findIndex((m) => {
            const l = getEvolutionLine(m.lineId);
            return l && (Number(m.stageIndex) || 0) >= l.stages.length - 1;
          })
        );
        pickedMembers = pickedMembers.map((m, idx) =>
          idx === replaceIdx
            ? {
                lineId: pickedMegaLine.lineId,
                stageIndex: maxIdx,
                branchId,
                setIndex: Math.floor(rng() * 2),
                battlesWon: 0,
                forbidProtect: true,
              }
            : m
        );
        candidate = findFinalMegaCandidate(pickedMembers);
      }
    }

    if (candidate) {
      pickedMembers = pickedMembers.map((m, idx) =>
        idx === candidate.idx ? { ...m, customItem: candidate.stone.name } : m
      );
      megaAce = {
        species: candidate.species,
        stoneName: candidate.stone.name,
        megaStone: candidate.stone.name,
        megaFormSpecies: candidate.stone.megaFormSpecies,
      };
    }
  }

  const effectiveTeamLevelBonus =
    explicitLevelBase !== null && floorNumber >= 6
      ? teamLevelBonus + tierConfig.levelDelta
      : teamLevelBonus;

  const pokePasteText = buildRoguelikePartyPokePaste(pickedMembers, format, {
    explicitLevelBase,
    teamLevelBonus: effectiveTeamLevelBonus,
  });
  const preview = buildRoguelikePartyPreviews(pickedMembers, format, {
    explicitLevelBase,
    teamLevelBonus: effectiveTeamLevelBonus,
  });
  const baseSummary = computeEnemyTeamSummary(pickedMembers, format, 6);
  const summary = {
    ...baseSummary,
    hasMegaAce: Boolean(megaAce),
    megaAce,
  };

  return {
    tier: effectiveTier,
    tierLabel: tierConfig.label,
    rewardMultiplier: tierConfig.rewardMultiplier,
    difficulty: tierConfig.difficulty,
    difficultyLabel: tierConfig.difficultyLabel,
    difficultyNote: tierConfig.difficultyNote,
    teamSize: pickedMembers.length,
    members: pickedMembers,
    hasMegaAce: Boolean(megaAce),
    megaAce,
    pokePasteText,
    preview,
    summary,
  };
}
