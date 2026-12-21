import { describe, expect, it } from 'vitest';
import {
  checkTowerItemSwapCompatibility,
  evaluateTeamForPvEFormat,
  formatDailyDatePtBr,
  formatScoreNumber,
} from './pveRules';
import type { CompetitiveTeam, TeamMember } from './models/team';
import type { PvERoguelikeMemberPreview } from './models/pve';

function makeMember(
  partial: Partial<TeamMember> & { pokemonId: number; speciesName: string; slot?: number }
): TeamMember {
  return {
    slot: partial.slot ?? 0,
    pokemonId: partial.pokemonId,
    speciesName: partial.speciesName,
    ability: partial.ability ?? 'intimidate',
    isHiddenAbility: partial.isHiddenAbility ?? false,
    heldItem: partial.heldItem ?? null,
    nature: partial.nature ?? 'Adamant',
    level: partial.level ?? 50,
    evs: partial.evs ?? { hp: 0, attack: 252, defense: 0, specialAttack: 0, specialDefense: 4, speed: 252 },
    ivs: partial.ivs ?? { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
    moves: partial.moves ?? ['protect', 'tackle'],
  };
}

function makeTeam(members: (TeamMember | null)[]): CompetitiveTeam {
  return {
    id: 'team-1',
    name: 'Equipe Teste',
    regulationId: 'reg-1',
    members,
    updatedAt: '2026-12-17T00:00:00.000Z',
  };
}

describe('pveRules', () => {
  it('valida tamanho mínimo, Species Clause e Item Clause em VGC', () => {
    const validDoubles = makeTeam([
      makeMember({ slot: 0, pokemonId: 727, speciesName: 'Incineroar', heldItem: 'Sitrus Berry' }),
      makeMember({ slot: 1, pokemonId: 812, speciesName: 'Rillaboom', heldItem: 'Assault Vest' }),
      makeMember({ slot: 2, pokemonId: 987, speciesName: 'Flutter Mane', heldItem: 'Booster Energy' }),
      makeMember({ slot: 3, pokemonId: 641, speciesName: 'Tornadus', heldItem: 'Covert Cloak' }),
      null,
      null,
    ]);
    expect(evaluateTeamForPvEFormat(validDoubles, 'doubles').eligible).toBe(true);

    const dupItemDoubles = makeTeam([
      makeMember({ slot: 0, pokemonId: 727, speciesName: 'Incineroar', heldItem: 'Leftovers' }),
      makeMember({ slot: 1, pokemonId: 812, speciesName: 'Rillaboom', heldItem: 'Leftovers' }),
      makeMember({ slot: 2, pokemonId: 987, speciesName: 'Flutter Mane', heldItem: 'Focus Sash' }),
      makeMember({ slot: 3, pokemonId: 641, speciesName: 'Tornadus', heldItem: 'Covert Cloak' }),
      null,
      null,
    ]);
    const dupItemRes = evaluateTeamForPvEFormat(dupItemDoubles, 'doubles');
    expect(dupItemRes.eligible).toBe(false);
    expect(dupItemRes.issues.some((i) => i.includes('Item Clause'))).toBe(true);

    const tooSmallDoubles = makeTeam([
      makeMember({ slot: 0, pokemonId: 727, speciesName: 'Incineroar', heldItem: 'Leftovers' }),
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(evaluateTeamForPvEFormat(tooSmallDoubles, 'doubles').eligible).toBe(false);
    expect(evaluateTeamForPvEFormat(tooSmallDoubles, 'singles').eligible).toBe(true);
  });

  it('formata data pt-BR e pontuação corretamente', () => {
    expect(formatDailyDatePtBr('2026-12-17')).toBe('17/12/2026');
    expect(formatScoreNumber(2140)).toBe('2.140');
  });

  it('valida troca de itens entre Pokémon da Torre (Eviolite, Assault Vest, Mega Pedras e trocas válidas)', () => {
    const baseMon: PvERoguelikeMemberPreview = {
      lineId: 'trapinch',
      species: 'Trapinch',
      speciesId: 'trapinch',
      dexNum: 328,
      types: ['Ground'],
      role: 'physical',
      stageIndex: 0,
      maxStageIndex: 2,
      isFinalStage: false,
      battlesWon: 0,
      nextEvolutionSpecies: 'Vibrava',
      battlesUntilEvolution: 2,
      ability: 'Hyper Cutter',
      item: 'Eviolite',
      teraType: 'Ground',
      moves: ['Earthquake', 'Crunch', 'Rock Slide', 'Quick Attack'],
      movesMeta: [
        { name: 'Earthquake', type: 'Ground', category: 'Physical', basePower: 100, accuracy: 100, priority: 0 },
        { name: 'Crunch', type: 'Dark', category: 'Physical', basePower: 80, accuracy: 100, priority: 0 },
        { name: 'Rock Slide', type: 'Rock', category: 'Physical', basePower: 75, accuracy: 90, priority: 0 },
        { name: 'Quick Attack', type: 'Normal', category: 'Physical', basePower: 40, accuracy: 100, priority: 1 },
      ],
    };
    const finalStatusMon: PvERoguelikeMemberPreview = {
      lineId: 'rotom',
      species: 'Rotom-Wash',
      speciesId: 'rotomwash',
      dexNum: 479,
      types: ['Electric', 'Water'],
      role: 'bulky',
      stageIndex: 0,
      maxStageIndex: 0,
      isFinalStage: true,
      battlesWon: 0,
      nextEvolutionSpecies: null,
      battlesUntilEvolution: 0,
      ability: 'Levitate',
      item: 'Leftovers',
      teraType: 'Water',
      moves: ['Volt Switch', 'Hydro Pump', 'Will-O-Wisp', 'Protect'],
      movesMeta: [
        { name: 'Volt Switch', type: 'Electric', category: 'Special', basePower: 70, accuracy: 100, priority: 0 },
        { name: 'Hydro Pump', type: 'Water', category: 'Special', basePower: 110, accuracy: 80, priority: 0 },
        { name: 'Will-O-Wisp', type: 'Fire', category: 'Status', basePower: 0, accuracy: 85, priority: 0 },
        { name: 'Protect', type: 'Normal', category: 'Status', basePower: 0, accuracy: null, priority: 4 },
      ],
    };
    const finalAllAttackMon: PvERoguelikeMemberPreview = {
      ...finalStatusMon,
      lineId: 'garchomp',
      species: 'Garchomp',
      dexNum: 445,
      item: 'Assault Vest',
      moves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Iron Head'],
      movesMeta: [
        { name: 'Earthquake', type: 'Ground', category: 'Physical', basePower: 100, accuracy: 100, priority: 0 },
        { name: 'Dragon Claw', type: 'Dragon', category: 'Physical', basePower: 80, accuracy: 100, priority: 0 },
        { name: 'Rock Slide', type: 'Rock', category: 'Physical', basePower: 75, accuracy: 90, priority: 0 },
        { name: 'Iron Head', type: 'Steel', category: 'Physical', basePower: 80, accuracy: 100, priority: 0 },
      ],
    };

    expect(checkTowerItemSwapCompatibility(baseMon, finalStatusMon).allowed).toBe(false);
    expect(checkTowerItemSwapCompatibility(finalAllAttackMon, finalStatusMon).allowed).toBe(false);
    expect(
      checkTowerItemSwapCompatibility(
        { ...baseMon, item: 'Focus Sash' },
        finalAllAttackMon
      ).allowed
    ).toBe(true);
    expect(
      checkTowerItemSwapCompatibility(
        { ...finalAllAttackMon, item: 'Charizardite X' },
        finalStatusMon
      ).allowed
    ).toBe(false);
  });
});
