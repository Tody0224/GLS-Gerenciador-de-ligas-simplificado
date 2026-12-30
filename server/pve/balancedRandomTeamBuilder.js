import showdownPkg from 'pokemon-showdown';
import {
  getLearnsetMoveIdsForSpecies,
  ROGUELIKE_EVOLUTION_LINES,
} from './roguelikeTowerEngine.js';
import { EXTRA_BALANCED_POKEMON_POOL } from './balancedExtraPool.js';
import {
  EXTRA_BALANCED_MEGA_POOL,
} from './balancedMegaOverridesExtra.js';
import {
  MEGA_BUILD_OVERRIDES,
  getMegaBuildOverrideForForm,
} from './megaBuildOverrides.js';
import {
  enforceFormatProtectAndSupportMoves,
  inferBuildAttackBias,
  isItemCompatibleWithSet,
  isMoveCoherentForAutoSet,
  isSpecificSinglesProtectBuild,
  NO_PROTECT_ITEMS,
  resolveCoherentAbilityForSet,
} from './pveSetRules.js';

export { MEGA_BUILD_OVERRIDES, getMegaBuildOverrideForForm };

const { Dex } = showdownPkg;

// ======================================================
// GERADOR DE EQUIPES ALEATÓRIAS BALANCEADAS (NÃO-META)
// Builds individuais coerentes para Singles 6v6 e Doubles VGC
// ======================================================

function createSeededRng(seedInput) {
  let state = (Number(seedInput) >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeedString(text) {
  let h = 2166136261;
  const str = String(text || 'gls-pve');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithRng(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Pool curado com 52 Pokémon variados (fora dos núcleos ultra-meta de VGC/OU)
// Cada entrada possui builds dedicadas e coerentes para Singles e Doubles.
export const BALANCED_POKEMON_POOL = [
  // ---------- PHYSICAL ATTACKERS ----------
  {
    species: 'Lucario',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Justified',
      item: 'Life Orb',
      altItems: ['Focus Sash', 'Expert Belt'],
      teraType: 'Normal',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Close Combat', 'Extreme Speed', 'Meteor Mash', 'Swords Dance'],
    },
    doubles: {
      ability: 'Inner Focus',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Clear Amulet'],
      teraType: 'Normal',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Close Combat', 'Extreme Speed', 'Meteor Mash', 'Protect'],
    },
  },
  {
    species: 'Scizor',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Technician',
      item: 'Choice Band',
      altItems: ['Life Orb', 'Heavy-Duty Boots'],
      teraType: 'Steel',
      nature: 'Adamant',
      evs: '248 HP / 252 Atk / 8 SpD',
      moves: ['Bullet Punch', 'U-turn', 'Close Combat', 'Knock Off'],
    },
    doubles: {
      ability: 'Technician',
      item: 'Clear Amulet',
      altItems: ['Life Orb', 'Metal Coat'],
      teraType: 'Fire',
      nature: 'Adamant',
      evs: '252 HP / 252 Atk / 4 SpD',
      moves: ['Bullet Punch', 'Pounce', 'Close Combat', 'Protect'],
    },
  },
  {
    species: 'Weavile',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Pressure',
      item: 'Heavy-Duty Boots',
      altItems: ['Life Orb', 'Focus Sash'],
      teraType: 'Ice',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Triple Axel', 'Knock Off', 'Ice Shard', 'Swords Dance'],
    },
    doubles: {
      ability: 'Pressure',
      item: 'Focus Sash',
      altItems: ['Never-Melt Ice', 'Life Orb'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Fake Out', 'Icicle Crash', 'Knock Off', 'Protect'],
    },
  },
  {
    species: 'Flygon',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Levitate',
      item: 'Choice Scarf',
      altItems: ['Life Orb', 'Loaded Dice'],
      teraType: 'Ground',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Earthquake', 'Outrage', 'U-turn', 'Stone Edge'],
    },
    doubles: {
      ability: 'Levitate',
      item: 'Clear Amulet',
      altItems: ['Soft Sand', 'Life Orb'],
      teraType: 'Steel',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Scorching Sands', 'Dragon Claw', 'Rock Slide', 'Protect'],
    },
  },
  {
    species: 'Krookodile',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Intimidate',
      item: 'Choice Scarf',
      altItems: ['Rocky Helmet', 'Expert Belt'],
      teraType: 'Dark',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Earthquake', 'Knock Off', 'Close Combat', 'Stone Edge'],
    },
    doubles: {
      ability: 'Intimidate',
      item: 'Assault Vest',
      altItems: ['Choice Scarf', 'Soft Sand'],
      teraType: 'Poison',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['High Horsepower', 'Knock Off', 'Rock Slide', 'Close Combat'],
    },
  },
  {
    species: 'Heracross',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Guts',
      item: 'Flame Orb',
      altItems: ['Choice Scarf', 'Life Orb'],
      teraType: 'Normal',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Close Combat', 'Megahorn', 'Facade', 'Knock Off'],
    },
    doubles: {
      ability: 'Guts',
      item: 'Flame Orb',
      altItems: ['Clear Amulet', 'Focus Sash'],
      teraType: 'Water',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Close Combat', 'Megahorn', 'Facade', 'Protect'],
    },
  },
  {
    species: 'Mamoswine',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Thick Fat',
      item: 'Life Orb',
      altItems: ['Focus Sash', 'Never-Melt Ice'],
      teraType: 'Ice',
      nature: 'Adamant',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Icicle Crash', 'Earthquake', 'Ice Shard', 'Knock Off'],
    },
    doubles: {
      ability: 'Oblivious',
      item: 'Focus Sash',
      altItems: ['Never-Melt Ice', 'Clear Amulet'],
      teraType: 'Grass',
      nature: 'Adamant',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Icicle Crash', 'High Horsepower', 'Ice Shard', 'Protect'],
    },
  },
  {
    species: 'Infernape',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Iron Fist',
      item: 'Choice Band',
      altItems: ['Life Orb', 'Expert Belt'],
      teraType: 'Fire',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Flare Blitz', 'Close Combat', 'U-turn', 'Mach Punch'],
    },
    doubles: {
      ability: 'Blaze',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Charcoal'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Fake Out', 'Flare Blitz', 'Close Combat', 'Protect'],
    },
  },
  {
    species: 'Staraptor',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Reckless',
      item: 'Choice Scarf',
      altItems: ['Choice Band', 'Heavy-Duty Boots'],
      teraType: 'Flying',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Brave Bird', 'Double-Edge', 'Close Combat', 'U-turn'],
    },
    doubles: {
      ability: 'Intimidate',
      item: 'Choice Scarf',
      altItems: ['Sharp Beak', 'Focus Sash'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Brave Bird', 'Close Combat', 'U-turn', 'Final Gambit'],
    },
  },
  {
    species: 'Azumarill',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Huge Power',
      item: 'Choice Band',
      altItems: ['Sitrus Berry', 'Assault Vest'],
      teraType: 'Water',
      nature: 'Adamant',
      evs: '252 HP / 252 Atk / 4 SpD',
      moves: ['Liquidation', 'Play Rough', 'Aqua Jet', 'Knock Off'],
    },
    doubles: {
      ability: 'Huge Power',
      item: 'Sitrus Berry',
      altItems: ['Mystic Water', 'Clear Amulet'],
      teraType: 'Grass',
      nature: 'Adamant',
      evs: '252 HP / 252 Atk / 4 SpD',
      moves: ['Liquidation', 'Play Rough', 'Aqua Jet', 'Protect'],
    },
  },
  {
    species: 'Breloom',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Technician',
      item: 'Focus Sash',
      altItems: ['Loaded Dice', 'Life Orb'],
      teraType: 'Fighting',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Spore', 'Bullet Seed', 'Mach Punch', 'Rock Tomb'],
    },
    doubles: {
      ability: 'Technician',
      item: 'Focus Sash',
      altItems: ['Loaded Dice', 'Clear Amulet'],
      teraType: 'Ghost',
      nature: 'Adamant',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Spore', 'Bullet Seed', 'Mach Punch', 'Protect'],
    },
  },
  {
    species: 'Haxorus',
    role: 'physical',
    power: 3,
    singles: {
      ability: 'Mold Breaker',
      item: 'Loaded Dice',
      altItems: ['Life Orb', 'Lum Berry'],
      teraType: 'Steel',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Dragon Dance', 'Scale Shot', 'Earthquake', 'Iron Head'],
    },
    doubles: {
      ability: 'Mold Breaker',
      item: 'Clear Amulet',
      altItems: ['Life Orb', 'Lum Berry'],
      teraType: 'Steel',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Dragon Claw', 'Stomping Tantrum', 'Iron Head', 'Protect'],
    },
  },
  {
    species: 'Ceruledge',
    role: 'physical',
    power: 3,
    singles: {
      ability: 'Flash Fire',
      item: 'Heavy-Duty Boots',
      altItems: ['Focus Sash', 'Life Orb'],
      teraType: 'Grass',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Swords Dance'],
    },
    doubles: {
      ability: 'Flash Fire',
      item: 'Clear Amulet',
      altItems: ['Charcoal', 'Sitrus Berry'],
      teraType: 'Grass',
      nature: 'Adamant',
      evs: '196 HP / 252 Atk / 60 Spe',
      moves: ['Bitter Blade', 'Shadow Sneak', 'Bulk Up', 'Protect'],
    },
  },
  {
    species: 'Gallade',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Sharpness',
      item: 'Choice Scarf',
      altItems: ['Life Orb', 'Scope Lens'],
      teraType: 'Fighting',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Sacred Sword', 'Psycho Cut', 'Leaf Blade', 'Night Slash'],
    },
    doubles: {
      ability: 'Sharpness',
      item: 'Clear Amulet',
      altItems: ['Scope Lens', 'Focus Sash'],
      teraType: 'Grass',
      nature: 'Adamant',
      evs: '156 HP / 252 Atk / 100 Spe',
      moves: ['Sacred Sword', 'Psycho Cut', 'Wide Guard', 'Protect'],
    },
  },
  {
    species: 'Mimikyu',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Disguise',
      item: 'Life Orb',
      altItems: ['Red Card', 'Spell Tag'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Swords Dance', 'Play Rough', 'Shadow Claw', 'Shadow Sneak'],
    },
    doubles: {
      ability: 'Disguise',
      item: 'Life Orb',
      altItems: ['Mental Herb', 'Spell Tag'],
      teraType: 'Ghost',
      nature: 'Adamant',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Play Rough', 'Shadow Sneak', 'Will-O-Wisp', 'Protect'],
    },
  },
  {
    species: 'Kleavor',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Sharpness',
      item: 'Choice Scarf',
      altItems: ['Focus Sash', 'Heavy-Duty Boots'],
      teraType: 'Bug',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Stone Axe', 'X-Scissor', 'Close Combat', 'U-turn'],
    },
    doubles: {
      ability: 'Sharpness',
      item: 'Focus Sash',
      altItems: ['Clear Amulet', 'Hard Stone'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Stone Axe', 'X-Scissor', 'Close Combat', 'Protect'],
    },
  },
  {
    species: 'Mienshao',
    role: 'physical',
    power: 2,
    singles: {
      ability: 'Regenerator',
      item: 'Choice Scarf',
      altItems: ['Life Orb', 'Expert Belt'],
      teraType: 'Fighting',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Close Combat', 'U-turn', 'Knock Off', 'Triple Axel'],
    },
    doubles: {
      ability: 'Inner Focus',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Clear Amulet'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Fake Out', 'Close Combat', 'Wide Guard', 'Protect'],
    },
  },
  {
    species: 'Electivire',
    role: 'physical',
    power: 1,
    singles: {
      ability: 'Motor Drive',
      item: 'Expert Belt',
      altItems: ['Life Orb', 'Heavy-Duty Boots'],
      teraType: 'Ice',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Supercell Slam', 'Ice Punch', 'Earthquake', 'Volt Switch'],
    },
    doubles: {
      ability: 'Vital Spirit',
      item: 'Safety Goggles',
      altItems: ['Expert Belt', 'Magnet'],
      teraType: 'Grass',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Wild Charge', 'Ice Punch', 'Follow Me', 'Protect'],
    },
  },
  {
    species: 'Arcanine-Hisui',
    role: 'physical',
    power: 3,
    singles: {
      ability: 'Rock Head',
      item: 'Choice Band',
      altItems: ['Heavy-Duty Boots', 'Life Orb'],
      teraType: 'Fire',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Flare Blitz', 'Head Smash', 'Extreme Speed', 'Close Combat'],
    },
    doubles: {
      ability: 'Intimidate',
      item: 'Choice Band',
      altItems: ['Clear Amulet', 'Sitrus Berry'],
      teraType: 'Grass',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Flare Blitz', 'Rock Slide', 'Extreme Speed', 'Psychic Fangs'],
    },
  },
  {
    species: 'Samurott-Hisui',
    role: 'physical',
    power: 3,
    singles: {
      ability: 'Sharpness',
      item: 'Focus Sash',
      altItems: ['Choice Scarf', 'Heavy-Duty Boots'],
      teraType: 'Water',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Ceaseless Edge', 'Razor Shell', 'Aqua Jet', 'Sacred Sword'],
    },
    doubles: {
      ability: 'Sharpness',
      item: 'Focus Sash',
      altItems: ['Mystic Water', 'Assault Vest'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Ceaseless Edge', 'Razor Shell', 'Sacred Sword', 'Protect'],
    },
  },

  // ---------- SPECIAL ATTACKERS ----------
  {
    species: 'Gardevoir',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Trace',
      item: 'Choice Scarf',
      altItems: ['Choice Specs', 'Life Orb'],
      teraType: 'Fairy',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Moonblast', 'Psychic', 'Mystical Fire', 'Trick'],
    },
    doubles: {
      ability: 'Telepathy',
      item: 'Choice Specs',
      altItems: ['Pixie Plate', 'Focus Sash'],
      teraType: 'Fairy',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Dazzling Gleam', 'Moonblast', 'Psychic', 'Mystical Fire'],
    },
  },
  {
    species: 'Chandelure',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Flash Fire',
      item: 'Choice Specs',
      altItems: ['Heavy-Duty Boots', 'Choice Scarf'],
      teraType: 'Fire',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Fire Blast', 'Shadow Ball', 'Energy Ball', 'Trick'],
    },
    doubles: {
      ability: 'Flash Fire',
      item: 'Focus Sash',
      altItems: ['Charcoal', 'Life Orb'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Heat Wave', 'Shadow Ball', 'Trick Room', 'Protect'],
    },
  },
  {
    species: 'Hydreigon',
    role: 'special',
    power: 3,
    singles: {
      ability: 'Levitate',
      item: 'Life Orb',
      altItems: ['Choice Specs', 'Leftovers'],
      teraType: 'Steel',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Draco Meteor', 'Dark Pulse', 'Flash Cannon', 'Nasty Plot'],
    },
    doubles: {
      ability: 'Levitate',
      item: 'Life Orb',
      altItems: ['Safety Goggles', 'Choice Specs'],
      teraType: 'Steel',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Draco Meteor', 'Dark Pulse', 'Heat Wave', 'Protect'],
    },
  },
  {
    species: 'Magnezone',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Analytic',
      item: 'Choice Specs',
      altItems: ['Assault Vest', 'Leftovers'],
      teraType: 'Water',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Thunderbolt', 'Flash Cannon', 'Volt Switch', 'Body Press'],
    },
    doubles: {
      ability: 'Sturdy',
      item: 'Assault Vest',
      altItems: ['Magnet', 'Air Balloon'],
      teraType: 'Flying',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Thunderbolt', 'Flash Cannon', 'Volt Switch', 'Electroweb'],
    },
  },
  {
    species: 'Espeon',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Magic Bounce',
      item: 'Choice Specs',
      altItems: ['Life Orb', 'Twisted Spoon'],
      teraType: 'Fairy',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Psychic', 'Dazzling Gleam', 'Shadow Ball', 'Trick'],
    },
    doubles: {
      ability: 'Magic Bounce',
      item: 'Focus Sash',
      altItems: ['Twisted Spoon', 'Life Orb'],
      teraType: 'Fairy',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Psychic', 'Dazzling Gleam', 'Helping Hand', 'Protect'],
    },
  },
  {
    species: 'Jolteon',
    role: 'special',
    power: 1,
    singles: {
      ability: 'Volt Absorb',
      item: 'Heavy-Duty Boots',
      altItems: ['Choice Specs', 'Life Orb'],
      teraType: 'Ice',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Thunderbolt', 'Volt Switch', 'Shadow Ball', 'Alluring Voice'],
    },
    doubles: {
      ability: 'Volt Absorb',
      item: 'Focus Sash',
      altItems: ['Magnet', 'Life Orb'],
      teraType: 'Fairy',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Thunderbolt', 'Electroweb', 'Alluring Voice', 'Protect'],
    },
  },
  {
    species: 'Primarina',
    role: 'special',
    power: 3,
    singles: {
      ability: 'Liquid Voice',
      item: 'Leftovers',
      altItems: ['Choice Specs', 'Assault Vest'],
      teraType: 'Steel',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Hyper Voice', 'Moonblast', 'Psychic Noise', 'Calm Mind'],
    },
    doubles: {
      ability: 'Liquid Voice',
      item: 'Throat Spray',
      altItems: ['Mystic Water', 'Sitrus Berry'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Hyper Voice', 'Moonblast', 'Haze', 'Protect'],
    },
  },
  {
    species: 'Noivern',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Infiltrator',
      item: 'Heavy-Duty Boots',
      altItems: ['Choice Specs', 'Life Orb'],
      teraType: 'Normal',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Draco Meteor', 'Hurricane', 'Flamethrower', 'Roost'],
    },
    doubles: {
      ability: 'Frisk',
      item: 'Focus Sash',
      altItems: ['Covert Cloak', 'Dragon Fang'],
      teraType: 'Steel',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Draco Meteor', 'Tailwind', 'Super Fang', 'Protect'],
    },
  },
  {
    species: 'Toxtricity',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Punk Rock',
      item: 'Choice Specs',
      altItems: ['Throat Spray', 'Life Orb'],
      teraType: 'Normal',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Overdrive', 'Boomburst', 'Sludge Wave', 'Volt Switch'],
    },
    doubles: {
      ability: 'Punk Rock',
      item: 'Throat Spray',
      altItems: ['Focus Sash', 'Magnet'],
      teraType: 'Normal',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Overdrive', 'Sludge Bomb', 'Snarl', 'Protect'],
    },
  },
  {
    species: 'Armarouge',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Flash Fire',
      item: 'Heavy-Duty Boots',
      altItems: ['Weakness Policy', 'Life Orb'],
      teraType: 'Grass',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Armor Cannon', 'Psyshock', 'Energy Ball', 'Calm Mind'],
    },
    doubles: {
      ability: 'Flash Fire',
      item: 'Safety Goggles',
      altItems: ['Charcoal', 'Life Orb'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Armor Cannon', 'Heat Wave', 'Psychic', 'Wide Guard'],
    },
  },
  {
    species: 'Typhlosion-Hisui',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Frisk',
      item: 'Choice Scarf',
      altItems: ['Heavy-Duty Boots', 'Choice Specs'],
      teraType: 'Fire',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Eruption', 'Shadow Ball', 'Flamethrower', 'Focus Blast'],
    },
    doubles: {
      ability: 'Frisk',
      item: 'Choice Scarf',
      altItems: ['Charcoal', 'Focus Sash'],
      teraType: 'Fire',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Eruption', 'Heat Wave', 'Shadow Ball', 'Overheat'],
    },
  },
  {
    species: 'Kilowattrel',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Volt Absorb',
      item: 'Heavy-Duty Boots',
      altItems: ['Choice Specs', 'Life Orb'],
      teraType: 'Electric',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Thunderbolt', 'Hurricane', 'Volt Switch', 'Roost'],
    },
    doubles: {
      ability: 'Competitive',
      item: 'Focus Sash',
      altItems: ['Magnet', 'Covert Cloak'],
      teraType: 'Ghost',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Thunderbolt', 'Air Slash', 'Tailwind', 'Protect'],
    },
  },
  {
    species: 'Zoroark-Hisui',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Illusion',
      item: 'Choice Specs',
      altItems: ['Life Orb', 'Focus Sash'],
      teraType: 'Ghost',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Shadow Ball', 'Hyper Voice', 'Flamethrower', 'U-turn'],
    },
    doubles: {
      ability: 'Illusion',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Spell Tag'],
      teraType: 'Normal',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Hyper Voice', 'Shadow Ball', 'Icy Wind', 'Protect'],
    },
  },
  {
    species: 'Gengar',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Cursed Body',
      item: 'Choice Scarf',
      altItems: ['Life Orb', 'Focus Sash'],
      teraType: 'Ghost',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Shadow Ball', 'Sludge Wave', 'Focus Blast', 'Trick'],
    },
    doubles: {
      ability: 'Cursed Body',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Spell Tag'],
      teraType: 'Dark',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Protect'],
    },
  },
  {
    species: 'Porygon-Z',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Adaptability',
      item: 'Choice Scarf',
      altItems: ['Choice Specs', 'Life Orb'],
      teraType: 'Normal',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Tri Attack', 'Ice Beam', 'Shadow Ball', 'Trick'],
    },
    doubles: {
      ability: 'Adaptability',
      item: 'Silk Scarf',
      altItems: ['Life Orb', 'Focus Sash'],
      teraType: 'Normal',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Tri Attack', 'Ice Beam', 'Thunderbolt', 'Protect'],
    },
  },
  {
    species: 'Inteleon',
    role: 'special',
    power: 2,
    singles: {
      ability: 'Torrent',
      item: 'Choice Specs',
      altItems: ['Heavy-Duty Boots', 'Life Orb'],
      teraType: 'Water',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Hydro Pump', 'Ice Beam', 'Dark Pulse', 'U-turn'],
    },
    doubles: {
      ability: 'Sniper',
      item: 'Scope Lens',
      altItems: ['Mystic Water', 'Focus Sash'],
      teraType: 'Water',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Snipe Shot', 'Ice Beam', 'Icy Wind', 'Protect'],
    },
  },

  // ---------- BULKY TANKS & WALLS ----------
  {
    species: 'Milotic',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Marvel Scale',
      item: 'Leftovers',
      altItems: ['Heavy-Duty Boots', 'Rocky Helmet'],
      teraType: 'Dragon',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Scald', 'Ice Beam', 'Recover', 'Haze'],
    },
    doubles: {
      ability: 'Competitive',
      item: 'Sitrus Berry',
      altItems: ['Leftovers', 'Safety Goggles'],
      teraType: 'Grass',
      nature: 'Bold',
      evs: '252 HP / 172 Def / 84 SpA',
      moves: ['Scald', 'Icy Wind', 'Recover', 'Protect'],
    },
  },
  {
    species: 'Hippowdon',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Sand Stream',
      item: 'Rocky Helmet',
      altItems: ['Leftovers', 'Heavy-Duty Boots'],
      teraType: 'Water',
      nature: 'Impish',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Stealth Rock', 'Earthquake', 'Slack Off', 'Whirlwind'],
    },
    doubles: {
      ability: 'Sand Stream',
      item: 'Sitrus Berry',
      altItems: ['Rocky Helmet', 'Safety Goggles'],
      teraType: 'Water',
      nature: 'Impish',
      evs: '252 HP / 156 Def / 100 SpD',
      moves: ['High Horsepower', 'Yawn', 'Slack Off', 'Protect'],
    },
  },
  {
    species: 'Gastrodon',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Storm Drain',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Rocky Helmet'],
      teraType: 'Fairy',
      nature: 'Calm',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Earth Power', 'Surf', 'Recover', 'Spikes'],
    },
    doubles: {
      ability: 'Storm Drain',
      item: 'Sitrus Berry',
      altItems: ['Leftovers', 'Rocky Helmet'],
      teraType: 'Fire',
      nature: 'Modest',
      evs: '252 HP / 124 Def / 132 SpA',
      moves: ['Earth Power', 'Muddy Water', 'Yawn', 'Protect'],
    },
  },
  {
    species: 'Bronzong',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Levitate',
      item: 'Leftovers',
      altItems: ['Rocky Helmet', 'Mental Herb'],
      teraType: 'Water',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Stealth Rock', 'Iron Defense', 'Body Press', 'Psychic Noise'],
    },
    doubles: {
      ability: 'Levitate',
      item: 'Sitrus Berry',
      altItems: ['Safety Goggles', 'Mental Herb'],
      teraType: 'Fire',
      nature: 'Relaxed',
      evs: '252 HP / 156 Def / 100 SpD',
      moves: ['Gyro Ball', 'Body Press', 'Trick Room', 'Protect'],
    },
  },
  {
    species: 'Empoleon',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Competitive',
      item: 'Leftovers',
      altItems: ['Heavy-Duty Boots', 'Rocky Helmet'],
      teraType: 'Fairy',
      nature: 'Calm',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Surf', 'Flash Cannon', 'Roost', 'Stealth Rock'],
    },
    doubles: {
      ability: 'Competitive',
      item: 'Sitrus Berry',
      altItems: ['Leftovers', 'Assault Vest'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '252 HP / 180 SpA / 76 SpD',
      moves: ['Hydro Pump', 'Flash Cannon', 'Icy Wind', 'Protect'],
    },
  },
  {
    species: 'Umbreon',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Synchronize',
      item: 'Leftovers',
      altItems: ['Rocky Helmet', 'Heavy-Duty Boots'],
      teraType: 'Poison',
      nature: 'Calm',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Foul Play', 'Wish', 'Protect', 'Toxic'],
    },
    doubles: {
      ability: 'Inner Focus',
      item: 'Sitrus Berry',
      altItems: ['Safety Goggles', 'Leftovers'],
      teraType: 'Poison',
      nature: 'Calm',
      evs: '252 HP / 100 Def / 156 SpD',
      moves: ['Foul Play', 'Snarl', 'Yawn', 'Moonlight'],
    },
  },
  {
    species: 'Snorlax',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Thick Fat',
      item: 'Chesto Berry',
      altItems: ['Lum Berry', 'Sitrus Berry'],
      teraType: 'Ghost',
      nature: 'Careful',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Curse', 'Body Slam', 'Earthquake', 'Rest'],
    },
    doubles: {
      ability: 'Thick Fat',
      item: 'Sitrus Berry',
      altItems: ['Leftovers', 'Clear Amulet'],
      teraType: 'Fairy',
      nature: 'Brave',
      evs: '244 HP / 180 Atk / 84 Def',
      moves: ['Body Slam', 'High Horsepower', 'Curse', 'Protect'],
    },
  },
  {
    species: 'Lapras',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Water Absorb',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Assault Vest'],
      teraType: 'Electric',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Freeze-Dry', 'Hydro Pump', 'Thunderbolt', 'Ice Shard'],
    },
    doubles: {
      ability: 'Shell Armor',
      item: 'Leftovers',
      altItems: ['Sitrus Berry', 'Assault Vest'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '244 HP / 180 SpA / 84 SpD',
      moves: ['Freeze-Dry', 'Hydro Pump', 'Icy Wind', 'Protect'],
    },
  },
  {
    species: 'Porygon2',
    role: 'bulky',
    power: 3,
    singles: {
      ability: 'Download',
      item: 'Eviolite',
      altItems: ['Eviolite'],
      teraType: 'Ghost',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Ice Beam', 'Discharge', 'Recover', 'Tri Attack'],
    },
    doubles: {
      ability: 'Download',
      item: 'Eviolite',
      altItems: ['Eviolite'],
      teraType: 'Flying',
      nature: 'Quiet',
      evs: '252 HP / 124 Def / 132 SpA',
      moves: ['Tri Attack', 'Ice Beam', 'Trick Room', 'Recover'],
    },
  },
  {
    species: 'Goodra-Hisui',
    role: 'bulky',
    power: 3,
    singles: {
      ability: 'Shell Armor',
      item: 'Leftovers',
      altItems: ['Assault Vest', 'Rocky Helmet'],
      teraType: 'Flying',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Shelter', 'Body Press', 'Heavy Slam', 'Dragon Tail'],
    },
    doubles: {
      ability: 'Shell Armor',
      item: 'Leftovers',
      altItems: ['Sitrus Berry', 'Assault Vest'],
      teraType: 'Flying',
      nature: 'Calm',
      evs: '252 HP / 156 Def / 100 SpD',
      moves: ['Heavy Slam', 'Body Press', 'Shelter', 'Protect'],
    },
  },
  {
    species: 'Bellibolt',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Electromorphosis',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Rocky Helmet'],
      teraType: 'Water',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Volt Switch', 'Muddy Water', 'Slack Off', 'Toxic'],
    },
    doubles: {
      ability: 'Electromorphosis',
      item: 'Sitrus Berry',
      altItems: ['Magnet', 'Rocky Helmet'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '252 HP / 132 Def / 124 SpA',
      moves: ['Parabolic Charge', 'Muddy Water', 'Slack Off', 'Protect'],
    },
  },
  {
    species: 'Clodsire',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Water Absorb',
      item: 'Heavy-Duty Boots',
      altItems: ['Black Sludge', 'Leftovers'],
      teraType: 'Dark',
      nature: 'Careful',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Earthquake', 'Poison Jab', 'Recover', 'Spikes'],
    },
    doubles: {
      ability: 'Water Absorb',
      item: 'Black Sludge',
      altItems: ['Sitrus Berry', 'Safety Goggles'],
      teraType: 'Poison',
      nature: 'Careful',
      evs: '252 HP / 124 Def / 132 SpD',
      moves: ['High Horsepower', 'Gunk Shot', 'Recover', 'Protect'],
    },
  },
  {
    species: 'Slowbro',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Regenerator',
      item: 'Rocky Helmet',
      altItems: ['Heavy-Duty Boots', 'Leftovers'],
      teraType: 'Fairy',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Scald', 'Psychic Noise', 'Slack Off', 'Thunder Wave'],
    },
    doubles: {
      ability: 'Oblivious',
      item: 'Sitrus Berry',
      altItems: ['Safety Goggles', 'Rocky Helmet'],
      teraType: 'Grass',
      nature: 'Bold',
      evs: '252 HP / 180 Def / 76 SpD',
      moves: ['Scald', 'Psychic', 'Trick Room', 'Protect'],
    },
  },
  {
    species: 'Mandibuzz',
    role: 'bulky',
    power: 2,
    singles: {
      ability: 'Overcoat',
      item: 'Heavy-Duty Boots',
      altItems: ['Rocky Helmet', 'Leftovers'],
      teraType: 'Steel',
      nature: 'Impish',
      evs: '248 HP / 244 Def / 16 Spe',
      moves: ['Foul Play', 'U-turn', 'Defog', 'Roost'],
    },
    doubles: {
      ability: 'Overcoat',
      item: 'Rocky Helmet',
      altItems: ['Sitrus Berry', 'Covert Cloak'],
      teraType: 'Steel',
      nature: 'Impish',
      evs: '252 HP / 180 Def / 76 SpD',
      moves: ['Foul Play', 'Tailwind', 'Snarl', 'Roost'],
    },
  },

  // ---------- SUPPORT, PIVOTS & SPEED CONTROL ----------
  {
    species: 'Tinkaton',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Mold Breaker',
      item: 'Air Balloon',
      altItems: ['Leftovers', 'Rocky Helmet'],
      teraType: 'Water',
      nature: 'Jolly',
      evs: '252 HP / 4 Atk / 252 Spe',
      moves: ['Gigaton Hammer', 'Knock Off', 'Stealth Rock', 'Thunder Wave'],
    },
    doubles: {
      ability: 'Mold Breaker',
      item: 'Sitrus Berry',
      altItems: ['Assault Vest', 'Covert Cloak'],
      teraType: 'Water',
      nature: 'Adamant',
      evs: '252 HP / 156 Atk / 100 Spe',
      moves: ['Fake Out', 'Gigaton Hammer', 'Feint', 'Protect'],
    },
  },
  {
    species: 'Talonflame',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Flame Body',
      item: 'Heavy-Duty Boots',
      altItems: ['Rocky Helmet', 'Sharp Beak'],
      teraType: 'Ground',
      nature: 'Jolly',
      evs: '248 HP / 8 Atk / 252 Spe',
      moves: ['Brave Bird', 'Will-O-Wisp', 'U-turn', 'Roost'],
    },
    doubles: {
      ability: 'Gale Wings',
      item: 'Covert Cloak',
      altItems: ['Sharp Beak', 'Focus Sash'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '4 HP / 252 Atk / 252 Spe',
      moves: ['Brave Bird', 'Tailwind', 'Will-O-Wisp', 'Protect'],
    },
  },
  {
    species: 'Grimmsnarl',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Prankster',
      item: 'Light Clay',
      altItems: ['Leftovers', 'Sitrus Berry'],
      teraType: 'Ghost',
      nature: 'Careful',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Reflect', 'Light Screen', 'Spirit Break', 'Parting Shot'],
    },
    doubles: {
      ability: 'Prankster',
      item: 'Light Clay',
      altItems: ['Sitrus Berry', 'Covert Cloak'],
      teraType: 'Ghost',
      nature: 'Careful',
      evs: '252 HP / 116 Def / 140 SpD',
      moves: ['Reflect', 'Light Screen', 'Spirit Break', 'Thunder Wave'],
    },
  },
  {
    species: 'Raichu',
    role: 'support',
    power: 1,
    singles: {
      ability: 'Lightning Rod',
      item: 'Heavy-Duty Boots',
      altItems: ['Life Orb', 'Focus Sash'],
      teraType: 'Ice',
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Thunderbolt', 'Surf', 'Volt Switch', 'Nasty Plot'],
    },
    doubles: {
      ability: 'Lightning Rod',
      item: 'Focus Sash',
      altItems: ['Air Balloon', 'Magnet'],
      teraType: 'Flying',
      nature: 'Timid',
      evs: '4 HP / 252 SpA / 252 Spe',
      moves: ['Fake Out', 'Nuzzle', 'Volt Switch', 'Protect'],
    },
  },
  {
    species: 'Hitmontop',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Intimidate',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Rocky Helmet'],
      teraType: 'Ghost',
      nature: 'Impish',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Rapid Spin', 'Close Combat', 'Triple Axel', 'Mach Punch'],
    },
    doubles: {
      ability: 'Intimidate',
      item: 'Sitrus Berry',
      altItems: ['Safety Goggles', 'Clear Amulet'],
      teraType: 'Steel',
      nature: 'Adamant',
      evs: '252 HP / 132 Atk / 124 SpD',
      moves: ['Fake Out', 'Close Combat', 'Wide Guard', 'Helping Hand'],
    },
  },
  {
    species: 'Farigiraf',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Armor Tail',
      item: 'Leftovers',
      altItems: ['Throat Spray', 'Heavy-Duty Boots'],
      teraType: 'Fairy',
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Hyper Voice', 'Psychic Noise', 'Dazzling Gleam', 'Nasty Plot'],
    },
    doubles: {
      ability: 'Armor Tail',
      item: 'Throat Spray',
      altItems: ['Sitrus Berry', 'Safety Goggles'],
      teraType: 'Fairy',
      nature: 'Modest',
      evs: '220 HP / 116 Def / 172 SpA',
      moves: ['Hyper Voice', 'Psychic', 'Trick Room', 'Protect'],
    },
  },
  {
    species: 'Rotom-Heat',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Levitate',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Choice Scarf'],
      teraType: 'Fairy',
      nature: 'Timid',
      evs: '252 HP / 4 SpA / 252 Spe',
      moves: ['Overheat', 'Volt Switch', 'Will-O-Wisp', 'Pain Split'],
    },
    doubles: {
      ability: 'Levitate',
      item: 'Sitrus Berry',
      altItems: ['Safety Goggles', 'Charcoal'],
      teraType: 'Grass',
      nature: 'Modest',
      evs: '252 HP / 156 SpA / 100 Spe',
      moves: ['Overheat', 'Thunderbolt', 'Will-O-Wisp', 'Protect'],
    },
  },
  {
    species: 'Tsareena',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Queenly Majesty',
      item: 'Heavy-Duty Boots',
      altItems: ['Assault Vest', 'Choice Band'],
      teraType: 'Water',
      nature: 'Adamant',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Power Whip', 'Triple Axel', 'Rapid Spin', 'U-turn'],
    },
    doubles: {
      ability: 'Queenly Majesty',
      item: 'Wide Lens',
      altItems: ['Miracle Seed', 'Sitrus Berry'],
      teraType: 'Fire',
      nature: 'Adamant',
      evs: '196 HP / 252 Atk / 60 Spe',
      moves: ['Power Whip', 'Triple Axel', 'Helping Hand', 'Protect'],
    },
  },
  {
    species: 'Sableye',
    role: 'support',
    power: 1,
    singles: {
      ability: 'Prankster',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Rocky Helmet'],
      teraType: 'Poison',
      nature: 'Impish',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Knock Off', 'Will-O-Wisp', 'Recover', 'Encore'],
    },
    doubles: {
      ability: 'Prankster',
      item: 'Covert Cloak',
      altItems: ['Sitrus Berry', 'Mental Herb'],
      teraType: 'Steel',
      nature: 'Careful',
      evs: '252 HP / 116 Def / 140 SpD',
      moves: ['Fake Out', 'Will-O-Wisp', 'Quash', 'Foul Play'],
    },
  },
  {
    species: 'Murkrow',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Prankster',
      item: 'Eviolite',
      altItems: ['Eviolite'],
      teraType: 'Ghost',
      nature: 'Calm',
      evs: '252 HP / 4 Def / 252 SpD',
      moves: ['Foul Play', 'Thunder Wave', 'Taunt', 'Haze'],
    },
    doubles: {
      ability: 'Prankster',
      item: 'Eviolite',
      altItems: ['Eviolite'],
      teraType: 'Ghost',
      nature: 'Calm',
      evs: '252 HP / 140 Def / 116 SpD',
      moves: ['Tailwind', 'Foul Play', 'Haze', 'Taunt'],
    },
  },
  {
    species: 'Clefable',
    role: 'support',
    power: 3,
    singles: {
      ability: 'Magic Guard',
      item: 'Leftovers',
      altItems: ['Life Orb', 'Sticky Barb'],
      teraType: 'Water',
      nature: 'Bold',
      evs: '252 HP / 252 Def / 4 SpD',
      moves: ['Moonblast', 'Moonlight', 'Stealth Rock', 'Thunder Wave'],
    },
    doubles: {
      ability: 'Unaware',
      item: 'Sitrus Berry',
      altItems: ['Safety Goggles', 'Rocky Helmet'],
      teraType: 'Water',
      nature: 'Bold',
      evs: '252 HP / 196 Def / 60 SpD',
      moves: ['Follow Me', 'Moonblast', 'Helping Hand', 'Protect'],
    },
  },
  {
    species: 'Maushold',
    role: 'support',
    power: 2,
    singles: {
      ability: 'Technician',
      item: 'Wide Lens',
      altItems: ['Heavy-Duty Boots', 'Focus Sash'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Population Bomb', 'Tidy Up', 'Bite', 'Encore'],
    },
    doubles: {
      ability: 'Friend Guard',
      item: 'Safety Goggles',
      altItems: ['Focus Sash', 'Sitrus Berry'],
      teraType: 'Ghost',
      nature: 'Jolly',
      evs: '252 HP / 4 Def / 252 Spe',
      moves: ['Follow Me', 'Super Fang', 'Helping Hand', 'Protect'],
    },
  },
  ...EXTRA_BALANCED_POKEMON_POOL,
  ...EXTRA_BALANCED_MEGA_POOL,
];

// Expande automaticamente o Desafio Diário com todos os Pokémon finais competitivos da Torre
// que ainda não estavam no pool manual (cobrindo 100% da Pokédex competitiva Gen 1–9).
(() => {
  const existingIds = new Set(
    BALANCED_POKEMON_POOL.map((e) => Dex.species.get(e.species)?.id || Dex.toID(e.species))
  );
  const DEFAULT_ALT_OFFENSIVE = ['Life Orb', 'Sitrus Berry', 'Focus Sash', 'Expert Belt', 'Lum Berry'];
  const DEFAULT_ALT_DEFENSIVE = ['Leftovers', 'Sitrus Berry', 'Heavy-Duty Boots', 'Covert Cloak', 'Rocky Helmet'];

  for (const line of ROGUELIKE_EVOLUTION_LINES) {
    for (const st of line.stages || []) {
      const variants = st?.isBranched ? Object.values(st.branches || {}) : [st];
      for (const v of variants) {
        if (!v?.species || !v.singles || !v.doubles) continue;
        const sp = Dex.species.get(v.species);
        if (!sp?.exists || sp.isNonstandard || (sp.evos && sp.evos.length > 0)) continue;
        if (existingIds.has(sp.id)) continue;
        existingIds.add(sp.id);

        const bst = sp.bst || 480;
        const power = bst >= 570 ? 3 : bst >= 485 ? 2 : 1;
        const role = line.role || 'physical';
        const altBase =
          role === 'physical' || role === 'special'
            ? DEFAULT_ALT_OFFENSIVE
            : DEFAULT_ALT_DEFENSIVE;
        const requiredItem = sp.requiredItem || null;

        const singlesAlts = requiredItem
          ? []
          : altBase.filter(
              (it) =>
                it !== v.singles.item &&
                isItemCompatibleWithSet(it, {
                  species: sp.name,
                  ability: v.singles.ability,
                  moves: v.singles.moves,
                })
            );
        const doublesAlts = requiredItem
          ? []
          : altBase.filter(
              (it) =>
                it !== v.doubles.item &&
                isItemCompatibleWithSet(it, {
                  species: sp.name,
                  ability: v.doubles.ability,
                  moves: v.doubles.moves,
                })
            );

        BALANCED_POKEMON_POOL.push({
          species: sp.name,
          role,
          power,
          singles: {
            ability: v.singles.ability,
            item: requiredItem || v.singles.item,
            altItems: singlesAlts,
            teraType: null,
            nature: v.singles.nature,
            evs: v.singles.evs,
            moves: [...v.singles.moves],
          },
          doubles: {
            ability: v.doubles.ability,
            item: requiredItem || v.doubles.item,
            altItems: doublesAlts,
            teraType: null,
            nature: v.doubles.nature,
            evs: v.doubles.evs,
            moves: [...v.doubles.moves],
          },
        });
      }
    }
  }
})();

// Itens seguros universais de reserva caso os altItems entrem em conflito com Item Clause
const SAFE_FALLBACK_ITEMS_OFFENSIVE = [
  'Expert Belt',
  'Lum Berry',
  'Sitrus Berry',
  'Scope Lens',
  'Razor Claw',
  'Covert Cloak',
  'Safety Goggles',
  'Focus Band',
];

const SAFE_FALLBACK_ITEMS_DEFENSIVE = [
  'Sitrus Berry',
  'Leftovers',
  'Rocky Helmet',
  'Safety Goggles',
  'Covert Cloak',
  'Lum Berry',
  'Mental Herb',
  'Wiki Berry',
];

function getSpeciesTypes(speciesName) {
  const sp = Dex.species.get(speciesName);
  return sp && sp.exists && Array.isArray(sp.types) ? sp.types : ['Normal'];
}

function getBaseSpeciesKey(speciesName) {
  const sp = Dex.species.get(speciesName);
  if (sp && sp.exists) {
    return sp.baseSpecies || sp.name;
  }
  return speciesName;
}

const CURATED_ALT_SETS_BY_SPECIES = {
  Lucario: {
    singles: {
      ability: 'Inner Focus',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Expert Belt'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Nasty Plot'],
    },
    doubles: {
      ability: 'Inner Focus',
      item: 'Life Orb',
      altItems: ['Focus Sash', 'Clear Amulet'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Protect'],
    },
  },
  Scizor: {
    singles: {
      ability: 'Technician',
      item: 'Heavy-Duty Boots',
      altItems: ['Leftovers', 'Life Orb'],
      nature: 'Adamant',
      evs: '248 HP / 112 Atk / 148 SpD',
      moves: ['Bullet Punch', 'Close Combat', 'Swords Dance', 'Knock Off'],
    },
    doubles: {
      ability: 'Technician',
      item: 'Sitrus Berry',
      altItems: ['Clear Amulet', 'Life Orb'],
      nature: 'Adamant',
      evs: '252 HP / 252 Atk / 4 SpD',
      moves: ['Bullet Punch', 'U-turn', 'Swords Dance', 'Protect'],
    },
  },
  Gengar: {
    singles: {
      ability: 'Cursed Body',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Heavy-Duty Boots'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Shadow Ball', 'Sludge Wave', 'Nasty Plot', 'Destiny Bond'],
    },
    doubles: {
      ability: 'Cursed Body',
      item: 'Life Orb',
      altItems: ['Focus Sash', 'Covert Cloak'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Shadow Ball', 'Sludge Bomb', 'Dazzling Gleam', 'Protect'],
    },
  },
  Hydreigon: {
    singles: {
      ability: 'Levitate',
      item: 'Choice Scarf',
      altItems: ['Choice Specs', 'Heavy-Duty Boots'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Draco Meteor', 'Dark Pulse', 'Flamethrower', 'U-turn'],
    },
    doubles: {
      ability: 'Levitate',
      item: 'Life Orb',
      altItems: ['Safety Goggles', 'Choice Specs'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Draco Meteor', 'Snarl', 'Tailwind', 'Protect'],
    },
  },
  Gardevoir: {
    singles: {
      ability: 'Trace',
      item: 'Leftovers',
      altItems: ['Choice Specs', 'Focus Sash'],
      nature: 'Timid',
      evs: '252 SpA / 4 SpD / 252 Spe',
      moves: ['Moonblast', 'Psyshock', 'Focus Blast', 'Calm Mind'],
    },
    doubles: {
      ability: 'Telepathy',
      item: 'Focus Sash',
      altItems: ['Sitrus Berry', 'Covert Cloak'],
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Dazzling Gleam', 'Psychic', 'Trick Room', 'Protect'],
    },
  },
  Ceruledge: {
    singles: {
      ability: 'Weak Armor',
      item: 'Focus Sash',
      altItems: ['Life Orb', 'Heavy-Duty Boots'],
      nature: 'Adamant',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Bitter Blade', 'Shadow Claw', 'Close Combat', 'Swords Dance'],
    },
    doubles: {
      ability: 'Flash Fire',
      item: 'Focus Sash',
      altItems: ['Clear Amulet', 'Sitrus Berry'],
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Protect'],
    },
  },
  'Goodra-Hisui': {
    singles: {
      ability: 'Sap Sipper',
      item: 'Assault Vest',
      altItems: ['Leftovers', 'Sitrus Berry'],
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Draco Meteor', 'Flash Cannon', 'Flamethrower', 'Ice Beam'],
    },
    doubles: {
      ability: 'Sap Sipper',
      item: 'Assault Vest',
      altItems: ['Sitrus Berry', 'Leftovers'],
      nature: 'Modest',
      evs: '252 HP / 252 SpA / 4 SpD',
      moves: ['Dragon Pulse', 'Flash Cannon', 'Muddy Water', 'Ice Beam'],
    },
  },
  'Arcanine-Hisui': {
    singles: {
      ability: 'Rock Head',
      item: 'Heavy-Duty Boots',
      altItems: ['Choice Scarf', 'Life Orb'],
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Flare Blitz', 'Head Smash', 'Extreme Speed', 'Stealth Rock'],
    },
    doubles: {
      ability: 'Intimidate',
      item: 'Choice Band',
      altItems: ['Assault Vest', 'Focus Sash'],
      nature: 'Jolly',
      evs: '252 Atk / 4 SpD / 252 Spe',
      moves: ['Flare Blitz', 'Rock Slide', 'Extreme Speed', 'Close Combat'],
    },
  },
};

const POOL_UTILITY_MOVES = new Set([
  'protect', 'fakeout', 'swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'bulkup',
  'tailwind', 'trickroom', 'willowisp', 'thunderwave', 'encore', 'taunt', 'recover', 'roost',
  'slackoff', 'synthesis', 'moonlight', 'stealthrock', 'spikes', 'uturn', 'voltswitch', 'flipturn',
  'partingshot', 'knockoff', 'helpinghand', 'followme', 'icywind', 'electroweb', 'snarl', 'haze',
  'clearsmog', 'trick', 'reflect', 'lightscreen', 'yawn', 'spore', 'substitute', 'rapidspin',
  'wideguard', 'quickguard',
]);

const POOL_VARIANT_CACHE = new Map();

function buildAutoAltPoolBuild(entry, format) {
  const base = format === 'doubles' ? entry.doubles : entry.singles;
  const sp = Dex.species.get(entry.species);
  if (!sp || !sp.exists) return base;

  const legalIds = getLearnsetMoveIdsForSpecies(entry.species);
  const primaryIds = new Set(base.moves.map((m) => Dex.toID(m)));
  const attackBias = inferBuildAttackBias({
    species: entry.species,
    nature: base.nature,
    evs: base.evs,
    moves: base.moves,
  });

  const baseCoreMoves = base.moves.slice(0, 2);
  const candidates = [];
  for (const moveId of legalIds) {
    if (primaryIds.has(moveId)) continue;
    const mv = Dex.moves.get(moveId);
    if (!mv || !mv.exists || mv.isNonstandard || mv.id === 'terablast') continue;
    if (
      !isMoveCoherentForAutoSet(moveId, {
        species: entry.species,
        format,
        attackBias,
        existingMoves: baseCoreMoves,
        ability: base.ability,
        nature: base.nature,
      })
    ) {
      continue;
    }
    if (typeof mv.accuracy === 'number' && mv.accuracy < 75 && !['focusblast', 'hurricane', 'blizzard', 'hydropump', 'stoneedge', 'thunder'].includes(mv.id)) continue;

    let score = 0;
    const isStab = sp.types?.includes(mv.type);
    if (mv.category === 'Status') {
      if (!POOL_UTILITY_MOVES.has(mv.id)) continue;
      if (mv.id === 'protect' || mv.id === 'detect') {
        if (format !== 'doubles') {
          if (
            !isSpecificSinglesProtectBuild({
              species: entry.species,
              role: entry.role,
              ability: base.ability,
              item: base.item,
              moves: baseCoreMoves,
            })
          ) {
            continue;
          }
        } else if (entry.role === 'support' || NO_PROTECT_ITEMS.has(base.item)) {
          continue;
        }
      }
      score = 84;
    } else {
      if (mv.basePower < 45 && mv.priority <= 0 && mv.id !== 'bodypress' && mv.id !== 'foulplay' && mv.id !== 'scaleshot' && mv.id !== 'tripleaxel') continue;
      score = (mv.basePower || 55) + (isStab ? 26 : 0) + (mv.priority > 0 ? 22 : 0);
      if (format === 'doubles' && mv.target === 'allAdjacentFoes') score += 18;
      if (format === 'doubles' && mv.target === 'allAdjacent') score -= 18;
    }
    candidates.push({ name: mv.name, type: mv.type, category: mv.category, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  const nextMoves = [...baseCoreMoves];
  const usedIds = new Set(nextMoves.map((m) => Dex.toID(m)));
  const usedTypes = new Set(nextMoves.map((m) => Dex.moves.get(m).type));

  for (const cand of candidates) {
    if (nextMoves.length >= 4) break;
    const cid = Dex.toID(cand.name);
    if (usedIds.has(cid)) continue;
    if (cand.category !== 'Status' && usedTypes.has(cand.type) && nextMoves.length < 3) continue;
    nextMoves.push(cand.name);
    usedIds.add(cid);
    if (cand.category !== 'Status') usedTypes.add(cand.type);
  }
  for (const fb of base.moves) {
    if (nextMoves.length >= 4) break;
    const fid = Dex.toID(fb);
    if (!usedIds.has(fid)) {
      nextMoves.push(fb);
      usedIds.add(fid);
    }
  }

  const finalMoves = nextMoves.slice(0, 4);
  const coherentAbility = resolveCoherentAbilityForSet({
    species: entry.species,
    format,
    ability: base.ability,
    moves: finalMoves,
  });
  const setMeta = { species: entry.species, ability: coherentAbility, moves: finalMoves };
  const fallbackPool =
    entry.role === 'physical' || entry.role === 'special'
      ? SAFE_FALLBACK_ITEMS_OFFENSIVE
      : SAFE_FALLBACK_ITEMS_DEFENSIVE;

  const spEntry = Dex.species.get(entry.species);
  const requiredItem = spEntry?.requiredItem || null;

  const altItemCandidate = requiredItem
    ? requiredItem
    : (base.altItems || []).find(
        (it) => it !== base.item && isItemCompatibleWithSet(it, setMeta)
      ) ||
      fallbackPool.find(
        (it) => it !== base.item && isItemCompatibleWithSet(it, setMeta)
      );

  const chosenItem =
    requiredItem ||
    altItemCandidate ||
    (isItemCompatibleWithSet(base.item, setMeta) ? base.item : 'Sitrus Berry');

  const safeAltItems = requiredItem
    ? []
    : [base.item, ...(base.altItems || []), ...fallbackPool].filter(
        (it, idx, arr) =>
          Boolean(it) &&
          it !== chosenItem &&
          arr.indexOf(it) === idx &&
          isItemCompatibleWithSet(it, setMeta)
      );

  return {
    ...base,
    ability: coherentAbility,
    item: chosenItem,
    altItems: safeAltItems,
    teraType: null,
    moves: finalMoves,
  };
}

export function getMovesetVariantsForPoolEntry(entry, format = 'singles') {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const cacheKey = `${entry.species}:${normalizedFormat}`;
  if (POOL_VARIANT_CACHE.has(cacheKey)) return POOL_VARIANT_CACHE.get(cacheKey);

  const legalMoveIds = getLearnsetMoveIdsForSpecies(entry.species);
  const rawPrimary = {
    ...(normalizedFormat === 'doubles' ? entry.doubles : entry.singles),
    teraType: null,
  };
  const primaryMoves = enforceFormatProtectAndSupportMoves({
    species: entry.species,
    role: entry.role || 'physical',
    format: normalizedFormat,
    item: rawPrimary.item || '',
    ability: rawPrimary.ability || '',
    nature: rawPrimary.nature || '',
    evs: rawPrimary.evs || '',
    moves: rawPrimary.moves,
    legalMoveIds,
    forbidProtect: false,
  });
  const primaryAbility = resolveCoherentAbilityForSet({
    species: entry.species,
    format: normalizedFormat,
    ability: rawPrimary.ability || '',
    moves: primaryMoves,
  });
  const primary = {
    ...rawPrimary,
    ability: primaryAbility,
    moves: primaryMoves,
  };

  const curated = CURATED_ALT_SETS_BY_SPECIES[entry.species]?.[normalizedFormat];
  const rawSecondary = curated
    ? { ...primary, ...curated, teraType: null }
    : buildAutoAltPoolBuild(entry, normalizedFormat);
  const secondaryMoves = enforceFormatProtectAndSupportMoves({
    species: entry.species,
    role: entry.role || 'physical',
    format: normalizedFormat,
    item: rawSecondary.item || '',
    ability: rawSecondary.ability || '',
    nature: rawSecondary.nature || '',
    evs: rawSecondary.evs || '',
    moves: rawSecondary.moves,
    legalMoveIds,
    forbidProtect: false,
  });
  const secondaryAbility = resolveCoherentAbilityForSet({
    species: entry.species,
    format: normalizedFormat,
    ability: rawSecondary.ability || '',
    moves: secondaryMoves,
  });
  const secondaryItem = isItemCompatibleWithSet(rawSecondary.item, {
    species: entry.species,
    ability: secondaryAbility,
    moves: secondaryMoves,
  })
    ? rawSecondary.item
    : (rawSecondary.altItems || []).find((it) =>
        isItemCompatibleWithSet(it, {
          species: entry.species,
          ability: secondaryAbility,
          moves: secondaryMoves,
        })
      ) || 'Sitrus Berry';
  const secondary = {
    ...rawSecondary,
    ability: secondaryAbility,
    item: secondaryItem,
    moves: secondaryMoves,
  };

  const variants = [primary, secondary];
  POOL_VARIANT_CACHE.set(cacheKey, variants);
  return variants;
}

function pickUniqueItemForBuild(entry, build, usedItems) {
  const sp = Dex.species.get(entry.species);
  if (sp?.requiredItem) {
    usedItems.add(sp.requiredItem);
    return sp.requiredItem;
  }
  const setMeta = {
    species: entry.species,
    ability: build.ability,
    moves: build.moves || [],
  };
  const candidates = [build.item, ...(build.altItems || [])].filter(
    (it) => Boolean(it) && isItemCompatibleWithSet(it, setMeta)
  );

  for (const item of candidates) {
    if (!usedItems.has(item)) {
      usedItems.add(item);
      return item;
    }
  }

  const fallbackPool =
    entry.role === 'physical' || entry.role === 'special'
      ? SAFE_FALLBACK_ITEMS_OFFENSIVE
      : SAFE_FALLBACK_ITEMS_DEFENSIVE;

  for (const item of fallbackPool) {
    if (!usedItems.has(item) && isItemCompatibleWithSet(item, setMeta)) {
      usedItems.add(item);
      return item;
    }
  }

  if (isItemCompatibleWithSet(build.item, setMeta)) {
    return build.item;
  }
  return 'Sitrus Berry';
}

export function formatEntryToPokePasteBlock(entry, format, chosenItem, customBuild = null) {
  const build = customBuild || (format === 'doubles' ? entry.doubles : entry.singles);
  const lines = [
    `${entry.species} @ ${chosenItem}`,
    `Ability: ${build.ability}`,
  ];
  if (format === 'doubles') {
    lines.push('Level: 50');
  }
  lines.push(`EVs: ${build.evs}`);
  lines.push(`${build.nature} Nature`);
  for (const move of build.moves) {
    lines.push(`- ${move}`);
  }
  return lines.join('\n');
}

const MEGA_STONES_BY_SPECIES_KEY = (() => {
  const map = new Map();
  for (const item of Dex.items.all()) {
    if (!item?.exists || !item.megaStone || typeof item.megaStone !== 'object') continue;
    for (const [baseSp, megaForm] of Object.entries(item.megaStone)) {
      const spMega = Dex.species.get(megaForm);
      if (!spMega?.exists) continue;
      const key = Dex.toID(baseSp);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({
        stoneName: item.name,
        megaFormSpecies: spMega.name,
        atk: Number(spMega.baseStats?.atk || 0),
        spa: Number(spMega.baseStats?.spa || 0),
      });
    }
  }
  return map;
})();

function getMegaStoneOptionsForSpecies(species) {
  return MEGA_STONES_BY_SPECIES_KEY.get(Dex.toID(species)) || [];
}

function pickBestMegaOptionForSpecies(entry, rng) {
  const options = getMegaStoneOptionsForSpecies(entry.species);
  if (options.length === 0) return null;
  if (options.length === 1) return options[0];
  return options[Math.floor(rng() * options.length)] || options[0];
}

function getRoleQuotaForFormat(format) {
  if (format === 'doubles') {
    return ['support', 'bulky', 'physical', 'special', 'physical', 'special'];
  }
  return ['physical', 'special', 'bulky', 'support', 'physical', 'special'];
}

const WEATHER_DEPENDENT_ABILITIES = {
  Chlorophyll: 'sun',
  'Solar Power': 'sun',
  'Leaf Guard': 'sun',
  'Flower Gift': 'sun',
  'Swift Swim': 'rain',
  'Rain Dish': 'rain',
  Hydration: 'rain',
  'Sand Rush': 'sand',
  'Sand Force': 'sand',
  'Sand Veil': 'sand',
  'Slush Rush': 'snow',
  'Snow Cloak': 'snow',
  'Ice Body': 'snow',
};

const WEATHER_SETTER_ABILITIES = {
  Drought: 'sun',
  'Orichalcum Pulse': 'sun',
  Drizzle: 'rain',
  'Primordial Sea': 'rain',
  'Sand Stream': 'sand',
  'Sand Spit': 'sand',
  'Snow Warning': 'snow',
};

const DOUBLES_SPEED_CONTROL_MOVE_IDS = new Set([
  'fakeout',
  'tailwind',
  'trickroom',
  'icywind',
  'electroweb',
  'thunderwave',
  'nuzzle',
  'glare',
  'scaryface',
  'bulldoze',
  'stringshot',
  'rocktomb',
  'mudshot',
  'lowsweep',
  'cottonspore',
]);

const DOUBLES_ONLY_ABILITIES_FOR_COHERENCE = new Set([
  'Friend Guard',
  'Telepathy',
  'Healer',
  'Symbiosis',
  'Battery',
  'Power Spot',
  'Hospitality',
  'Commander',
  'Plus',
  'Minus',
  'Costar',
]);

function getEffectiveMegaAbility(megaFormSpecies) {
  const sp = Dex.species.get(megaFormSpecies || '');
  return sp?.exists ? sp.abilities?.['0'] || '' : '';
}

function getSafeMegaOptionsForEntry(entry, activeWeathers) {
  const options = getMegaStoneOptionsForSpecies(entry.species);
  return options.filter((opt) => {
    const megaAb = getEffectiveMegaAbility(opt.megaFormSpecies);
    const needed = WEATHER_DEPENDENT_ABILITIES[megaAb];
    return !needed || activeWeathers.has(needed);
  });
}

function getNonWeatherFallbackAbility(speciesName, format) {
  const sp = Dex.species.get(speciesName || '');
  if (!sp?.exists) return '';
  const allAbs = Object.values(sp.abilities || {}).filter(Boolean);
  const nonWeather = allAbs.filter((ab) => {
    if (WEATHER_DEPENDENT_ABILITIES[ab]) return false;
    if (format === 'singles' && DOUBLES_ONLY_ABILITIES_FOR_COHERENCE.has(ab)) return false;
    return true;
  });
  return nonWeather[0] || '';
}

function hasSpeedControlInMoves(moves, allowTrickRoom = true) {
  return (Array.isArray(moves) ? moves : []).some((mv) => {
    const id = Dex.toID(mv);
    if (!allowTrickRoom && id === 'trickroom') return false;
    return DOUBLES_SPEED_CONTROL_MOVE_IDS.has(id);
  });
}

function entryHasDoublesSpeedControlVariant(entry, allowTrickRoom = true) {
  const variants = getMovesetVariantsForPoolEntry(entry, 'doubles');
  return variants.some((v) => hasSpeedControlInMoves(v.moves, allowTrickRoom));
}

function entryCanAvoidOrphanWeather(entry, format, activeWeathers) {
  const variants = getMovesetVariantsForPoolEntry(entry, format);
  if (
    variants.some((v) => {
      const needed = WEATHER_DEPENDENT_ABILITIES[v.ability];
      return !needed || activeWeathers.has(needed);
    })
  ) {
    return true;
  }
  return Boolean(getNonWeatherFallbackAbility(entry.species, format));
}

function pickBalancedSingleTeam({
  pool,
  format,
  rng,
  excludedSpecies,
  softExcludedSpecies = null,
  targetPowerSum = 12,
  forbidProtect = false,
  guaranteeMega = false,
}) {
  const roleQuota = getRoleQuotaForFormat(format);
  const picked = [];
  const typeCounts = new Map();
  const activeWeathers = new Set();
  let currentPower = 0;
  let hasMegaCandidate = false;
  let hasDoublesSpeedControl = false;

  for (let slotIdx = 0; slotIdx < roleQuota.length; slotIdx++) {
    const desiredRole = roleQuota[slotIdx];
    const remainingSlots = roleQuota.length - slotIdx;
    const idealSlotPower = (targetPowerSum - currentPower) / remainingSlots;

    const strictAvailable = pool.filter(
      (p) => !excludedSpecies.has(getBaseSpeciesKey(p.species))
    );
    const noSoftAvailable = softExcludedSpecies
      ? strictAvailable.filter((p) => !softExcludedSpecies.has(getBaseSpeciesKey(p.species)))
      : strictAvailable;
    const availableAll = noSoftAvailable.length > 0 ? noSoftAvailable : strictAvailable;
    const weatherSafeAll = availableAll.filter((p) =>
      entryCanAvoidOrphanWeather(p, format, activeWeathers)
    );
    const baseAvailable = weatherSafeAll.length > 0 ? weatherSafeAll : availableAll;

    const needsMegaNow = guaranteeMega && !hasMegaCandidate && remainingSlots === 1;
    const needsSpeedControlNow =
      format === 'doubles' &&
      !hasDoublesSpeedControl &&
      (remainingSlots === 1 || (remainingSlots === 2 && guaranteeMega && !hasMegaCandidate));

    let available = baseAvailable;
    if (needsMegaNow && needsSpeedControlNow) {
      const both = baseAvailable.filter(
        (p) =>
          getSafeMegaOptionsForEntry(p, activeWeathers).length > 0 &&
          entryHasDoublesSpeedControlVariant(p, false)
      );
      if (both.length > 0) available = both;
    }
    if (available === baseAvailable && needsMegaNow) {
      const megaAvailable = baseAvailable.filter(
        (p) => getSafeMegaOptionsForEntry(p, activeWeathers).length > 0
      );
      if (megaAvailable.length > 0) available = megaAvailable;
    } else if (available === baseAvailable && needsSpeedControlNow) {
      const speedCtrlAvailable = baseAvailable.filter((p) =>
        entryHasDoublesSpeedControlVariant(p, false)
      );
      if (speedCtrlAvailable.length > 0) available = speedCtrlAvailable;
    }

    const roleMatches = available.filter((p) => p.role === desiredRole);
    const candidates = roleMatches.length > 0 ? roleMatches : available;

    let bestCandidate = null;
    let bestScore = -Infinity;

    for (const cand of candidates) {
      const types = getSpeciesTypes(cand.species);
      let typePenalty = 0;
      for (const t of types) {
        const count = typeCounts.get(t) || 0;
        if (count === 1) typePenalty += 1.4;
        if (count >= 2) typePenalty += 6.0;
      }

      const powerDiff = Math.abs(cand.power - idealSlotPower);
      const score = -typePenalty - powerDiff * 1.15 + rng() * 2.2;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = cand;
      }
    }

    if (!bestCandidate) break;

    picked.push(bestCandidate);
    const candBaseBuild = format === 'doubles' ? bestCandidate.doubles : bestCandidate.singles;
    if (WEATHER_SETTER_ABILITIES[candBaseBuild?.ability]) {
      activeWeathers.add(WEATHER_SETTER_ABILITIES[candBaseBuild.ability]);
    }
    if (getSafeMegaOptionsForEntry(bestCandidate, activeWeathers).length > 0) {
      hasMegaCandidate = true;
    }
    if (format === 'doubles' && entryHasDoublesSpeedControlVariant(bestCandidate, false)) {
      hasDoublesSpeedControl = true;
    }
    excludedSpecies.add(getBaseSpeciesKey(bestCandidate.species));
    currentPower += bestCandidate.power;
    for (const t of getSpeciesTypes(bestCandidate.species)) {
      typeCounts.set(t, (typeCounts.get(t) || 0) + 1);
    }
  }

  // Primeiro escolhe os builds iniciais por variante aleatória
  const chosenRawBuilds = picked.map((entry) => {
    const variants = getMovesetVariantsForPoolEntry(entry, format);
    return { ...(variants[Math.floor(rng() * variants.length)] || variants[0]) };
  });

  // Coleta climas presentes via habilidades base
  const teamWeathers = new Set();
  for (const b of chosenRawBuilds) {
    if (WEATHER_SETTER_ABILITIES[b?.ability]) {
      teamWeathers.add(WEATHER_SETTER_ABILITIES[b.ability]);
    }
  }

  // Garante exatamente 1 Mega Pedra compatível e coerente com o clima do time
  let megaHolderIdx = -1;
  let megaOption = null;
  if (guaranteeMega) {
    const eligibleSafe = [];
    for (let idx = 0; idx < picked.length; idx++) {
      const safeOpts = getSafeMegaOptionsForEntry(picked[idx], teamWeathers);
      if (safeOpts.length > 0) {
        eligibleSafe.push({ idx, options: safeOpts });
      }
    }
    if (eligibleSafe.length > 0) {
      const chosen = eligibleSafe[Math.floor(rng() * eligibleSafe.length)];
      megaHolderIdx = chosen.idx;
      megaOption = chosen.options[Math.floor(rng() * chosen.options.length)] || chosen.options[0];
    } else {
      const eligibleFallback = picked
        .map((entry, idx) => (getMegaStoneOptionsForSpecies(entry.species).length > 0 ? idx : -1))
        .filter((idx) => idx >= 0);
      if (eligibleFallback.length > 0) {
        megaHolderIdx = eligibleFallback[Math.floor(rng() * eligibleFallback.length)];
        megaOption = pickBestMegaOptionForSpecies(picked[megaHolderIdx], rng);
      }
    }
  }
  const megaStoneName = megaOption?.stoneName || null;

  // Inclui eventual setter climático da própria forma Mega escolhida (ex.: Charizard-Mega-Y, Tyranitar-Mega, Abomasnow-Mega, Froslass-Mega)
  if (megaOption?.megaFormSpecies) {
    const megaAb = getEffectiveMegaAbility(megaOption.megaFormSpecies);
    if (WEATHER_SETTER_ABILITIES[megaAb]) {
      teamWeathers.add(WEATHER_SETTER_ABILITIES[megaAb]);
    }
  }

  // 1) Coerência de clima: remove habilidades dependentes de clima sem setter correspondente
  for (let idx = 0; idx < picked.length; idx++) {
    if (idx === megaHolderIdx) continue;
    const entry = picked[idx];
    const build = chosenRawBuilds[idx];
    const needed = WEATHER_DEPENDENT_ABILITIES[build.ability];
    if (needed && !teamWeathers.has(needed)) {
      const fallbackAb = getNonWeatherFallbackAbility(entry.species, format);
      if (fallbackAb) {
        chosenRawBuilds[idx] = { ...build, ability: fallbackAb };
      }
    }
  }

  // Prepara builds efetivos (com override da forma Mega no portador da Mega Pedra)
  const effectiveBuilds = picked.map((entry, idx) => {
    const isMegaHolder = idx === megaHolderIdx && Boolean(megaOption);
    const megaOverride = isMegaHolder
      ? getMegaBuildOverrideForForm(megaOption.megaFormSpecies, format)
      : null;
    const baseRawBuild = chosenRawBuilds[idx];
    return megaOverride
      ? {
          ...baseRawBuild,
          evs: megaOverride.evs,
          nature: megaOverride.nature,
          moves: [...megaOverride.moves],
          _role: megaOverride.role || entry.role || 'physical',
        }
      : {
          ...baseRawBuild,
          moves: [...baseRawBuild.moves],
          _role: entry.role || 'physical',
        };
  });

  // 2) Coerência de Trick Room: impede Trick Room em times rápidos demais ou sem lentos suficientes
  let fastCount = 0;
  let slowCount = 0;
  for (let idx = 0; idx < picked.length; idx++) {
    const isMegaHolder = idx === megaHolderIdx && Boolean(megaOption);
    const effSp = Dex.species.get(
      isMegaHolder ? megaOption.megaFormSpecies : picked[idx].species
    );
    const baseSpe = Number(effSp?.baseStats?.spe || 80);
    if (baseSpe >= 85) fastCount += 1;
    if (baseSpe <= 75) slowCount += 1;
  }
  const allowTrickRoomOnTeam = fastCount <= 3 && slowCount >= 2;

  if (!allowTrickRoomOnTeam) {
    for (let idx = 0; idx < picked.length; idx++) {
      const build = effectiveBuilds[idx];
      if (!build.moves.some((mv) => Dex.toID(mv) === 'trickroom')) continue;
      const entry = picked[idx];
      const isMegaHolder = idx === megaHolderIdx && Boolean(megaOption);
      if (!isMegaHolder) {
        const nonTrVariant = getMovesetVariantsForPoolEntry(entry, format).find(
          (v) => !v.moves.some((mv) => Dex.toID(mv) === 'trickroom')
        );
        if (nonTrVariant) {
          const safeAb =
            WEATHER_DEPENDENT_ABILITIES[nonTrVariant.ability] &&
            !teamWeathers.has(WEATHER_DEPENDENT_ABILITIES[nonTrVariant.ability])
              ? getNonWeatherFallbackAbility(entry.species, format) || nonTrVariant.ability
              : nonTrVariant.ability;
          effectiveBuilds[idx] = {
            ...nonTrVariant,
            ability: safeAb,
            moves: [...nonTrVariant.moves],
            _role: entry.role || 'physical',
          };
          continue;
        }
      }
      // Fallback cirúrgico: troca Trick Room por golpe legal e coerente do learnset
      const legal = getLearnsetMoveIdsForSpecies(entry.species);
      const usedMoveIds = new Set(build.moves.map((m) => Dex.toID(m)));
      const fallbackPool =
        format === 'doubles'
          ? [
              'Icy Wind',
              'Tailwind',
              'Thunder Wave',
              'Helping Hand',
              'Taunt',
              'Encore',
              'Dazzling Gleam',
              'Psychic',
              'Shadow Ball',
              'Recover',
              'Moonlight',
              'Protect',
            ]
          : [
              'Psychic',
              'Shadow Ball',
              'Dazzling Gleam',
              'Focus Blast',
              'Recover',
              'Calm Mind',
              'Taunt',
              'Thunder Wave',
              'Will-O-Wisp',
              'Knock Off',
            ];
      const replacement = fallbackPool.find(
        (mv) => legal.has(Dex.toID(mv)) && !usedMoveIds.has(Dex.toID(mv))
      );
      if (replacement) {
        effectiveBuilds[idx] = {
          ...build,
          moves: build.moves.map((mv) => (Dex.toID(mv) === 'trickroom' ? replacement : mv)),
        };
      }
    }
  }

  // 3) Controle de velocidade garantido em Doubles (mantendo aleatoriedade entre espécies)
  if (
    format === 'doubles' &&
    !effectiveBuilds.some((b) => hasSpeedControlInMoves(b.moves, allowTrickRoomOnTeam))
  ) {
    let injected = false;
    const candidateIndices = shuffleWithRng(
      picked.map((_, i) => i),
      rng
    );
    // Primeiro tenta ativar uma variante natural de controle de velocidade de algum membro
    for (const idx of candidateIndices) {
      if (idx === megaHolderIdx) continue;
      const entry = picked[idx];
      const speedVar = getMovesetVariantsForPoolEntry(entry, 'doubles').find((v) =>
        hasSpeedControlInMoves(v.moves, allowTrickRoomOnTeam)
      );
      if (speedVar) {
        const safeAb =
          WEATHER_DEPENDENT_ABILITIES[speedVar.ability] &&
          !teamWeathers.has(WEATHER_DEPENDENT_ABILITIES[speedVar.ability])
            ? getNonWeatherFallbackAbility(entry.species, format) || speedVar.ability
            : speedVar.ability;
        effectiveBuilds[idx] = {
          ...speedVar,
          ability: safeAb,
          moves: [...speedVar.moves],
          _role: entry.role || 'physical',
        };
        injected = true;
        break;
      }
    }
    // Fallback: injeta golpe legal de controle de velocidade em um membro aleatório compatível
    if (!injected) {
      const speedCtrlMoves = [
        'Icy Wind',
        'Tailwind',
        'Fake Out',
        'Electroweb',
        'Thunder Wave',
        'Nuzzle',
        'Glare',
        'Scary Face',
        'Rock Tomb',
        'Low Sweep',
        'Mud Shot',
      ];
      for (const idx of candidateIndices) {
        const entry = picked[idx];
        const build = effectiveBuilds[idx];
        const legal = getLearnsetMoveIdsForSpecies(entry.species);
        const usedIds = new Set(build.moves.map((m) => Dex.toID(m)));
        const mvChoice = speedCtrlMoves.find((mv) => {
          const id = Dex.toID(mv);
          if (!legal.has(id) || usedIds.has(id)) return false;
          // Não coloca golpe de Status se item travado for Assault Vest (ainda será escolhido depois, mas evita conflito)
          return true;
        });
        if (mvChoice) {
          const nextMoves = [...build.moves];
          const replacePos = nextMoves.findIndex((m) => Dex.toID(m) !== 'protect');
          nextMoves[replacePos >= 0 ? Math.min(nextMoves.length - 1, Math.max(2, replacePos)) : 3] =
            mvChoice;
          effectiveBuilds[idx] = { ...build, moves: nextMoves };
          injected = true;
          break;
        }
      }
    }
  }

  const usedItems = new Set();
  if (megaStoneName) {
    usedItems.add(Dex.toID(megaStoneName));
  }

  const finalizedMembers = picked.map((entry, idx) => {
    const isMegaHolder = idx === megaHolderIdx && Boolean(megaOption);
    const effectiveBuild = effectiveBuilds[idx];
    const effectiveRole = effectiveBuild._role || entry.role || 'physical';
    const chosenItem = isMegaHolder
      ? megaStoneName
      : pickUniqueItemForBuild(entry, effectiveBuild, usedItems);
    const chosenBuild = {
      ...effectiveBuild,
      moves: enforceFormatProtectAndSupportMoves({
        species: entry.species,
        role: effectiveRole,
        format,
        item: chosenItem,
        ability: effectiveBuild.ability,
        nature: effectiveBuild.nature,
        evs: effectiveBuild.evs,
        moves: effectiveBuild.moves,
        legalMoveIds: getLearnsetMoveIdsForSpecies(entry.species),
        forbidProtect,
      }),
    };
    return { entry, chosenItem, chosenBuild };
  });

  // Garantia final pós-Protect: nenhum time de Doubles sai sem controle de velocidade
  if (
    format === 'doubles' &&
    !finalizedMembers.some((m) => hasSpeedControlInMoves(m.chosenBuild.moves, allowTrickRoomOnTeam))
  ) {
    const speedCtrlMoves = [
      'Icy Wind',
      'Fake Out',
      'Electroweb',
      'Tailwind',
      'Thunder Wave',
      'Nuzzle',
      'Glare',
      'Rock Tomb',
      'Low Sweep',
      'Mud Shot',
      'Scary Face',
    ];
    const order = shuffleWithRng(
      finalizedMembers.map((_, i) => i),
      rng
    );
    for (const idx of order) {
      const { entry, chosenItem, chosenBuild } = finalizedMembers[idx];
      const legal = getLearnsetMoveIdsForSpecies(entry.species);
      const usedIds = new Set(chosenBuild.moves.map((m) => Dex.toID(m)));
      const isAssaultVest = Dex.toID(chosenItem) === 'assaultvest';
      const mvChoice = speedCtrlMoves.find((mv) => {
        const mvObj = Dex.moves.get(mv);
        if (!mvObj?.exists || !legal.has(mvObj.id) || usedIds.has(mvObj.id)) return false;
        if (isAssaultVest && mvObj.category === 'Status') return false;
        return true;
      });
      if (mvChoice) {
        const nextMoves = [...chosenBuild.moves];
        let replacePos = -1;
        for (let i = nextMoves.length - 1; i >= 0; i--) {
          if (Dex.toID(nextMoves[i]) !== 'protect') {
            replacePos = i;
            break;
          }
        }
        nextMoves[replacePos >= 0 ? replacePos : 2] = mvChoice;
        finalizedMembers[idx] = {
          entry,
          chosenItem,
          chosenBuild: { ...chosenBuild, moves: nextMoves },
        };
        break;
      }
    }
  }

  const blocks = finalizedMembers.map(({ entry, chosenItem, chosenBuild }) =>
    formatEntryToPokePasteBlock(entry, format, chosenItem, chosenBuild)
  );

  return {
    entries: picked,
    totalPower: currentPower,
    pokePasteText: blocks.join('\n\n'),
  };
}

/**
 * Gera um par de equipes aleatórias balanceadas (Oponente + Rental) com:
 * - Zero espécies repetidas entre os 12 Pokémon
 * - Builds individuais coerentes para Singles ou Doubles VGC
 * - Equilíbrio de papéis (físico, especial, tank, suporte), tipos e poder total
 * - Item Clause garantido (6 itens únicos por equipe)
 */
export function generateBalancedRandomMatchup({
  seedKey,
  format = 'singles',
  powerTarget = 12,
}) {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const seed = typeof seedKey === 'number' ? seedKey >>> 0 : hashSeedString(`${seedKey}:${normalizedFormat}`);
  const rng = createSeededRng(seed);
  const shuffledPool = shuffleWithRng(BALANCED_POKEMON_POOL, rng);

  // Tenta algumas variações para garantir paridade de poder (diferença <= 1)
  let bestPair = null;
  let bestDiff = Infinity;

  for (let attempt = 0; attempt < 5; attempt++) {
    const attemptRng = createSeededRng((seed + attempt * 2654435761) >>> 0);
    const poolOrder = shuffleWithRng(shuffledPool, attemptRng);
    const excluded = new Set();

    const opponentTeam = pickBalancedSingleTeam({
      pool: poolOrder,
      format: normalizedFormat,
      rng: attemptRng,
      excludedSpecies: excluded,
      targetPowerSum: powerTarget,
      forbidProtect: true,
    });

    const rentalTeam = pickBalancedSingleTeam({
      pool: poolOrder,
      format: normalizedFormat,
      rng: attemptRng,
      excludedSpecies: excluded,
      targetPowerSum: opponentTeam.totalPower,
    });

    const diff = Math.abs(opponentTeam.totalPower - rentalTeam.totalPower);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestPair = { opponentTeam, rentalTeam };
      if (diff === 0) break;
    }
  }

  return {
    seed,
    format: normalizedFormat,
    opponentTeamPaste: bestPair.opponentTeam.pokePasteText,
    rentalTeamPaste: bestPair.rentalTeam.pokePasteText,
    opponentPower: bestPair.opponentTeam.totalPower,
    rentalPower: bestPair.rentalTeam.totalPower,
  };
}

const RENTAL_OPTION_LABELS = [
  'Opção 1 · Equilíbrio Tático',
  'Opção 2 · Pressão & Controle',
  'Opção 3 · Versatilidade',
];

/**
 * Gera 1 equipe adversária aleatória balanceada e 3 opções distintas de equipes emprestadas
 * para o Desafio Diário, todas balanceadas e sem espécies repetidas contra o oponente.
 */
const LEGENDARY_SPECIES_TAGS = new Set([
  'Restricted Legendary',
  'Sub-Legendary',
  'Mythical',
  'Ultra Beast',
  'Paradox',
]);

export function isLegendarySpecies(speciesName) {
  const sp = Dex.species.get(speciesName || '');
  if (!sp?.exists) return false;
  return Array.isArray(sp.tags) && sp.tags.some((t) => LEGENDARY_SPECIES_TAGS.has(t));
}

export function generateDailyBalancedMatchup({
  seedKey,
  playerSeedKey = null,
  format = 'singles',
  rentalCount = 3,
  powerTarget = 12,
  poolOverride = null,
  opponentPoolOverride = null,
  playerPoolOverride = null,
  guaranteeMega = true,
}) {
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const seed =
    typeof seedKey === 'number' ? seedKey >>> 0 : hashSeedString(`${seedKey}:${normalizedFormat}`);
  const playerSeed =
    playerSeedKey !== null && playerSeedKey !== undefined
      ? typeof playerSeedKey === 'number'
        ? playerSeedKey >>> 0
        : hashSeedString(`${playerSeedKey}:${normalizedFormat}`)
      : seed;
  const baseRng = createSeededRng(seed);
  const sharedPool =
    Array.isArray(poolOverride) && poolOverride.length >= 14 ? poolOverride : BALANCED_POKEMON_POOL;
  const opponentBasePool =
    Array.isArray(opponentPoolOverride) && opponentPoolOverride.length >= 14
      ? opponentPoolOverride
      : sharedPool;
  const playerBasePool =
    Array.isArray(playerPoolOverride) && playerPoolOverride.length >= 14
      ? playerPoolOverride
      : sharedPool;
  const nonLegendaryPlayerPool = playerBasePool.filter((e) => !isLegendarySpecies(e.species));
  const playerPool = nonLegendaryPlayerPool.length >= 12 ? nonLegendaryPlayerPool : playerBasePool;
  const shuffledPool = shuffleWithRng(opponentBasePool, baseRng);

  const opponentExcluded = new Set();
  const opponentTeam = pickBalancedSingleTeam({
    pool: shuffledPool,
    format: normalizedFormat,
    rng: baseRng,
    excludedSpecies: opponentExcluded,
    targetPowerSum: powerTarget,
    forbidProtect: true,
    guaranteeMega,
  });

  const opponentBaseKeys = new Set(
    opponentTeam.entries.map((entry) => getBaseSpeciesKey(entry.species))
  );

  const rentalOptions = [];
  const usedRentalSignatures = new Set();
  const usedRentalBaseKeys = new Set();

  for (let optIdx = 0; optIdx < rentalCount; optIdx++) {
    let bestOption = null;
    let bestScore = -Infinity;

    for (let attempt = 0; attempt < 6; attempt++) {
      const optRng = createSeededRng(
        (playerSeed + (optIdx + 1) * 7919 + attempt * 2654435761) >>> 0
      );
      const poolOrder = shuffleWithRng(playerPool, optRng);
      // Exclusão estrita: nenhum Pokémon se repete entre os 3 times selecionáveis do Desafio Diário
      const excluded = new Set(usedRentalBaseKeys);

      const team = pickBalancedSingleTeam({
        pool: poolOrder,
        format: normalizedFormat,
        rng: optRng,
        excludedSpecies: excluded,
        softExcludedSpecies: opponentBaseKeys,
        targetPowerSum: opponentTeam.totalPower,
        guaranteeMega,
      });

      const sig = team.entries
        .map((e) => e.species)
        .sort()
        .join('|');
      if (usedRentalSignatures.has(sig)) continue;

      const overlapWithOpponent = team.entries.filter((e) =>
        opponentBaseKeys.has(getBaseSpeciesKey(e.species))
      ).length;
      const powerDiff = Math.abs(team.totalPower - opponentTeam.totalPower);
      const score = -powerDiff * 4 - overlapWithOpponent * 6;
      if (score > bestScore) {
        bestScore = score;
        bestOption = { ...team, sig };
      }
      if (powerDiff === 0 && overlapWithOpponent === 0) break;
    }

    if (bestOption) {
      usedRentalSignatures.add(bestOption.sig);
      for (const e of bestOption.entries) {
        usedRentalBaseKeys.add(getBaseSpeciesKey(e.species));
      }
      rentalOptions.push({
        id: `rental-${optIdx + 1}`,
        index: optIdx,
        name:
          RENTAL_OPTION_LABELS[optIdx] || `Opção ${optIdx + 1}`,
        entries: bestOption.entries,
        totalPower: bestOption.totalPower,
        pokePasteText: bestOption.pokePasteText,
      });
    }
  }

  return {
    seed,
    format: normalizedFormat,
    opponentTeamPaste: opponentTeam.pokePasteText,
    opponentPower: opponentTeam.totalPower,
    rentalOptions: rentalOptions.map(({ id, index, name, totalPower, pokePasteText }) => ({
      id,
      index,
      name,
      totalPower,
      pokePasteText,
    })),
  };
}
