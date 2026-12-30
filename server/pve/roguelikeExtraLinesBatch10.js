// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 10 — +30 LINHAS GEN 7–9)
// Conclui os Pokémon regulares restantes do plano (415 → 445 linhas).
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

export function buildExtraRoguelikeLinesBatch10({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+13) =================
    {
      lineId: 'minior',
      role: 'physical',
      stages: [
        S('Minior', 'Shields Down', 'Adamant', EV_PHYS_FAST, 'White Herb', 'White Herb',
          ['Shell Smash', 'Acrobatics', 'Stone Edge', 'Earthquake'],
          ['Shell Smash', 'Acrobatics', 'Stone Edge', 'Protect']),
      ],
    },
    {
      lineId: 'komala',
      role: 'physical',
      stages: [
        S('Komala', 'Comatose', 'Adamant', EV_PHYS_BULKY, 'Choice Band', 'Assault Vest',
          ['Body Slam', 'Earthquake', 'Knock Off', 'U-turn'],
          ['Body Slam', 'Earthquake', 'Knock Off', 'U-turn']),
      ],
    },
    {
      lineId: 'mimikyu',
      role: 'physical',
      stages: [
        S('Mimikyu', 'Disguise', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Life Orb',
          ['Swords Dance', 'Play Rough', 'Shadow Claw', 'Shadow Sneak'],
          ['Play Rough', 'Shadow Sneak', 'Trick Room', 'Protect'],
          { doublesNature: 'Adamant', doublesEvs: EV_PHYS_BULKY }),
      ],
    },
    {
      lineId: 'bruxish',
      role: 'physical',
      stages: [
        S('Bruxish', 'Strong Jaw', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Psychic Fangs', 'Wave Crash', 'Crunch', 'Flip Turn'],
          ['Psychic Fangs', 'Wave Crash', 'Aqua Jet', 'Protect'],
          { doublesAbility: 'Dazzling' }),
      ],
    },
    {
      lineId: 'dhelmise',
      role: 'physical',
      stages: [
        S('Dhelmise', 'Steelworker', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Poltergeist', 'Power Whip', 'Iron Head', 'Rapid Spin'],
          ['Poltergeist', 'Power Whip', 'Iron Head', 'Earthquake'],
          { doublesNature: 'Brave' }),
      ],
    },
    {
      lineId: 'clobbopus',
      role: 'physical',
      stages: [
        S('Clobbopus', 'Technician', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Close Combat', 'Ice Punch', 'Sucker Punch', 'Bulk Up'],
          ['Close Combat', 'Ice Punch', 'Sucker Punch', 'Protect']),
        S('Grapploct', 'Technician', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Drain Punch', 'Close Combat', 'Ice Punch', 'Sucker Punch'],
          ['Drain Punch', 'Ice Punch', 'Sucker Punch', 'Stomping Tantrum']),
      ],
    },
    {
      lineId: 'eiscue',
      role: 'physical',
      stages: [
        S('Eiscue', 'Ice Face', 'Jolly', EV_PHYS_FAST, 'Sitrus Berry', 'Sitrus Berry',
          ['Belly Drum', 'Icicle Crash', 'Liquidation', 'Zen Headbutt'],
          ['Icicle Crash', 'Liquidation', 'Zen Headbutt', 'Protect']),
      ],
    },
    {
      lineId: 'morpeko',
      role: 'physical',
      stages: [
        S('Morpeko', 'Hunger Switch', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Aura Wheel', 'Seed Bomb', 'Parting Shot', 'Rapid Spin'],
          ['Fake Out', 'Aura Wheel', 'Parting Shot', 'Protect']),
      ],
    },
    {
      lineId: 'dracozolt',
      role: 'physical',
      stages: [
        S('Dracozolt', 'Hustle', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Life Orb',
          ['Wild Charge', 'Outrage', 'Earthquake', 'Fire Fang'],
          ['Wild Charge', 'Dragon Claw', 'Low Kick', 'Protect'],
          { doublesAbility: 'Sand Rush' }),
      ],
    },
    {
      lineId: 'arctozolt',
      role: 'physical',
      stages: [
        S('Arctozolt', 'Slush Rush', 'Adamant', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Life Orb',
          ['Wild Charge', 'Icicle Crash', 'Stomping Tantrum', 'Low Kick'],
          ['Wild Charge', 'Icicle Crash', 'Stomping Tantrum', 'Protect']),
      ],
    },
    {
      lineId: 'dracovish',
      role: 'physical',
      stages: [
        S('Dracovish', 'Strong Jaw', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Choice Band',
          ['Liquidation', 'Outrage', 'Crunch', 'Psychic Fangs'],
          ['Liquidation', 'Outrage', 'Crunch', 'Psychic Fangs'],
          { doublesNature: 'Adamant' }),
      ],
    },
    {
      lineId: 'arctovish',
      role: 'physical',
      stages: [
        S('Arctovish', 'Slush Rush', 'Adamant', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
          ['Liquidation', 'Icicle Crash', 'Crunch', 'Psychic Fangs'],
          ['Liquidation', 'Icicle Crash', 'Crunch', 'Psychic Fangs']),
      ],
    },
    {
      lineId: 'flamigo',
      role: 'physical',
      stages: [
        S('Flamigo', 'Scrappy', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Focus Sash',
          ['Brave Bird', 'Close Combat', 'U-turn', 'Throat Chop'],
          ['Brave Bird', 'Close Combat', 'Tailwind', 'Protect']),
      ],
    },
    // ================= PHYSICAL EXTRA + VELUZA/KLAWF/BOMBIRDIER =================
    {
      lineId: 'veluza',
      role: 'physical',
      stages: [
        S('Veluza', 'Sharpness', 'Jolly', EV_PHYS_FAST, 'Sitrus Berry', 'Assault Vest',
          ['Fillet Away', 'Aqua Cutter', 'Psycho Cut', 'Night Slash'],
          ['Aqua Cutter', 'Psycho Cut', 'Night Slash', 'Aqua Jet'],
          { doublesNature: 'Adamant', doublesEvs: EV_PHYS_BULKY }),
      ],
    },
    {
      lineId: 'klawf',
      role: 'physical',
      stages: [
        S('Klawf', 'Regenerator', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Stone Edge', 'Crabhammer', 'Knock Off', 'High Horsepower'],
          ['Rock Slide', 'Crabhammer', 'Knock Off', 'Protect'],
          { doublesAbility: 'Anger Shell' }),
      ],
    },
    {
      lineId: 'bombirdier',
      role: 'physical',
      stages: [
        S('Bombirdier', 'Rocky Payload', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Stone Edge', 'Brave Bird', 'Knock Off', 'U-turn'],
          ['Rock Slide', 'Brave Bird', 'Parting Shot', 'Protect']),
      ],
    },
    // ================= SPECIAL (+3) =================
    {
      lineId: 'nickit',
      role: 'special',
      stages: [
        S('Nickit', 'Stakeout', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Nasty Plot', 'Snarl', 'Knock Off', 'Taunt'],
          ['Snarl', 'Foul Play', 'Taunt', 'Protect']),
        S('Thievul', 'Stakeout', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Nasty Plot', 'Dark Pulse', 'Psychic', 'Parting Shot'],
          ['Snarl', 'Dark Pulse', 'Parting Shot', 'Protect']),
      ],
    },
    {
      lineId: 'cramorant',
      role: 'special',
      stages: [
        S('Cramorant', 'Gulp Missile', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Surf', 'Hurricane', 'Ice Beam', 'Roost'],
          ['Surf', 'Air Slash', 'Ice Beam', 'Protect']),
      ],
    },
    {
      lineId: 'indeedee',
      role: 'special',
      stages: [
        S('Indeedee', 'Psychic Surge', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Focus Sash',
          ['Expanding Force', 'Hyper Voice', 'Dazzling Gleam', 'Trick'],
          ['Expanding Force', 'Dazzling Gleam', 'Helping Hand', 'Protect']),
      ],
    },
    // ================= BULKY (+6) =================
    {
      lineId: 'turtonator',
      role: 'bulky',
      stages: [
        S('Turtonator', 'Shell Armor', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Iron Defense', 'Body Press', 'Flamethrower', 'Will-O-Wisp'],
          ['Flamethrower', 'Dragon Pulse', 'Wide Guard', 'Protect']),
      ],
    },
    {
      lineId: 'skwovet',
      role: 'bulky',
      stages: [
        S('Skwovet', 'Cheek Pouch', 'Impish', EV_DEF, 'Eviolite', 'Sitrus Berry',
          ['Body Slam', 'Seed Bomb', 'Crunch', 'Super Fang'],
          ['Body Slam', 'Crunch', 'Super Fang', 'Protect']),
        S('Greedent', 'Cheek Pouch', 'Impish', EV_DEF, 'Sitrus Berry', 'Sitrus Berry',
          ['Stuff Cheeks', 'Body Press', 'Body Slam', 'Crunch'],
          ['Body Slam', 'Earthquake', 'Crunch', 'Protect']),
      ],
    },
    {
      lineId: 'wooloo',
      role: 'bulky',
      stages: [
        S('Wooloo', 'Fluffy', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Cotton Guard', 'Double-Edge', 'Payback', 'Thunder Wave'],
          ['Headbutt', 'Payback', 'Thunder Wave', 'Protect']),
        S('Dubwool', 'Fluffy', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Cotton Guard', 'Body Press', 'Body Slam', 'Payback'],
          ['Body Press', 'Body Slam', 'Thunder Wave', 'Protect']),
      ],
    },
    {
      lineId: 'stonjourner',
      role: 'bulky',
      stages: [
        S('Stonjourner', 'Power Spot', 'Impish', EV_DEF, 'Heavy-Duty Boots', 'Focus Sash',
          ['Stealth Rock', 'Stone Edge', 'Earthquake', 'Body Press'],
          ['Rock Slide', 'Body Press', 'Wide Guard', 'Protect']),
      ],
    },
    {
      lineId: 'orthworm',
      role: 'bulky',
      stages: [
        S('Orthworm', 'Earth Eater', 'Impish', EV_DEF, 'Sitrus Berry', 'Sitrus Berry',
          ['Shed Tail', 'Iron Defense', 'Body Press', 'Iron Head'],
          ['Shed Tail', 'Body Press', 'Heavy Slam', 'Protect']),
      ],
    },
    {
      lineId: 'dondozo',
      role: 'bulky',
      stages: [
        S('Dondozo', 'Unaware', 'Impish', EV_DEF, 'Leftovers', 'Leftovers',
          ['Curse', 'Wave Crash', 'Rest', 'Sleep Talk'],
          ['Wave Crash', 'Order Up', 'Yawn', 'Protect']),
      ],
    },
    // ================= SUPPORT (+5) =================
    {
      lineId: 'togedemaru',
      role: 'support',
      stages: [
        S('Togedemaru', 'Iron Barbs', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Zing Zap', 'Iron Head', 'U-turn', 'Spiky Shield'],
          ['Fake Out', 'Zing Zap', 'Nuzzle', 'Spiky Shield'],
          { doublesAbility: 'Lightning Rod', doublesEvs: EV_SUP_FAST }),
      ],
    },
    {
      lineId: 'blipbug',
      role: 'support',
      stages: [
        S('Blipbug', 'Compound Eyes', 'Calm', EV_SPD, 'Eviolite', 'Focus Sash',
          ['Sticky Web', 'Infestation', 'Struggle Bug', 'Recover'],
          ['Struggle Bug', 'Infestation', 'Recover', 'Supersonic']),
        S('Dottler', 'Compound Eyes', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Sticky Web', 'Reflect', 'Light Screen', 'Recover'],
          ['Bug Buzz', 'Psychic', 'Trick Room', 'Protect']),
        S('Orbeetle', 'Frisk', 'Timid', EV_SUP_FAST, 'Light Clay', 'Sitrus Berry',
          ['Sticky Web', 'Reflect', 'Light Screen', 'U-turn'],
          ['Bug Buzz', 'Psychic', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'pincurchin',
      role: 'support',
      stages: [
        S('Pincurchin', 'Electric Surge', 'Relaxed', EV_DEF, 'Terrain Extender', 'Terrain Extender',
          ['Zing Zap', 'Scald', 'Spikes', 'Recover'],
          ['Thunder', 'Scald', 'Sucker Punch', 'Protect']),
      ],
    },
    {
      lineId: 'cyclizar',
      role: 'support',
      stages: [
        S('Cyclizar', 'Regenerator', 'Timid', EV_SUP_FAST, 'Heavy-Duty Boots', 'Assault Vest',
          ['Shed Tail', 'Rapid Spin', 'Draco Meteor', 'Knock Off'],
          ['Draco Meteor', 'Overheat', 'Knock Off', 'U-turn']),
      ],
    },
    {
      lineId: 'squawkabilly',
      role: 'support',
      stages: [
        S('Squawkabilly', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Brave Bird', 'U-turn', 'Parting Shot', 'Taunt'],
          ['Brave Bird', 'Parting Shot', 'Tailwind', 'Protect']),
      ],
    },
  ];
}
