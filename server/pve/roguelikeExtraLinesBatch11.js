// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 11 — +30 LINHAS RARAS)
// Sub-Lendários clássicos e Míticos (exclusivos Andar 11+, taxa rara).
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

export function buildExtraRoguelikeLinesBatch11({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);
  const rare = (lineId, role, stages) => ({
    lineId,
    role,
    isRareLegendary: true,
    minFloor: 11,
    stages,
  });

  return [
    // ================= Aves, Cães & Regis =================
    rare('articuno', 'special', [
      S('Articuno', 'Pressure', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Freeze-Dry', 'Hurricane', 'U-turn', 'Roost'],
        ['Blizzard', 'Freeze-Dry', 'Tailwind', 'Protect'],
        { doublesNature: 'Modest', doublesEvs: EV_SPEC_BULKY }),
    ]),
    rare('zapdos', 'special', [
      S('Zapdos', 'Static', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Thunderbolt', 'Hurricane', 'Volt Switch', 'Roost'],
        ['Thunderbolt', 'Heat Wave', 'Tailwind', 'Protect'],
        { doublesNature: 'Modest', doublesEvs: EV_SPEC_BULKY }),
    ]),
    rare('moltres', 'special', [
      S('Moltres', 'Flame Body', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Flamethrower', 'Hurricane', 'U-turn', 'Roost'],
        ['Heat Wave', 'Hurricane', 'Tailwind', 'Protect'],
        { doublesNature: 'Modest', doublesEvs: EV_SPEC_BULKY }),
    ]),
    rare('raikou', 'special', [
      S('Raikou', 'Inner Focus', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Assault Vest',
        ['Thunderbolt', 'Scald', 'Aura Sphere', 'Volt Switch'],
        ['Thunderbolt', 'Snarl', 'Aura Sphere', 'Volt Switch']),
    ]),
    rare('entei', 'physical', [
      S('Entei', 'Inner Focus', 'Adamant', EV_PHYS_FAST, 'Choice Band', 'Assault Vest',
        ['Sacred Fire', 'Extreme Speed', 'Stone Edge', 'Stomping Tantrum'],
        ['Sacred Fire', 'Extreme Speed', 'Stomping Tantrum', 'Snarl']),
    ]),
    rare('suicune', 'support', [
      S('Suicune', 'Inner Focus', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
        ['Scald', 'Ice Beam', 'Calm Mind', 'Substitute'],
        ['Scald', 'Icy Wind', 'Tailwind', 'Snarl'],
        { doublesNature: 'Calm', doublesEvs: EV_SPD }),
    ]),
    rare('regirock', 'physical', [
      S('Regirock', 'Clear Body', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
        ['Stone Edge', 'Body Press', 'Iron Defense', 'Stealth Rock'],
        ['Rock Slide', 'Body Press', 'Iron Defense', 'Protect']),
    ]),
    rare('regice', 'special', [
      S('Regice', 'Clear Body', 'Modest', EV_SPEC_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
        ['Ice Beam', 'Thunderbolt', 'Focus Blast', 'Flash Cannon'],
        ['Ice Beam', 'Thunderbolt', 'Icy Wind', 'Flash Cannon']),
    ]),
    rare('registeel', 'support', [
      S('Registeel', 'Clear Body', 'Careful', EV_SPD, 'Leftovers', 'Leftovers',
        ['Iron Defense', 'Body Press', 'Heavy Slam', 'Stealth Rock'],
        ['Iron Defense', 'Body Press', 'Heavy Slam', 'Protect']),
    ]),
    rare('regigigas', 'physical', [
      S('Regigigas', 'Slow Start', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Leftovers',
        ['Body Slam', 'Knock Off', 'Drain Punch', 'Substitute'],
        ['Body Slam', 'Knock Off', 'Wide Guard', 'Protect']),
    ]),
    rare('regieleki', 'special', [
      S('Regieleki', 'Transistor', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
        ['Thunderbolt', 'Volt Switch', 'Rapid Spin', 'Ancient Power'],
        ['Thunderbolt', 'Electroweb', 'Volt Switch', 'Protect']),
    ]),
    rare('regidrago', 'special', [
      S('Regidrago', "Dragon's Maw", 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Dragon Fang',
        ['Dragon Energy', 'Draco Meteor', 'Earth Power', 'Dragon Pulse'],
        ['Dragon Energy', 'Draco Meteor', 'Earth Power', 'Protect']),
    ]),

    // ================= Guardiões do Lago, Cresselia & Espadas =================
    rare('uxie', 'support', [
      S('Uxie', 'Levitate', 'Bold', EV_DEF, 'Leftovers', 'Sitrus Berry',
        ['Psychic', 'U-turn', 'Stealth Rock', 'Yawn'],
        ['Psychic', 'Trick Room', 'Helping Hand', 'Yawn'],
        { doublesNature: 'Relaxed', doublesEvs: EV_SPD }),
    ]),
    rare('mesprit', 'special', [
      S('Mesprit', 'Levitate', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Sitrus Berry',
        ['Psychic', 'Ice Beam', 'U-turn', 'Stealth Rock'],
        ['Psychic', 'Dazzling Gleam', 'Trick Room', 'Helping Hand'],
        { doublesNature: 'Modest', doublesEvs: EV_SPEC_BULKY }),
    ]),
    rare('azelf', 'special', [
      S('Azelf', 'Levitate', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
        ['Psychic', 'Flamethrower', 'Nasty Plot', 'U-turn'],
        ['Psychic', 'Dazzling Gleam', 'Taunt', 'Protect']),
    ]),
    rare('cresselia', 'support', [
      S('Cresselia', 'Levitate', 'Bold', EV_DEF, 'Leftovers', 'Safety Goggles',
        ['Moonblast', 'Psychic', 'Calm Mind', 'Moonlight'],
        ['Lunar Blessing', 'Moonblast', 'Trick Room', 'Helping Hand'],
        { doublesNature: 'Calm', doublesEvs: EV_SPD }),
    ]),
    rare('cobalion', 'physical', [
      S('Cobalion', 'Justified', 'Jolly', EV_PHYS_FAST, 'Leftovers', 'Sitrus Berry',
        ['Close Combat', 'Iron Head', 'Volt Switch', 'Stealth Rock'],
        ['Sacred Sword', 'Iron Head', 'Coaching', 'Protect']),
    ]),
    rare('terrakion', 'physical', [
      S('Terrakion', 'Justified', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Clear Amulet',
        ['Close Combat', 'Stone Edge', 'Earthquake', 'Quick Attack'],
        ['Close Combat', 'Rock Slide', 'Quick Guard', 'Protect']),
    ]),
    rare('virizion', 'physical', [
      S('Virizion', 'Justified', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Sitrus Berry',
        ['Leaf Blade', 'Close Combat', 'Stone Edge', 'Swords Dance'],
        ['Leaf Blade', 'Sacred Sword', 'Coaching', 'Protect']),
    ]),

    // ================= Forças da Natureza =================
    rare('tornadus', 'support', [
      S('Tornadus', 'Prankster', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Covert Cloak',
        ['Bleakwind Storm', 'Heat Wave', 'U-turn', 'Taunt'],
        ['Bleakwind Storm', 'Tailwind', 'Taunt', 'Protect'],
        { doublesEvs: EV_SUP_FAST }),
    ]),
    rare('thundurus', 'support', [
      S('Thundurus', 'Prankster', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
        ['Thunderbolt', 'Focus Blast', 'Volt Switch', 'Nasty Plot'],
        ['Wildbolt Storm', 'Thunder Wave', 'Taunt', 'Protect'],
        { doublesEvs: EV_SUP_FAST }),
    ]),
    rare('landorus', 'special', [
      S('Landorus', 'Sheer Force', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Life Orb',
        ['Earth Power', 'Sludge Bomb', 'Psychic', 'Nasty Plot'],
        ['Earth Power', 'Sludge Bomb', 'Sandsear Storm', 'Protect']),
    ]),
    rare('enamorus', 'special', [
      S('Enamorus', 'Contrary', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
        ['Moonblast', 'Earth Power', 'Superpower', 'Mystical Fire'],
        ['Moonblast', 'Springtide Storm', 'Earth Power', 'Protect']),
    ]),

    // ================= Míticos Clássicos =================
    rare('mew', 'support', [
      S('Mew', 'Synchronize', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Sitrus Berry',
        ['Psychic', 'Aura Sphere', 'Nasty Plot', 'U-turn'],
        ['Fake Out', 'Pollen Puff', 'Tailwind', 'Psychic'],
        { doublesEvs: EV_SUP_FAST }),
    ]),
    rare('celebi', 'special', [
      S('Celebi', 'Natural Cure', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Sitrus Berry',
        ['Leaf Storm', 'Psychic', 'Earth Power', 'U-turn'],
        ['Energy Ball', 'Pollen Puff', 'Earth Power', 'Protect']),
    ]),
    rare('jirachi', 'support', [
      S('Jirachi', 'Serene Grace', 'Jolly', EV_PHYS_FAST, 'Leftovers', 'Sitrus Berry',
        ['Iron Head', 'U-turn', 'Body Slam', 'Wish'],
        ['Iron Head', 'Follow Me', 'Icy Wind', 'Protect'],
        { doublesNature: 'Impish', doublesEvs: EV_DEF }),
    ]),
    rare('deoxys', 'special', [
      S('Deoxys', 'Pressure', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
        ['Psycho Boost', 'Ice Beam', 'Shadow Ball', 'Focus Blast'],
        ['Expanding Force', 'Ice Beam', 'Shadow Ball', 'Protect']),
    ]),
    rare('manaphy', 'special', [
      S('Manaphy', 'Hydration', 'Timid', EV_SPEC_FAST, 'Leftovers', 'Sitrus Berry',
        ['Tail Glow', 'Surf', 'Ice Beam', 'Energy Ball'],
        ['Scald', 'Ice Beam', 'Icy Wind', 'Protect']),
    ]),
    rare('phione', 'support', [
      S('Phione', 'Hydration', 'Timid', EV_SUP_FAST, 'Leftovers', 'Sitrus Berry',
        ['Scald', 'Ice Beam', 'Knock Off', 'U-turn'],
        ['Scald', 'Icy Wind', 'Helping Hand', 'Protect']),
    ]),
    rare('shaymin', 'special', [
      S('Shaymin', 'Natural Cure', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Sitrus Berry',
        ['Seed Flare', 'Earth Power', 'Air Slash', 'Synthesis'],
        ['Seed Flare', 'Earth Power', 'Dazzling Gleam', 'Protect']),
    ]),
  ];
}
