import { describe, expect, it } from 'vitest';
import {
  POKEMON_REGIONS,
  getPokemonRegionLabel,
  matchesPokemonRegions,
  resolvePokemonRegion,
} from './regions';

describe('pokemon regions constant and helpers', () => {
  it('covers all National Dex numbers 1..1025 without gaps or overlaps', () => {
    let expectedStart = 1;
    for (const region of POKEMON_REGIONS) {
      const [min, max] = region.dexRange;
      expect(min).toBe(expectedStart);
      expect(max).toBeGreaterThanOrEqual(min);
      expectedStart = max + 1;
    }
    expect(expectedStart).toBe(1026);
  });

  it('resolves base species and regional forms accurately', () => {
    expect(resolvePokemonRegion({ id: 25, name: 'pikachu' })).toBe('kanto');
    expect(resolvePokemonRegion({ id: 151, name: 'mew' })).toBe('kanto');
    expect(resolvePokemonRegion({ id: 248, name: 'tyranitar' })).toBe('johto');
    expect(resolvePokemonRegion({ id: 384, name: 'rayquaza' })).toBe('hoenn');
    expect(resolvePokemonRegion({ id: 445, name: 'garchomp' })).toBe('sinnoh');
    expect(resolvePokemonRegion({ id: 635, name: 'hydreigon' })).toBe('unova');
    expect(resolvePokemonRegion({ id: 658, name: 'greninja' })).toBe('kalos');
    expect(resolvePokemonRegion({ id: 785, name: 'tapu-koko' })).toBe('alola');
    expect(resolvePokemonRegion({ id: 887, name: 'dragapult' })).toBe('galar');
    expect(resolvePokemonRegion({ id: 901, name: 'ursaluna' })).toBe('hisui');
    expect(resolvePokemonRegion({ id: 1000, name: 'gholdengo' })).toBe('paldea');

    // Regional form overrides
    expect(resolvePokemonRegion({ id: 10103, dexNumber: 37, name: 'vulpix-alola' })).toBe('alola');
    expect(resolvePokemonRegion({ id: 10174, dexNumber: 263, name: 'zigzagoon-galar' })).toBe('galar');
    expect(resolvePokemonRegion({ id: 10229, dexNumber: 58, name: 'growlithe-hisui' })).toBe('hisui');
    expect(resolvePokemonRegion({ id: 10253, dexNumber: 194, name: 'wooper-paldea' })).toBe('paldea');
    expect(
      resolvePokemonRegion({ id: 10250, dexNumber: 128, name: 'tauros-paldea-combat-breed' })
    ).toBe('paldea');

    // Non-regional alternate forms keep their original region via dexNumber
    expect(resolvePokemonRegion({ id: 10034, dexNumber: 6, name: 'charizard-mega-x' })).toBe('kanto');
    expect(resolvePokemonRegion({ id: 10009, dexNumber: 479, name: 'rotom-wash' })).toBe('sinnoh');
    expect(resolvePokemonRegion({ id: 10272, dexNumber: 901, name: 'ursaluna-bloodmoon' })).toBe('hisui');

    // Out of range
    expect(resolvePokemonRegion({ id: 99999, dexNumber: 99999, name: 'unknown' })).toBeNull();
  });

  it('matches selected regions with OR semantics and returns true when empty', () => {
    const garchomp = { id: 445, name: 'garchomp' };
    const charizard = { id: 6, name: 'charizard' };
    const swampert = { id: 260, name: 'swampert' };

    expect(matchesPokemonRegions(garchomp, [])).toBe(true);
    expect(matchesPokemonRegions(garchomp, ['sinnoh'])).toBe(true);
    expect(matchesPokemonRegions(garchomp, ['kanto', 'hoenn'])).toBe(false);
    expect(matchesPokemonRegions(charizard, ['kanto', 'hoenn'])).toBe(true);
    expect(matchesPokemonRegions(swampert, ['kanto', 'hoenn'])).toBe(true);
    expect(getPokemonRegionLabel('sinnoh')).toBe('Sinnoh');
  });
});
