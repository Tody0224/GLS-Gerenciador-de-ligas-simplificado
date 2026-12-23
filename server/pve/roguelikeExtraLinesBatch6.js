// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 6 — +30 LINHAS DIVERSAS)
// Equilíbrio entre papéis: 8 physical, 8 special, 7 bulky e 7 support
// Foco em fósseis, formas regionais, Bug/Steel TR e utilitários clássicos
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

export function buildExtraRoguelikeLinesBatch6({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+8) =================
    {
      lineId: 'kabuto',
      role: 'physical',
      stages: [
        S('Kabuto', 'Swift Swim', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Liquidation', 'Rock Slide', 'Knock Off', 'Aqua Jet'],
          ['Liquidation', 'Rock Slide', 'Aqua Jet', 'Protect']),
        S('Kabutops', 'Swift Swim', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Liquidation', 'Stone Edge', 'Knock Off', 'Aqua Jet'],
          ['Liquidation', 'Rock Slide', 'Aqua Jet', 'Protect']),
      ],
    },
    {
      lineId: 'anorith',
      role: 'physical',
      stages: [
        S('Anorith', 'Battle Armor', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['X-Scissor', 'Rock Slide', 'Knock Off', 'Rapid Spin'],
          ['X-Scissor', 'Rock Slide', 'Knock Off', 'Protect']),
        S('Armaldo', 'Battle Armor', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['X-Scissor', 'Stone Edge', 'Knock Off', 'Earthquake'],
          ['X-Scissor', 'Rock Slide', 'Knock Off', 'Earthquake']),
      ],
    },
    {
      lineId: 'skorupi',
      role: 'physical',
      stages: [
        S('Skorupi', 'Battle Armor', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Poison Jab', 'Knock Off', 'Aqua Tail', 'Toxic Spikes'],
          ['Poison Jab', 'Knock Off', 'Taunt', 'Protect']),
        S('Drapion', 'Sniper', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Assault Vest',
          ['Knock Off', 'Poison Jab', 'Earthquake', 'Ice Fang'],
          ['Knock Off', 'Poison Jab', 'Earthquake', 'Rock Slide']),
      ],
    },
    {
      lineId: 'darumaka',
      role: 'physical',
      stages: [
        S('Darumaka', 'Hustle', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Flare Blitz', 'Rock Slide', 'Superpower', 'U-turn'],
          ['Flare Blitz', 'Rock Slide', 'U-turn', 'Protect']),
        S('Darmanitan', 'Sheer Force', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Life Orb',
          ['Flare Blitz', 'Rock Slide', 'Superpower', 'U-turn'],
          ['Flare Blitz', 'Rock Slide', 'Superpower', 'Protect']),
      ],
    },
    {
      lineId: 'karrablast',
      role: 'physical',
      stages: [
        S('Karrablast', 'Shed Skin', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Megahorn', 'Knock Off', 'Poison Jab', 'Swords Dance'],
          ['Megahorn', 'Knock Off', 'Drill Run', 'Protect']),
        S('Escavalier', 'Overcoat', 'Brave', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Megahorn', 'Iron Head', 'Knock Off', 'Close Combat'],
          ['Megahorn', 'Iron Head', 'Knock Off', 'Close Combat']),
      ],
    },
    {
      lineId: 'bunnelby',
      role: 'physical',
      stages: [
        S('Bunnelby', 'Huge Power', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Earthquake', 'Quick Attack', 'U-turn', 'Stone Edge'],
          ['Earthquake', 'Quick Attack', 'U-turn', 'Protect']),
        S('Diggersby', 'Huge Power', 'Adamant', EV_PHYS_FAST, 'Choice Band', 'Life Orb',
          ['Earthquake', 'Quick Attack', 'Knock Off', 'U-turn'],
          ['Earthquake', 'Quick Attack', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'klink',
      role: 'physical',
      stages: [
        S('Klink', 'Clear Body', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Assurance', 'Wild Charge', 'Shift Gear', 'Protect'],
          ['Assurance', 'Wild Charge', 'Thunder Wave', 'Protect']),
        S('Klang', 'Clear Body', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Assurance', 'Wild Charge', 'Shift Gear', 'Volt Switch'],
          ['Assurance', 'Wild Charge', 'Thunder Wave', 'Protect']),
        S('Klinklang', 'Clear Body', 'Adamant', EV_PHYS_FAST, 'Leftovers', 'Life Orb',
          ['Shift Gear', 'Assurance', 'Wild Charge', 'Volt Switch'],
          ['Assurance', 'Wild Charge', 'Thunder Wave', 'Protect']),
      ],
    },
    {
      lineId: 'tirtouga',
      role: 'physical',
      stages: [
        S('Tirtouga', 'Solid Rock', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Focus Sash',
          ['Aqua Jet', 'Stone Edge', 'Earthquake', 'Shell Smash'],
          ['Liquidation', 'Rock Slide', 'Aqua Jet', 'Protect']),
        S('Carracosta', 'Sturdy', 'Adamant', EV_PHYS_FAST, 'White Herb', 'Weakness Policy',
          ['Shell Smash', 'Liquidation', 'Stone Edge', 'Aqua Jet'],
          ['Liquidation', 'Rock Slide', 'Aqua Jet', 'Protect']),
      ],
    },

    // ================= SPECIAL (+8) =================
    {
      lineId: 'voltorb',
      role: 'special',
      stages: [
        S('Voltorb', 'Static', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Foul Play', 'Taunt'],
          ['Electroweb', 'Volt Switch', 'Taunt', 'Protect']),
        S('Electrode', 'Soundproof', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Foul Play', 'Taunt'],
          ['Electroweb', 'Thunderbolt', 'Taunt', 'Protect']),
      ],
    },
    {
      lineId: 'roselia',
      role: 'special',
      stages: [
        S('Roselia', 'Natural Cure', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Sludge Bomb', 'Sleep Powder', 'Spikes'],
          ['Giga Drain', 'Sludge Bomb', 'Sleep Powder', 'Protect']),
        S('Roserade', 'Technician', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Leaf Storm', 'Sludge Bomb', 'Dazzling Gleam', 'Sleep Powder'],
          ['Giga Drain', 'Sludge Bomb', 'Dazzling Gleam', 'Protect']),
      ],
    },
    {
      lineId: 'taillow',
      role: 'special',
      stages: [
        S('Taillow', 'Guts', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Air Slash', 'Heat Wave', 'U-turn', 'Quick Attack'],
          ['Tailwind', 'Heat Wave', 'U-turn', 'Protect']),
        S('Swellow', 'Scrappy', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Focus Sash',
          ['Boomburst', 'Heat Wave', 'Air Slash', 'U-turn'],
          ['Boomburst', 'Heat Wave', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'shelmet',
      role: 'special',
      stages: [
        S('Shelmet', 'Shell Armor', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Bug Buzz', 'Energy Ball', 'Recover', 'Spikes'],
          ['Bug Buzz', 'Energy Ball', 'Encore', 'Protect']),
        S('Accelgor', 'Sticky Hold', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Bug Buzz', 'Focus Blast', 'Energy Ball', 'U-turn'],
          ['Bug Buzz', 'Energy Ball', 'Encore', 'Protect']),
      ],
    },
    {
      lineId: 'scatterbug',
      role: 'special',
      stages: [
        S('Scatterbug', 'Compound Eyes', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Bite', 'Stun Spore', 'String Shot', 'Tackle'],
          ['Bug Bite', 'Stun Spore', 'String Shot', 'Tackle']),
        S('Spewpa', 'Friend Guard', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Bug Bite', 'Electroweb', 'Iron Defense', 'Protect'],
          ['Electroweb', 'Bug Bite', 'Iron Defense', 'Protect']),
        S('Vivillon', 'Compound Eyes', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Quiver Dance', 'Hurricane', 'Sleep Powder', 'Bug Buzz'],
          ['Hurricane', 'Sleep Powder', 'Pollen Puff', 'Protect']),
      ],
    },
    {
      lineId: 'ponyta-galar',
      role: 'special',
      stages: [
        S('Ponyta-Galar', 'Pastel Veil', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Psychic', 'Dazzling Gleam', 'Mystical Fire', 'Morning Sun'],
          ['Psychic', 'Dazzling Gleam', 'Mystical Fire', 'Protect']),
        S('Rapidash-Galar', 'Pastel Veil', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Psychic', 'Dazzling Gleam', 'Mystical Fire', 'Calm Mind'],
          ['Psychic', 'Dazzling Gleam', 'Mystical Fire', 'Protect']),
      ],
    },
    {
      lineId: 'hoothoot',
      role: 'special',
      stages: [
        S('Hoothoot', 'Tinted Lens', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Air Slash', 'Hyper Voice', 'Moonblast', 'Roost'],
          ['Air Slash', 'Tailwind', 'Hyper Voice', 'Protect']),
        S('Noctowl', 'Tinted Lens', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Hurricane', 'Hyper Voice', 'Moonblast', 'Roost'],
          ['Hurricane', 'Tailwind', 'Moonblast', 'Protect']),
      ],
    },
    {
      lineId: 'finneon',
      role: 'special',
      stages: [
        S('Finneon', 'Storm Drain', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Surf', 'Ice Beam', 'U-turn', 'Tailwind'],
          ['Icy Wind', 'Tailwind', 'Surf', 'Protect']),
        S('Lumineon', 'Storm Drain', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Hydro Pump', 'Ice Beam', 'U-turn', 'Tailwind'],
          ['Icy Wind', 'Tailwind', 'Ice Beam', 'Protect']),
      ],
    },

    // ================= BULKY (+7) =================
    {
      lineId: 'baltoy',
      role: 'bulky',
      stages: [
        S('Baltoy', 'Levitate', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Earth Power', 'Psychic', 'Rapid Spin', 'Stealth Rock'],
          ['Earth Power', 'Psychic', 'Trick Room', 'Protect']),
        S('Claydol', 'Levitate', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Earth Power', 'Ice Beam', 'Rapid Spin', 'Stealth Rock'],
          ['Earth Power', 'Ice Beam', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'seel',
      role: 'bulky',
      stages: [
        S('Seel', 'Thick Fat', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Surf', 'Ice Beam', 'Encore', 'Flip Turn'],
          ['Icy Wind', 'Fake Out', 'Encore', 'Protect']),
        S('Dewgong', 'Thick Fat', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Surf', 'Ice Beam', 'Encore', 'Flip Turn'],
          ['Icy Wind', 'Fake Out', 'Encore', 'Protect']),
      ],
    },
    {
      lineId: 'corsola-galar',
      role: 'bulky',
      stages: [
        S('Corsola-Galar', 'Cursed Body', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Night Shade', 'Will-O-Wisp', 'Strength Sap', 'Stealth Rock'],
          ['Shadow Ball', 'Will-O-Wisp', 'Strength Sap', 'Protect']),
        S('Cursola', 'Weak Armor', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Focus Sash',
          ['Shadow Ball', 'Ice Beam', 'Earth Power', 'Strength Sap'],
          ['Shadow Ball', 'Ice Beam', 'Earth Power', 'Protect']),
      ],
    },
    {
      lineId: 'yamask-galar',
      role: 'bulky',
      stages: [
        S('Yamask-Galar', 'Wandering Spirit', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Poltergeist', 'Will-O-Wisp', 'Trick Room'],
          ['Earthquake', 'Will-O-Wisp', 'Trick Room', 'Protect']),
        S('Runerigus', 'Wandering Spirit', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Earthquake', 'Poltergeist', 'Will-O-Wisp', 'Stealth Rock'],
          ['Earthquake', 'Will-O-Wisp', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'mantyke',
      role: 'bulky',
      stages: [
        S('Mantyke', 'Water Absorb', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Surf', 'Air Slash', 'Ice Beam', 'Haze'],
          ['Icy Wind', 'Tailwind', 'Surf', 'Protect']),
        S('Mantine', 'Water Absorb', 'Calm', EV_SPD, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Scald', 'Hurricane', 'Roost', 'Defog'],
          ['Tailwind', 'Hurricane', 'Icy Wind', 'Protect']),
      ],
    },
    {
      lineId: 'trubbish',
      role: 'bulky',
      stages: [
        S('Trubbish', 'Aftermath', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Gunk Shot', 'Drain Punch', 'Spikes', 'Pain Split'],
          ['Gunk Shot', 'Drain Punch', 'Haze', 'Protect']),
        S('Garbodor', 'Aftermath', 'Impish', EV_DEF, 'Rocky Helmet', 'Sitrus Berry',
          ['Gunk Shot', 'Stomping Tantrum', 'Spikes', 'Pain Split'],
          ['Gunk Shot', 'Stomping Tantrum', 'Drain Punch', 'Protect']),
      ],
    },
    {
      lineId: 'pumpkaboo',
      role: 'bulky',
      stages: [
        S('Pumpkaboo', 'Frisk', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Poltergeist', 'Seed Bomb', 'Will-O-Wisp', 'Synthesis'],
          ['Shadow Sneak', 'Will-O-Wisp', 'Trick Room', 'Protect']),
        S('Gourgeist', 'Frisk', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Poltergeist', 'Power Whip', 'Will-O-Wisp', 'Synthesis'],
          ['Seed Bomb', 'Will-O-Wisp', 'Trick Room', 'Protect']),
      ],
    },

    // ================= SUPPORT (+7) =================
    {
      lineId: 'drowzee',
      role: 'support',
      stages: [
        S('Drowzee', 'Insomnia', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Psychic', 'Thunder Wave', 'Nasty Plot', 'Protect'],
          ['Psychic', 'Thunder Wave', 'Trick Room', 'Protect']),
        S('Hypno', 'Insomnia', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Psychic', 'Thunder Wave', 'Encore', 'Knock Off'],
          ['Psychic', 'Thunder Wave', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'meowth-galar',
      role: 'support',
      stages: [
        S('Meowth-Galar', 'Tough Claws', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Iron Head', 'Knock Off', 'Fake Out', 'U-turn'],
          ['Fake Out', 'Iron Head', 'Knock Off', 'Protect']),
        S('Perrserker', 'Tough Claws', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Iron Head', 'Close Combat', 'Knock Off', 'U-turn'],
          ['Fake Out', 'Iron Head', 'Knock Off', 'U-turn']),
      ],
    },
    {
      lineId: 'stunky',
      role: 'support',
      stages: [
        S('Stunky', 'Aftermath', 'Jolly', EV_SUP_FAST, 'Eviolite', 'Focus Sash',
          ['Knock Off', 'Poison Jab', 'Sucker Punch', 'Taunt'],
          ['Knock Off', 'Sucker Punch', 'Snarl', 'Protect']),
        S('Skuntank', 'Aftermath', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Knock Off', 'Poison Jab', 'Sucker Punch', 'Taunt'],
          ['Knock Off', 'Poison Jab', 'Snarl', 'Protect']),
      ],
    },
    {
      lineId: 'aipom',
      role: 'support',
      stages: [
        S('Aipom', 'Pickup', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Fake Out', 'Knock Off', 'U-turn', 'Thunder Wave'],
          ['Fake Out', 'Knock Off', 'Thunder Wave', 'Protect']),
        S('Ambipom', 'Technician', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Fake Out', 'Triple Axel', 'Knock Off', 'U-turn'],
          ['Fake Out', 'Knock Off', 'U-turn', 'Protect']),
      ],
    },
    {
      lineId: 'pikipek',
      role: 'support',
      stages: [
        S('Pikipek', 'Skill Link', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Bullet Seed', 'Brave Bird', 'Tailwind', 'U-turn'],
          ['Bullet Seed', 'Knock Off', 'Tailwind', 'Protect']),
        S('Trumbeak', 'Skill Link', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Bullet Seed', 'Rock Blast', 'Brave Bird', 'Tailwind'],
          ['Bullet Seed', 'Rock Blast', 'Tailwind', 'Protect']),
        S('Toucannon', 'Skill Link', 'Adamant', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Beak Blast', 'Bullet Seed', 'Rock Blast', 'U-turn'],
          ['Beak Blast', 'Bullet Seed', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'diglett',
      role: 'support',
      stages: [
        S('Diglett', 'Arena Trap', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Earthquake', 'Rock Slide', 'Sucker Punch', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Sucker Punch', 'Protect']),
        S('Dugtrio', 'Arena Trap', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Earthquake', 'Stone Edge', 'Sucker Punch', 'Memento'],
          ['Earthquake', 'Rock Slide', 'Sucker Punch', 'Protect']),
      ],
    },
    {
      lineId: 'sandshrew',
      role: 'support',
      stages: [
        S('Sandshrew', 'Sand Rush', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Knock Off', 'Rapid Spin', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Knock Off', 'Protect']),
        S('Sandslash', 'Sand Rush', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Assault Vest',
          ['Earthquake', 'Knock Off', 'Rapid Spin', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Knock Off', 'Poison Jab']),
      ],
    },
  ];
}
