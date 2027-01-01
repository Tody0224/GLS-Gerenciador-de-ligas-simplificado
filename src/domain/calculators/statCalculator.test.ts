import { describe, expect, it } from 'vitest';
import {
  calculateFinalStats,
  CHAMPIONS_FIXED_IVS,
  CHAMPIONS_FIXED_LEVEL,
  championsSpToEv,
  convertChampionsSpSpreadToEv,
  convertEvSpreadToChampionsSp,
  convertTeamMemberStatSystem,
  evToChampionsSp,
  getTotalEvs,
  resolveStatSystem,
} from './statCalculator';
import { TeamMember } from '../models/team';

describe('Champions SP stat calculator & conversions', () => {
  it('converts traditional EVs to Champions SP accurately', () => {
    expect(evToChampionsSp(0)).toBe(0);
    expect(evToChampionsSp(4)).toBe(1);
    expect(evToChampionsSp(12)).toBe(2);
    expect(evToChampionsSp(20)).toBe(3);
    expect(evToChampionsSp(244)).toBe(31);
    expect(evToChampionsSp(252)).toBe(32);
  });

  it('converts Champions SP back to traditional EVs accurately', () => {
    expect(championsSpToEv(0)).toBe(0);
    expect(championsSpToEv(1)).toBe(4);
    expect(championsSpToEv(2)).toBe(12);
    expect(championsSpToEv(32)).toBe(252);
  });

  it('converts full 252/252/4 EV spread to 32/32/1 (65 SP)', () => {
    const spread = convertEvSpreadToChampionsSp({
      hp: 4,
      attack: 252,
      defense: 0,
      specialAttack: 0,
      specialDefense: 0,
      speed: 252,
    });
    expect(spread).toEqual({
      hp: 1,
      attack: 32,
      defense: 0,
      specialAttack: 0,
      specialDefense: 0,
      speed: 32,
    });
    expect(getTotalEvs(spread)).toBe(65);
  });

  it('trims 66 SP spread (32/32/2) cleanly to fit within 510 EV cap when converting SP -> EV', () => {
    const res = convertChampionsSpSpreadToEv({
      hp: 2,
      attack: 32,
      defense: 0,
      specialAttack: 0,
      specialDefense: 0,
      speed: 32,
    });
    expect(res.overflowDetected).toBe(true);
    expect(res.trimmedEvs).toBe(8);
    expect(res.totalEvs).toBe(508);
    expect(res.evs.attack).toBe(252);
    expect(res.evs.speed).toBe(252);
    expect(res.evs.hp).toBe(4);
  });

  it('matches Pokémon Showdown gen9champions exact Lv.50 stats for Garchomp and Flutter Mane', () => {
    const garchomp = calculateFinalStats({
      pokemonId: 445,
      baseStats: {
        hp: 108,
        attack: 130,
        defense: 95,
        specialAttack: 80,
        specialDefense: 85,
        speed: 102,
      },
      evs: { hp: 2, attack: 32, defense: 0, specialAttack: 0, specialDefense: 0, speed: 32 },
      ivs: { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 }, // ignored in Champions SP
      nature: 'Jolly',
      level: 100, // forced to Lv.50 in Champions SP
      statSystem: 'champions_sp',
    });

    expect(garchomp.hp).toBe(185);
    expect(garchomp.attack).toBe(182);
    expect(garchomp.speed).toBe(169);

    const flutterMane = calculateFinalStats({
      pokemonId: 987,
      baseStats: {
        hp: 55,
        attack: 55,
        defense: 55,
        specialAttack: 135,
        specialDefense: 135,
        speed: 135,
      },
      evs: { hp: 2, attack: 0, defense: 0, specialAttack: 32, specialDefense: 0, speed: 32 },
      ivs: { ...CHAMPIONS_FIXED_IVS },
      nature: 'Timid',
      level: CHAMPIONS_FIXED_LEVEL,
      statSystem: 'champions_sp',
    });

    expect(flutterMane.hp).toBe(132);
    expect(flutterMane.specialAttack).toBe(187);
    expect(flutterMane.speed).toBe(205);
  });

  it('keeps Shedinja HP at 1 in Champions SP mode', () => {
    const shedinja = calculateFinalStats({
      pokemonId: 292,
      baseStats: {
        hp: 1,
        attack: 90,
        defense: 45,
        specialAttack: 30,
        specialDefense: 30,
        speed: 40,
      },
      evs: { hp: 32, attack: 32, defense: 0, specialAttack: 0, specialDefense: 0, speed: 2 },
      ivs: { ...CHAMPIONS_FIXED_IVS },
      nature: 'Adamant',
      level: 50,
      statSystem: 'champions_sp',
    });
    expect(shedinja.hp).toBe(1);
  });

  it('converts a TeamMember between EV and Champions SP and tracks custom IVs and trimmed EVs', () => {
    const evMember: TeamMember = {
      slot: 1,
      pokemonId: 445,
      speciesName: 'garchomp',
      level: 50,
      heldItem: 'life-orb',
      ability: 'rough-skin',
      isHiddenAbility: true,
      nature: 'Jolly',
      evs: { hp: 4, attack: 252, defense: 0, specialAttack: 0, specialDefense: 0, speed: 252 },
      ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 0, specialDefense: 31, speed: 31 },
      moves: ['earthquake', 'dragon-claw', 'swords-dance', 'protect'],
    };

    const toSp = convertTeamMemberStatSystem(evMember, 'ev', 'champions_sp');
    expect(toSp.hadCustomIvs).toBe(true);
    expect(toSp.member.level).toBe(50);
    expect(toSp.member.ivs).toEqual(CHAMPIONS_FIXED_IVS);
    expect(toSp.member.evs).toEqual({
      hp: 1,
      attack: 32,
      defense: 0,
      specialAttack: 0,
      specialDefense: 0,
      speed: 32,
    });

    const maxSpMember: TeamMember = {
      ...toSp.member,
      evs: { hp: 2, attack: 32, defense: 0, specialAttack: 0, specialDefense: 0, speed: 32 },
    };
    const backToEv = convertTeamMemberStatSystem(maxSpMember, 'champions_sp', 'ev');
    expect(backToEv.trimmedEvs).toBe(8);
    expect(getTotalEvs(backToEv.member.evs)).toBeLessThanOrEqual(510);
  });

  it('resolves statSystem with team override taking precedence over regulation', () => {
    expect(resolveStatSystem({ statSystem: 'champions_sp' }, { statSystem: 'ev' })).toBe('champions_sp');
    expect(resolveStatSystem({ statSystem: 'ev' }, { statSystem: 'champions_sp' })).toBe('ev');
    expect(resolveStatSystem({}, { statSystem: 'champions_sp' })).toBe('champions_sp');
    expect(resolveStatSystem(null, null)).toBe('ev');
  });
});
