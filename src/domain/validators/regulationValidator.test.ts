import { describe, it, expect } from 'vitest';
import { isPokemonAllowedInRegulation, isPokemonEligibleByMechanics } from './regulationValidator';
import { Regulation } from '../models/regulation';

describe('regulationValidator mechanics and rules', () => {
  const baseRegulation: Regulation = {
    id: 'reg-1',
    name: 'VGC Standard',
    description: 'VGC rules',
    generation: 9,
    versionGroup: 'scarlet-violet',
    battleFormat: 'doubles',
    ruleType: 'allow_all_except_banned',
    allowedPokemonIds: [],
    bannedPokemonIds: [25], // Pikachu banned
    allowedMechanics: ['mega'], // Only Mega allowed, G-Max disallowed
    updatedAt: new Date().toISOString(),
  };

  it('correctly validates mechanic eligibility for Mega and G-Max', () => {
    // Mega evolution allowed
    expect(isPokemonEligibleByMechanics('charizard-mega-x', baseRegulation)).toBe(true);
    // G-Max disallowed
    expect(isPokemonEligibleByMechanics('charizard-gmax', baseRegulation)).toBe(false);
    // Normal pokemon allowed
    expect(isPokemonEligibleByMechanics('bulbasaur', baseRegulation)).toBe(true);
  });

  it('respects allowedMechanics and banned list in isPokemonAllowedInRegulation', () => {
    // Pikachu is manually banned
    expect(isPokemonAllowedInRegulation(25, baseRegulation, 'pikachu')).toBe(false);
    // Charizard G-Max is disallowed by mechanics
    expect(isPokemonAllowedInRegulation(6, baseRegulation, 'charizard-gmax')).toBe(false);
    // Bulbasaur is allowed
    expect(isPokemonAllowedInRegulation(1, baseRegulation, 'bulbasaur')).toBe(true);
  });

  it('correctly filters Pokemon using automatic exclusion tags', () => {
    const withTags = (excludedTags: Regulation['excludedTags']): Regulation => ({
      ...baseRegulation,
      bannedPokemonIds: [],
      excludedTags,
    });

    // Sem Lendários de Capa
    expect(isPokemonAllowedInRegulation(150, withTags(['no_restricted']), 'mewtwo')).toBe(false);
    expect(isPokemonAllowedInRegulation(10194, withTags(['no_restricted']), 'calyrex-shadow', 898)).toBe(false);
    expect(isPokemonAllowedInRegulation(145, withTags(['no_restricted']), 'zapdos')).toBe(true);

    // Sem Sub-Lendários vs Sem Lendários
    expect(isPokemonAllowedInRegulation(145, withTags(['no_sub_legendaries']), 'zapdos')).toBe(false);
    expect(isPokemonAllowedInRegulation(150, withTags(['no_sub_legendaries']), 'mewtwo')).toBe(true);
    expect(isPokemonAllowedInRegulation(145, withTags(['no_legendaries']), 'zapdos')).toBe(false);
    expect(isPokemonAllowedInRegulation(150, withTags(['no_legendaries']), 'mewtwo')).toBe(false);

    // Sem Míticos
    expect(isPokemonAllowedInRegulation(151, withTags(['no_mythicals']), 'mew')).toBe(false);
    expect(isPokemonAllowedInRegulation(1025, withTags(['no_mythicals']), 'pecharunt')).toBe(false);

    // Sem Ultra Beasts
    expect(isPokemonAllowedInRegulation(793, withTags(['no_ultra_beasts']), 'nihilego')).toBe(false);
    expect(isPokemonAllowedInRegulation(798, withTags(['no_ultra_beasts']), 'kartana')).toBe(false);

    // Sem Paradoxos (incluindo 1020..1023 sem tag no Showdown)
    expect(isPokemonAllowedInRegulation(987, withTags(['no_paradox']), 'flutter-mane')).toBe(false);
    expect(isPokemonAllowedInRegulation(1021, withTags(['no_paradox']), 'raging-bolt')).toBe(false);
    expect(isPokemonAllowedInRegulation(1023, withTags(['no_paradox']), 'iron-crown')).toBe(false);

    // Sem Pseudo-Lendários
    expect(isPokemonAllowedInRegulation(149, withTags(['no_pseudo_legendaries']), 'dragonite')).toBe(false);
    expect(isPokemonAllowedInRegulation(445, withTags(['no_pseudo_legendaries']), 'garchomp')).toBe(false);
    expect(isPokemonAllowedInRegulation(59, withTags(['no_pseudo_legendaries']), 'arcanine')).toBe(true);

    // Sem Formas Regionais
    expect(isPokemonAllowedInRegulation(10104, withTags(['no_regional_forms']), 'ninetales-alola', 38)).toBe(false);
    expect(isPokemonAllowedInRegulation(10230, withTags(['no_regional_forms']), 'arcanine-hisui', 59)).toBe(false);
    expect(isPokemonAllowedInRegulation(38, withTags(['no_regional_forms']), 'ninetales')).toBe(true);
  });
});

