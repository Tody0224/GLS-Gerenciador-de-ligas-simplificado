import { EXTRA_MEGA_BUILD_OVERRIDES } from './balancedMegaOverridesExtra.js';

// =========================================================================
// BUILDS DEDICADOS PARA FORMAS MEGA (DESAFIO DIÁRIO + TORRE ROGUELIKE)
// Garante que todo Pokémon que muda de papel, stats, tipo ou habilidade ao
// Mega Evoluir receba moveset, Natureza e EVs adequados à forma Mega.
// =========================================================================

export const MEGA_BUILD_OVERRIDES = {
  'Lucario-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Close Combat', 'Meteor Mash', 'Extreme Speed', 'Swords Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Close Combat', 'Meteor Mash', 'Bullet Punch', 'Swords Dance'] },
  },
  'Lucario-Mega-Z': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Aura Sphere', 'Flash Cannon', 'Dark Pulse', 'Nasty Plot'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Nasty Plot'] },
  },
  'Scizor-Mega': {
    role: 'physical',
    singles: { evs: '248 HP / 252 Atk / 8 SpD', nature: 'Adamant', moves: ['Bullet Punch', 'U-turn', 'Close Combat', 'Swords Dance'] },
    doubles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Bullet Punch', 'Bug Bite', 'Close Combat', 'Swords Dance'] },
  },
  'Heracross-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Pin Missile', 'Rock Blast', 'Close Combat', 'Bullet Seed'] },
    doubles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Pin Missile', 'Rock Blast', 'Close Combat', 'Bullet Seed'] },
  },
  'Staraptor-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Close Combat', 'Brave Bird', 'Roost', 'U-turn'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Close Combat', 'Brave Bird', 'Tailwind', 'Roost'] },
  },
  'Gallade-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Close Combat', 'Zen Headbutt', 'Knock Off', 'Swords Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Close Combat', 'Zen Headbutt', 'Wide Guard', 'Knock Off'] },
  },
  'Gardevoir-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Hyper Voice', 'Psyshock', 'Mystical Fire', 'Calm Mind'] },
    doubles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Hyper Voice', 'Psychic', 'Mystical Fire', 'Trick Room'] },
  },
  'Chandelure-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Shadow Ball', 'Fire Blast', 'Energy Ball', 'Calm Mind'] },
    doubles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Heat Wave', 'Shadow Ball', 'Energy Ball', 'Trick Room'] },
  },
  'Gengar-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Shadow Ball', 'Sludge Wave', 'Focus Blast', 'Nasty Plot'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Taunt'] },
  },
  'Slowbro-Mega': {
    role: 'bulky',
    singles: { evs: '252 HP / 252 Def / 4 SpA', nature: 'Bold', moves: ['Scald', 'Body Press', 'Iron Defense', 'Slack Off'] },
    doubles: { evs: '252 HP / 4 Def / 252 SpA', nature: 'Quiet', moves: ['Scald', 'Psychic', 'Flamethrower', 'Trick Room'] },
  },
  'Raichu-Mega-X': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Volt Tackle', 'Drain Punch', 'Play Rough', 'Knock Off'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Fake Out', 'Volt Tackle', 'Drain Punch', 'Play Rough'] },
  },
  'Raichu-Mega-Y': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Thunder', 'Focus Blast', 'Surf', 'Nasty Plot'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Fake Out', 'Thunder', 'Focus Blast', 'Volt Switch'] },
  },
  'Sableye-Mega': {
    role: 'support',
    singles: { evs: '252 HP / 4 Def / 252 SpD', nature: 'Careful', moves: ['Knock Off', 'Will-O-Wisp', 'Recover', 'Encore'] },
    doubles: { evs: '252 HP / 4 Def / 252 SpD', nature: 'Careful', moves: ['Fake Out', 'Knock Off', 'Will-O-Wisp', 'Recover'] },
  },
  'Clefable-Mega': {
    role: 'bulky',
    singles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Moonblast', 'Air Slash', 'Calm Mind', 'Moonlight'] },
    doubles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Moonblast', 'Air Slash', 'Follow Me', 'Moonlight'] },
  },
  'Garchomp-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Earthquake', 'Scale Shot', 'Fire Fang', 'Swords Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Adamant', moves: ['Stomping Tantrum', 'Dragon Claw', 'Rock Slide', 'Swords Dance'] },
  },
  'Garchomp-Mega-Z': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Draco Meteor', 'Earth Power', 'Fire Blast', 'Stealth Rock'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Draco Meteor', 'Earth Power', 'Fire Blast', 'Dragon Pulse'] },
  },
  'Dragonite-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Draco Meteor', 'Hurricane', 'Fire Blast', 'Roost'] },
    doubles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Draco Meteor', 'Heat Wave', 'Hurricane', 'Tailwind'] },
  },
  'Metagross-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Meteor Mash', 'Psychic Fangs', 'Ice Punch', 'Bullet Punch'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Meteor Mash', 'Psychic Fangs', 'Ice Punch', 'Bullet Punch'] },
  },
  'Tyranitar-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Stone Edge', 'Knock Off', 'Earthquake', 'Dragon Dance'] },
    doubles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Rock Slide', 'Knock Off', 'Low Kick', 'Dragon Dance'] },
  },
  'Baxcalibur-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Icicle Spear', 'Glaive Rush', 'Earthquake', 'Dragon Dance'] },
    doubles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Icicle Crash', 'Glaive Rush', 'Ice Shard', 'High Horsepower'] },
  },
  'Excadrill-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['High Horsepower', 'Iron Head', 'Rapid Spin', 'Swords Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['High Horsepower', 'Iron Head', 'Rock Slide', 'Swords Dance'] },
  },
  'Blaziken-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Adamant', moves: ['Flare Blitz', 'Close Combat', 'Knock Off', 'Swords Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Adamant', moves: ['Flare Blitz', 'Close Combat', 'Thunder Punch', 'Swords Dance'] },
  },
  'Feraligatr-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Liquidation', 'Double-Edge', 'Aqua Jet', 'Dragon Dance'] },
    doubles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Liquidation', 'Double-Edge', 'Ice Punch', 'Dragon Dance'] },
  },
  'Hawlucha-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['High Jump Kick', 'Brave Bird', 'Swords Dance', 'Encore'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['High Jump Kick', 'Brave Bird', 'Taunt', 'Encore'] },
  },
  'Greninja-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'Flip Turn'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Scald', 'Dark Pulse', 'Ice Beam', 'Taunt'] },
  },
  'Charizard-Mega-X': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Flare Blitz', 'Dragon Claw', 'Earthquake', 'Dragon Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Flare Blitz', 'Dragon Claw', 'Thunder Punch', 'Dragon Dance'] },
  },
  'Charizard-Mega-Y': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Fire Blast', 'Solar Beam', 'Air Slash', 'Roost'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Heat Wave', 'Solar Beam', 'Air Slash', 'Scorching Sands'] },
  },
  'Venusaur-Mega': {
    role: 'bulky',
    singles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Giga Drain', 'Sludge Bomb', 'Earth Power', 'Synthesis'] },
    doubles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Giga Drain', 'Sludge Bomb', 'Earth Power', 'Sleep Powder'] },
  },
  'Glimmora-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Power Gem', 'Sludge Wave', 'Earth Power', 'Energy Ball'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Power Gem', 'Sludge Bomb', 'Earth Power', 'Mortal Spin'] },
  },
  'Delphox-Mega': {
    role: 'special',
    singles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Fire Blast', 'Psychic', 'Dazzling Gleam', 'Nasty Plot'] },
    doubles: { evs: '252 SpA / 4 SpD / 252 Spe', nature: 'Timid', moves: ['Heat Wave', 'Psychic', 'Dazzling Gleam', 'Nasty Plot'] },
  },
  'Dragalge-Mega': {
    role: 'bulky',
    singles: { evs: '252 HP / 252 SpA / 4 SpD', nature: 'Modest', moves: ['Draco Meteor', 'Sludge Wave', 'Focus Blast', 'Flip Turn'] },
    doubles: { evs: '252 HP / 4 Def / 252 SpA', nature: 'Quiet', moves: ['Draco Meteor', 'Sludge Bomb', 'Focus Blast', 'Flip Turn'] },
  },
  'Skarmory-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Brave Bird', 'Iron Head', 'Drill Run', 'Swords Dance'] },
    doubles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Jolly', moves: ['Brave Bird', 'Iron Head', 'Tailwind', 'Drill Run'] },
  },
  'Swampert-Mega': {
    role: 'physical',
    singles: { evs: '252 Atk / 4 SpD / 252 Spe', nature: 'Adamant', moves: ['Wave Crash', 'Earthquake', 'Ice Punch', 'Flip Turn'] },
    doubles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Liquidation', 'High Horsepower', 'Wide Guard', 'Rain Dance'] },
  },
  'Chesnaught-Mega': {
    role: 'bulky',
    singles: { evs: '252 HP / 252 Def / 4 Atk', nature: 'Impish', moves: ['Body Press', 'Wood Hammer', 'Iron Defense', 'Synthesis'] },
    doubles: { evs: '252 HP / 252 Def / 4 Atk', nature: 'Impish', moves: ['Drain Punch', 'Wood Hammer', 'Bulk Up', 'Wide Guard'] },
  },
  'Scrafty-Mega': {
    role: 'bulky',
    singles: { evs: '252 HP / 252 Atk / 4 SpD', nature: 'Adamant', moves: ['Drain Punch', 'Knock Off', 'Iron Head', 'Dragon Dance'] },
    doubles: { evs: '252 HP / 4 Atk / 252 SpD', nature: 'Careful', moves: ['Fake Out', 'Drain Punch', 'Knock Off', 'Snarl'] },
  },
  ...EXTRA_MEGA_BUILD_OVERRIDES,
};

export function getMegaBuildOverrideForForm(megaFormSpecies, format = 'singles') {
  const override = MEGA_BUILD_OVERRIDES[megaFormSpecies];
  if (!override) return null;
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
  const fmtBuild = override[normalizedFormat] || override.singles;
  if (!fmtBuild) return null;
  return {
    role: override.role || 'physical',
    evs: fmtBuild.evs,
    nature: fmtBuild.nature,
    moves: [...fmtBuild.moves],
  };
}
