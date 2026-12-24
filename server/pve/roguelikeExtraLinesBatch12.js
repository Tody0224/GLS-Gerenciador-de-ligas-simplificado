// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 12 — +27 LINHAS RARAS)
// Míticos, Tapus, Ultra Beasts e DLC (exclusivos Andar 11+, taxa rara).
// Nota: Arceus (BST 720) fica fora do pool do jogador junto aos restritos.
// =========================================================================

const EV_PHYS_FAST = '252 Atk / 4 SpD / 252 Spe';
const EV_PHYS_BULKY = '252 HP / 252 Atk / 4 SpD';
const EV_SPEC_FAST = '252 SpA / 4 SpD / 252 Spe';
const EV_SPEC_BULKY = '252 HP / 252 SpA / 4 SpD';
const EV_DEF = '252 HP / 252 Def / 4 SpD';
const EV_SPD = '252 HP / 4 Def / 252 SpD';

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

export function buildExtraRoguelikeLinesBatch12({ makeStage, makeBranchedStage }) {
  const S = (...args) => st(makeStage, ...args);
  const rare = (lineId, role, stages) => ({
    lineId,
    role,
    isRareLegendary: true,
    minFloor: 11,
    stages,
  });

  return [
    // ================= Míticos Gen 5–7 =================
    rare('victini', 'physical', [
      S('Victini', 'Victory Star', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Choice Scarf',
        ['Flare Blitz', 'Bolt Strike', 'Zen Headbutt', 'U-turn'],
        ['Searing Shot', 'Flare Blitz', 'Bolt Strike', 'U-turn']),
    ]),
    rare('keldeo', 'special', [
      S('Keldeo', 'Justified', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Life Orb',
        ['Secret Sword', 'Surf', 'Icy Wind', 'Air Slash'],
        ['Secret Sword', 'Muddy Water', 'Icy Wind', 'Protect']),
    ]),
    rare('meloetta', 'special', [
      S('Meloetta', 'Serene Grace', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Assault Vest',
        ['Hyper Voice', 'Psychic', 'Focus Blast', 'U-turn'],
        ['Hyper Voice', 'Psychic', 'Dazzling Gleam', 'U-turn']),
    ]),
    rare('genesect', 'special', [
      S('Genesect', 'Download', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Life Orb',
        ['U-turn', 'Flash Cannon', 'Ice Beam', 'Flamethrower'],
        ['Flash Cannon', 'Ice Beam', 'Flamethrower', 'Protect']),
    ]),
    rare('hoopa', 'special', [
      S('Hoopa', 'Magician', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Focus Sash',
        ['Hyperspace Hole', 'Shadow Ball', 'Focus Blast', 'Energy Ball'],
        ['Hyperspace Hole', 'Shadow Ball', 'Trick Room', 'Protect'],
        { doublesNature: 'Quiet', doublesEvs: EV_SPEC_BULKY }),
    ]),
    rare('volcanion', 'special', [
      S('Volcanion', 'Water Absorb', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
        ['Steam Eruption', 'Flamethrower', 'Earth Power', 'Sludge Bomb'],
        ['Steam Eruption', 'Heat Wave', 'Earth Power', 'Sludge Bomb']),
    ]),
    rare('typenull', 'physical', [
      S('Type: Null', 'Battle Armor', 'Careful', EV_SPD, 'Eviolite', 'Eviolite',
        ['Crush Claw', 'U-turn', 'Swords Dance', 'Shadow Claw'],
        ['Crush Claw', 'Icy Wind', 'U-turn', 'Protect']),
      S('Silvally', 'RKS System', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Sitrus Berry',
        ['Multi-Attack', 'Crunch', 'U-turn', 'Swords Dance'],
        ['Multi-Attack', 'Parting Shot', 'Tailwind', 'Protect']),
    ]),

    // ================= Guardiões Tapu =================
    rare('tapukoko', 'special', [
      S('Tapu Koko', 'Electric Surge', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Life Orb',
        ['Thunderbolt', 'Dazzling Gleam', 'Volt Switch', 'U-turn'],
        ['Thunderbolt', 'Dazzling Gleam', 'Electroweb', 'Protect']),
    ]),
    rare('tapulele', 'special', [
      S('Tapu Lele', 'Psychic Surge', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Life Orb',
        ['Psychic', 'Moonblast', 'Focus Blast', 'Psyshock'],
        ['Psychic', 'Moonblast', 'Dazzling Gleam', 'Protect']),
    ]),
    rare('tapubulu', 'physical', [
      S('Tapu Bulu', 'Grassy Surge', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Assault Vest',
        ['Wood Hammer', 'Horn Leech', 'Close Combat', 'High Horsepower'],
        ['Wood Hammer', 'Horn Leech', 'Close Combat', 'High Horsepower']),
    ]),
    rare('tapufini', 'support', [
      S('Tapu Fini', 'Misty Surge', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
        ['Scald', 'Moonblast', 'Calm Mind', 'Taunt'],
        ['Muddy Water', 'Moonblast', 'Icy Wind', 'Protect'],
        { doublesNature: 'Modest', doublesEvs: EV_SPEC_BULKY }),
    ]),

    // ================= Ultra Beasts =================
    rare('nihilego', 'special', [
      S('Nihilego', 'Beast Boost', 'Timid', EV_SPEC_FAST, 'Power Herb', 'Focus Sash',
        ['Meteor Beam', 'Sludge Bomb', 'Power Gem', 'Grass Knot'],
        ['Power Gem', 'Sludge Bomb', 'Dazzling Gleam', 'Protect']),
    ]),
    rare('buzzwole', 'physical', [
      S('Buzzwole', 'Beast Boost', 'Adamant', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
        ['Close Combat', 'Leech Life', 'Ice Punch', 'Earthquake'],
        ['Close Combat', 'Lunge', 'Ice Punch', 'High Horsepower']),
    ]),
    rare('pheromosa', 'physical', [
      S('Pheromosa', 'Beast Boost', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
        ['Close Combat', 'U-turn', 'Triple Axel', 'Drill Run'],
        ['Close Combat', 'U-turn', 'Triple Axel', 'Protect']),
    ]),
    rare('xurkitree', 'special', [
      S('Xurkitree', 'Beast Boost', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Focus Sash',
        ['Thunderbolt', 'Energy Ball', 'Dazzling Gleam', 'Volt Switch'],
        ['Thunderbolt', 'Dazzling Gleam', 'Energy Ball', 'Protect']),
    ]),
    rare('celesteela', 'support', [
      S('Celesteela', 'Beast Boost', 'Careful', EV_SPD, 'Leftovers', 'Leftovers',
        ['Heavy Slam', 'Flamethrower', 'Leech Seed', 'Protect'],
        ['Heavy Slam', 'Flamethrower', 'Wide Guard', 'Protect']),
    ]),
    rare('kartana', 'physical', [
      S('Kartana', 'Beast Boost', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Focus Sash',
        ['Leaf Blade', 'Sacred Sword', 'Smart Strike', 'Knock Off'],
        ['Leaf Blade', 'Sacred Sword', 'Tailwind', 'Protect']),
    ]),
    rare('guzzlord', 'physical', [
      S('Guzzlord', 'Beast Boost', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
        ['Knock Off', 'Dragon Claw', 'Heavy Slam', 'Earthquake'],
        ['Knock Off', 'Snarl', 'Heavy Slam', 'Dragon Claw']),
    ]),
    rare('poipole', 'special', [
      S('Poipole', 'Beast Boost', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
        ['Sludge Bomb', 'Dragon Pulse', 'Nasty Plot', 'Toxic'],
        ['Sludge Bomb', 'Dragon Pulse', 'Helping Hand', 'Protect']),
      S('Naganadel', 'Beast Boost', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
        ['Sludge Bomb', 'Draco Meteor', 'Flamethrower', 'Nasty Plot'],
        ['Sludge Bomb', 'Draco Meteor', 'Tailwind', 'Protect']),
    ]),
    rare('stakataka', 'physical', [
      S('Stakataka', 'Beast Boost', 'Brave', EV_PHYS_BULKY, 'Leftovers', 'Safety Goggles',
        ['Gyro Ball', 'Stone Edge', 'Body Press', 'Trick Room'],
        ['Gyro Ball', 'Rock Slide', 'Trick Room', 'Wide Guard']),
    ]),
    rare('blacephalon', 'special', [
      S('Blacephalon', 'Beast Boost', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Focus Sash',
        ['Shadow Ball', 'Flamethrower', 'Overheat', 'Trick'],
        ['Shadow Ball', 'Heat Wave', 'Flamethrower', 'Protect']),
    ]),

    // ================= Míticos & Sub-Lendários Gen 7–8 =================
    rare('marshadow', 'physical', [
      S('Marshadow', 'Technician', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
        ['Spectral Thief', 'Close Combat', 'Shadow Sneak', 'Ice Punch'],
        ['Spectral Thief', 'Close Combat', 'Shadow Sneak', 'Protect']),
    ]),
    rare('meltan', 'physical', [
      S('Meltan', 'Magnet Pull', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
        ['Flash Cannon', 'Thunder Wave', 'Headbutt', 'Acid Armor'],
        ['Flash Cannon', 'Thunder Wave', 'Headbutt', 'Protect']),
      S('Melmetal', 'Iron Fist', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
        ['Double Iron Bash', 'Superpower', 'Earthquake', 'Thunder Punch'],
        ['Double Iron Bash', 'High Horsepower', 'Ice Punch', 'Thunder Punch']),
    ]),
    rare('kubfu', 'physical', [
      S('Kubfu', 'Inner Focus', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
        ['Close Combat', 'U-turn', 'Ice Punch', 'Bulk Up'],
        ['Close Combat', 'U-turn', 'Coaching', 'Detect']),
      makeBranchedStage('urshifu', {
        urshifu: S('Urshifu', 'Unseen Fist', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Wicked Blow', 'Close Combat', 'Sucker Punch', 'U-turn'],
          ['Wicked Blow', 'Close Combat', 'Sucker Punch', 'Detect']),
        urshifurapidstrike: S('Urshifu-Rapid-Strike', 'Unseen Fist', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Mystic Water',
          ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'U-turn'],
          ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Detect']),
      }),
    ]),
    rare('zarude', 'physical', [
      S('Zarude', 'Leaf Guard', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Power Whip', 'Darkest Lariat', 'Close Combat', 'U-turn'],
        ['Power Whip', 'Darkest Lariat', 'Jungle Healing', 'Protect']),
    ]),
    rare('glastrier', 'physical', [
      S('Glastrier', 'Chilling Neigh', 'Brave', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Clear Amulet',
        ['Icicle Crash', 'High Horsepower', 'Close Combat', 'Swords Dance'],
        ['Icicle Crash', 'High Horsepower', 'Close Combat', 'Protect']),
    ]),
    rare('spectrier', 'special', [
      S('Spectrier', 'Grim Neigh', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Focus Sash',
        ['Shadow Ball', 'Dark Pulse', 'Draining Kiss', 'Shadow Ball'].slice(0, 3).concat(['Psychic']),
        ['Shadow Ball', 'Snarl', 'Will-O-Wisp', 'Protect']),
    ]),
  ];
}
