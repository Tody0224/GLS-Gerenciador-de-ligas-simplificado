// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 3 — +30 LINHAS DIVERSAS)
// Foco em equilíbrio de papéis e tipos (zero dragões extras) · Gen 9 legal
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

export function buildExtraRoguelikeLinesBatch3({ makeStage, makeBranchedStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= BULKY (+9) =================
    {
      lineId: 'wooper',
      role: 'bulky',
      stages: [
        S('Wooper', 'Unaware', 'Relaxed', EV_DEF, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Surf', 'Recover', 'Toxic'],
          ['Earthquake', 'Chilling Water', 'Recover', 'Helping Hand']),
        S('Quagsire', 'Unaware', 'Relaxed', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Earthquake', 'Recover', 'Toxic', 'Liquidation'],
          ['Earthquake', 'Liquidation', 'Recover', 'Helping Hand']),
      ],
    },
    {
      lineId: 'grimer',
      role: 'bulky',
      stages: [
        S('Grimer', 'Poison Touch', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Poison Jab', 'Ice Punch', 'Shadow Sneak', 'Drain Punch'],
          ['Poison Jab', 'Ice Punch', 'Shadow Sneak', 'Drain Punch']),
        S('Muk', 'Poison Touch', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Poison Jab', 'Knock Off', 'Drain Punch', 'Shadow Sneak'],
          ['Poison Jab', 'Knock Off', 'Drain Punch', 'Ice Punch']),
      ],
    },
    {
      lineId: 'nosepass',
      role: 'bulky',
      stages: [
        S('Nosepass', 'Sturdy', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Power Gem', 'Earth Power', 'Stealth Rock', 'Thunder Wave'],
          ['Power Gem', 'Earth Power', 'Thunder Wave', 'Wide Guard']),
        S('Probopass', 'Sturdy', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Power Gem', 'Body Press', 'Stealth Rock', 'Volt Switch'],
          ['Power Gem', 'Flash Cannon', 'Thunder Wave', 'Wide Guard']),
      ],
    },
    {
      lineId: 'shieldon',
      role: 'bulky',
      stages: [
        S('Shieldon', 'Sturdy', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Rock Slide', 'Iron Head', 'Stealth Rock', 'Iron Defense'],
          ['Rock Slide', 'Iron Head', 'Iron Defense', 'Taunt']),
        S('Bastiodon', 'Sturdy', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Body Press', 'Iron Defense', 'Heavy Slam', 'Stealth Rock'],
          ['Body Press', 'Heavy Slam', 'Rock Slide', 'Wide Guard']),
      ],
    },
    {
      lineId: 'silicobra',
      role: 'bulky',
      stages: [
        S('Silicobra', 'Shed Skin', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Rock Slide', 'Glare', 'Stealth Rock'],
          ['Earthquake', 'Rock Slide', 'Glare', 'Stealth Rock']),
        S('Sandaconda', 'Shed Skin', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Earthquake', 'Stone Edge', 'Coil', 'Glare'],
          ['High Horsepower', 'Rock Slide', 'Glare', 'Iron Head']),
      ],
    },
    {
      lineId: 'lechonk',
      role: 'bulky',
      stages: [
        S('Lechonk', 'Thick Fat', 'Careful', EV_SPD, 'Eviolite', 'Eviolite',
          ['Body Slam', 'Play Rough', 'Trailblaze', 'Yawn'],
          ['Body Slam', 'Play Rough', 'Helping Hand', 'Yawn']),
        S('Oinkologne', 'Thick Fat', 'Careful', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Body Slam', 'High Horsepower', 'Yawn', 'Play Rough'],
          ['Body Slam', 'Play Rough', 'Helping Hand', 'Yawn']),
      ],
    },
    {
      lineId: 'sandshrew-alola',
      role: 'bulky',
      stages: [
        S('Sandshrew-Alola', 'Slush Rush', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Triple Axel', 'Iron Head', 'Earthquake', 'Rapid Spin'],
          ['Triple Axel', 'Iron Head', 'Rock Slide', 'Earthquake']),
        S('Sandslash-Alola', 'Slush Rush', 'Jolly', EV_PHYS_FAST, 'Assault Vest', 'Assault Vest',
          ['Triple Axel', 'Iron Head', 'Earthquake', 'Rapid Spin'],
          ['Triple Axel', 'Iron Head', 'Rock Slide', 'Low Kick']),
      ],
    },
    {
      lineId: 'geodude-alola',
      role: 'bulky',
      stages: [
        S('Geodude-Alola', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Wild Charge', 'Rock Slide', 'Earthquake', 'Stealth Rock'],
          ['Rock Slide', 'Wild Charge', 'Earthquake', 'Thunder Wave']),
        S('Graveler-Alola', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Wild Charge', 'Stone Edge', 'Earthquake', 'Stealth Rock'],
          ['Rock Slide', 'Wild Charge', 'Earthquake', 'Brick Break']),
        S('Golem-Alola', 'Galvanize', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Double-Edge', 'Stone Edge', 'Earthquake', 'Volt Switch'],
          ['Rock Slide', 'Wild Charge', 'Earthquake', 'Volt Switch']),
      ],
    },
    {
      lineId: 'barboach',
      role: 'bulky',
      stages: [
        S('Barboach', 'Oblivious', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Waterfall', 'Dragon Dance', 'Zen Headbutt'],
          ['Earthquake', 'Liquidation', 'Rock Slide', 'Helping Hand']),
        S('Whiscash', 'Oblivious', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Earthquake', 'Liquidation', 'Dragon Dance', 'Stone Edge'],
          ['Earthquake', 'Liquidation', 'Rock Slide', 'Helping Hand']),
      ],
    },

    // ================= SUPPORT (+8) =================
    {
      lineId: 'hoppip',
      role: 'support',
      stages: [
        S('Hoppip', 'Infiltrator', 'Jolly', EV_SUP_FAST, 'Eviolite', 'Eviolite',
          ['U-turn', 'Seed Bomb', 'Leech Seed', 'Encore'],
          ['Tailwind', 'Encore', 'Helping Hand', 'U-turn']),
        S('Skiploom', 'Infiltrator', 'Jolly', EV_SUP_FAST, 'Eviolite', 'Eviolite',
          ['U-turn', 'Giga Drain', 'Leech Seed', 'Encore'],
          ['Tailwind', 'Encore', 'Helping Hand', 'Energy Ball']),
        S('Jumpluff', 'Infiltrator', 'Jolly', EV_SUP_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['U-turn', 'Encore', 'Leech Seed', 'Strength Sap'],
          ['Tailwind', 'Pollen Puff', 'Encore', 'Rage Powder']),
      ],
    },
    {
      lineId: 'espurr',
      role: 'support',
      stages: [
        S('Espurr', 'Infiltrator', 'Timid', EV_SUP_FAST, 'Eviolite', 'Eviolite',
          ['Psychic', 'Thunder Wave', 'Reflect', 'Light Screen'],
          ['Psychic', 'Thunder Wave', 'Reflect', 'Light Screen']),
        makeBranchedStage('meowstic', {
          meowstic: S('Meowstic', 'Prankster', 'Timid', EV_SUP_FAST, 'Light Clay', 'Light Clay',
            ['Psychic', 'Thunder Wave', 'Reflect', 'Light Screen'],
            ['Fake Out', 'Psychic', 'Reflect', 'Light Screen']),
          'meowstic-f': S('Meowstic-F', 'Competitive', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
            ['Psychic', 'Alluring Voice', 'Shadow Ball', 'Nasty Plot'],
            ['Fake Out', 'Expanding Force', 'Alluring Voice', 'Helping Hand'],
            { doublesAbility: 'Competitive' }),
        }),
      ],
    },
    {
      lineId: 'meowth-alola',
      role: 'support',
      stages: [
        S('Meowth-Alola', 'Technician', 'Timid', EV_SUP_FAST, 'Eviolite', 'Eviolite',
          ['Dark Pulse', 'Parting Shot', 'Foul Play', 'Taunt'],
          ['Fake Out', 'Parting Shot', 'Snarl', 'Taunt']),
        S('Persian-Alola', 'Fur Coat', 'Timid', EV_SUP_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Foul Play', 'Parting Shot', 'Taunt', 'Thunder Wave'],
          ['Fake Out', 'Parting Shot', 'Snarl', 'Icy Wind']),
      ],
    },
    {
      lineId: 'igglybuff',
      role: 'support',
      stages: [
        S('Igglybuff', 'Competitive', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Alluring Voice', 'Shadow Ball', 'Flamethrower', 'Thunder Wave'],
          ['Dazzling Gleam', 'Icy Wind', 'Helping Hand', 'Reflect']),
        S('Jigglypuff', 'Competitive', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Dazzling Gleam', 'Stealth Rock', 'Thunder Wave', 'Flamethrower'],
          ['Dazzling Gleam', 'Icy Wind', 'Helping Hand', 'Light Screen']),
        S('Wigglytuff', 'Competitive', 'Modest', EV_SPEC_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Dazzling Gleam', 'Flamethrower', 'Ice Beam', 'Stealth Rock'],
          ['Dazzling Gleam', 'Icy Wind', 'Helping Hand', 'Reflect']),
      ],
    },
    {
      lineId: 'tarountula',
      role: 'support',
      stages: [
        S('Tarountula', 'Insomnia', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Bug Bite', 'Sticky Web', 'Spikes', 'Circle Throw'],
          ['Struggle Bug', 'Sticky Web', 'String Shot', 'Lunge']),
        S('Spidops', 'Stakeout', 'Impish', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['U-turn', 'Sticky Web', 'Knock Off', 'Spikes'],
          ['Lunge', 'Knock Off', 'Sticky Web', 'Silk Trap']),
      ],
    },
    {
      lineId: 'bonsly',
      role: 'support',
      stages: [
        S('Bonsly', 'Sturdy', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Rock Slide', 'Sucker Punch', 'Stealth Rock', 'Low Kick'],
          ['Rock Slide', 'Helping Hand', 'Low Kick', 'Sucker Punch']),
        S('Sudowoodo', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Head Smash', 'Wood Hammer', 'Earthquake', 'Sucker Punch'],
          ['Rock Slide', 'Wood Hammer', 'Earthquake', 'Sucker Punch']),
      ],
    },
    {
      lineId: 'combee',
      role: 'support',
      stages: [
        S('Combee', 'Honey Gather', 'Timid', EV_SUP_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Buzz', 'Gust', 'Tailwind', 'Struggle Bug'],
          ['Bug Buzz', 'Gust', 'Tailwind', 'Struggle Bug']),
        S('Vespiquen', 'Pressure', 'Impish', EV_DEF, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['U-turn', 'Roost', 'Toxic', 'Air Slash'],
          ['Pollen Puff', 'Air Slash', 'Toxic Spikes', 'Roost']),
      ],
    },
    {
      lineId: 'deerling',
      role: 'support',
      stages: [
        S('Deerling', 'Sap Sipper', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Seed Bomb', 'Double-Edge', 'Wild Charge', 'Thunder Wave'],
          ['Seed Bomb', 'Double-Edge', 'Thunder Wave', 'Helping Hand']),
        S('Sawsbuck', 'Sap Sipper', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Sitrus Berry',
          ['Horn Leech', 'Double-Edge', 'High Horsepower', 'Swords Dance'],
          ['Horn Leech', 'Double-Edge', 'High Horsepower', 'Thunder Wave']),
      ],
    },

    // ================= SPECIAL (+7) =================
    {
      lineId: 'psyduck',
      role: 'special',
      stages: [
        S('Psyduck', 'Cloud Nine', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Surf', 'Ice Beam', 'Psychic', 'Nasty Plot'],
          ['Muddy Water', 'Ice Beam', 'Icy Wind', 'Encore']),
        S('Golduck', 'Cloud Nine', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Surf', 'Ice Beam', 'Psychic', 'Nasty Plot'],
          ['Muddy Water', 'Ice Beam', 'Icy Wind', 'Encore']),
      ],
    },
    {
      lineId: 'misdreavus',
      role: 'special',
      stages: [
        S('Misdreavus', 'Levitate', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Shadow Ball', 'Dazzling Gleam', 'Nasty Plot', 'Will-O-Wisp'],
          ['Shadow Ball', 'Icy Wind', 'Will-O-Wisp', 'Taunt']),
        S('Mismagius', 'Levitate', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Shadow Ball', 'Dazzling Gleam', 'Mystical Fire', 'Nasty Plot'],
          ['Shadow Ball', 'Dazzling Gleam', 'Icy Wind', 'Will-O-Wisp']),
      ],
    },
    {
      lineId: 'lotad',
      role: 'special',
      stages: [
        S('Lotad', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Surf', 'Giga Drain', 'Ice Beam', 'Leech Seed'],
          ['Muddy Water', 'Energy Ball', 'Ice Beam', 'Icy Wind']),
        S('Lombre', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Surf', 'Giga Drain', 'Ice Beam', 'Knock Off'],
          ['Muddy Water', 'Energy Ball', 'Ice Beam', 'Fake Out']),
        S('Ludicolo', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'Life Orb', 'Assault Vest',
          ['Hydro Pump', 'Giga Drain', 'Ice Beam', 'Focus Blast'],
          ['Fake Out', 'Hydro Pump', 'Giga Drain', 'Ice Beam']),
      ],
    },
    {
      lineId: 'surskit',
      role: 'special',
      stages: [
        S('Surskit', 'Swift Swim', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Hydro Pump', 'Ice Beam', 'Bug Buzz', 'Sticky Web'],
          ['Surf', 'Icy Wind', 'Bug Buzz', 'Sticky Web']),
        S('Masquerain', 'Intimidate', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Bug Buzz', 'Hurricane', 'Ice Beam', 'Quiver Dance'],
          ['Bug Buzz', 'Air Slash', 'Icy Wind', 'Tailwind']),
      ],
    },
    {
      lineId: 'bellsprout',
      role: 'special',
      stages: [
        S('Bellsprout', 'Chlorophyll', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Sludge Bomb', 'Weather Ball', 'Knock Off'],
          ['Energy Ball', 'Sludge Bomb', 'Weather Ball', 'Knock Off']),
        S('Weepinbell', 'Chlorophyll', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Sludge Bomb', 'Weather Ball', 'Sucker Punch'],
          ['Energy Ball', 'Sludge Bomb', 'Weather Ball', 'Sucker Punch']),
        S('Victreebel', 'Chlorophyll', 'Modest', EV_SPEC_FAST, 'Life Orb', 'Life Orb',
          ['Giga Drain', 'Sludge Bomb', 'Weather Ball', 'Leaf Storm'],
          ['Energy Ball', 'Sludge Bomb', 'Weather Ball', 'Leaf Storm']),
      ],
    },
    {
      lineId: 'exeggcute',
      role: 'special',
      stages: [
        S('Exeggcute', 'Chlorophyll', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Giga Drain', 'Psychic', 'Sludge Bomb', 'Leech Seed'],
          ['Energy Ball', 'Psychic', 'Sludge Bomb', 'Reflect']),
        S('Exeggutor', 'Chlorophyll', 'Modest', EV_SPEC_BULKY, 'Life Orb', 'Sitrus Berry',
          ['Leaf Storm', 'Psychic', 'Sludge Bomb', 'Giga Drain'],
          ['Energy Ball', 'Psychic', 'Trick Room', 'Sludge Bomb']),
      ],
    },
    {
      lineId: 'zorua',
      role: 'special',
      stages: [
        S('Zorua', 'Illusion', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Dark Pulse', 'Sludge Bomb', 'Grass Knot', 'U-turn'],
          ['Snarl', 'Dark Pulse', 'U-turn', 'Taunt']),
        S('Zoroark', 'Illusion', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Dark Pulse', 'Flamethrower', 'Focus Blast', 'Nasty Plot'],
          ['Dark Pulse', 'Snarl', 'Flamethrower', 'U-turn']),
      ],
    },

    // ================= PHYSICAL (+6) =================
    {
      lineId: 'buizel',
      role: 'physical',
      stages: [
        S('Buizel', 'Swift Swim', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Liquidation', 'Ice Punch', 'Aqua Jet', 'Crunch'],
          ['Liquidation', 'Ice Spinner', 'Aqua Jet', 'Crunch']),
        S('Floatzel', 'Swift Swim', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Life Orb',
          ['Wave Crash', 'Ice Spinner', 'Aqua Jet', 'Liquidation'],
          ['Wave Crash', 'Ice Spinner', 'Aqua Jet', 'Low Kick']),
      ],
    },
    {
      lineId: 'crabrawler',
      role: 'physical',
      stages: [
        S('Crabrawler', 'Iron Fist', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Drain Punch', 'Ice Punch', 'Thunder Punch', 'Rock Slide'],
          ['Drain Punch', 'Ice Punch', 'Thunder Punch', 'Wide Guard']),
        S('Crabominable', 'Iron Fist', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Drain Punch', 'Ice Hammer', 'Thunder Punch', 'Earthquake'],
          ['Drain Punch', 'Ice Hammer', 'Thunder Punch', 'Rock Slide']),
      ],
    },
    {
      lineId: 'fomantis',
      role: 'physical',
      stages: [
        S('Fomantis', 'Contrary', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Leaf Blade', 'Leech Life', 'Swords Dance', 'Synthesis'],
          ['Leaf Blade', 'Leech Life', 'X-Scissor', 'Synthesis']),
        S('Lurantis', 'Contrary', 'Brave', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Leaf Storm', 'Superpower', 'Knock Off', 'X-Scissor'],
          ['Leaf Storm', 'Superpower', 'Knock Off', 'Brick Break']),
      ],
    },
    {
      lineId: 'shuppet',
      role: 'physical',
      stages: [
        S('Shuppet', 'Frisk', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Poltergeist', 'Shadow Sneak', 'Sucker Punch', 'Will-O-Wisp'],
          ['Poltergeist', 'Shadow Sneak', 'Sucker Punch', 'Will-O-Wisp']),
        S('Banette', 'Frisk', 'Adamant', EV_PHYS_BULKY, 'Life Orb', 'Sitrus Berry',
          ['Poltergeist', 'Shadow Sneak', 'Knock Off', 'Gunk Shot'],
          ['Poltergeist', 'Shadow Sneak', 'Knock Off', 'Will-O-Wisp']),
      ],
    },
    {
      lineId: 'wiglett',
      role: 'physical',
      stages: [
        S('Wiglett', 'Gooey', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Liquidation', 'Throat Chop', 'Stomping Tantrum', 'Ice Beam'],
          ['Liquidation', 'Throat Chop', 'Stomping Tantrum', 'Chilling Water']),
        S('Wugtrio', 'Gooey', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Triple Dive', 'Throat Chop', 'Stomping Tantrum', 'Foul Play'],
          ['Triple Dive', 'Throat Chop', 'Stomping Tantrum', 'Aqua Jet']),
      ],
    },
    {
      lineId: 'diglett-alola',
      role: 'physical',
      stages: [
        S('Diglett-Alola', 'Tangling Hair', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Earthquake', 'Iron Head', 'Rock Slide', 'Sucker Punch'],
          ['Earthquake', 'Iron Head', 'Rock Slide', 'Sucker Punch']),
        S('Dugtrio-Alola', 'Tangling Hair', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Earthquake', 'Iron Head', 'Stone Edge', 'Sucker Punch'],
          ['Stomping Tantrum', 'Iron Head', 'Rock Slide', 'Sucker Punch']),
      ],
    },

    // ================= SIGNATURE ITEM LINES =================
    {
      lineId: 'cubone',
      role: 'physical',
      stages: [
        S('Cubone', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Earthquake', 'Knock Off', 'Rock Slide', 'Stealth Rock'],
          ['Stomping Tantrum', 'Knock Off', 'Rock Slide', 'Icy Wind']),
        makeBranchedStage('marowak', {
          marowak: S('Marowak', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Thick Club', 'Thick Club',
            ['Earthquake', 'Knock Off', 'Rock Slide', 'Double-Edge'],
            ['Stomping Tantrum', 'Knock Off', 'Rock Slide', 'Protect']),
          'marowak-alola': S('Marowak-Alola', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Thick Club', 'Thick Club',
            ['Flare Blitz', 'Poltergeist', 'Earthquake', 'Swords Dance'],
            ['Flare Blitz', 'Poltergeist', 'Stomping Tantrum', 'Will-O-Wisp']),
        }),
      ],
    },
    {
      lineId: 'farfetchd-galar',
      role: 'physical',
      stages: [
        S("Farfetch'd-Galar", 'Scrappy', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Close Combat', 'Knock Off', 'Brave Bird', 'Night Slash'],
          ['Close Combat', 'Knock Off', 'Brave Bird', 'Brick Break']),
        S("Sirfetch'd", 'Scrappy', 'Adamant', EV_PHYS_BULKY, 'Leek', 'Leek',
          ['Close Combat', 'Leaf Blade', 'Knock Off', 'First Impression'],
          ['Close Combat', 'Leaf Blade', 'Knock Off', 'Brave Bird']),
      ],
    },
    {
      lineId: 'clamperl',
      role: 'special',
      stages: [
        S('Clamperl', 'Shell Armor', 'Modest', EV_SPEC_BULKY, 'Deep Sea Tooth', 'Deep Sea Tooth',
          ['Surf', 'Ice Beam', 'Shell Smash', 'Substitute'],
          ['Muddy Water', 'Ice Beam', 'Icy Wind', 'Shell Smash']),
        makeBranchedStage('gorebyss', {
          huntail: S('Huntail', 'Swift Swim', 'Adamant', EV_PHYS_FAST, 'White Herb', 'Sitrus Berry',
            ['Shell Smash', 'Waterfall', 'Ice Fang', 'Crunch'],
            ['Waterfall', 'Ice Fang', 'Crunch', 'Sucker Punch']),
          gorebyss: S('Gorebyss', 'Swift Swim', 'Modest', EV_SPEC_FAST, 'White Herb', 'Focus Sash',
            ['Shell Smash', 'Hydro Pump', 'Ice Beam', 'Shadow Ball'],
            ['Surf', 'Ice Beam', 'Shadow Ball', 'Icy Wind']),
        }),
      ],
    },
  ];
}
