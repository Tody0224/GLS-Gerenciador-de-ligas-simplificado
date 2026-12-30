// =========================================================================
// EXPANSÃO DO CATÁLOGO DA TORRE ROGUELIKE (LOTE 4 — +30 LINHAS DIVERSAS)
// Equilíbrio de papéis (físico, especial, tanque e suporte) + 8 linhas com Mega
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

export function buildExtraRoguelikeLinesBatch4({ makeStage }) {
  const S = (...args) => st(makeStage, ...args);

  return [
    // ================= PHYSICAL (+8) =================
    {
      lineId: 'carvanha',
      role: 'physical',
      stages: [
        S('Carvanha', 'Speed Boost', 'Adamant', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Crunch', 'Liquidation', 'Flip Turn', 'Aqua Jet'],
          ['Crunch', 'Liquidation', 'Aqua Jet', 'Protect']),
        S('Sharpedo', 'Speed Boost', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Crunch', 'Liquidation', 'Close Combat', 'Flip Turn'],
          ['Crunch', 'Liquidation', 'Close Combat', 'Protect']),
      ],
    },
    {
      lineId: 'buneary',
      role: 'physical',
      stages: [
        S('Buneary', 'Limber', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Quick Attack', 'Play Rough', 'Fake Out', 'Drain Punch'],
          ['Fake Out', 'Quick Attack', 'Encore', 'Helping Hand']),
        S('Lopunny', 'Limber', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Play Rough', 'Close Combat', 'Triple Axel', 'U-turn'],
          ['Fake Out', 'Play Rough', 'Close Combat', 'Encore']),
      ],
    },
    {
      lineId: 'machop',
      role: 'physical',
      stages: [
        S('Machop', 'Guts', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Close Combat', 'Knock Off', 'Bullet Punch', 'Ice Punch'],
          ['Close Combat', 'Knock Off', 'Bullet Punch', 'Protect']),
        S('Machoke', 'No Guard', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Dynamic Punch', 'Knock Off', 'Bullet Punch', 'Heavy Slam'],
          ['Dynamic Punch', 'Knock Off', 'Rock Slide', 'Protect']),
        S('Machamp', 'No Guard', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Dynamic Punch', 'Knock Off', 'Bullet Punch', 'Ice Punch'],
          ['Dynamic Punch', 'Knock Off', 'Bullet Punch', 'Rock Slide']),
      ],
    },
    {
      lineId: 'pancham',
      role: 'physical',
      stages: [
        S('Pancham', 'Mold Breaker', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Drain Punch', 'Knock Off', 'Gunk Shot', 'Swords Dance'],
          ['Drain Punch', 'Knock Off', 'Parting Shot', 'Protect']),
        S('Pangoro', 'Iron Fist', 'Adamant', EV_PHYS_BULKY, 'Choice Band', 'Assault Vest',
          ['Close Combat', 'Knock Off', 'Bullet Punch', 'Drain Punch'],
          ['Close Combat', 'Knock Off', 'Bullet Punch', 'Iron Head']),
      ],
    },
    {
      lineId: 'sizzlipede',
      role: 'physical',
      stages: [
        S('Sizzlipede', 'Flash Fire', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Leech Life', 'Heat Crash', 'Knock Off', 'Coil'],
          ['Leech Life', 'Heat Crash', 'Knock Off', 'Protect']),
        S('Centiskorch', 'Flash Fire', 'Adamant', EV_PHYS_BULKY, 'Heavy-Duty Boots', 'Assault Vest',
          ['Fire Lash', 'Leech Life', 'Knock Off', 'Power Whip'],
          ['Fire Lash', 'Leech Life', 'Knock Off', 'Power Whip']),
      ],
    },
    {
      lineId: 'seedot',
      role: 'physical',
      stages: [
        S('Seedot', 'Chlorophyll', 'Adamant', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Seed Bomb', 'Sucker Punch', 'Foul Play', 'Explosion'],
          ['Seed Bomb', 'Sucker Punch', 'Foul Play', 'Protect']),
        S('Nuzleaf', 'Chlorophyll', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Leaf Blade', 'Knock Off', 'Sucker Punch', 'Fake Out'],
          ['Fake Out', 'Leaf Blade', 'Knock Off', 'Protect']),
        S('Shiftry', 'Wind Rider', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Leaf Blade', 'Knock Off', 'Sucker Punch', 'Swords Dance'],
          ['Fake Out', 'Leaf Blade', 'Knock Off', 'Tailwind']),
      ],
    },
    {
      lineId: 'venipede',
      role: 'physical',
      stages: [
        S('Venipede', 'Speed Boost', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Poison Jab', 'Bug Bite', 'Toxic Spikes', 'Spikes'],
          ['Poison Jab', 'Struggle Bug', 'Toxic Spikes', 'Protect']),
        S('Whirlipede', 'Speed Boost', 'Jolly', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Poison Jab', 'Bug Bite', 'Toxic Spikes', 'Spikes'],
          ['Poison Jab', 'Bug Bite', 'Toxic Spikes', 'Protect']),
        S('Scolipede', 'Speed Boost', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Megahorn', 'Poison Jab', 'Earthquake', 'Swords Dance'],
          ['Megahorn', 'Poison Jab', 'Rock Slide', 'Protect']),
      ],
    },
    {
      lineId: 'doduo',
      role: 'physical',
      stages: [
        S('Doduo', 'Early Bird', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Brave Bird', 'Swords Dance', 'Knock Off', 'Quick Attack'],
          ['Brave Bird', 'Knock Off', 'Quick Attack', 'Protect']),
        S('Dodrio', 'Early Bird', 'Jolly', EV_PHYS_FAST, 'Choice Band', 'Focus Sash',
          ['Brave Bird', 'Quick Attack', 'Knock Off', 'Drill Run'],
          ['Brave Bird', 'Knock Off', 'Quick Attack', 'Protect']),
      ],
    },

    // ================= SPECIAL (+8) =================
    {
      lineId: 'abra',
      role: 'special',
      stages: [
        S('Abra', 'Magic Guard', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Psychic', 'Dazzling Gleam', 'Shadow Ball', 'Energy Ball'],
          ['Psychic', 'Dazzling Gleam', 'Shadow Ball', 'Protect']),
        S('Kadabra', 'Magic Guard', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Psychic', 'Dazzling Gleam', 'Shadow Ball', 'Energy Ball'],
          ['Psychic', 'Dazzling Gleam', 'Shadow Ball', 'Protect']),
        S('Alakazam', 'Magic Guard', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Psychic', 'Focus Blast', 'Shadow Ball', 'Nasty Plot'],
          ['Psychic', 'Dazzling Gleam', 'Shadow Ball', 'Protect']),
      ],
    },
    {
      lineId: 'pidgey',
      role: 'special',
      stages: [
        S('Pidgey', 'Tangled Feet', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Air Slash', 'Heat Wave', 'U-turn', 'Tailwind'],
          ['Air Slash', 'Heat Wave', 'Tailwind', 'Protect']),
        S('Pidgeotto', 'Tangled Feet', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Air Slash', 'Heat Wave', 'U-turn', 'Roost'],
          ['Air Slash', 'Heat Wave', 'Tailwind', 'Protect']),
        S('Pidgeot', 'Tangled Feet', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Hurricane', 'Heat Wave', 'U-turn', 'Roost'],
          ['Air Slash', 'Heat Wave', 'Tailwind', 'Protect']),
      ],
    },
    {
      lineId: 'electrike',
      role: 'special',
      stages: [
        S('Electrike', 'Lightning Rod', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Flamethrower', 'Volt Switch', 'Thunder Wave'],
          ['Thunderbolt', 'Flamethrower', 'Snarl', 'Protect']),
        S('Manectric', 'Lightning Rod', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Focus Sash',
          ['Thunderbolt', 'Overheat', 'Volt Switch', 'Flamethrower'],
          ['Thunderbolt', 'Overheat', 'Snarl', 'Protect']),
      ],
    },
    {
      lineId: 'numel',
      role: 'special',
      stages: [
        S('Numel', 'Simple', 'Modest', EV_SPEC_BULKY, 'Eviolite', 'Eviolite',
          ['Earth Power', 'Flamethrower', 'Yawn', 'Stealth Rock'],
          ['Earth Power', 'Heat Wave', 'Yawn', 'Protect']),
        S('Camerupt', 'Solid Rock', 'Modest', EV_SPEC_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Earth Power', 'Fire Blast', 'Yawn', 'Stealth Rock'],
          ['Earth Power', 'Heat Wave', 'Yawn', 'Protect']),
      ],
    },
    {
      lineId: 'gimmighoul',
      role: 'special',
      stages: [
        S('Gimmighoul', 'Rattled', 'Modest', EV_SPEC_FAST, 'Eviolite', 'Eviolite',
          ['Shadow Ball', 'Power Gem', 'Nasty Plot', 'Substitute'],
          ['Shadow Ball', 'Power Gem', 'Nasty Plot', 'Protect']),
        S('Gholdengo', 'Good as Gold', 'Timid', EV_SPEC_FAST, 'Choice Scarf', 'Life Orb',
          ['Make It Rain', 'Shadow Ball', 'Focus Blast', 'Trick'],
          ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Protect']),
      ],
    },
    {
      lineId: 'nidoranm',
      role: 'special',
      stages: [
        S('Nidoran-M', 'Hustle', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Poison Jab', 'Head Smash', 'Sucker Punch', 'Drill Run'],
          ['Poison Jab', 'Drill Run', 'Sucker Punch', 'Protect']),
        S('Nidorino', 'Hustle', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Eviolite',
          ['Poison Jab', 'Drill Run', 'Sucker Punch', 'Ice Beam'],
          ['Poison Jab', 'Drill Run', 'Sucker Punch', 'Protect']),
        S('Nidoking', 'Sheer Force', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Life Orb',
          ['Earth Power', 'Sludge Wave', 'Ice Beam', 'Flamethrower'],
          ['Earth Power', 'Sludge Bomb', 'Ice Beam', 'Protect']),
      ],
    },
    {
      lineId: 'staryu',
      role: 'special',
      stages: [
        S('Staryu', 'Natural Cure', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Surf', 'Ice Beam', 'Thunderbolt', 'Rapid Spin'],
          ['Scald', 'Ice Beam', 'Icy Wind', 'Protect']),
        S('Starmie', 'Analytic', 'Timid', EV_SPEC_FAST, 'Life Orb', 'Focus Sash',
          ['Surf', 'Psychic', 'Ice Beam', 'Rapid Spin'],
          ['Scald', 'Psychic', 'Ice Beam', 'Protect']),
      ],
    },
    {
      lineId: 'helioptile',
      role: 'special',
      stages: [
        S('Helioptile', 'Dry Skin', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Surf', 'Glare'],
          ['Thunderbolt', 'Electroweb', 'Surf', 'Protect']),
        S('Heliolisk', 'Dry Skin', 'Timid', EV_SPEC_FAST, 'Choice Specs', 'Focus Sash',
          ['Thunderbolt', 'Hyper Voice', 'Surf', 'Volt Switch'],
          ['Thunderbolt', 'Hyper Voice', 'Electroweb', 'Protect']),
      ],
    },

    // ================= BULKY (+7) =================
    {
      lineId: 'onix',
      role: 'bulky',
      stages: [
        S('Onix', 'Sturdy', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Rock Slide', 'Earthquake', 'Stealth Rock', 'Taunt'],
          ['Rock Slide', 'Stomping Tantrum', 'Breaking Swipe', 'Protect']),
        S('Steelix', 'Sturdy', 'Impish', EV_DEF, 'Leftovers', 'Sitrus Berry',
          ['Heavy Slam', 'Earthquake', 'Body Press', 'Stealth Rock'],
          ['Heavy Slam', 'High Horsepower', 'Body Press', 'Protect']),
      ],
    },
    {
      lineId: 'aron',
      role: 'bulky',
      stages: [
        S('Aron', 'Sturdy', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Iron Head', 'Rock Slide', 'Earthquake', 'Stealth Rock'],
          ['Iron Head', 'Rock Slide', 'Body Press', 'Protect']),
        S('Lairon', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Head Smash', 'Heavy Slam', 'Earthquake', 'Stealth Rock'],
          ['Rock Slide', 'Heavy Slam', 'Stomping Tantrum', 'Protect']),
        S('Aggron', 'Rock Head', 'Adamant', EV_PHYS_BULKY, 'Assault Vest', 'Assault Vest',
          ['Head Smash', 'Heavy Slam', 'Earthquake', 'Ice Punch'],
          ['Rock Slide', 'Heavy Slam', 'High Horsepower', 'Ice Punch']),
      ],
    },
    {
      lineId: 'honedge',
      role: 'bulky',
      stages: [
        S('Honedge', 'No Guard', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Iron Head', 'Shadow Sneak', 'Sacred Sword', 'Swords Dance'],
          ['Iron Head', 'Shadow Sneak', 'Sacred Sword', 'Wide Guard']),
        S('Doublade', 'No Guard', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Iron Head', 'Shadow Sneak', 'Sacred Sword', 'Swords Dance'],
          ['Iron Head', 'Shadow Sneak', 'Sacred Sword', 'Swords Dance']),
        S('Aegislash', 'Stance Change', 'Quiet', EV_SPEC_BULKY, 'Leftovers', 'Leftovers',
          ['Shadow Ball', 'Flash Cannon', 'Close Combat', 'Shadow Sneak'],
          ['Shadow Ball', 'Flash Cannon', 'Wide Guard', 'Protect']),
      ],
    },
    {
      lineId: 'ferroseed',
      role: 'bulky',
      stages: [
        S('Ferroseed', 'Iron Barbs', 'Relaxed', EV_DEF, 'Eviolite', 'Eviolite',
          ['Gyro Ball', 'Seed Bomb', 'Leech Seed', 'Stealth Rock'],
          ['Gyro Ball', 'Seed Bomb', 'Leech Seed', 'Protect']),
        S('Ferrothorn', 'Iron Barbs', 'Relaxed', EV_DEF, 'Leftovers', 'Rocky Helmet',
          ['Power Whip', 'Gyro Ball', 'Leech Seed', 'Stealth Rock'],
          ['Power Whip', 'Body Press', 'Leech Seed', 'Protect']),
      ],
    },
    {
      lineId: 'phantump',
      role: 'bulky',
      stages: [
        S('Phantump', 'Natural Cure', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Poltergeist', 'Horn Leech', 'Will-O-Wisp', 'Leech Seed'],
          ['Poltergeist', 'Horn Leech', 'Will-O-Wisp', 'Trick Room']),
        S('Trevenant', 'Natural Cure', 'Careful', EV_SPD, 'Sitrus Berry', 'Sitrus Berry',
          ['Poltergeist', 'Horn Leech', 'Drain Punch', 'Will-O-Wisp'],
          ['Poltergeist', 'Horn Leech', 'Will-O-Wisp', 'Trick Room']),
      ],
    },
    {
      lineId: 'nidoranf',
      role: 'bulky',
      stages: [
        S('Nidoran-F', 'Hustle', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Poison Jab', 'Crunch', 'Super Fang', 'Toxic Spikes'],
          ['Poison Jab', 'Super Fang', 'Helping Hand', 'Protect']),
        S('Nidorina', 'Hustle', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Poison Jab', 'Crunch', 'Super Fang', 'Toxic Spikes'],
          ['Poison Jab', 'Super Fang', 'Helping Hand', 'Protect']),
        S('Nidoqueen', 'Sheer Force', 'Modest', EV_SPEC_BULKY, 'Life Orb', 'Sitrus Berry',
          ['Sludge Wave', 'Earth Power', 'Ice Beam', 'Stealth Rock'],
          ['Sludge Bomb', 'Earth Power', 'Ice Beam', 'Protect']),
      ],
    },
    {
      lineId: 'skiddo',
      role: 'bulky',
      stages: [
        S('Skiddo', 'Sap Sipper', 'Careful', EV_SPD, 'Eviolite', 'Eviolite',
          ['Horn Leech', 'Brick Break', 'Bulk Up', 'Milk Drink'],
          ['Horn Leech', 'Brick Break', 'Milk Drink', 'Protect']),
        S('Gogoat', 'Sap Sipper', 'Careful', EV_SPD, 'Leftovers', 'Sitrus Berry',
          ['Horn Leech', 'Earthquake', 'Bulk Up', 'Milk Drink'],
          ['Horn Leech', 'High Horsepower', 'Bulk Up', 'Protect']),
      ],
    },

    // ================= SUPPORT (+7) =================
    {
      lineId: 'togepi',
      role: 'support',
      stages: [
        S('Togepi', 'Serene Grace', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Dazzling Gleam', 'Flamethrower', 'Thunder Wave', 'Yawn'],
          ['Dazzling Gleam', 'Follow Me', 'Thunder Wave', 'Helping Hand']),
        S('Togetic', 'Serene Grace', 'Bold', EV_DEF, 'Eviolite', 'Eviolite',
          ['Dazzling Gleam', 'Psychic', 'Thunder Wave', 'Roost'],
          ['Dazzling Gleam', 'Follow Me', 'Tailwind', 'Helping Hand']),
        S('Togekiss', 'Serene Grace', 'Timid', EV_SUP_FAST, 'Heavy-Duty Boots', 'Sitrus Berry',
          ['Air Slash', 'Dazzling Gleam', 'Flamethrower', 'Roost'],
          ['Air Slash', 'Dazzling Gleam', 'Follow Me', 'Tailwind']),
      ],
    },
    {
      lineId: 'minccino',
      role: 'support',
      stages: [
        S('Minccino', 'Skill Link', 'Jolly', EV_PHYS_FAST, 'Eviolite', 'Focus Sash',
          ['Tail Slap', 'Bullet Seed', 'Knock Off', 'U-turn'],
          ['Tail Slap', 'Knock Off', 'Helping Hand', 'Encore']),
        S('Cinccino', 'Skill Link', 'Jolly', EV_PHYS_FAST, 'Loaded Dice', 'Focus Sash',
          ['Tail Slap', 'Bullet Seed', 'Rock Blast', 'Tidy Up'],
          ['Tail Slap', 'Knock Off', 'Encore', 'Protect']),
      ],
    },
    {
      lineId: 'yamper',
      role: 'support',
      stages: [
        S('Yamper', 'Ball Fetch', 'Jolly', EV_SUP_FAST, 'Eviolite', 'Focus Sash',
          ['Wild Charge', 'Crunch', 'Volt Switch', 'Nuzzle'],
          ['Nuzzle', 'Volt Switch', 'Helping Hand', 'Protect']),
        S('Boltund', 'Strong Jaw', 'Jolly', EV_PHYS_FAST, 'Life Orb', 'Focus Sash',
          ['Thunder Fang', 'Crunch', 'Fire Fang', 'Volt Switch'],
          ['Thunder Fang', 'Crunch', 'Nuzzle', 'Protect']),
      ],
    },
    {
      lineId: 'inkay',
      role: 'support',
      stages: [
        S('Inkay', 'Contrary', 'Adamant', EV_PHYS_BULKY, 'Eviolite', 'Eviolite',
          ['Knock Off', 'Superpower', 'Psycho Cut', 'Switcheroo'],
          ['Knock Off', 'Superpower', 'Trick Room', 'Protect']),
        S('Malamar', 'Contrary', 'Adamant', EV_PHYS_BULKY, 'Leftovers', 'Sitrus Berry',
          ['Knock Off', 'Superpower', 'Psycho Cut', 'Liquidation'],
          ['Knock Off', 'Superpower', 'Trick Room', 'Protect']),
      ],
    },
    {
      lineId: 'sewaddle',
      role: 'support',
      stages: [
        S('Sewaddle', 'Swarm', 'Jolly', EV_SUP_FAST, 'Focus Sash', 'Focus Sash',
          ['Bug Bite', 'Seed Bomb', 'Sticky Web', 'Electroweb'],
          ['Bug Bite', 'Sticky Web', 'Electroweb', 'Protect']),
        S('Swadloon', 'Overcoat', 'Impish', EV_DEF, 'Eviolite', 'Eviolite',
          ['Pounce', 'Seed Bomb', 'Sticky Web', 'Synthesis'],
          ['Pounce', 'Sticky Web', 'Electroweb', 'Protect']),
        S('Leavanny', 'Swarm', 'Jolly', EV_PHYS_FAST, 'Focus Sash', 'Focus Sash',
          ['Leaf Blade', 'X-Scissor', 'Knock Off', 'Sticky Web'],
          ['Leaf Blade', 'Pounce', 'Sticky Web', 'Electroweb']),
      ],
    },
    {
      lineId: 'blitzle',
      role: 'support',
      stages: [
        S('Blitzle', 'Motor Drive', 'Timid', EV_SPEC_FAST, 'Focus Sash', 'Focus Sash',
          ['Thunderbolt', 'Volt Switch', 'Flame Charge', 'Thunder Wave'],
          ['Thunderbolt', 'Volt Switch', 'Thunder Wave', 'Protect']),
        S('Zebstrika', 'Motor Drive', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Thunderbolt', 'Overheat', 'Volt Switch', 'Thunder Wave'],
          ['Thunderbolt', 'Overheat', 'Volt Switch', 'Protect']),
      ],
    },
    {
      lineId: 'venonat',
      role: 'support',
      stages: [
        S('Venonat', 'Tinted Lens', 'Timid', EV_SPEC_FAST, 'Eviolite', 'Focus Sash',
          ['Bug Buzz', 'Sludge Bomb', 'Sleep Powder', 'Psychic'],
          ['Bug Buzz', 'Sludge Bomb', 'Sleep Powder', 'Rage Powder']),
        S('Venomoth', 'Tinted Lens', 'Timid', EV_SPEC_FAST, 'Heavy-Duty Boots', 'Focus Sash',
          ['Bug Buzz', 'Sludge Bomb', 'Quiver Dance', 'Sleep Powder'],
          ['Bug Buzz', 'Sludge Bomb', 'Sleep Powder', 'Rage Powder']),
      ],
    },
  ];
}
