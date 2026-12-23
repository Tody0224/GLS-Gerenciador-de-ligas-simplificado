// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 8 — +31 LINHAS GEN 3–4)
// Equilíbrio entre papéis: physical, special, bulky e support
// Inclui Burmy ramificado (Wormadam/Sandy/Trash e Mothim) e Rotom/Spiritomb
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

export function buildExtraRoguelikeLinesBatch8({ makeStage, makeBranchedStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+9) =================
    {
      lineId: 'zangoose',
      role: 'physical',
      stages: [
        S('Zangoose', 'Toxic Boost', 'Jolly', EV_PHYS_FAST, 'Toxic Orb', 'Toxic Orb',
          ['Facade', 'Close Combat', 'Knock Off', 'Quick Attack'],
          ['Facade', 'Close Combat', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'seviper',
      role: 'physical',
      stages: [
        S('Seviper', 'Infiltrator', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Gunk Shot', 'Earthquake', 'Knock Off', 'Trailblaze'],
          ['Gunk Shot', 'Earthquake', 'Glare', 'Protect']),
      ],
    },
    {
      lineId: 'kecleon',
      role: 'physical',
      stages: [
        S('Kecleon', 'Protean', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Fake Out', 'Knock Off', 'Sucker Punch', 'Drain Punch'],
          ['Fake Out', 'Knock Off', 'Drain Punch', 'Ice Punch']),
      ],
    },
    {
      lineId: 'relicanth',
      role: 'physical',
      stages: [
        S('Relicanth', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Choice Band', 'Assault Vest',
          ['Head Smash', 'Liquidation', 'Earthquake', 'Body Press'],
          ['Head Smash', 'Liquidation', 'Earthquake', 'Rock Slide']),
      ],
    },
    {
      lineId: 'bidoof',
      role: 'physical',
      stages: [
        S('Bidoof', 'Simple', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Focus Sash',
          ['Quick Attack', 'Crunch', 'Aqua Tail', 'Swords Dance'],
          ['Super Fang', 'Quick Attack', 'Icy Wind', 'Protect']),
        S('Bibarel', 'Simple', 'Adamant', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Swords Dance', 'Aqua Jet', 'Liquidation', 'Quick Attack'],
          ['Liquidation', 'Aqua Jet', 'Super Fang', 'Protect']),
      ],
    },
    {
      lineId: 'kricketot',
      role: 'physical',
      stages: [
        S('Kricketot', 'Shed Skin', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Bite', 'Endeavor', 'Struggle Bug', 'String Shot'],
          ['Bug Bite', 'Endeavor', 'Struggle Bug', 'String Shot']),
        S('Kricketune', 'Technician', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Sticky Web', 'Knock Off', 'Pounce', 'Endeavor'],
          ['Sticky Web', 'Knock Off', 'Pounce', 'Protect']),
      ],
    },
    {
      lineId: 'glameow',
      role: 'physical',
      stages: [
        S('Glameow', 'Limber', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Fake Out', 'Knock Off', 'U-turn', 'Play Rough'],
          ['Fake Out', 'Knock Off', 'U-turn', 'Protect']),
        S('Purugly', 'Defiant', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Fake Out', 'Body Slam', 'Knock Off', 'U-turn'],
          ['Fake Out', 'Body Slam', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'carnivine',
      role: 'physical',
      stages: [
        S('Carnivine', 'Levitate', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Power Whip', 'Knock Off', 'Sleep Powder', 'Swords Dance'],
          ['Power Whip', 'Knock Off', 'Sleep Powder', 'Protect']),
      ],
    },
    {
      lineId: 'patrat',
      role: 'physical',
      stages: [
        S('Patrat', 'Analytic', 'Adamant', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Super Fang', 'Crunch', 'Seed Bomb', 'Swords Dance'],
          ['Super Fang', 'Crunch', 'Seed Bomb', 'Protect']),
        S('Watchog', 'Analytic', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Knock Off', 'Super Fang', 'Gunk Shot', 'Swords Dance'],
          ['Knock Off', 'Super Fang', 'Hypnosis', 'Protect']),
      ],
    },

    // ================= SPECIAL (+9) =================
    {
      lineId: 'plusle',
      role: 'special',
      stages: [
        S('Plusle', 'Lightning Rod', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Alluring Voice', 'Encore'],
          ['Electroweb', 'Encore', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'minun',
      role: 'special',
      stages: [
        S('Minun', 'Volt Absorb', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Alluring Voice', 'Encore'],
          ['Electroweb', 'Encore', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'wailmer',
      role: 'special',
      stages: [
        S('Wailmer', 'Water Veil', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Water Spout', 'Surf', 'Ice Beam', 'Body Slam'],
          ['Water Spout', 'Ice Beam', 'Icy Wind', 'Protect']),
        S('Wailord', 'Water Veil', 'Modest', EV_SPEC_FAST, 'Choice Scarf', 'Choice Specs',
          ['Water Spout', 'Hydro Pump', 'Ice Beam', 'Self-Destruct'],
          ['Water Spout', 'Hydro Pump', 'Ice Beam', 'Hyper Voice']),
      ],
    },
    {
      lineId: 'torkoal',
      role: 'special',
      stages: [
        S('Torkoal', 'Drought', 'Quiet', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Charcoal',
          ['Lava Plume', 'Earth Power', 'Stealth Rock', 'Rapid Spin'],
          ['Eruption', 'Heat Wave', 'Earth Power', 'Protect']),
      ],
    },
    {
      lineId: 'lunatone',
      role: 'special',
      stages: [
        S('Lunatone', 'Levitate', 'Modest', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Power Gem', 'Psychic', 'Earth Power', 'Moonblast'],
          ['Power Gem', 'Psychic', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'castform',
      role: 'special',
      stages: [
        S('Castform', 'Forecast', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Weather Ball', 'Ice Beam', 'Thunderbolt', 'Fire Blast'],
          ['Weather Ball', 'Ice Beam', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'chatot',
      role: 'special',
      stages: [
        S('Chatot', 'Tangled Feet', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Boomburst', 'Heat Wave', 'U-turn', 'Encore'],
          ['Boomburst', 'Heat Wave', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'rotom',
      role: 'special',
      stages: [
        S('Rotom', 'Levitate', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Sitrus Berry',
          ['Volt Switch', 'Thunderbolt', 'Shadow Ball', 'Trick'],
          ['Electroweb', 'Shadow Ball', 'Will-O-Wisp', 'Protect']),
      ],
    },
    {
      lineId: 'mime-jr',
      role: 'special',
      stages: [
        S('Mime Jr.', 'Filter', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Psychic', 'Dazzling Gleam', 'Encore', 'Thunder Wave'],
          ['Fake Out', 'Icy Wind', 'Trick Room', 'Protect']),
        S('Mr. Mime-Galar', 'Screen Cleaner', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Freeze-Dry', 'Psychic', 'Focus Blast', 'Rapid Spin'],
          ['Fake Out', 'Icy Wind', 'Freeze-Dry', 'Protect']),
        S('Mr. Rime', 'Screen Cleaner', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Freeze-Dry', 'Psychic', 'Focus Blast', 'Rapid Spin'],
          ['Fake Out', 'Freeze-Dry', 'Icy Wind', 'Protect']),
      ],
    },

    // ================= BULKY (+7) =================
    {
      lineId: 'gulpin',
      role: 'bulky',
      stages: [
        S('Gulpin', 'Liquid Ooze', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Sludge Bomb', 'Ice Beam', 'Encore', 'Pain Split'],
          ['Sludge Bomb', 'Encore', 'Yawn', 'Protect']),
        S('Swalot', 'Liquid Ooze', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Sludge Bomb', 'Earthquake', 'Encore', 'Pain Split'],
          ['Sludge Bomb', 'Encore', 'Yawn', 'Protect']),
      ],
    },
    {
      lineId: 'spoink',
      role: 'bulky',
      stages: [
        S('Spoink', 'Thick Fat', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Psychic', 'Dazzling Gleam', 'Thunder Wave', 'Calm Mind'],
          ['Psychic', 'Icy Wind', 'Trick Room', 'Protect']),
        S('Grumpig', 'Thick Fat', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Psychic', 'Focus Blast', 'Dazzling Gleam', 'Calm Mind'],
          ['Psychic', 'Icy Wind', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'solrock',
      role: 'bulky',
      stages: [
        S('Solrock', 'Levitate', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Rock Slide', 'Earthquake', 'Will-O-Wisp', 'Morning Sun'],
          ['Rock Slide', 'Will-O-Wisp', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'tropius',
      role: 'bulky',
      stages: [
        S('Tropius', 'Harvest', 'Bold', EV_DEF, 'Sitrus Berry', 'Sitrus Berry',
          ['Air Slash', 'Giga Drain', 'Leech Seed', 'Protect'],
          ['Air Slash', 'Tailwind', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'burmy',
      role: 'bulky',
      stages: [
        S('Burmy', 'Overcoat', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Bug Bite', 'Electroweb', 'String Shot', 'Protect'],
          ['Bug Bite', 'Electroweb', 'String Shot', 'Protect']),
        makeBranchedStage('wormadam-trash', {
          wormadam: S('Wormadam', 'Overcoat', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
            ['Quiver Dance', 'Giga Drain', 'Bug Buzz', 'Psychic'],
            ['Giga Drain', 'Bug Buzz', 'Psychic', 'Protect']),
          'wormadam-sandy': S('Wormadam-Sandy', 'Overcoat', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
            ['Earthquake', 'Rock Blast', 'Stealth Rock', 'Sucker Punch'],
            ['Earthquake', 'Rock Blast', 'Sucker Punch', 'Protect']),
          'wormadam-trash': S('Wormadam-Trash', 'Overcoat', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
            ['Flash Cannon', 'Bug Buzz', 'Stealth Rock', 'Toxic'],
            ['Flash Cannon', 'Bug Buzz', 'Iron Head', 'Protect']),
          mothim: S('Mothim', 'Tinted Lens', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
            ['Quiver Dance', 'Bug Buzz', 'Air Slash', 'Energy Ball'],
            ['Bug Buzz', 'Air Slash', 'Energy Ball', 'Protect']),
        }),
      ],
    },
    {
      lineId: 'spiritomb',
      role: 'bulky',
      stages: [
        S('Spiritomb', 'Infiltrator', 'Careful', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Poltergeist', 'Sucker Punch', 'Will-O-Wisp', 'Pain Split'],
          ['Foul Play', 'Will-O-Wisp', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'spinda',
      role: 'bulky',
      stages: [
        S('Spinda', 'Contrary', 'Jolly', EV_PHYS_BULKY, 'Focus Sash', 'Focus Sash',
          ['Superpower', 'Body Slam', 'Sucker Punch', 'Encore'],
          ['Fake Out', 'Superpower', 'Encore', 'Protect']),
      ],
    },

    // ================= SUPPORT (+6) =================
    {
      lineId: 'skitty',
      role: 'support',
      stages: [
        S('Skitty', 'Wonder Skin', 'Jolly', EV_SUP_FAST, 'Eviolite', 'Focus Sash',
          ['Fake Out', 'Play Rough', 'Thunder Wave', 'Heal Bell'],
          ['Fake Out', 'Helping Hand', 'Icy Wind', 'Protect']),
        S('Delcatty', 'Wonder Skin', 'Jolly', EV_SUP_FAST, 'Leftovers', 'Sitrus Berry',
          ['Fake Out', 'Play Rough', 'Thunder Wave', 'Wish'],
          ['Fake Out', 'Helping Hand', 'Icy Wind', 'Protect']),
      ],
    },
    {
      lineId: 'volbeat',
      role: 'support',
      stages: [
        S('Volbeat', 'Prankster', 'Bold', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['U-turn', 'Encore', 'Thunder Wave', 'Roost'],
          ['Tailwind', 'Encore', 'Thunder Wave', 'Protect']),
      ],
    },
    {
      lineId: 'illumise',
      role: 'support',
      stages: [
        S('Illumise', 'Prankster', 'Bold', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['U-turn', 'Encore', 'Thunder Wave', 'Roost'],
          ['Tailwind', 'Encore', 'Thunder Wave', 'Protect']),
      ],
    },
    {
      lineId: 'luvdisc',
      role: 'support',
      stages: [
        S('Luvdisc', 'Swift Swim', 'Timid', EV_SUP_FAST, 'Focus Sash', 'Focus Sash',
          ['Surf', 'Ice Beam', 'Flip Turn', 'Wish'],
          ['Icy Wind', 'Charm', 'Surf', 'Protect']),
      ],
    },
    {
      lineId: 'pachirisu',
      role: 'support',
      stages: [
        S('Pachirisu', 'Volt Absorb', 'Impish', EV_DEF, 'Sitrus Berry', 'Sitrus Berry',
          ['Super Fang', 'Nuzzle', 'U-turn', 'Encore'],
          ['Follow Me', 'Nuzzle', 'Super Fang', 'Protect']),
      ],
    },
    {
      lineId: 'cherubi',
      role: 'support',
      stages: [
        S('Cherubi', 'Chlorophyll', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Giga Drain', 'Dazzling Gleam', 'Leech Seed', 'Synthesis'],
          ['Giga Drain', 'Helping Hand', 'Pollen Puff', 'Protect']),
        S('Cherrim', 'Flower Gift', 'Timid', EV_SUP_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Giga Drain', 'Dazzling Gleam', 'Leech Seed', 'Synthesis'],
          ['Helping Hand', 'Pollen Puff', 'Giga Drain', 'Protect']),
      ],
    },
  ];
}
