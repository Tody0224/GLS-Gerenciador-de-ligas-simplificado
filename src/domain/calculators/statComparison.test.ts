import { describe, expect, it } from 'vitest';
import {
  applyStatCondition,
  calculateEffectiveBattleStat,
  calculateOpponentBenchmarkStat,
  getBenchmarksForStat,
  getTeamConditionsForStat,
  STAT_COMPARISON_ORDER,
} from './statComparison';

describe('statComparison (todos os 6 status)', () => {
  it('expõe os 6 atributos e benchmarks específicos para cada atributo', () => {
    expect(STAT_COMPARISON_ORDER).toEqual([
      'hp',
      'attack',
      'defense',
      'specialAttack',
      'specialDefense',
      'speed',
    ]);
    for (const stat of STAT_COMPARISON_ORDER) {
      expect(getBenchmarksForStat(stat).length).toBeGreaterThanOrEqual(3);
      expect(getTeamConditionsForStat(stat).length).toBeGreaterThanOrEqual(4);
    }
  });

  it('calcula HP corretamente incluindo Shedinja (sempre 1 HP)', () => {
    const garchompHp = calculateEffectiveBattleStat({
      stat: 'hp',
      baseStat: 108,
      ev: 252,
      iv: 31,
      nature: 'Impish',
      level: 50,
      heldItem: null,
      pokemonId: 445,
    });
    expect(garchompHp.effectiveStat).toBe(215);

    const shedinjaHp = calculateEffectiveBattleStat({
      stat: 'hp',
      baseStat: 1,
      ev: 252,
      iv: 31,
      nature: 'Adamant',
      level: 50,
      heldItem: null,
      pokemonId: 292,
    });
    expect(shedinjaHp.effectiveStat).toBe(1);
  });

  it('aplica Choice Band, Huge Power, Choice Specs, Assault Vest, Eviolite, Fur Coat e Choice Scarf', () => {
    const bandUrshifu = calculateEffectiveBattleStat({
      stat: 'attack',
      baseStat: 130,
      ev: 252,
      iv: 31,
      nature: 'Adamant',
      level: 50,
      heldItem: 'choice-band',
      pokemonId: 892,
    });
    expect(bandUrshifu.rawStat).toBe(200);
    expect(bandUrshifu.effectiveStat).toBe(300);
    expect(bandUrshifu.modifierLabel).toContain('Choice Band');

    const hugePowerAzumarill = calculateEffectiveBattleStat({
      stat: 'attack',
      baseStat: 50,
      ev: 252,
      iv: 31,
      nature: 'Adamant',
      level: 50,
      heldItem: null,
      ability: 'huge-power',
      pokemonId: 184,
    });
    expect(hugePowerAzumarill.rawStat).toBe(112);
    expect(hugePowerAzumarill.effectiveStat).toBe(224);
    expect(hugePowerAzumarill.modifierLabel).toContain('Huge Power');

    const specsFlutter = calculateEffectiveBattleStat({
      stat: 'specialAttack',
      baseStat: 135,
      ev: 252,
      iv: 31,
      nature: 'Modest',
      level: 50,
      heldItem: 'choice-specs',
      pokemonId: 987,
    });
    expect(specsFlutter.rawStat).toBe(205);
    expect(specsFlutter.effectiveStat).toBe(307);

    const avIncin = calculateEffectiveBattleStat({
      stat: 'specialDefense',
      baseStat: 90,
      ev: 252,
      iv: 31,
      nature: 'Careful',
      level: 50,
      heldItem: 'assault-vest',
      pokemonId: 727,
    });
    expect(avIncin.rawStat).toBe(156);
    expect(avIncin.effectiveStat).toBe(234);

    const eviolitePorygon2 = calculateEffectiveBattleStat({
      stat: 'defense',
      baseStat: 90,
      ev: 252,
      iv: 31,
      nature: 'Bold',
      level: 50,
      heldItem: 'eviolite',
      pokemonId: 233,
    });
    expect(eviolitePorygon2.effectiveStat).toBe(234);

    const scarfLandorus = calculateEffectiveBattleStat({
      stat: 'speed',
      baseStat: 91,
      ev: 252,
      iv: 31,
      nature: 'Jolly',
      level: 50,
      heldItem: 'choice-scarf',
      pokemonId: 10021,
    });
    expect(scarfLandorus.rawStat).toBe(157);
    expect(scarfLandorus.effectiveStat).toBe(235);
  });

  it('calcula benchmarks de oponentes e condições de batalha por atributo', () => {
    const maxAtk = calculateOpponentBenchmarkStat('attack', 130, 50, 'max-positive');
    const bandAtk = calculateOpponentBenchmarkStat('attack', 130, 50, 'item-boosted');
    const minAtk = calculateOpponentBenchmarkStat('attack', 130, 50, 'min-negative');
    expect(maxAtk).toBe(200);
    expect(bandAtk).toBe(300);
    expect(minAtk).toBeLessThan(maxAtk);

    expect(applyStatCondition(200, 'attack', 'boost-1')).toBe(300);
    expect(applyStatCondition(200, 'attack', 'burn')).toBe(100);
    expect(applyStatCondition(200, 'hp', 'hp-50')).toBe(100);
    expect(applyStatCondition(150, 'speed', 'tailwind')).toBe(300);
  });

  it('suporta Champions SP (32 SP e IVs fixos em 31) na comparação de status', () => {
    const garchompSpSpeed = calculateEffectiveBattleStat({
      stat: 'speed',
      baseStat: 102,
      ev: 32,
      iv: 0, // ignorado em Champions SP
      nature: 'Jolly',
      level: 100, // fixo em Nv. 50 em Champions SP
      heldItem: null,
      pokemonId: 445,
      statSystem: 'champions_sp',
    });
    expect(garchompSpSpeed.effectiveStat).toBe(169);

    const benchMaxSpe = calculateOpponentBenchmarkStat('speed', 102, 50, 'max-positive', 445, 'champions_sp');
    expect(benchMaxSpe).toBe(169);

    const speedBenchmarks = getBenchmarksForStat('speed', 'champions_sp');
    expect(speedBenchmarks.some((b) => b.label.includes('32 EV'))).toBe(true);
    expect(speedBenchmarks.every((b) => !b.label.includes('0 IV'))).toBe(true);

    const minAtkBench = getBenchmarksForStat('attack', 'champions_sp').find((b) => b.id === 'min-negative');
    expect(minAtkBench?.label).toContain('31 IV');
    expect(minAtkBench?.label).toContain('0 EV');
  });
});
