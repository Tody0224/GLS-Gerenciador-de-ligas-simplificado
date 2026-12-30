// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 14 — +27 LINHAS / FORMAS)
// Completa 100% das formas regionais, alternativas e lendários não-restritos
// (Alola, Galar, Paldea, Johto/Unova clássicos, Rotom, Therian, Ogerpon).
// =========================================================================

const EV_PHYS_FAST = '4 HP / 252 Atk / 252 Spe';
const EV_PHYS_BULKY = '252 HP / 252 Atk / 4 SpD';
const EV_SPEC_FAST = '4 HP / 252 SpA / 252 Spe';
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

export function buildExtraRoguelikeLinesBatch14({ makeStage, makeBranchedStage }) {
  const S = (...args) => st(makeStage, ...args);
  const rare = (lineId, role, stages) => ({
    lineId,
    role,
    isRareLegendary: true,
    minFloor: 11,
    stages,
  });

  return [
    // ================= Formas Regionais & Clássicas com Evolução =================
    {
      lineId: 'pichu-alola',
      role: 'special',
      stages: [
        S('Pichu', 'Lightning Rod', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Nuzzle', 'Encore'],
          ['Fake Out', 'Nuzzle', 'Encore', 'Protect'],
          { doublesNature: 'Jolly', doublesEvs: EV_SUP_FAST }),
        S('Pikachu', 'Lightning Rod', 'Timid', EV_SPEC_FAST, 'Light Ball', 'Light Ball',
          ['Thunderbolt', 'Surf', 'Volt Switch', 'Fake Out'],
          ['Fake Out', 'Thunderbolt', 'Surf', 'Protect']),
        S('Raichu-Alola', 'Surge Surfer', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Thunderbolt', 'Psyshock', 'Focus Blast', 'Nasty Plot'],
          ['Fake Out', 'Thunderbolt', 'Psychic', 'Protect']),
      ],
    },
    {
      lineId: 'exeggcute-alola',
      role: 'special',
      stages: [
        S('Exeggcute', 'Harvest', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Sitrus Berry',
          ['Giga Drain', 'Psychic', 'Sleep Powder', 'Synthesis'],
          ['Giga Drain', 'Psychic', 'Sleep Powder', 'Protect']),
        S('Exeggutor-Alola', 'Frisk', 'Quiet', EV_SPEC_BULKY, 'Choice Specs', 'Sitrus Berry',
          ['Draco Meteor', 'Giga Drain', 'Flamethrower', 'Energy Ball'],
          ['Draco Meteor', 'Energy Ball', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'slowpoke-galar',
      role: 'bulky',
      stages: [
        S('Slowpoke-Galar', 'Regenerator', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Scald', 'Psychic', 'Slack Off', 'Thunder Wave'],
          ['Psychic', 'Trick Room', 'Yawn', 'Protect']),
        makeBranchedStage('slowbro-galar', {
          'slowbro-galar': S('Slowbro-Galar', 'Regenerator', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
            ['Shell Side Arm', 'Psychic', 'Slack Off', 'Flamethrower'],
            ['Shell Side Arm', 'Psychic', 'Trick Room', 'Protect']),
          'slowking-galar': S('Slowking-Galar', 'Regenerator', 'Calm', EV_SPD, 'Heavy-Duty Boots', 'Sitrus Berry',
            ['Sludge Bomb', 'Future Sight', 'Chilly Reception', 'Flamethrower'],
            ['Sludge Bomb', 'Psychic', 'Trick Room', 'Protect']),
        }),
      ],
    },
    {
      lineId: 'cyndaquil-johto',
      role: 'special',
      stages: [
        S('Cyndaquil', 'Flash Fire', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Flamethrower', 'Extrasensory', 'Will-O-Wisp', 'Quick Attack'],
          ['Heat Wave', 'Flamethrower', 'Will-O-Wisp', 'Protect']),
        S('Quilava', 'Flash Fire', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Flamethrower', 'Extrasensory', 'Will-O-Wisp', 'Lava Plume'],
          ['Heat Wave', 'Flamethrower', 'Will-O-Wisp', 'Protect']),
        S('Typhlosion', 'Flash Fire', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Choice Specs',
          ['Eruption', 'Fire Blast', 'Focus Blast', 'Scorching Sands'],
          ['Eruption', 'Heat Wave', 'Scorching Sands', 'Overheat']),
      ],
    },
    {
      lineId: 'oshawott-unova',
      role: 'physical',
      stages: [
        S('Oshawott', 'Shell Armor', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Aqua Jet', 'Razor Shell', 'Night Slash', 'Swords Dance'],
          ['Razor Shell', 'Aqua Jet', 'Icy Wind', 'Protect']),
        S('Dewott', 'Shell Armor', 'Adamant', EV_PHYS_FAST, 'Eviolite', 'Sitrus Berry',
          ['Liquidation', 'Aqua Jet', 'Sacred Sword', 'Swords Dance'],
          ['Liquidation', 'Aqua Jet', 'Sacred Sword', 'Protect']),
        S('Samurott', 'Torrent', 'Adamant', EV_PHYS_FAST, 'Life Orb', 'Clear Amulet',
          ['Liquidation', 'Aqua Jet', 'Sacred Sword', 'Swords Dance'],
          ['Liquidation', 'Aqua Jet', 'Sacred Sword', 'Protect']),
      ],
    },
    {
      lineId: 'rockruff-midnight',
      role: 'physical',
      stages: [
        S('Rockruff', 'Vital Spirit', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Rock Slide', 'Crunch', 'Sucker Punch', 'Stealth Rock'],
          ['Rock Slide', 'Crunch', 'Sucker Punch', 'Protect']),
        S('Lycanroc-Midnight', 'No Guard', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Stone Edge', 'Close Combat', 'Sucker Punch', 'Swords Dance'],
          ['Stone Edge', 'Rock Slide', 'Close Combat', 'Protect']),
      ],
    },
    {
      lineId: 'toxel-lowkey',
      role: 'special',
      stages: [
        S('Toxel', 'Rattled', 'Modest', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Acid', 'Nuzzle', 'Encore', 'Endeavor'],
          ['Nuzzle', 'Encore', 'Acid', 'Protect']),
        S('Toxtricity-Low-Key', 'Punk Rock', 'Timid', EV_SPEC_FAST, 'Throat Spray', 'Throat Spray',
          ['Overdrive', 'Boomburst', 'Sludge Bomb', 'Volt Switch'],
          ['Overdrive', 'Snarl', 'Sludge Bomb', 'Protect']),
      ],
    },

    // ================= Tauros Paldea & Formas de Rotom =================
    {
      lineId: 'tauros-paldea-combat',
      role: 'physical',
      stages: [
        S('Tauros-Paldea-Combat', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Clear Amulet',
          ['Close Combat', 'Raging Bull', 'Earthquake', 'Stone Edge'],
          ['Close Combat', 'Raging Bull', 'Rock Slide', 'Protect']),
      ],
    },
    {
      lineId: 'tauros-paldea-blaze',
      role: 'physical',
      stages: [
        S('Tauros-Paldea-Blaze', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Heavy-Duty Boots', 'Clear Amulet',
          ['Raging Bull', 'Close Combat', 'Earthquake', 'Will-O-Wisp'],
          ['Raging Bull', 'Close Combat', 'Will-O-Wisp', 'Protect']),
      ],
    },
    {
      lineId: 'tauros-paldea-aqua',
      role: 'physical',
      stages: [
        S('Tauros-Paldea-Aqua', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Leftovers', 'Sitrus Berry',
          ['Wave Crash', 'Close Combat', 'Aqua Jet', 'Bulk Up'],
          ['Wave Crash', 'Close Combat', 'Aqua Jet', 'Protect']),
      ],
    },
    {
      lineId: 'rotom-heat',
      role: 'special',
      stages: [
        S('Rotom-Heat', 'Levitate', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Overheat', 'Volt Switch', 'Will-O-Wisp', 'Thunderbolt'],
          ['Overheat', 'Thunderbolt', 'Will-O-Wisp', 'Protect']),
      ],
    },
    {
      lineId: 'rotom-wash',
      role: 'bulky',
      stages: [
        S('Rotom-Wash', 'Levitate', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Hydro Pump', 'Volt Switch', 'Will-O-Wisp', 'Pain Split'],
          ['Hydro Pump', 'Thunderbolt', 'Will-O-Wisp', 'Protect']),
      ],
    },
    {
      lineId: 'rotom-frost',
      role: 'special',
      stages: [
        S('Rotom-Frost', 'Levitate', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Blizzard', 'Volt Switch', 'Will-O-Wisp', 'Thunderbolt'],
          ['Blizzard', 'Thunderbolt', 'Electroweb', 'Protect']),
      ],
    },
    {
      lineId: 'rotom-fan',
      role: 'special',
      stages: [
        S('Rotom-Fan', 'Levitate', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Air Slash', 'Volt Switch', 'Will-O-Wisp', 'Thunderbolt'],
          ['Air Slash', 'Thunderbolt', 'Will-O-Wisp', 'Protect']),
      ],
    },
    {
      lineId: 'rotom-mow',
      role: 'special',
      stages: [
        S('Rotom-Mow', 'Levitate', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Sitrus Berry',
          ['Leaf Storm', 'Volt Switch', 'Thunderbolt', 'Trick'],
          ['Leaf Storm', 'Thunderbolt', 'Electroweb', 'Protect']),
      ],
    },

    // ================= Lendários & Formas Raras (Andar 11+) =================
    rare('articuno-galar', 'special', [
      S('Articuno-Galar', 'Competitive', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Freezing Glare', 'Hurricane', 'Calm Mind', 'Recover'],
        ['Freezing Glare', 'Air Slash', 'Tailwind', 'Protect']),
    ]),
    rare('zapdos-galar', 'physical', [
      S('Zapdos-Galar', 'Defiant', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Clear Amulet',
        ['Thunderous Kick', 'Brave Bird', 'U-turn', 'Close Combat'],
        ['Thunderous Kick', 'Brave Bird', 'Tailwind', 'Protect']),
    ]),
    rare('moltres-galar', 'special', [
      S('Moltres-Galar', 'Berserk', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Fiery Wrath', 'Air Slash', 'Nasty Plot', 'Hurricane'],
        ['Fiery Wrath', 'Air Slash', 'Tailwind', 'Protect']),
    ]),
    rare('tornadus-therian', 'special', [
      S('Tornadus-Therian', 'Regenerator', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Covert Cloak',
        ['Bleakwind Storm', 'Heat Wave', 'U-turn', 'Focus Blast'],
        ['Bleakwind Storm', 'Icy Wind', 'Tailwind', 'Protect']),
    ]),
    rare('thundurus-therian', 'special', [
      S('Thundurus-Therian', 'Volt Absorb', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Choice Specs',
        ['Thunderbolt', 'Focus Blast', 'Volt Switch', 'Nasty Plot'],
        ['Thunderbolt', 'Sludge Bomb', 'Volt Switch', 'Grass Knot']),
    ]),
    rare('landorus-therian', 'physical', [
      S('Landorus-Therian', 'Intimidate', 'Jolly', EV_PHYS_FAST, 'Choice Scarf', 'Clear Amulet',
        ['Earthquake', 'U-turn', 'Stone Edge', 'Crunch'],
        ['Stomping Tantrum', 'Rock Slide', 'U-turn', 'Protect']),
    ]),
    rare('enamorus-therian', 'special', [
      S('Enamorus-Therian', 'Overcoat', 'Quiet', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Moonblast', 'Earth Power', 'Mystical Fire', 'Calm Mind'],
        ['Dazzling Gleam', 'Earth Power', 'Moonblast', 'Protect']),
    ]),
    rare('hoopa-unbound', 'special', [
      S('Hoopa-Unbound', 'Magician', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Focus Sash',
        ['Dark Pulse', 'Psyshock', 'Focus Blast', 'Energy Ball'],
        ['Hyperspace Fury', 'Psychic', 'Trick Room', 'Protect'],
        { doublesNature: 'Quiet', doublesEvs: EV_SPEC_BULKY }),
    ]),
    rare('ursaluna-bloodmoon', 'special', [
      S('Ursaluna-Bloodmoon', "Mind's Eye", 'Modest', EV_SPEC_BULKY, 'Leftovers', 'Life Orb',
        ['Blood Moon', 'Earth Power', 'Vacuum Wave', 'Moonlight'],
        ['Blood Moon', 'Earth Power', 'Hyper Voice', 'Protect']),
    ]),
    rare('ogerpon-wellspring', 'physical', [
      S('Ogerpon-Wellspring', 'Water Absorb', 'Jolly', EV_PHYS_FAST, 'Wellspring Mask', 'Wellspring Mask',
        ['Ivy Cudgel', 'Horn Leech', 'Play Rough', 'Swords Dance'],
        ['Ivy Cudgel', 'Horn Leech', 'Follow Me', 'Spiky Shield'],
        {
          altSingles: {
            label: 'Variante Pivot',
            item: 'Wellspring Mask',
            moves: ['Ivy Cudgel', 'Power Whip', 'U-turn', 'Knock Off'],
          },
          altDoubles: {
            label: 'Variante Ofensiva',
            item: 'Wellspring Mask',
            moves: ['Ivy Cudgel', 'Wood Hammer', 'Swords Dance', 'Spiky Shield'],
          },
        }),
    ]),
    rare('ogerpon-hearthflame', 'physical', [
      S('Ogerpon-Hearthflame', 'Mold Breaker', 'Jolly', EV_PHYS_FAST, 'Hearthflame Mask', 'Hearthflame Mask',
        ['Ivy Cudgel', 'Horn Leech', 'Play Rough', 'Swords Dance'],
        ['Ivy Cudgel', 'Wood Hammer', 'Follow Me', 'Spiky Shield'],
        {
          altSingles: {
            label: 'Variante Pivot',
            item: 'Hearthflame Mask',
            moves: ['Ivy Cudgel', 'Power Whip', 'U-turn', 'Knock Off'],
          },
          altDoubles: {
            label: 'Variante Ofensiva',
            item: 'Hearthflame Mask',
            moves: ['Ivy Cudgel', 'Horn Leech', 'Stomping Tantrum', 'Spiky Shield'],
          },
        }),
    ]),
    rare('ogerpon-cornerstone', 'physical', [
      S('Ogerpon-Cornerstone', 'Sturdy', 'Jolly', EV_PHYS_FAST, 'Cornerstone Mask', 'Cornerstone Mask',
        ['Ivy Cudgel', 'Power Whip', 'Superpower', 'Swords Dance'],
        ['Ivy Cudgel', 'Power Whip', 'Follow Me', 'Spiky Shield'],
        {
          altSingles: {
            label: 'Variante Pivot',
            item: 'Cornerstone Mask',
            moves: ['Ivy Cudgel', 'Horn Leech', 'U-turn', 'Knock Off'],
          },
          altDoubles: {
            label: 'Variante Ofensiva',
            item: 'Cornerstone Mask',
            moves: ['Ivy Cudgel', 'Horn Leech', 'Stomping Tantrum', 'Spiky Shield'],
          },
        }),
    ]),
  ];
}
