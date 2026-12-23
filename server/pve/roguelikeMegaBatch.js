// =========================================================================
// EXPANSÃO DE MEGAS FALTANTES DA TORRE ROGUELIKE
// Todas as linhas evolutivas, Megas de estágio único e Megas Lendárias/Míticas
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
    altSingles: extra.altSingles,
    altDoubles: extra.altDoubles,
  });
}

export function buildRoguelikeMegaLines({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ============== LINHAS EVOLUTIVAS COM MEGA (6 NOVAS LINHAS) ==============
    {
      lineId: 'weedle',
      role: 'physical',
      stages: [
        S('Weedle', 'Shield Dust', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Bite', 'Poison Sting', 'Electroweb', 'String Shot'],
          ['Bug Bite', 'Poison Sting', 'Electroweb', 'String Shot'],
          {
            altSingles: { item: 'Eviolite', nature: 'Adamant', moves: ['Bug Bite', 'Poison Sting', 'Electroweb', 'String Shot'] },
            altDoubles: { item: 'Eviolite', nature: 'Timid', moves: ['Bug Bite', 'Poison Sting', 'Electroweb', 'String Shot'] },
          }),
        S('Kakuna', 'Shed Skin', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Bug Bite', 'Electroweb', 'Iron Defense', 'String Shot'],
          ['Bug Bite', 'Electroweb', 'Iron Defense', 'String Shot'],
          {
            altSingles: { item: 'Focus Sash', moves: ['Bug Bite', 'Electroweb', 'Harden', 'String Shot'] },
            altDoubles: { item: 'Focus Sash', moves: ['Bug Bite', 'Electroweb', 'Harden', 'String Shot'] },
          }),
        S('Beedrill', 'Sniper', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['U-turn', 'Poison Jab', 'Knock Off', 'Drill Run'],
          ['X-Scissor', 'Poison Jab', 'Drill Run', 'Protect'],
          { doublesAbility: 'Swarm' }),
      ],
    },
    {
      lineId: 'magikarp',
      role: 'physical',
      stages: [
        S('Magikarp', 'Swift Swim', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Flail', 'Bounce', 'Tackle', 'Hydro Pump'],
          ['Flail', 'Bounce', 'Tackle', 'Hydro Pump'],
          {
            altSingles: { item: 'Eviolite', nature: 'Adamant', moves: ['Flail', 'Bounce', 'Tackle', 'Hydro Pump'] },
            altDoubles: { item: 'Eviolite', nature: 'Adamant', moves: ['Flail', 'Bounce', 'Tackle', 'Hydro Pump'] },
          }),
        S('Gyarados', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Clear Amulet',
          ['Waterfall', 'Earthquake', 'Crunch', 'Dragon Dance'],
          ['Waterfall', 'Ice Fang', 'Thunder Wave', 'Protect'],
          {
            altSingles: { ability: 'Moxie', item: 'Lum Berry', moves: ['Waterfall', 'Ice Fang', 'Earthquake', 'Dragon Dance'] },
          }),
      ],
    },
    {
      lineId: 'tynamo',
      role: 'special',
      stages: [
        S('Tynamo', 'Levitate', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Charge Beam', 'Knock Off', 'Thunder Wave', 'Spark'],
          ['Charge Beam', 'Knock Off', 'Thunder Wave', 'Spark'],
          {
            altSingles: { item: 'Focus Sash', moves: ['Spark', 'Knock Off', 'Thunder Wave', 'Charge'] },
            altDoubles: { item: 'Focus Sash', moves: ['Charge Beam', 'Spark', 'Knock Off', 'Charge'] },
          }),
        S('Eelektrik', 'Levitate', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Discharge', 'Giga Drain', 'Knock Off', 'Volt Switch'],
          ['Discharge', 'Giga Drain', 'Eerie Impulse', 'Protect'],
          {
            altSingles: { item: 'Eviolite', moves: ['Thunderbolt', 'Volt Switch', 'Giga Drain', 'Knock Off'] },
            altDoubles: { item: 'Sitrus Berry', moves: ['Thunderbolt', 'Giga Drain', 'Knock Off', 'Protect'] },
          }),
        S('Eelektross', 'Levitate', 'Modest', EV_SPEC_BULKY, 'Assault Vest', 'Assault Vest',
          ['Thunderbolt', 'Flamethrower', 'Giga Drain', 'Volt Switch'],
          ['Thunderbolt', 'Flamethrower', 'Giga Drain', 'Volt Switch'],
          {
            altSingles: { item: 'Leftovers', nature: 'Adamant', evs: EV_PHYS_BULKY, moves: ['Coil', 'Wild Charge', 'Drain Punch', 'Knock Off'] },
            altDoubles: { item: 'Assault Vest', moves: ['Discharge', 'Flamethrower', 'Giga Drain', 'Acid Spray'] },
          }),
      ],
    },
    {
      lineId: 'chingling',
      role: 'special',
      stages: [
        S('Chingling', 'Levitate', 'Calm', EV_SPD, 'Eviolite', 'Eviolite',
          ['Psychic', 'Dazzling Gleam', 'Recover', 'Thunder Wave'],
          ['Psychic', 'Icy Wind', 'Helping Hand', 'Protect']),
        S('Chimecho', 'Levitate', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Psychic', 'Dazzling Gleam', 'Recover', 'Calm Mind'],
          ['Psychic', 'Dazzling Gleam', 'Helping Hand', 'Protect']),
      ],
    },
    {
      lineId: 'binacle',
      role: 'physical',
      stages: [
        S('Binacle', 'Tough Claws', 'Adamant', EV_PHYS_FAST, 'White Herb', 'Eviolite',
          ['Shell Smash', 'Liquidation', 'Stone Edge', 'Cross Chop'],
          ['Rock Slide', 'Liquidation', 'Cross Chop', 'Protect']),
        S('Barbaracle', 'Tough Claws', 'Jolly', EV_PHYS_FAST, 'White Herb', 'Focus Sash',
          ['Shell Smash', 'Liquidation', 'Stone Edge', 'Cross Chop'],
          ['Rock Slide', 'Liquidation', 'Cross Chop', 'Protect']),
      ],
    },
    {
      lineId: 'wimpod',
      role: 'physical',
      stages: [
        S('Wimpod', 'Wimp Out', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Leech Life', 'Aqua Jet', 'Mud Shot', 'Spikes'],
          ['Leech Life', 'Aqua Jet', 'Mud Shot', 'Protect'],
          {
            altSingles: { item: 'Eviolite', nature: 'Adamant', moves: ['Leech Life', 'Aqua Jet', 'Scald', 'Spikes'] },
            altDoubles: { item: 'Eviolite', nature: 'Adamant', moves: ['Leech Life', 'Aqua Jet', 'Skitter Smack', 'Protect'] },
          }),
        S('Golisopod', 'Emergency Exit', 'Adamant', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
          ['First Impression', 'Liquidation', 'Close Combat', 'Knock Off'],
          ['First Impression', 'Liquidation', 'Leech Life', 'Close Combat']),
      ],
    },

    // ============== MEGAS REGULARES DE ESTÁGIO ÚNICO (13 LINHAS) ==============
    {
      lineId: 'absol',
      role: 'physical',
      minFloor: 5,
      stages: [
        S('Absol', 'Super Luck', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Knock Off', 'Sucker Punch', 'Close Combat', 'Swords Dance'],
          ['Knock Off', 'Sucker Punch', 'Play Rough', 'Protect'],
          { doublesAbility: 'Justified' }),
      ],
    },
    {
      lineId: 'aerodactyl',
      role: 'physical',
      minFloor: 6,
      stages: [
        S('Aerodactyl', 'Pressure', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Stone Edge', 'Dual Wingbeat', 'Earthquake', 'Stealth Rock'],
          ['Rock Slide', 'Tailwind', 'Iron Head', 'Protect'],
          { singlesAbility: 'Rock Head', doublesAbility: 'Unnerve' }),
      ],
    },
    {
      lineId: 'audino',
      role: 'support',
      minFloor: 5,
      stages: [
        S('Audino', 'Regenerator', 'Calm', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Wish', 'Knock Off', 'Dazzling Gleam', 'Thunder Wave'],
          ['Heal Pulse', 'Helping Hand', 'Trick Room', 'Dazzling Gleam']),
      ],
    },
    {
      lineId: 'drampa',
      role: 'special',
      minFloor: 6,
      stages: [
        S('Drampa', 'Berserk', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Throat Spray',
          ['Hyper Voice', 'Draco Meteor', 'Flamethrower', 'Roost'],
          ['Hyper Voice', 'Dragon Pulse', 'Heat Wave', 'Protect'],
          { doublesNature: 'Quiet' }),
      ],
    },
    {
      lineId: 'falinks',
      role: 'physical',
      minFloor: 5,
      stages: [
        S('Falinks', 'Defiant', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Clear Amulet',
          ['No Retreat', 'Close Combat', 'Knock Off', 'Iron Head'],
          ['Close Combat', 'Rock Slide', 'Knock Off', 'Protect']),
      ],
    },
    {
      lineId: 'hawlucha',
      role: 'physical',
      minFloor: 6,
      stages: [
        S('Hawlucha', 'Mold Breaker', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Clear Amulet',
          ['Close Combat', 'Brave Bird', 'U-turn', 'Swords Dance'],
          ['Close Combat', 'Brave Bird', 'Rock Slide', 'Protect']),
      ],
    },
    {
      lineId: 'heracross',
      role: 'physical',
      minFloor: 6,
      stages: [
        S('Heracross', 'Guts', 'Jolly', EV_PHYS_FAST, 'Flame Orb', 'Focus Sash',
          ['Close Combat', 'Megahorn', 'Knock Off', 'Facade'],
          ['Close Combat', 'Megahorn', 'Rock Slide', 'Protect'],
          { doublesAbility: 'Moxie' }),
      ],
    },
    {
      lineId: 'kangaskhan',
      role: 'physical',
      minFloor: 6,
      stages: [
        S('Kangaskhan', 'Scrappy', 'Jolly', EV_PHYS_FAST, 'Silk Scarf', 'Focus Sash',
          ['Fake Out', 'Body Slam', 'Earthquake', 'Sucker Punch'],
          ['Fake Out', 'Double-Edge', 'Sucker Punch', 'Protect']),
      ],
    },
    {
      lineId: 'mawile',
      role: 'physical',
      minFloor: 5,
      stages: [
        S('Mawile', 'Intimidate', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Play Rough', 'Iron Head', 'Sucker Punch', 'Swords Dance'],
          ['Play Rough', 'Iron Head', 'Sucker Punch', 'Protect']),
      ],
    },
    {
      lineId: 'pinsir',
      role: 'physical',
      minFloor: 6,
      stages: [
        S('Pinsir', 'Moxie', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['X-Scissor', 'Close Combat', 'Earthquake', 'Swords Dance'],
          ['X-Scissor', 'Close Combat', 'Rock Slide', 'Protect']),
      ],
    },
    {
      lineId: 'sableye',
      role: 'support',
      minFloor: 5,
      stages: [
        S('Sableye', 'Prankster', 'Careful', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Knock Off', 'Will-O-Wisp', 'Recover', 'Encore'],
          ['Fake Out', 'Quash', 'Will-O-Wisp', 'Encore']),
      ],
    },
    {
      lineId: 'skarmory',
      role: 'bulky',
      minFloor: 6,
      stages: [
        S('Skarmory', 'Sturdy', 'Impish', EV_DEF, 'Rocky Helmet', 'Rocky Helmet',
          ['Body Press', 'Brave Bird', 'Roost', 'Spikes'],
          ['Body Press', 'Brave Bird', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'tatsugiri',
      role: 'special',
      minFloor: 6,
      stages: [
        S('Tatsugiri', 'Storm Drain', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Draco Meteor', 'Hydro Pump', 'Icy Wind', 'Nasty Plot'],
          ['Draco Meteor', 'Muddy Water', 'Icy Wind', 'Protect']),
      ],
    },

    // ============== MEGAS LENDÁRIAS/MÍTICAS RARAS PARA O PLAYER (ANDAR 11+, SEM RESTRITOS) ==============
    {
      lineId: 'heatran',
      role: 'special',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Heatran', 'Flash Fire', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Shuca Berry',
          ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Taunt'],
          ['Heat Wave', 'Earth Power', 'Flash Cannon', 'Protect'],
          { doublesNature: 'Modest', doublesEvs: EV_SPEC_BULKY }),
      ],
    },
    {
      lineId: 'latias',
      role: 'special',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Latias', 'Levitate', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Sitrus Berry',
          ['Mist Ball', 'Draco Meteor', 'Calm Mind', 'Recover'],
          ['Mist Ball', 'Icy Wind', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'latios',
      role: 'special',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Latios', 'Levitate', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Life Orb',
          ['Luster Purge', 'Draco Meteor', 'Aura Sphere', 'Flip Turn'],
          ['Luster Purge', 'Draco Meteor', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'darkrai',
      role: 'special',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Darkrai', 'Bad Dreams', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Dark Pulse', 'Ice Beam', 'Focus Blast', 'Nasty Plot'],
          ['Dark Pulse', 'Sludge Bomb', 'Icy Wind', 'Protect']),
      ],
    },
    {
      lineId: 'diancie',
      role: 'bulky',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Diancie', 'Clear Body', 'Quiet', EV_SPEC_BULKY, 'Leftovers', 'Hard Stone',
          ['Diamond Storm', 'Moonblast', 'Earth Power', 'Stealth Rock'],
          ['Diamond Storm', 'Moonblast', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'magearna',
      role: 'special',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Magearna', 'Soul-Heart', 'Modest', EV_SPEC_BULKY, 'Assault Vest', 'Sitrus Berry',
          ['Fleur Cannon', 'Flash Cannon', 'Aura Sphere', 'Volt Switch'],
          ['Dazzling Gleam', 'Flash Cannon', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'zeraora',
      role: 'physical',
      minFloor: 11,
      isRareLegendary: true,
      stages: [
        S('Zeraora', 'Volt Absorb', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Clear Amulet',
          ['Wild Charge', 'Close Combat', 'Knock Off', 'Volt Switch'],
          ['Fake Out', 'Wild Charge', 'Close Combat', 'Protect']),
      ],
    },
  ];
}
