// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 7 — +31 LINHAS CLÁSSICAS GEN 1–2/3)
// Equilíbrio entre papéis: physical, special, bulky e support
// Inclui Wurmple ramificado (Beautifly / Dustox) e Nincada (Ninjask / Shedinja)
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
    ...(extra.altSingles ? { altSingles: extra.altSingles } : {}),
    ...(extra.altDoubles ? { altDoubles: extra.altDoubles } : {}),
  });
}

export function buildExtraRoguelikeLinesBatch7({ makeStage, makeBranchedStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+10) =================
    {
      lineId: 'rattata',
      role: 'physical',
      stages: [
        S('Rattata', 'Guts', 'Jolly', EV_PHYS_FAST, 'Flame Orb', 'Focus Sash',
          ['Facade', 'Crunch', 'Sucker Punch', 'U-turn'],
          ['Facade', 'Crunch', 'Sucker Punch', 'Protect']),
        S('Raticate', 'Guts', 'Jolly', EV_PHYS_FAST, 'Flame Orb', 'Flame Orb',
          ['Facade', 'Crunch', 'Sucker Punch', 'U-turn'],
          ['Facade', 'Crunch', 'Sucker Punch', 'Protect']),
      ],
    },
    {
      lineId: 'spearow',
      role: 'physical',
      stages: [
        S('Spearow', 'Sniper', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Drill Peck', 'U-turn', 'Quick Attack', 'Drill Run'],
          ['Drill Peck', 'Tailwind', 'U-turn', 'Protect']),
        S('Fearow', 'Sniper', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Drill Peck', 'Drill Run', 'Double-Edge', 'U-turn'],
          ['Drill Peck', 'Drill Run', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'ekans',
      role: 'physical',
      stages: [
        S('Ekans', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Gunk Shot', 'Earthquake', 'Sucker Punch', 'Coil'],
          ['Gunk Shot', 'Rock Slide', 'Glare', 'Protect']),
        S('Arbok', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Gunk Shot', 'Earthquake', 'Sucker Punch', 'Coil'],
          ['Gunk Shot', 'Rock Slide', 'Glare', 'Protect']),
      ],
    },
    {
      lineId: 'zubat',
      role: 'physical',
      stages: [
        S('Zubat', 'Infiltrator', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Brave Bird', 'U-turn', 'Taunt', 'Roost'],
          ['Tailwind', 'Brave Bird', 'Taunt', 'Protect']),
        S('Golbat', 'Infiltrator', 'Jolly', EV_SUP_FAST, 'Eviolite', 'Eviolite',
          ['Brave Bird', 'U-turn', 'Roost', 'Toxic'],
          ['Tailwind', 'Brave Bird', 'Super Fang', 'Protect']),
        S('Crobat', 'Infiltrator', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Brave Bird', 'Cross Poison', 'U-turn', 'Roost'],
          ['Tailwind', 'Brave Bird', 'Taunt', 'Protect']),
      ],
    },
    {
      lineId: 'geodude',
      role: 'physical',
      stages: [
        S('Geodude', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Focus Sash',
          ['Earthquake', 'Rock Blast', 'Brick Break', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Wide Guard', 'Protect']),
        S('Graveler', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Stone Edge', 'Fire Punch', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Wide Guard', 'Protect']),
        S('Golem', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Weakness Policy', 'Assault Vest',
          ['Earthquake', 'Stone Edge', 'Fire Punch', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Heavy Slam', 'Brick Break']),
      ],
    },
    {
      lineId: 'ponyta',
      role: 'physical',
      stages: [
        S('Ponyta', 'Flash Fire', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Flare Blitz', 'High Horsepower', 'Wild Charge', 'Morning Sun'],
          ['Flare Blitz', 'High Horsepower', 'Will-O-Wisp', 'Protect']),
        S('Rapidash', 'Flash Fire', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Life Orb',
          ['Flare Blitz', 'High Horsepower', 'Wild Charge', 'Swords Dance'],
          ['Flare Blitz', 'High Horsepower', 'Wild Charge', 'Protect']),
      ],
    },
    {
      lineId: 'farfetchd',
      role: 'physical',
      stages: [
        S("Farfetch'd", 'Defiant', 'Jolly', EV_PHYS_FAST, 'Leek', 'Leek',
          ['Brave Bird', 'Close Combat', 'Leaf Blade', 'U-turn'],
          ['Brave Bird', 'Close Combat', 'First Impression', 'Protect']),
      ],
    },
    {
      lineId: 'tauros',
      role: 'physical',
      stages: [
        S('Tauros', 'Sheer Force', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Life Orb',
          ['Body Slam', 'Close Combat', 'Earthquake', 'Throat Chop'],
          ['Body Slam', 'Rock Slide', 'Close Combat', 'Protect'],
          { doublesAbility: 'Intimidate' }),
      ],
    },
    {
      lineId: 'poochyena',
      role: 'physical',
      stages: [
        S('Poochyena', 'Rattled', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Crunch', 'Play Rough', 'Sucker Punch', 'Taunt'],
          ['Crunch', 'Snarl', 'Sucker Punch', 'Protect']),
        S('Mightyena', 'Moxie', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Sitrus Berry',
          ['Crunch', 'Play Rough', 'Sucker Punch', 'Psychic Fangs'],
          ['Crunch', 'Play Rough', 'Snarl', 'Protect'],
          { doublesAbility: 'Intimidate' }),
      ],
    },
    {
      lineId: 'slakoth',
      role: 'physical',
      stages: [
        S('Slakoth', 'Truant', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Focus Sash',
          ['Body Slam', 'Hammer Arm', 'Night Slash', 'Slack Off'],
          ['Body Slam', 'Hammer Arm', 'Yawn', 'Protect']),
        S('Vigoroth', 'Vital Spirit', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Body Slam', 'Knock Off', 'Earthquake', 'Bulk Up'],
          ['Body Slam', 'Knock Off', 'Encore', 'Protect']),
        S('Slaking', 'Truant', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Life Orb',
          ['Double-Edge', 'Earthquake', 'Knock Off', 'Ice Punch'],
          ['Double-Edge', 'Earthquake', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'nincada',
      role: 'physical',
      stages: [
        S('Nincada', 'Compound Eyes', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['X-Scissor', 'Dig', 'Night Slash', 'Shadow Ball'],
          ['X-Scissor', 'Mud-Slap', 'Protect', 'String Shot']),
        makeBranchedStage('ninjask', {
          ninjask: S('Ninjask', 'Speed Boost', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
            ['U-turn', 'Dual Wingbeat', 'Swords Dance', 'Protect'],
            ['Dual Wingbeat', 'X-Scissor', 'Swords Dance', 'Protect']),
          shedinja: S('Shedinja', 'Wonder Guard', 'Adamant', '252 Atk / 4 SpA / 252 Spe', 'Focus Sash', 'Focus Sash',
            ['Poltergeist', 'Shadow Sneak', 'X-Scissor', 'Will-O-Wisp'],
            ['Poltergeist', 'Shadow Sneak', 'Will-O-Wisp', 'Protect']),
        }),
      ],
    },

    // ================= SPECIAL (+7) =================
    {
      lineId: 'caterpie',
      role: 'special',
      stages: [
        S('Caterpie', 'Shield Dust', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Bite', 'Electroweb', 'Tackle', 'String Shot'],
          ['Bug Bite', 'Electroweb', 'Tackle', 'String Shot']),
        S('Metapod', 'Shed Skin', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Bug Bite', 'Electroweb', 'Iron Defense', 'String Shot'],
          ['Bug Bite', 'Electroweb', 'Iron Defense', 'String Shot']),
        S('Butterfree', 'Compound Eyes', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Quiver Dance', 'Hurricane', 'Sleep Powder', 'Bug Buzz'],
          ['Hurricane', 'Sleep Powder', 'Pollen Puff', 'Protect']),
      ],
    },
    {
      lineId: 'sunkern',
      role: 'special',
      stages: [
        S('Sunkern', 'Chlorophyll', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Focus Sash',
          ['Giga Drain', 'Earth Power', 'Leech Seed', 'Encore'],
          ['Giga Drain', 'Earth Power', 'Encore', 'Protect']),
        S('Sunflora', 'Solar Power', 'Modest', EV_SPEC_BULKY, 'Choice Specs', 'Life Orb',
          ['Leaf Storm', 'Earth Power', 'Sludge Bomb', 'Dazzling Gleam'],
          ['Energy Ball', 'Earth Power', 'Dazzling Gleam', 'Protect']),
      ],
    },
    {
      lineId: 'remoraid',
      role: 'special',
      stages: [
        S('Remoraid', 'Sniper', 'Modest', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Surf', 'Ice Beam', 'Flamethrower', 'Gunk Shot'],
          ['Water Spout', 'Ice Beam', 'Flamethrower', 'Protect']),
        S('Octillery', 'Sniper', 'Modest', EV_SPEC_BULKY, 'Choice Specs', 'Life Orb',
          ['Hydro Pump', 'Ice Beam', 'Fire Blast', 'Energy Ball'],
          ['Water Spout', 'Ice Beam', 'Flamethrower', 'Protect']),
      ],
    },
    {
      lineId: 'smoochum',
      role: 'special',
      stages: [
        S('Smoochum', 'Hydration', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Ice Beam', 'Psychic', 'Shadow Ball', 'Nasty Plot'],
          ['Fake Out', 'Icy Wind', 'Psychic', 'Protect']),
        S('Jynx', 'Dry Skin', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Ice Beam', 'Psychic', 'Focus Blast', 'Nasty Plot'],
          ['Fake Out', 'Blizzard', 'Psychic', 'Protect']),
      ],
    },
    {
      lineId: 'wurmple',
      role: 'special',
      stages: [
        S('Wurmple', 'Shield Dust', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Bite', 'Electroweb', 'Poison Sting', 'String Shot'],
          ['Bug Bite', 'Electroweb', 'Poison Sting', 'String Shot']),
        makeBranchedStage('beautifly', {
          beautifly: S('Beautifly', 'Swarm', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
            ['Quiver Dance', 'Bug Buzz', 'Giga Drain', 'Energy Ball'],
            ['Bug Buzz', 'Psychic', 'Tailwind', 'Protect']),
          dustox: S('Dustox', 'Compound Eyes', 'Calm', EV_SPD, 'Heavy-Duty Boots', 'Sitrus Berry',
            ['Quiver Dance', 'Bug Buzz', 'Sludge Bomb', 'Roost'],
            ['Bug Buzz', 'Sludge Bomb', 'Tailwind', 'Protect']),
        }),
      ],
    },
    {
      lineId: 'slugma',
      role: 'special',
      stages: [
        S('Slugma', 'Flame Body', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Focus Sash',
          ['Flamethrower', 'Earth Power', 'Ancient Power', 'Recover'],
          ['Heat Wave', 'Earth Power', 'Will-O-Wisp', 'Protect']),
        S('Magcargo', 'Flame Body', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Weakness Policy',
          ['Shell Smash', 'Fire Blast', 'Power Gem', 'Earth Power'],
          ['Heat Wave', 'Power Gem', 'Earth Power', 'Protect']),
      ],
    },
    {
      lineId: 'stantler',
      role: 'special',
      stages: [
        S('Stantler', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Body Slam', 'Earthquake', 'Zen Headbutt', 'Throat Chop'],
          ['Body Slam', 'Thunder Wave', 'Trick Room', 'Protect']),
        S('Wyrdeer', 'Intimidate', 'Modest', EV_SPEC_BULKY, 'Assault Vest', 'Sitrus Berry',
          ['Psyshield Bash', 'Psychic', 'Earth Power', 'Thunderbolt'],
          ['Psychic', 'Shadow Ball', 'Trick Room', 'Protect']),
      ],
    },

    // ================= BULKY (+7) =================
    {
      lineId: 'lapras',
      role: 'bulky',
      stages: [
        S('Lapras', 'Water Absorb', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
          ['Surf', 'Freeze-Dry', 'Thunderbolt', 'Ice Shard'],
          ['Hydro Pump', 'Freeze-Dry', 'Icy Wind', 'Thunderbolt']),
      ],
    },
    {
      lineId: 'qwilfish',
      role: 'bulky',
      stages: [
        S('Qwilfish', 'Intimidate', 'Impish', EV_DEF, 'Rocky Helmet', 'Sitrus Berry',
          ['Liquidation', 'Poison Jab', 'Spikes', 'Thunder Wave'],
          ['Liquidation', 'Poison Jab', 'Icy Wind', 'Protect']),
      ],
    },
    {
      lineId: 'shuckle',
      role: 'bulky',
      stages: [
        S('Shuckle', 'Sturdy', 'Impish', EV_DEF, 'Leftovers', 'Mental Herb',
          ['Sticky Web', 'Stealth Rock', 'Knock Off', 'Encore'],
          ['Sticky Web', 'Encore', 'Knock Off', 'Rock Slide']),
      ],
    },
    {
      lineId: 'corsola',
      role: 'bulky',
      stages: [
        S('Corsola', 'Regenerator', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Scald', 'Power Gem', 'Stealth Rock', 'Recover'],
          ['Scald', 'Icy Wind', 'Recover', 'Protect']),
      ],
    },
    {
      lineId: 'miltank',
      role: 'bulky',
      stages: [
        S('Miltank', 'Thick Fat', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Body Slam', 'Earthquake', 'Stealth Rock', 'Milk Drink'],
          ['Body Slam', 'Icy Wind', 'Thunder Wave', 'Protect']),
      ],
    },
    {
      lineId: 'goldeen',
      role: 'bulky',
      stages: [
        S('Goldeen', 'Lightning Rod', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Waterfall', 'Megahorn', 'Knock Off', 'Flip Turn'],
          ['Waterfall', 'Knock Off', 'Icy Wind', 'Protect']),
        S('Seaking', 'Lightning Rod', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Waterfall', 'Megahorn', 'Knock Off', 'Flip Turn'],
          ['Waterfall', 'Megahorn', 'Knock Off', 'Icy Wind']),
      ],
    },
    {
      lineId: 'paras',
      role: 'bulky',
      stages: [
        S('Paras', 'Dry Skin', 'Impish', EV_DEF, 'Eviolite', 'Focus Sash',
          ['Spore', 'Leech Life', 'Seed Bomb', 'Knock Off'],
          ['Spore', 'Rage Powder', 'Knock Off', 'Protect']),
        S('Parasect', 'Dry Skin', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Spore', 'Leech Life', 'Seed Bomb', 'Knock Off'],
          ['Spore', 'Rage Powder', 'Knock Off', 'Protect']),
      ],
    },

    // ================= SUPPORT (+6) =================
    {
      lineId: 'meowth',
      role: 'support',
      stages: [
        S('Meowth', 'Technician', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Fake Out', 'Knock Off', 'U-turn', 'Taunt'],
          ['Fake Out', 'Knock Off', 'Taunt', 'Protect']),
        S('Persian', 'Technician', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Fake Out', 'Knock Off', 'U-turn', 'Taunt'],
          ['Fake Out', 'Knock Off', 'Icy Wind', 'Protect']),
      ],
    },
    {
      lineId: 'sentret',
      role: 'support',
      stages: [
        S('Sentret', 'Frisk', 'Jolly', EV_SUP_FAST, 'Focus Sash', 'Focus Sash',
          ['Quick Attack', 'Knock Off', 'U-turn', 'Trick'],
          ['Follow Me', 'Knock Off', 'Helping Hand', 'Protect']),
        S('Furret', 'Frisk', 'Jolly', EV_SUP_FAST, 'Choice Scarf', 'Focus Sash',
          ['Double-Edge', 'Knock Off', 'U-turn', 'Trick'],
          ['Follow Me', 'Knock Off', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'ledyba',
      role: 'support',
      stages: [
        S('Ledyba', 'Early Bird', 'Timid', EV_SUP_FAST, 'Focus Sash', 'Focus Sash',
          ['U-turn', 'Knock Off', 'Encore', 'Tailwind'],
          ['Tailwind', 'Reflect', 'Light Screen', 'Protect']),
        S('Ledian', 'Iron Fist', 'Jolly', EV_SUP_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['U-turn', 'Knock Off', 'Encore', 'Reflect'],
          ['Tailwind', 'Reflect', 'Light Screen', 'Protect']),
      ],
    },
    {
      lineId: 'spinarak',
      role: 'support',
      stages: [
        S('Spinarak', 'Insomnia', 'Adamant', EV_PHYS_BULKY, 'Focus Sash', 'Focus Sash',
          ['Sticky Web', 'Poison Jab', 'Sucker Punch', 'Toxic Spikes'],
          ['Sticky Web', 'Poison Jab', 'Electroweb', 'Protect']),
        S('Ariados', 'Insomnia', 'Adamant', EV_PHYS_BULKY, 'Focus Sash', 'Focus Sash',
          ['Sticky Web', 'Poison Jab', 'Sucker Punch', 'Toxic Spikes'],
          ['Sticky Web', 'Poison Jab', 'Electroweb', 'Protect']),
      ],
    },
    {
      lineId: 'delibird',
      role: 'support',
      stages: [
        S('Delibird', 'Vital Spirit', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Ice Spinner', 'Brave Bird', 'Spikes', 'Rapid Spin'],
          ['Fake Out', 'Icy Wind', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'zigzagoon',
      role: 'support',
      stages: [
        S('Zigzagoon', 'Pickup', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Extreme Speed', 'Seed Bomb', 'Super Fang', 'Trick'],
          ['Helping Hand', 'Super Fang', 'Icy Wind', 'Protect']),
        S('Linoone', 'Gluttony', 'Jolly', EV_PHYS_FAST, 'Sitrus Berry', 'Sitrus Berry',
          ['Belly Drum', 'Extreme Speed', 'Stomping Tantrum', 'Seed Bomb'],
          ['Helping Hand', 'Extreme Speed', 'Icy Wind', 'Protect']),
      ],
    },
  ];
}
