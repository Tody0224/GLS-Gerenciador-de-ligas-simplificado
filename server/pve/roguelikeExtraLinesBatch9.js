// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 9 — +30 LINHAS GEN 5–7)
// Equilíbrio entre papéis: physical, special, bulky e support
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

export function buildExtraRoguelikeLinesBatch9({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+10) =================
    {
      lineId: 'pansage',
      role: 'physical',
      stages: [
        S('Pansage', 'Overgrow', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Seed Bomb', 'Knock Off', 'Low Sweep', 'Crunch'],
          ['Seed Bomb', 'Knock Off', 'Helping Hand', 'Protect']),
        S('Simisage', 'Overgrow', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Seed Bomb', 'Knock Off', 'Superpower', 'Gunk Shot'],
          ['Seed Bomb', 'Knock Off', 'Superpower', 'Protect']),
      ],
    },
    {
      lineId: 'pidove',
      role: 'physical',
      stages: [
        S('Pidove', 'Super Luck', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Dual Wingbeat', 'U-turn', 'Quick Attack', 'Tailwind'],
          ['Dual Wingbeat', 'Tailwind', 'U-turn', 'Protect']),
        S('Tranquill', 'Super Luck', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Dual Wingbeat', 'U-turn', 'Roost', 'Tailwind'],
          ['Dual Wingbeat', 'Tailwind', 'U-turn', 'Protect']),
        S('Unfezant', 'Super Luck', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Brave Bird', 'Night Slash', 'U-turn', 'Roost'],
          ['Brave Bird', 'Night Slash', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'sawk',
      role: 'physical',
      stages: [
        S('Sawk', 'Sturdy', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Close Combat', 'Knock Off', 'Earthquake', 'Ice Punch'],
          ['Close Combat', 'Knock Off', 'Rock Slide', 'Protect']),
      ],
    },
    {
      lineId: 'basculin',
      role: 'physical',
      stages: [
        S('Basculin', 'Adaptability', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Life Orb',
          ['Wave Crash', 'Flip Turn', 'Aqua Jet', 'Crunch'],
          ['Wave Crash', 'Flip Turn', 'Aqua Jet', 'Protect']),
      ],
    },
    {
      lineId: 'cubchoo',
      role: 'physical',
      stages: [
        S('Cubchoo', 'Slush Rush', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Ice Punch', 'Play Rough', 'Low Kick', 'Night Slash'],
          ['Ice Punch', 'Play Rough', 'Low Kick', 'Protect']),
        S('Beartic', 'Slush Rush', 'Adamant', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Life Orb',
          ['Icicle Crash', 'Close Combat', 'Earthquake', 'Aqua Jet'],
          ['Icicle Crash', 'Close Combat', 'Aqua Jet', 'Protect']),
      ],
    },
    {
      lineId: 'bouffalant',
      role: 'physical',
      stages: [
        S('Bouffalant', 'Sap Sipper', 'Adamant', EV_PHYS_BULKY, 'Choice Band', 'Assault Vest',
          ['Body Slam', 'Earthquake', 'Close Combat', 'Megahorn'],
          ['Body Slam', 'Earthquake', 'Close Combat', 'Throat Chop']),
      ],
    },
    {
      lineId: 'durant',
      role: 'physical',
      stages: [
        S('Durant', 'Hustle', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['First Impression', 'Iron Head', 'Superpower', 'Crunch'],
          ['First Impression', 'Iron Head', 'Rock Slide', 'Protect']),
      ],
    },
    {
      lineId: 'yungoos',
      role: 'physical',
      stages: [
        S('Yungoos', 'Stakeout', 'Adamant', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Crunch', 'Double-Edge', 'U-turn', 'Stomping Tantrum'],
          ['Crunch', 'Double-Edge', 'U-turn', 'Protect']),
        S('Gumshoos', 'Stakeout', 'Adamant', EV_PHYS_BULKY, 'Choice Band', 'Assault Vest',
          ['Double-Edge', 'Crunch', 'Earthquake', 'Ice Punch'],
          ['Double-Edge', 'Crunch', 'Earthquake', 'Ice Punch']),
      ],
    },
    {
      lineId: 'passimian',
      role: 'physical',
      stages: [
        S('Passimian', 'Defiant', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Assault Vest',
          ['Close Combat', 'U-turn', 'Knock Off', 'Rock Slide'],
          ['Close Combat', 'U-turn', 'Knock Off', 'Rock Slide']),
      ],
    },
    {
      lineId: 'druddigon',
      role: 'physical',
      stages: [
        S('Druddigon', 'Rough Skin', 'Adamant', EV_PHYS_BULKY, 'Rocky Helmet', 'Assault Vest',
          ['Outrage', 'Earthquake', 'Gunk Shot', 'Sucker Punch'],
          ['Dragon Claw', 'Earthquake', 'Gunk Shot', 'Sucker Punch']),
      ],
    },

    // ================= SPECIAL (+9) =================
    {
      lineId: 'pansear',
      role: 'special',
      stages: [
        S('Pansear', 'Blaze', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Flamethrower', 'Fire Blast', 'Grass Knot', 'Nasty Plot'],
          ['Heat Wave', 'Grass Knot', 'Will-O-Wisp', 'Protect']),
        S('Simisear', 'Blaze', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Fire Blast', 'Focus Blast', 'Grass Knot', 'Nasty Plot'],
          ['Heat Wave', 'Focus Blast', 'Grass Knot', 'Protect']),
      ],
    },
    {
      lineId: 'panpour',
      role: 'special',
      stages: [
        S('Panpour', 'Torrent', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Surf', 'Ice Beam', 'Grass Knot', 'Nasty Plot'],
          ['Surf', 'Ice Beam', 'Icy Wind', 'Protect']),
        S('Simipour', 'Torrent', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Hydro Pump', 'Ice Beam', 'Focus Blast', 'Nasty Plot'],
          ['Surf', 'Ice Beam', 'Focus Blast', 'Protect']),
      ],
    },
    {
      lineId: 'maractus',
      role: 'special',
      stages: [
        S('Maractus', 'Storm Drain', 'Modest', EV_SPEC_BULKY, 'Life Orb', 'Focus Sash',
          ['Giga Drain', 'Energy Ball', 'Weather Ball', 'Spikes'],
          ['Giga Drain', 'Weather Ball', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'sigilyph',
      role: 'special',
      stages: [
        S('Sigilyph', 'Magic Guard', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Sitrus Berry',
          ['Psychic', 'Air Slash', 'Heat Wave', 'Roost'],
          ['Psychic', 'Tailwind', 'Heat Wave', 'Protect']),
      ],
    },
    {
      lineId: 'ducklett',
      role: 'special',
      stages: [
        S('Ducklett', 'Hydration', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Surf', 'Air Slash', 'Ice Beam', 'Roost'],
          ['Icy Wind', 'Tailwind', 'Air Slash', 'Protect']),
        S('Swanna', 'Hydration', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Hydro Pump', 'Hurricane', 'Ice Beam', 'Roost'],
          ['Tailwind', 'Hurricane', 'Icy Wind', 'Protect']),
      ],
    },
    {
      lineId: 'cryogonal',
      role: 'special',
      stages: [
        S('Cryogonal', 'Levitate', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Freeze-Dry', 'Rapid Spin', 'Recover', 'Flash Cannon'],
          ['Freeze-Dry', 'Icy Wind', 'Flash Cannon', 'Protect']),
      ],
    },
    {
      lineId: 'heatmor',
      role: 'special',
      stages: [
        S('Heatmor', 'Flash Fire', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Life Orb',
          ['Fire Blast', 'Giga Drain', 'Focus Blast', 'Scorching Sands'],
          ['Heat Wave', 'Giga Drain', 'Scorching Sands', 'Protect']),
      ],
    },
    {
      lineId: 'oricorio',
      role: 'special',
      stages: [
        S('Oricorio', 'Dancer', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Quiver Dance', 'Hurricane', 'Revelation Dance', 'Roost'],
          ['Hurricane', 'Revelation Dance', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'wishiwashi',
      role: 'special',
      stages: [
        S('Wishiwashi', 'Schooling', 'Quiet', EV_SPEC_BULKY, 'Assault Vest', 'Sitrus Berry',
          ['Hydro Pump', 'Ice Beam', 'Earthquake', 'Flip Turn'],
          ['Muddy Water', 'Ice Beam', 'Flip Turn', 'Protect']),
      ],
    },

    // ================= BULKY (+6) =================
    {
      lineId: 'throh',
      role: 'bulky',
      stages: [
        S('Throh', 'Guts', 'Careful', EV_SPD, 'Flame Orb', 'Sitrus Berry',
          ['Facade', 'Circle Throw', 'Knock Off', 'Bulk Up'],
          ['Brick Break', 'Knock Off', 'Wide Guard', 'Protect'],
          { doublesAbility: 'Inner Focus' }),
      ],
    },
    {
      lineId: 'alomomola',
      role: 'bulky',
      stages: [
        S('Alomomola', 'Regenerator', 'Bold', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Scald', 'Flip Turn', 'Wish', 'Protect'],
          ['Scald', 'Flip Turn', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'stunfisk',
      role: 'bulky',
      stages: [
        S('Stunfisk', 'Static', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Earth Power', 'Discharge', 'Stealth Rock', 'Sludge Bomb'],
          ['Earth Power', 'Electroweb', 'Sludge Bomb', 'Protect']),
      ],
    },
    {
      lineId: 'furfrou',
      role: 'bulky',
      stages: [
        S('Furfrou', 'Fur Coat', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Zen Headbutt', 'U-turn', 'Cotton Guard', 'Thunder Wave'],
          ['Zen Headbutt', 'U-turn', 'Thunder Wave', 'Protect']),
      ],
    },
    {
      lineId: 'carbink',
      role: 'bulky',
      stages: [
        S('Carbink', 'Sturdy', 'Bold', EV_DEF, 'Leftovers', 'Mental Herb',
          ['Body Press', 'Iron Defense', 'Moonblast', 'Stealth Rock'],
          ['Moonblast', 'Trick Room', 'Body Press', 'Protect']),
      ],
    },
    {
      lineId: 'pyukumuku',
      role: 'bulky',
      stages: [
        S('Pyukumuku', 'Unaware', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Recover', 'Toxic', 'Soak', 'Mirror Coat'],
          ['Recover', 'Toxic', 'Soak', 'Protect']),
      ],
    },

    // ================= SUPPORT (+5) =================
    {
      lineId: 'emolga',
      role: 'support',
      stages: [
        S('Emolga', 'Motor Drive', 'Timid', EV_SUP_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Volt Switch', 'Air Slash', 'Encore', 'Roost'],
          ['Tailwind', 'Electroweb', 'Encore', 'Protect']),
      ],
    },
    {
      lineId: 'dedenne',
      role: 'support',
      stages: [
        S('Dedenne', 'Cheek Pouch', 'Timid', EV_SUP_FAST, 'Sitrus Berry', 'Sitrus Berry',
          ['Volt Switch', 'Dazzling Gleam', 'Super Fang', 'Nuzzle'],
          ['Nuzzle', 'Super Fang', 'Dazzling Gleam', 'Protect']),
      ],
    },
    {
      lineId: 'klefki',
      role: 'support',
      stages: [
        S('Klefki', 'Prankster', 'Bold', EV_DEF, 'Light Clay', 'Sitrus Berry',
          ['Reflect', 'Light Screen', 'Thunder Wave', 'Foul Play'],
          ['Reflect', 'Light Screen', 'Thunder Wave', 'Dazzling Gleam']),
      ],
    },
    {
      lineId: 'comfey',
      role: 'support',
      stages: [
        S('Comfey', 'Triage', 'Bold', EV_DEF, 'Big Root', 'Sitrus Berry',
          ['Draining Kiss', 'Giga Drain', 'Calm Mind', 'Synthesis'],
          ['Draining Kiss', 'Floral Healing', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'oranguru',
      role: 'support',
      stages: [
        S('Oranguru', 'Telepathy', 'Sassy', EV_SPD, 'Leftovers', 'Mental Herb',
          ['Psychic', 'Foul Play', 'Calm Mind', 'Taunt'],
          ['Instruct', 'Trick Room', 'Psychic', 'Protect']),
      ],
    },
  ];
}
