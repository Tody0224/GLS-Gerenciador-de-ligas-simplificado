import { describe, expect, it } from 'vitest';
import {
  calculateBattleDamage,
  compareMatchupSpeed,
  DamageCombatantInput,
  DamageFieldConditions,
} from './damageCalculator';
import { MoveDetail } from '../models/pokemon';

const DEFAULT_IVS = {
  hp: 31,
  attack: 31,
  defense: 31,
  specialAttack: 31,
  specialDefense: 31,
  speed: 31,
};

const ZERO_EVS = {
  hp: 0,
  attack: 0,
  defense: 0,
  specialAttack: 0,
  specialDefense: 0,
  speed: 0,
};

const BASE_FIELD: DamageFieldConditions = {
  isDoubles: true,
  isSpreadMove: false,
  isCriticalHit: false,
  weather: 'none',
  terrain: 'none',
  reflect: false,
  lightScreen: false,
  auroraVeil: false,
};

const URSHIFU_RAPID: DamageCombatantInput = {
  pokemonId: 892,
  speciesName: 'Urshifu-Rapid-Strike',
  types: ['fighting', 'water'],
  baseStats: {
    hp: 100,
    attack: 130,
    defense: 100,
    specialAttack: 63,
    specialDefense: 60,
    speed: 97,
  },
  level: 50,
  nature: 'Adamant',
  evs: { ...ZERO_EVS, attack: 252, speed: 252, hp: 4 },
  ivs: DEFAULT_IVS,
  ability: 'unseen-fist',
  heldItem: 'choice-band',
  weightKg: 105,
};

const INCINEROAR_BULKY: DamageCombatantInput = {
  pokemonId: 727,
  speciesName: 'Incineroar',
  types: ['fire', 'dark'],
  baseStats: {
    hp: 95,
    attack: 115,
    defense: 90,
    specialAttack: 80,
    specialDefense: 90,
    speed: 60,
  },
  level: 50,
  nature: 'Impish',
  evs: { ...ZERO_EVS, hp: 252, defense: 188, specialDefense: 68 },
  ivs: DEFAULT_IVS,
  ability: 'intimidate',
  heldItem: 'sitrus-berry',
  weightKg: 83,
};

const SURGING_STRIKES: MoveDetail = {
  id: 818,
  name: 'surging-strikes',
  type: 'water',
  damageClass: 'physical',
  power: 25,
  accuracy: 100,
  pp: 5,
  priority: 0,
  description: 'Always results in a critical hit and hits 3 times.',
};

describe('calculateBattleDamage', () => {
  it('calcula 16 rolls exatos e OHKO garantido para Surging Strikes (3 hits crit) em Incineroar', () => {
    const result = calculateBattleDamage({
      attacker: URSHIFU_RAPID,
      defender: INCINEROAR_BULKY,
      move: SURGING_STRIKES,
      field: BASE_FIELD,
    });

    expect(result.rolls).toHaveLength(16);
    expect(result.hits).toBe(3);
    expect(result.typeEffectiveness).toBe(2);
    expect(result.minDamage).toBeGreaterThanOrEqual(result.defenderMaxHp);
    expect(result.koHits).toBe(1);
    expect(result.koChancePercent).toBe(100);
    expect(result.koVerdict).toContain('OHKO garantido');
  });

  it('aplica redução de Screens em Doubles (2732/4096) e ignora em acerto crítico', () => {
    const closeCombat: MoveDetail = {
      id: 370,
      name: 'close-combat',
      type: 'fighting',
      damageClass: 'physical',
      power: 120,
      accuracy: 100,
      pp: 5,
      priority: 0,
      description: 'Lowers user Defense and Sp. Def.',
    };

    const noScreen = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: closeCombat,
      field: BASE_FIELD,
    });

    const withReflect = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: closeCombat,
      field: { ...BASE_FIELD, reflect: true },
    });

    const withReflectAndCrit = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: closeCombat,
      field: { ...BASE_FIELD, reflect: true, isCriticalHit: true },
    });

    expect(withReflect.maxDamage).toBeLessThan(noScreen.maxDamage);
    expect(withReflectAndCrit.maxDamage).toBeGreaterThan(noScreen.maxDamage);
  });

  it('suporta Freeze-Dry super efetivo contra tipo Água e imunidade de Levitate', () => {
    const freezeDry: MoveDetail = {
      id: 573,
      name: 'freeze-dry',
      type: 'ice',
      damageClass: 'special',
      power: 70,
      accuracy: 100,
      pp: 20,
      priority: 0,
      description: 'Super effective on Water-types.',
    };

    const earthquake: MoveDetail = {
      id: 89,
      name: 'earthquake',
      type: 'ground',
      damageClass: 'physical',
      power: 100,
      accuracy: 100,
      pp: 10,
      priority: 0,
      description: 'Hits all adjacent Pokemon.',
    };

    const waterTarget: DamageCombatantInput = {
      ...URSHIFU_RAPID,
      speciesName: 'Pelipper',
      types: ['water', 'flying'],
      ability: 'drizzle',
    };

    const freezeResult = calculateBattleDamage({
      attacker: INCINEROAR_BULKY,
      defender: waterTarget,
      move: freezeDry,
      field: BASE_FIELD,
    });

    expect(freezeResult.typeEffectiveness).toBe(4);

    const levitateTarget: DamageCombatantInput = {
      ...INCINEROAR_BULKY,
      speciesName: 'Latios',
      types: ['dragon', 'psychic'],
      ability: 'levitate',
    };

    const eqResult = calculateBattleDamage({
      attacker: URSHIFU_RAPID,
      defender: levitateTarget,
      move: earthquake,
      field: BASE_FIELD,
    });

    expect(eqResult.typeEffectiveness).toBe(0);
    expect(eqResult.maxDamage).toBe(0);
    expect(eqResult.koVerdict).toBe('Imune (0%)');
  });

  it('usa a Defesa do atacante em Body Press e aplica Sword of Ruin', () => {
    const bodyPress: MoveDetail = {
      id: 776,
      name: 'body-press',
      type: 'fighting',
      damageClass: 'physical',
      power: 80,
      accuracy: 100,
      pp: 10,
      priority: 0,
      description: 'Uses user Defense stat.',
    };

    const normalCalc = calculateBattleDamage({
      attacker: INCINEROAR_BULKY,
      defender: URSHIFU_RAPID,
      move: bodyPress,
      field: BASE_FIELD,
    });

    const ruinCalc = calculateBattleDamage({
      attacker: { ...INCINEROAR_BULKY, ability: 'sword-of-ruin' },
      defender: URSHIFU_RAPID,
      move: bodyPress,
      field: BASE_FIELD,
    });

    expect(normalCalc.minDamage).toBeGreaterThan(0);
    expect(ruinCalc.maxDamage).toBeGreaterThan(normalCalc.maxDamage);
  });

  it('aplica Tera STAB 2.0x, Tera defensivo e Tera Blast físico quando Atk > SpA', () => {
    const liquidation: MoveDetail = {
      id: 710,
      name: 'liquidation',
      type: 'water',
      damageClass: 'physical',
      power: 85,
      accuracy: 100,
      pp: 10,
      priority: 0,
      description: 'Water physical attack.',
    };

    const teraBlast: MoveDetail = {
      id: 851,
      name: 'tera-blast',
      type: 'normal',
      damageClass: 'special',
      power: 80,
      accuracy: 100,
      pp: 10,
      priority: 0,
      description: 'Changes type and category when Terastallized.',
    };

    const normalWater = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: liquidation,
      field: BASE_FIELD,
    });

    const teraWater = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null, teraType: 'water', isTerastallized: true },
      defender: INCINEROAR_BULKY,
      move: liquidation,
      field: BASE_FIELD,
    });

    expect(teraWater.maxDamage).toBeGreaterThan(normalWater.maxDamage);

    // Incineroar Tera Grass passa a resistir Water (0.5x)
    const vsTeraGrass = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: { ...INCINEROAR_BULKY, teraType: 'grass', isTerastallized: true },
      move: liquidation,
      field: BASE_FIELD,
    });
    expect(vsTeraGrass.typeEffectiveness).toBe(0.5);

    // Tera Blast muda para Físico e tipo Fairy em atacante físico
    const teraBlastRes = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null, teraType: 'fairy', isTerastallized: true },
      defender: INCINEROAR_BULKY,
      move: teraBlast,
      field: BASE_FIELD,
    });
    expect(teraBlastRes.damageClass).toBe('physical');
    expect(teraBlastRes.moveType).toBe('fairy');
    expect(teraBlastRes.typeEffectiveness).toBe(1);
  });

  it('aplica Helping Hand, Friend Guard, Stealth Rock, Spikes e per-move overrides', () => {
    const rockBlast: MoveDetail = {
      id: 350,
      name: 'rock-blast',
      type: 'rock',
      damageClass: 'physical',
      power: 25,
      accuracy: 90,
      pp: 10,
      priority: 0,
      description: 'Hits 2 to 5 times.',
    };

    const baseCalc = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: rockBlast,
      field: BASE_FIELD,
      moveOverrides: { hits: 2 },
    });

    const fiveHitsHelpingHand = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: rockBlast,
      field: {
        ...BASE_FIELD,
        attackerSide: { helpingHand: true },
        defenderSide: { stealthRock: true, spikes: 2 },
      },
      moveOverrides: { hits: 5 },
    });

    const withFriendGuard = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: INCINEROAR_BULKY,
      move: rockBlast,
      field: {
        ...BASE_FIELD,
        defenderSide: { friendGuard: true },
      },
      moveOverrides: { hits: 2 },
    });

    expect(baseCalc.isVariableMultiHit).toBe(true);
    expect(baseCalc.hits).toBe(2);
    expect(fiveHitsHelpingHand.hits).toBe(5);
    expect(fiveHitsHelpingHand.maxDamage).toBeGreaterThan(baseCalc.maxDamage * 2);
    expect(fiveHitsHelpingHand.hazardDamage).toBeGreaterThan(0);
    expect(withFriendGuard.maxDamage).toBeLessThan(baseCalc.maxDamage);
  });

  it('compara velocidade efetiva com Tailwind, Choice Scarf, Paralisia e Trick Room', () => {
    const normalOrder = compareMatchupSpeed({
      p1: URSHIFU_RAPID,
      p2: INCINEROAR_BULKY,
      field: { weather: 'none', terrain: 'none', trickRoom: false },
    });
    expect(normalOrder.firstMover).toBe('p1');
    expect(normalOrder.p1.effectiveSpeed).toBeGreaterThan(normalOrder.p2.effectiveSpeed);

    const trickRoomOrder = compareMatchupSpeed({
      p1: URSHIFU_RAPID,
      p2: INCINEROAR_BULKY,
      field: { weather: 'none', terrain: 'none', trickRoom: true },
    });
    expect(trickRoomOrder.firstMover).toBe('p2');
    expect(trickRoomOrder.verdictLabel).toContain('Trick Room');

    const tailwindOrder = compareMatchupSpeed({
      p1: { ...URSHIFU_RAPID, status: 'paralysis' },
      p2: INCINEROAR_BULKY,
      field: { weather: 'none', terrain: 'none', trickRoom: false },
      p2Side: { tailwind: true },
    });
    expect(tailwindOrder.firstMover).toBe('p2');
    expect(tailwindOrder.p2.modifiers).toContain('Tailwind (2x)');
    expect(tailwindOrder.p1.modifiers).toContain('Paralisia (0,5x)');
  });

  it('calcula golpes baseados em peso (Low Kick) e berries de resistência (Passho Berry)', () => {
    const lowKick: MoveDetail = {
      id: 67,
      name: 'low-kick',
      type: 'fighting',
      damageClass: 'physical',
      power: null,
      accuracy: 100,
      pp: 20,
      priority: 0,
      description: 'Deals more damage to heavier targets.',
    };

    const lowKickLight = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: { ...INCINEROAR_BULKY, weightKg: 15 },
      move: lowKick,
      field: BASE_FIELD,
    });

    const lowKickHeavy = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: { ...INCINEROAR_BULKY, weightKg: 250 },
      move: lowKick,
      field: BASE_FIELD,
    });

    expect(lowKickLight.effectivePower).toBe(40);
    expect(lowKickHeavy.effectivePower).toBe(120);
    expect(lowKickHeavy.maxDamage).toBeGreaterThan(lowKickLight.maxDamage * 2);

    const passhoRes = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: { ...INCINEROAR_BULKY, heldItem: 'passho-berry' },
      move: {
        id: 710,
        name: 'liquidation',
        type: 'water',
        damageClass: 'physical',
        power: 85,
        accuracy: 100,
        pp: 10,
        priority: 0,
        description: 'Water move.',
      },
      field: BASE_FIELD,
    });

    const noBerryRes = calculateBattleDamage({
      attacker: { ...URSHIFU_RAPID, heldItem: null },
      defender: { ...INCINEROAR_BULKY, heldItem: null },
      move: {
        id: 710,
        name: 'liquidation',
        type: 'water',
        damageClass: 'physical',
        power: 85,
        accuracy: 100,
        pp: 10,
        priority: 0,
        description: 'Water move.',
      },
      field: BASE_FIELD,
    });

    expect(passhoRes.maxDamage).toBeLessThan(noBerryRes.maxDamage);
  });

  it('calculates identical damage in Champions SP (32 SP = 252 EV, 2 SP = 12 EV, fixed 31 IV / Lv.50)', () => {
    const move = {
      id: 710,
      name: 'liquidation',
      type: 'water' as const,
      damageClass: 'physical' as const,
      power: 85,
      accuracy: 100,
      pp: 10,
      priority: 0,
      description: 'Water move.',
    };

    const evRes = calculateBattleDamage({
      attacker: {
        ...URSHIFU_RAPID,
        heldItem: null,
        level: 50,
        evs: { hp: 4, attack: 252, defense: 0, specialAttack: 0, specialDefense: 0, speed: 252 },
        ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
      },
      defender: {
        ...INCINEROAR_BULKY,
        heldItem: null,
        level: 50,
        evs: { hp: 252, attack: 0, defense: 12, specialAttack: 0, specialDefense: 244, speed: 0 },
        ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
      },
      move,
      field: BASE_FIELD,
    });

    const spRes = calculateBattleDamage({
      attacker: {
        ...URSHIFU_RAPID,
        heldItem: null,
        level: 100, // forced to 50 in Champions SP
        statSystem: 'champions_sp',
        evs: { hp: 1, attack: 32, defense: 0, specialAttack: 0, specialDefense: 0, speed: 32 },
        ivs: { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
      },
      defender: {
        ...INCINEROAR_BULKY,
        heldItem: null,
        level: 100,
        statSystem: 'champions_sp',
        evs: { hp: 32, attack: 0, defense: 2, specialAttack: 0, specialDefense: 31, speed: 0 },
        ivs: { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
      },
      move,
      field: BASE_FIELD,
    });

    expect(spRes.rolls).toEqual(evRes.rolls);
    expect(spRes.defenderMaxHp).toBe(evRes.defenderMaxHp);
  });
});

