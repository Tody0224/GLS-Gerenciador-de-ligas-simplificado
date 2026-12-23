// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 5 — +30 LINHAS DIVERSAS)
// Equilíbrio entre papéis: 8 physical, 8 special, 7 bulky e 7 support
// Foco em linhas clássicas, fósseis, Trick Room e nichos competitivos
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

export function buildExtraRoguelikeLinesBatch5({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+8) =================
    {
      lineId: 'krabby',
      role: 'physical',
      stages: [
        S('Krabby', 'Sheer Force', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Liquidation', 'Knock Off', 'Rock Slide', 'Swords Dance'],
          ['Liquidation', 'Knock Off', 'Rock Slide', 'Protect']),
        S('Kingler', 'Sheer Force', 'Adamant', EV_PHYS_FAST, 'Life Orb', 'Life Orb',
          ['Liquidation', 'Rock Slide', 'Knock Off', 'Superpower'],
          ['Liquidation', 'Rock Slide', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'tyrunt',
      role: 'physical',
      stages: [
        S('Tyrunt', 'Strong Jaw', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Crunch', 'Rock Slide', 'Outrage', 'Dragon Dance'],
          ['Crunch', 'Rock Slide', 'Dragon Claw', 'Protect']),
        S('Tyrantrum', 'Rock Head', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Life Orb',
          ['Head Smash', 'Outrage', 'Close Combat', 'Earthquake'],
          ['Head Smash', 'Rock Slide', 'Dragon Claw', 'Protect']),
      ],
    },
    {
      lineId: 'archen',
      role: 'physical',
      stages: [
        S('Archen', 'Defeatist', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Acrobatics', 'Rock Slide', 'Knock Off', 'U-turn'],
          ['Rock Slide', 'Knock Off', 'Tailwind', 'Protect']),
        S('Archeops', 'Defeatist', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Head Smash', 'Dual Wingbeat', 'Earthquake', 'U-turn'],
          ['Rock Slide', 'Dual Wingbeat', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'stufful',
      role: 'physical',
      stages: [
        S('Stufful', 'Fluffy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Hammer Arm', 'Stomping Tantrum', 'Ice Punch', 'Bulk Up'],
          ['Hammer Arm', 'Stomping Tantrum', 'Ice Punch', 'Protect']),
        S('Bewear', 'Fluffy', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Drain Punch', 'Double-Edge', 'Ice Punch', 'Darkest Lariat'],
          ['Drain Punch', 'Ice Punch', 'Darkest Lariat', 'Rock Slide']),
      ],
    },
    {
      lineId: 'dwebble',
      role: 'physical',
      stages: [
        S('Dwebble', 'Sturdy', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Rock Blast', 'X-Scissor', 'Earthquake', 'Shell Smash'],
          ['Rock Slide', 'X-Scissor', 'Knock Off', 'Protect']),
        S('Crustle', 'Sturdy', 'Adamant', EV_PHYS_FAST, 'White Herb', 'Weakness Policy',
          ['Shell Smash', 'Stone Edge', 'X-Scissor', 'Earthquake'],
          ['Rock Slide', 'X-Scissor', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'lillipup',
      role: 'physical',
      stages: [
        S('Lillipup', 'Pickup', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Ice Fang', 'Crunch', 'Play Rough', 'Psychic Fangs'],
          ['Crunch', 'Play Rough', 'Helping Hand', 'Protect']),
        S('Herdier', 'Intimidate', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Fire Fang', 'Crunch', 'Play Rough', 'Psychic Fangs'],
          ['Crunch', 'Play Rough', 'Snarl', 'Protect']),
        S('Stoutland', 'Intimidate', 'Adamant', EV_PHYS_BULKY, 'Choice Band', 'Assault Vest',
          ['Wild Charge', 'Superpower', 'Crunch', 'Play Rough'],
          ['Iron Head', 'Crunch', 'Play Rough', 'Snarl']),
      ],
    },
    {
      lineId: 'zigzagoon-galar',
      role: 'physical',
      stages: [
        S('Zigzagoon-Galar', 'Pickup', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Knock Off', 'Double-Edge', 'Seed Bomb', 'Gunk Shot'],
          ['Knock Off', 'Helping Hand', 'Taunt', 'Protect']),
        S('Linoone-Galar', 'Gluttony', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Knock Off', 'Body Slam', 'Seed Bomb', 'Parting Shot'],
          ['Knock Off', 'Parting Shot', 'Snarl', 'Protect']),
        S('Obstagoon', 'Guts', 'Jolly', EV_PHYS_FAST, 'Flame Orb', 'Flame Orb',
          ['Facade', 'Knock Off', 'Close Combat', 'Switcheroo'],
          ['Facade', 'Knock Off', 'Close Combat', 'Protect']),
      ],
    },
    {
      lineId: 'cacnea',
      role: 'physical',
      stages: [
        S('Cacnea', 'Water Absorb', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Focus Sash',
          ['Seed Bomb', 'Sucker Punch', 'Drain Punch', 'Swords Dance'],
          ['Seed Bomb', 'Sucker Punch', 'Drain Punch', 'Protect']),
        S('Cacturne', 'Water Absorb', 'Adamant', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Leaf Storm', 'Sucker Punch', 'Drain Punch', 'Spikes'],
          ['Energy Ball', 'Sucker Punch', 'Drain Punch', 'Protect'],
          { doublesAbility: 'Water Absorb' }),
      ],
    },

    // ================= SPECIAL (+8) =================
    {
      lineId: 'omanyte',
      role: 'special',
      stages: [
        S('Omanyte', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Surf', 'Ice Beam', 'Earth Power', 'Shell Smash'],
          ['Muddy Water', 'Ice Beam', 'Earth Power', 'Protect']),
        S('Omastar', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'White Herb', 'Life Orb',
          ['Shell Smash', 'Hydro Pump', 'Ice Beam', 'Earth Power'],
          ['Muddy Water', 'Ice Beam', 'Earth Power', 'Protect']),
      ],
    },
    {
      lineId: 'amaura',
      role: 'special',
      stages: [
        S('Amaura', 'Snow Warning', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Blizzard', 'Freeze-Dry', 'Earth Power', 'Thunderbolt'],
          ['Blizzard', 'Freeze-Dry', 'Earth Power', 'Protect']),
        S('Aurorus', 'Snow Warning', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Focus Sash',
          ['Blizzard', 'Freeze-Dry', 'Earth Power', 'Ancient Power'],
          ['Blizzard', 'Freeze-Dry', 'Earth Power', 'Protect']),
      ],
    },
    {
      lineId: 'vanillite',
      role: 'special',
      stages: [
        S('Vanillite', 'Ice Body', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Ice Beam', 'Flash Cannon', 'Water Pulse', 'Mirror Coat'],
          ['Icy Wind', 'Ice Beam', 'Flash Cannon', 'Protect']),
        S('Vanillish', 'Ice Body', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Ice Beam', 'Water Pulse', 'Flash Cannon', 'Taunt'],
          ['Icy Wind', 'Ice Shard', 'Flash Cannon', 'Protect']),
        S('Vanilluxe', 'Snow Warning', 'Modest', EV_SPEC_FAST, 'Light Clay', 'Focus Sash',
          ['Blizzard', 'Freeze-Dry', 'Flash Cannon', 'Aurora Veil'],
          ['Blizzard', 'Freeze-Dry', 'Aurora Veil', 'Protect']),
      ],
    },
    {
      lineId: 'natu',
      role: 'special',
      stages: [
        S('Natu', 'Magic Bounce', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Psychic', 'Heat Wave', 'Giga Drain', 'U-turn'],
          ['Psychic', 'Tailwind', 'Heat Wave', 'Protect']),
        S('Xatu', 'Magic Bounce', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Psychic', 'Heat Wave', 'Roost', 'U-turn'],
          ['Psychic', 'Tailwind', 'Heat Wave', 'Protect']),
      ],
    },
    {
      lineId: 'whismur',
      role: 'special',
      stages: [
        S('Whismur', 'Rattled', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Focus Sash',
          ['Hyper Voice', 'Ice Beam', 'Shadow Ball', 'Flamethrower'],
          ['Hyper Voice', 'Ice Beam', 'Flamethrower', 'Protect']),
        S('Loudred', 'Scrappy', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Hyper Voice', 'Fire Blast', 'Ice Beam', 'Shadow Ball'],
          ['Hyper Voice', 'Icy Wind', 'Flamethrower', 'Protect']),
        S('Exploud', 'Scrappy', 'Modest', EV_SPEC_BULKY, 'Choice Specs', 'Assault Vest',
          ['Boomburst', 'Fire Blast', 'Focus Blast', 'Surf'],
          ['Hyper Voice', 'Flamethrower', 'Ice Beam', 'Focus Blast']),
      ],
    },
    {
      lineId: 'elgyem',
      role: 'special',
      stages: [
        S('Elgyem', 'Analytic', 'Quiet', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Psychic', 'Thunderbolt', 'Energy Ball', 'Nasty Plot'],
          ['Psychic', 'Trick Room', 'Shadow Ball', 'Protect']),
        S('Beheeyem', 'Analytic', 'Quiet', EV_SPEC_BULKY, 'Life Orb', 'Sitrus Berry',
          ['Psychic', 'Shadow Ball', 'Thunderbolt', 'Recover'],
          ['Psychic', 'Trick Room', 'Energy Ball', 'Protect']),
      ],
    },
    {
      lineId: 'woobat',
      role: 'special',
      stages: [
        S('Woobat', 'Simple', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Air Slash', 'Psychic', 'Heat Wave', 'Calm Mind'],
          ['Air Slash', 'Tailwind', 'Heat Wave', 'Protect']),
        S('Swoobat', 'Simple', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Calm Mind', 'Stored Power', 'Air Slash', 'Heat Wave'],
          ['Tailwind', 'Air Slash', 'Heat Wave', 'Protect']),
      ],
    },
    {
      lineId: 'tympole',
      role: 'special',
      stages: [
        S('Tympole', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Scald', 'Earth Power', 'Sludge Wave', 'Icy Wind'],
          ['Muddy Water', 'Earth Power', 'Icy Wind', 'Protect']),
        S('Palpitoad', 'Water Absorb', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Scald', 'Earth Power', 'Sludge Bomb', 'Stealth Rock'],
          ['Muddy Water', 'Earth Power', 'Icy Wind', 'Protect']),
        S('Seismitoad', 'Water Absorb', 'Modest', EV_SPEC_BULKY, 'Leftovers', 'Assault Vest',
          ['Hydro Pump', 'Earth Power', 'Sludge Wave', 'Knock Off'],
          ['Muddy Water', 'Earth Power', 'Sludge Bomb', 'Icy Wind']),
      ],
    },

    // ================= BULKY (+7) =================
    {
      lineId: 'roggenrola',
      role: 'bulky',
      stages: [
        S('Roggenrola', 'Sturdy', 'Careful', EV_SPD, 'Eviolite', 'Eviolite',
          ['Rock Blast', 'Earthquake', 'Stealth Rock', 'Protect'],
          ['Rock Slide', 'Earthquake', 'Wide Guard', 'Protect']),
        S('Boldore', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Stone Edge', 'Earthquake', 'Stealth Rock', 'Heavy Slam'],
          ['Rock Slide', 'Earthquake', 'Wide Guard', 'Protect']),
        S('Gigalith', 'Sand Stream', 'Careful', EV_SPD, 'Leftovers', 'Assault Vest',
          ['Stone Edge', 'Earthquake', 'Heavy Slam', 'Stealth Rock'],
          ['Rock Slide', 'Earthquake', 'Heavy Slam', 'Superpower']),
      ],
    },
    {
      lineId: 'frillish',
      role: 'bulky',
      stages: [
        S('Frillish', 'Water Absorb', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Hex', 'Will-O-Wisp', 'Recover', 'Ice Beam'],
          ['Icy Wind', 'Shadow Ball', 'Will-O-Wisp', 'Protect']),
        S('Jellicent', 'Water Absorb', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Surf', 'Hex', 'Will-O-Wisp', 'Recover'],
          ['Water Spout', 'Trick Room', 'Shadow Ball', 'Protect']),
      ],
    },
    {
      lineId: 'lileep',
      role: 'bulky',
      stages: [
        S('Lileep', 'Storm Drain', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Ancient Power', 'Recover', 'Stealth Rock'],
          ['Giga Drain', 'Ancient Power', 'Recover', 'Protect']),
        S('Cradily', 'Storm Drain', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Giga Drain', 'Rock Slide', 'Recover', 'Stealth Rock'],
          ['Giga Drain', 'Earth Power', 'Recover', 'Protect']),
      ],
    },
    {
      lineId: 'tangela',
      role: 'bulky',
      stages: [
        S('Tangela', 'Regenerator', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Knock Off', 'Sleep Powder', 'Leech Seed'],
          ['Giga Drain', 'Rage Powder', 'Knock Off', 'Protect']),
        S('Tangrowth', 'Regenerator', 'Relaxed', EV_DEF, 'Rocky Helmet', 'Assault Vest',
          ['Giga Drain', 'Knock Off', 'Earthquake', 'Sludge Bomb'],
          ['Giga Drain', 'Knock Off', 'Earthquake', 'Sludge Bomb']),
      ],
    },
    {
      lineId: 'lickitung',
      role: 'bulky',
      stages: [
        S('Lickitung', 'Cloud Nine', 'Careful', EV_SPD, 'Eviolite', 'Eviolite',
          ['Body Slam', 'Knock Off', 'Wish', 'Protect'],
          ['Body Slam', 'Knock Off', 'Helping Hand', 'Protect']),
        S('Lickilicky', 'Cloud Nine', 'Careful', EV_SPD, 'Leftovers', 'Assault Vest',
          ['Body Slam', 'Knock Off', 'Earthquake', 'Fire Blast'],
          ['Body Slam', 'Knock Off', 'Earthquake', 'Ice Punch']),
      ],
    },
    {
      lineId: 'spheal',
      role: 'bulky',
      stages: [
        S('Spheal', 'Thick Fat', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Surf', 'Ice Beam', 'Encore', 'Protect'],
          ['Icy Wind', 'Surf', 'Encore', 'Protect']),
        S('Sealeo', 'Thick Fat', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Surf', 'Ice Beam', 'Encore', 'Yawn'],
          ['Icy Wind', 'Surf', 'Encore', 'Protect']),
        S('Walrein', 'Thick Fat', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Surf', 'Ice Beam', 'Encore', 'Super Fang'],
          ['Icy Wind', 'Surf', 'Super Fang', 'Protect']),
      ],
    },
    {
      lineId: 'yamask',
      role: 'bulky',
      stages: [
        S('Yamask', 'Mummy', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Hex', 'Will-O-Wisp', 'Pain Split', 'Toxic Spikes'],
          ['Shadow Ball', 'Will-O-Wisp', 'Trick Room', 'Protect']),
        S('Cofagrigus', 'Mummy', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Shadow Ball', 'Body Press', 'Iron Defense', 'Will-O-Wisp'],
          ['Shadow Ball', 'Body Press', 'Trick Room', 'Protect']),
      ],
    },

    // ================= SUPPORT (+7) =================
    {
      lineId: 'purrloin',
      role: 'support',
      stages: [
        S('Purrloin', 'Prankster', 'Jolly', EV_SUP_FAST, 'Focus Sash', 'Focus Sash',
          ['Knock Off', 'Thunder Wave', 'Encore', 'U-turn'],
          ['Fake Out', 'Encore', 'Thunder Wave', 'Protect']),
        S('Liepard', 'Prankster', 'Jolly', EV_SUP_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Knock Off', 'Thunder Wave', 'Encore', 'U-turn'],
          ['Fake Out', 'Encore', 'Thunder Wave', 'Foul Play']),
      ],
    },
    {
      lineId: 'swirlix',
      role: 'support',
      stages: [
        S('Swirlix', 'Unburden', 'Timid', EV_SUP_FAST, 'Eviolite', 'Sitrus Berry',
          ['Draining Kiss', 'Sticky Web', 'Cotton Guard', 'Yawn'],
          ['Dazzling Gleam', 'Helping Hand', 'Fake Tears', 'Protect']),
        S('Slurpuff', 'Unburden', 'Jolly', EV_PHYS_FAST, 'Sitrus Berry', 'Sitrus Berry',
          ['Belly Drum', 'Play Rough', 'Drain Punch', 'Sticky Web'],
          ['Play Rough', 'Helping Hand', 'Fake Tears', 'Protect']),
      ],
    },
    {
      lineId: 'spritzee',
      role: 'support',
      stages: [
        S('Spritzee', 'Aroma Veil', 'Sassy', EV_SPD, 'Eviolite', 'Eviolite',
          ['Moonblast', 'Wish', 'Protect', 'Draining Kiss'],
          ['Moonblast', 'Trick Room', 'Reflect', 'Protect']),
        S('Aromatisse', 'Aroma Veil', 'Sassy', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Moonblast', 'Wish', 'Protect', 'Draining Kiss'],
          ['Moonblast', 'Trick Room', 'Heal Pulse', 'Protect']),
      ],
    },
    {
      lineId: 'munna',
      role: 'support',
      stages: [
        S('Munna', 'Telepathy', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Psychic', 'Moonlight', 'Thunder Wave', 'Yawn'],
          ['Psychic', 'Trick Room', 'Helping Hand', 'Protect']),
        S('Musharna', 'Synchronize', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Psychic', 'Moonblast', 'Moonlight', 'Calm Mind'],
          ['Psychic', 'Trick Room', 'Helping Hand', 'Protect'],
          { doublesAbility: 'Telepathy' }),
      ],
    },
    {
      lineId: 'gossifleur',
      role: 'support',
      stages: [
        S('Gossifleur', 'Regenerator', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Rapid Spin', 'Sleep Powder', 'Synthesis'],
          ['Giga Drain', 'Pollen Puff', 'Helping Hand', 'Protect']),
        S('Eldegoss', 'Regenerator', 'Bold', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Giga Drain', 'Rapid Spin', 'Sleep Powder', 'Pollen Puff'],
          ['Giga Drain', 'Pollen Puff', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'morelull',
      role: 'support',
      stages: [
        S('Morelull', 'Effect Spore', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Moonblast', 'Spore', 'Strength Sap'],
          ['Giga Drain', 'Spore', 'Moonblast', 'Protect']),
        S('Shiinotic', 'Effect Spore', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Giga Drain', 'Moonblast', 'Spore', 'Strength Sap'],
          ['Moonblast', 'Spore', 'Strength Sap', 'Protect']),
      ],
    },
    {
      lineId: 'snubbull',
      role: 'support',
      stages: [
        S('Snubbull', 'Intimidate', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Play Rough', 'Earthquake', 'Crunch', 'Thunder Wave'],
          ['Play Rough', 'Thunder Wave', 'Snarl', 'Protect']),
        S('Granbull', 'Intimidate', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Play Rough', 'Earthquake', 'Thunder Wave', 'Close Combat'],
          ['Play Rough', 'Snarl', 'Thunder Wave', 'Protect']),
      ],
    },
  ];
}
