// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 13 — +29 LINHAS RARAS)
// Paradox (Past/Future), Ruin Quartet, Loyal Three, Ogerpon e Pecharunt
// (exclusivos Andar 11+, taxa rara).
// =========================================================================

const EV_PHYS_FAST = '252 Atk / 4 SpD / 252 Spe';
const EV_PHYS_BULKY = '252 HP / 252 Atk / 4 SpD';
const EV_SPEC_FAST = '252 SpA / 4 SpD / 252 Spe';
const EV_SPEC_BULKY = '252 HP / 252 SpA / 4 SpD';
const EV_DEF = '252 HP / 252 Def / 4 SpD';
const EV_SPD = '252 HP / 4 Def / 252 SpD';
const EV_SUP_FAST = '252 HP / 4 SpD / 252 Spe';

function st(
  makeStage,
  species,
  ability,
  nature,
  evs,
  singlesItem,
  doublesItem,
  singlesMoves,
  doublesMoves,
  extra = {}
) {
  return makeStage({
    species,
    ability,
    doublesAbility: extra.doublesAbility || ability,
    nature,
    doublesNature: extra.doublesNature || nature,
    evs,
    doublesEvs: extra.doublesEvs || evs,
    singlesItem,
    doublesItem,
    singlesMoves,
    doublesMoves,
  });
}

export function buildExtraRoguelikeLinesBatch13({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);
  const rare = (lineId, role, stages) => ({
    lineId,
    role,
    isRareLegendary: true,
    minFloor: 11,
    stages,
  });

  return [
    // ================= Paradox Past =================
    rare('greattusk', 'physical', [
      S('Great Tusk', 'Protosynthesis', 'Jolly', EV_PHYS_FAST, 'Booster Energy', 'Clear Amulet',
        ['Headlong Rush', 'Close Combat', 'Ice Spinner', 'Rapid Spin'],
        ['Headlong Rush', 'Close Combat', 'Ice Spinner', 'Protect']),
    ]),
    rare('screamtail', 'support', [
      S('Scream Tail', 'Protosynthesis', 'Timid', EV_SUP_FAST, 'Leftovers', 'Booster Energy',
        ['Dazzling Gleam', 'Wish', 'Thunder Wave', 'Encore'],
        ['Dazzling Gleam', 'Disable', 'Encore', 'Protect']),
    ]),
    rare('brutebonnet', 'support', [
      S('Brute Bonnet', 'Protosynthesis', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
        ['Seed Bomb', 'Sucker Punch', 'Spore', 'Close Combat'],
        ['Sucker Punch', 'Spore', 'Rage Powder', 'Protect'],
        { doublesNature: 'Impish', doublesEvs: EV_DEF }),
    ]),
    rare('fluttermane', 'special', [
      S('Flutter Mane', 'Protosynthesis', 'Timid', EV_SPEC_FAST, 'Booster Energy', 'Booster Energy',
        ['Moonblast', 'Shadow Ball', 'Mystical Fire', 'Calm Mind'],
        ['Moonblast', 'Shadow Ball', 'Icy Wind', 'Protect']),
    ]),
    rare('slitherwing', 'physical', [
      S('Slither Wing', 'Protosynthesis', 'Adamant', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Assault Vest',
        ['First Impression', 'Close Combat', 'U-turn', 'Flare Blitz'],
        ['First Impression', 'Close Combat', 'Leech Life', 'Flare Blitz']),
    ]),
    rare('sandyshocks', 'special', [
      S('Sandy Shocks', 'Protosynthesis', 'Timid', EV_SPEC_FAST, 'Booster Energy', 'Booster Energy',
        ['Earth Power', 'Thunderbolt', 'Volt Switch', 'Stealth Rock'],
        ['Earth Power', 'Thunderbolt', 'Electroweb', 'Protect']),
    ]),
    rare('roaringmoon', 'physical', [
      S('Roaring Moon', 'Protosynthesis', 'Jolly', EV_PHYS_FAST, 'Booster Energy', 'Booster Energy',
        ['Dragon Dance', 'Knock Off', 'Acrobatics', 'Earthquake'],
        ['Knock Off', 'Acrobatics', 'Tailwind', 'Protect']),
    ]),
    rare('walkingwake', 'special', [
      S('Walking Wake', 'Protosynthesis', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Life Orb',
        ['Hydro Steam', 'Draco Meteor', 'Flamethrower', 'Flip Turn'],
        ['Hydro Steam', 'Draco Meteor', 'Flamethrower', 'Protect']),
    ]),
    rare('gougingfire', 'physical', [
      S('Gouging Fire', 'Protosynthesis', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Clear Amulet',
        ['Dragon Dance', 'Flare Blitz', 'Dragon Claw', 'Morning Sun'],
        ['Heat Crash', 'Breaking Swipe', 'Howl', 'Burning Bulwark']),
    ]),
    rare('ragingbolt', 'special', [
      S('Raging Bolt', 'Protosynthesis', 'Modest', EV_SPEC_BULKY, 'Leftovers', 'Assault Vest',
        ['Thunderclap', 'Thunderbolt', 'Dragon Pulse', 'Calm Mind'],
        ['Thunderclap', 'Thunderbolt', 'Draco Meteor', 'Snarl']),
    ]),

    // ================= Paradox Future =================
    rare('irontreads', 'physical', [
      S('Iron Treads', 'Quark Drive', 'Jolly', EV_PHYS_FAST, 'Booster Energy', 'Assault Vest',
        ['Earthquake', 'Iron Head', 'Knock Off', 'Rapid Spin'],
        ['High Horsepower', 'Iron Head', 'Knock Off', 'Volt Switch']),
    ]),
    rare('ironbundle', 'special', [
      S('Iron Bundle', 'Quark Drive', 'Timid', EV_SPEC_FAST, 'Booster Energy', 'Booster Energy',
        ['Freeze-Dry', 'Hydro Pump', 'Ice Beam', 'Flip Turn'],
        ['Freeze-Dry', 'Hydro Pump', 'Icy Wind', 'Protect']),
    ]),
    rare('ironhands', 'physical', [
      S('Iron Hands', 'Quark Drive', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
        ['Drain Punch', 'Wild Charge', 'Ice Punch', 'Heavy Slam'],
        ['Fake Out', 'Drain Punch', 'Wild Charge', 'Heavy Slam']),
    ]),
    rare('ironjugulis', 'special', [
      S('Iron Jugulis', 'Quark Drive', 'Timid', EV_SPEC_FAST, 'Booster Energy', 'Booster Energy',
        ['Dark Pulse', 'Hurricane', 'Earth Power', 'Taunt'],
        ['Snarl', 'Air Slash', 'Tailwind', 'Protect']),
    ]),
    rare('ironmoth', 'special', [
      S('Iron Moth', 'Quark Drive', 'Timid', EV_SPEC_FAST, 'Booster Energy', 'Booster Energy',
        ['Fiery Dance', 'Sludge Wave', 'Energy Ball', 'Dazzling Gleam'],
        ['Heat Wave', 'Sludge Wave', 'Acid Spray', 'Protect']),
    ]),
    rare('ironthorns', 'physical', [
      S('Iron Thorns', 'Quark Drive', 'Jolly', EV_PHYS_FAST, 'Loaded Dice', 'Clear Amulet',
        ['Dragon Dance', 'Rock Blast', 'Pin Missile', 'Earthquake'],
        ['Rock Slide', 'Wild Charge', 'Ice Punch', 'Protect']),
    ]),
    rare('ironvaliant', 'special', [
      S('Iron Valiant', 'Quark Drive', 'Timid', EV_SPEC_FAST, 'Booster Energy', 'Booster Energy',
        ['Moonblast', 'Close Combat', 'Thunderbolt', 'Encore'],
        ['Moonblast', 'Close Combat', 'Icy Wind', 'Wide Guard']),
    ]),
    rare('ironleaves', 'physical', [
      S('Iron Leaves', 'Quark Drive', 'Jolly', EV_PHYS_FAST, 'Booster Energy', 'Clear Amulet',
        ['Psyblade', 'Leaf Blade', 'Close Combat', 'Swords Dance'],
        ['Psyblade', 'Leaf Blade', 'Close Combat', 'Protect']),
    ]),
    rare('ironboulder', 'physical', [
      S('Iron Boulder', 'Quark Drive', 'Jolly', EV_PHYS_FAST, 'Booster Energy', 'Clear Amulet',
        ['Mighty Cleave', 'Zen Headbutt', 'Close Combat', 'Swords Dance'],
        ['Mighty Cleave', 'Sacred Sword', 'Zen Headbutt', 'Protect']),
    ]),
    rare('ironcrown', 'special', [
      S('Iron Crown', 'Quark Drive', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Booster Energy',
        ['Tachyon Cutter', 'Psychic', 'Focus Blast', 'Volt Switch'],
        ['Tachyon Cutter', 'Expanding Force', 'Psychic', 'Protect']),
    ]),

    // ================= Ruin Quartet =================
    rare('wochien', 'support', [
      S('Wo-Chien', 'Tablets of Ruin', 'Calm', EV_SPD, 'Leftovers', 'Leftovers',
        ['Giga Drain', 'Foul Play', 'Leech Seed', 'Protect'],
        ['Ruination', 'Pollen Puff', 'Leech Seed', 'Protect']),
    ]),
    rare('chienpao', 'physical', [
      S('Chien-Pao', 'Sword of Ruin', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
        ['Icicle Crash', 'Crunch', 'Ice Shard', 'Sacred Sword'],
        ['Icicle Crash', 'Sucker Punch', 'Sacred Sword', 'Protect']),
    ]),
    rare('tinglu', 'support', [
      S('Ting-Lu', 'Vessel of Ruin', 'Careful', EV_SPD, 'Leftovers', 'Assault Vest',
        ['Earthquake', 'Ruination', 'Stealth Rock', 'Whirlwind'],
        ['Stomping Tantrum', 'Ruination', 'Heavy Slam', 'Snarl']),
    ]),
    rare('chiyu', 'special', [
      S('Chi-Yu', 'Beads of Ruin', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Choice Scarf',
        ['Overheat', 'Dark Pulse', 'Flamethrower', 'Psychic'],
        ['Heat Wave', 'Dark Pulse', 'Overheat', 'Snarl']),
    ]),

    // ================= Loyal Three, Ogerpon & Pecharunt =================
    rare('okidogi', 'physical', [
      S('Okidogi', 'Toxic Chain', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Assault Vest',
        ['Drain Punch', 'Gunk Shot', 'Knock Off', 'Bulk Up'],
        ['Drain Punch', 'Gunk Shot', 'Upper Hand', 'Knock Off']),
    ]),
    rare('munkidori', 'special', [
      S('Munkidori', 'Toxic Chain', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Life Orb',
        ['Sludge Wave', 'Psychic', 'Focus Blast', 'U-turn'],
        ['Fake Out', 'Sludge Bomb', 'Psychic', 'Protect']),
    ]),
    rare('fezandipiti', 'support', [
      S('Fezandipiti', 'Toxic Chain', 'Jolly', EV_SUP_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Play Rough', 'Gunk Shot', 'U-turn', 'Roost'],
        ['Icy Wind', 'Moonblast', 'Tailwind', 'Protect'],
        { doublesNature: 'Timid' }),
    ]),
    rare('ogerpon', 'physical', [
      S('Ogerpon', 'Defiant', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Clear Amulet',
        ['Ivy Cudgel', 'Play Rough', 'U-turn', 'Swords Dance'],
        ['Ivy Cudgel', 'Follow Me', 'Spiky Shield', 'Superpower']),
    ]),
    rare('pecharunt', 'support', [
      S('Pecharunt', 'Poison Puppeteer', 'Bold', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Malignant Chain', 'Shadow Ball', 'Parting Shot', 'Recover'],
        ['Malignant Chain', 'Shadow Ball', 'Parting Shot', 'Protect']),
    ]),
  ];
}
