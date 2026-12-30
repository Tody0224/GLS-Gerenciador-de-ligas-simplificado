import { describe, expect, it } from 'vitest';
import {
  checkTowerItemSwapCompatibility,
  computeTowerRewardStepsState,
  evaluateTeamForPvEFormat,
  formatDailyDatePtBr,
  formatScoreNumber,
  getNextRewardTabAfterSkip,
  getTowerItemSellValueClient,
  resolveEvKitDisplay,
  filterTowerNatures,
  TOWER_EV_KITS,
  TOWER_NATURE_LIST,
  TOWER_NATURE_STAT_ORDER,
} from './pveRules';
import type { CompetitiveTeam, TeamMember } from './models/team';
import type { PvERoguelikeMemberPreview, PvERoguelikeRun } from './models/pve';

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
    expect(checkTowerItemSwapCompatibility(finalAllAttackMon, finalStatusMon).allowed).toBe(true);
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

  it('pula automaticamente etapas pós-vitória sem moedas ou indisponíveis e mantém grátis ativa', () => {
    const partyMon: PvERoguelikeMemberPreview = {
      lineId: 'charizard',
      species: 'Charizard',
      speciesId: 'charizard',
      dexNum: 6,
      types: ['Fire', 'Flying'],
      role: 'special',
      stageIndex: 2,
      maxStageIndex: 2,
      isFinalStage: true,
      battlesWon: 1,
      nextEvolutionSpecies: null,
      battlesUntilEvolution: 0,
      ability: 'Solar Power',
      item: 'Heavy-Duty Boots',
      teraType: 'Fire',
      moves: ['Heat Wave', 'Air Slash', 'Scorching Sands', 'Protect'],
    };

    const makeRun = (override: Partial<PvERoguelikeRun> = {}): PvERoguelikeRun => ({
      runId: 'run-test-1',
      format: 'doubles',
      formatLabel: 'Doubles VGC',
      phase: 'reward_draft',
      currentFloor: 2,
      totalFloors: 10,
      floorsCleared: 1,
      coins: 0,
      starterTarget: 4,
      party: [partyMon],
      pendingChoices: [
        {
          choiceId: 'c1',
          lineId: 'rillaboom',
          stageIndex: 2,
          preview: { ...partyMon, lineId: 'rillaboom', species: 'Rillaboom', dexNum: 812 },
        },
      ],
      lastEvolutions: [],
      currentBoss: null,
      startedAt: null,
      updatedAt: null,
      shop: {
        available: true,
        costs: { itemSwap: 70, moveSwap: 90, abilitySwap: 80, megaStone: 140 },
        items: [],
        megaEvent: {
          active: true,
          title: 'Mercado Mega',
          subtitle: 'Pedras',
          cost: 140,
          signatureCost: 95,
          items: [
            {
              name: 'Charizardite Y',
              category: 'Mega Stone',
              description: 'Mega',
              matchingPartyIndices: [0],
              readyPartyIndices: [0],
            },
          ],
        },
        moveOptionsByPartyIndex: [[]],
        abilityOptionsByPartyIndex: [[]],
      },
      ...override,
    });

    // Com 0 moedas e sem rota grátis: apenas 'time' fica pendente; todas as lojas auto-pulam
    const zeroCoinsState = computeTowerRewardStepsState(makeRun({ coins: 0 }));
    expect(zeroCoinsState.statuses).toEqual({
      time: 'pending',
      loja: 'skipped',
      moves: 'skipped',
      abilities: 'skipped',
      items: 'skipped',
    });
    expect(zeroCoinsState.skipReasons).toEqual({
      loja: 'no_coins',
      moves: 'no_coins',
      abilities: 'no_coins',
      items: 'no_coins',
    });
    expect(zeroCoinsState.resolvedCount).toBe(4);
    expect(zeroCoinsState.combatUnlocked).toBe(false);

    // Ao pular 'time' com 0 moedas, todas as outras já estão auto-puladas -> libera combate direto
    const afterSkipTime = computeTowerRewardStepsState(makeRun({ coins: 0 }), ['time']);
    expect(getNextRewardTabAfterSkip('time', afterSkipTime.statuses)).toBe('combate');

    // Com 0 moedas mas bônus grátis em 'moves' e Mercado Mega fechado: 'moves' segue pending, 'loja' fecha
    const freeMoveState = computeTowerRewardStepsState(
      makeRun({
        coins: 0,
        chosenShopDivision: 'moves',
        routeFreeRewardClaimed: false,
        shop: {
          available: true,
          costs: { itemSwap: 70, moveSwap: 90, abilitySwap: 80, megaStone: 140 },
          items: [],
          megaEvent: null,
          moveOptionsByPartyIndex: [[]],
        },
      })
    );
    expect(freeMoveState.statuses.moves).toBe('pending');
    expect(freeMoveState.skipReasons.loja).toBe('closed');
    expect(freeMoveState.skipReasons.abilities).toBe('no_coins');
    expect(freeMoveState.skipReasons.items).toBe('no_coins');

    // Com 85 moedas: não paga Golpes (90) nem Mega (140), mas paga Habilidades (80) e Itens (70)
    const midCoinsRun = makeRun({ coins: 85 });
    const midState = computeTowerRewardStepsState(midCoinsRun);
    expect(midState.statuses.loja).toBe('skipped');
    expect(midState.statuses.moves).toBe('skipped');
    expect(midState.statuses.abilities).toBe('pending');
    expect(midState.statuses.items).toBe('pending');

    // Pular 'time' pula por cima de 'loja' e 'moves' auto-puladas e vai direto para 'abilities'
    const afterSkipToAbility = computeTowerRewardStepsState(midCoinsRun, ['time']);
    expect(getNextRewardTabAfterSkip('time', afterSkipToAbility.statuses)).toBe('abilities');

    // Pular 'abilities' avança para 'items'; pular 'items' com signature move pendente volta para 'time'
    const afterSkipAbilities = computeTowerRewardStepsState(midCoinsRun, ['time', 'abilities']);
    expect(getNextRewardTabAfterSkip('abilities', afterSkipAbilities.statuses)).toBe('items');

    const afterSkipItems = computeTowerRewardStepsState(midCoinsRun, ['time', 'abilities', 'items']);
    expect(getNextRewardTabAfterSkip('items', afterSkipItems.statuses, true)).toBe('time');
    expect(getNextRewardTabAfterSkip('items', afterSkipItems.statuses, false)).toBe('combate');

    // Com 85 moedas, espaço na mochila e item regular (70) na loja especial: 'loja' fica pendente
    const bagSpecialState = computeTowerRewardStepsState(
      makeRun({
        coins: 85,
        itemInventory: [],
        maxInventorySlots: 6,
        shop: {
          available: true,
          costs: { itemSwap: 70, moveSwap: 90, abilitySwap: 80, megaStone: 140 },
          items: [],
          megaEvent: {
            active: true,
            title: 'Loja Especial (A cada 3 vitórias)',
            subtitle: 'Misto',
            cost: 140,
            signatureCost: 95,
            itemCost: 70,
            items: [
              {
                name: 'Charizardite Y',
                category: 'Mega Pedra',
                isMegaStone: true,
                description: 'Mega',
                matchingPartyIndices: [],
                readyPartyIndices: [],
              },
              {
                name: 'Flame Orb',
                category: 'Utilitário',
                isRegularShopItem: true,
                description: 'Regular',
                matchingPartyIndices: [0],
                readyPartyIndices: [0],
              },
            ],
          },
          moveOptionsByPartyIndex: [[]],
          abilityOptionsByPartyIndex: [[]],
        },
      })
    );
    expect(bagSpecialState.statuses.loja).toBe('pending');
    expect(bagSpecialState.freeTabs).toEqual({
      time: false,
      loja: false,
      moves: false,
      abilities: false,
      items: false,
    });

    // Marca 'moves' como grátis pela rota escolhida e 'time' quando há golpe assinatura pendente
    expect(freeMoveState.freeTabs).toEqual({
      time: false,
      loja: false,
      moves: true,
      abilities: false,
      items: false,
    });

    // Depois de gastar a recompensa grátis da rota ou atingir o limite, a aba deixa de ser grátis
    const claimedMoveState = computeTowerRewardStepsState(
      makeRun({
        coins: 120,
        chosenShopDivision: 'moves',
        routeFreeRewardClaimed: true,
      })
    );
    expect(claimedMoveState.freeTabs.moves).toBe(false);

    const exhaustedMoveState = computeTowerRewardStepsState(
      makeRun({
        coins: 120,
        chosenShopDivision: 'moves',
        routeFreeRewardClaimed: false,
        shop: {
          available: true,
          costs: { itemSwap: 70, moveSwap: 0, abilitySwap: 80, megaStone: 140 },
          items: [],
          movePurchasesUsed: 1,
          maxMovePurchasesPerFloor: 1,
          megaEvent: null,
          moveOptionsByPartyIndex: [[]],
        },
      })
    );
    expect(exhaustedMoveState.freeTabs.moves).toBe(false);

    // Loja de itens bloqueada nunca exibe 'items' ou 'loja' como grátis; já Augment grátis em Loja Especial e Golpe Assinatura aparecem corretamente
    const blockedItemsFreeState = computeTowerRewardStepsState(
      makeRun({
        coins: 0,
        chosenShopDivision: 'items',
        routeFreeRewardClaimed: false,
        pendingSignatureMoves: [
          {
            partyIndex: 0,
            lineId: 'fuecoco',
            species: 'Skeledirge',
            dexNum: 911,
            moves: [
              {
                name: 'Torch Song',
                type: 'Fire',
                category: 'Special',
                basePower: 80,
                accuracy: 100,
                priority: 0,
                shortDesc: '+1 SpA ao acertar.',
              },
            ],
          },
        ],
        shop: {
          available: true,
          itemShopBlocked: true,
          costs: { itemSwap: 0, moveSwap: 90, abilitySwap: 0, megaStone: 0 },
          items: [],
          megaEvent: {
            active: true,
            title: 'Mercado Mega',
            subtitle: 'Misto',
            cost: 0,
            items: [
              {
                name: 'Charizardite Y',
                category: 'Mega Stone',
                description: 'Mega',
                cost: 0,
                matchingPartyIndices: [0],
                readyPartyIndices: [0],
              },
            ],
          },
          moveOptionsByPartyIndex: [[]],
          abilityOptionsByPartyIndex: [[]],
        },
      })
    );
    expect(blockedItemsFreeState.freeTabs).toEqual({
      time: true,
      loja: false,
      moves: false,
      abilities: true,
      items: false,
    });

    const freeMegaState = computeTowerRewardStepsState(
      makeRun({
        coins: 0,
        shop: {
          available: true,
          costs: { itemSwap: 70, moveSwap: 90, abilitySwap: 80, megaStone: 0 },
          items: [],
          megaEvent: {
            active: true,
            title: 'Mercado Mega',
            subtitle: 'Misto',
            cost: 0,
            items: [
              {
                name: 'Charizardite Y',
                category: 'Mega Stone',
                description: 'Mega',
                cost: 0,
                matchingPartyIndices: [0],
                readyPartyIndices: [0],
              },
            ],
          },
          moveOptionsByPartyIndex: [[]],
          abilityOptionsByPartyIndex: [[]],
        },
      })
    );
    expect(freeMegaState.freeTabs.loja).toBe(true);
  });

  it('resolve títulos claros e específicos de kits de EVs a partir de evKitId ou evsMap', () => {
    expect(resolveEvKitDisplay({ evKitId: 'defensive_special', role: 'bulky' }).label).toBe(
      'Defensivo Especial'
    );
    expect(resolveEvKitDisplay({ evKitId: 'special_bulky', role: 'special' }).label).toBe(
      'SpA HP'
    );

    expect(
      resolveEvKitDisplay({
        role: 'bulky',
        evsMap: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      }).id
    ).toBe('defensive_physical');
    expect(
      resolveEvKitDisplay({
        role: 'bulky',
        evsMap: { hp: 252, atk: 0, def: 4, spa: 0, spd: 252, spe: 0 },
      }).label
    ).toBe('Defensivo Especial');
    expect(
      resolveEvKitDisplay({
        role: 'bulky',
        evsMap: { hp: 252, atk: 0, def: 128, spa: 0, spd: 128, spe: 0 },
      }).label
    ).toBe('Defensivo Misto');
    expect(
      resolveEvKitDisplay({
        role: 'physical',
        evsMap: { hp: 252, atk: 252, def: 0, spa: 0, spd: 4, spe: 0 },
      }).label
    ).toBe('Atk HP');
    expect(
      resolveEvKitDisplay({
        role: 'special',
        evsMap: { hp: 0, atk: 0, def: 0, spa: 252, spd: 4, spe: 252 },
      }).label
    ).toBe('Atacante Especial');
    expect(
      resolveEvKitDisplay({
        role: 'support',
        evsMap: { hp: 252, atk: 0, def: 4, spa: 0, spd: 0, spe: 252 },
      }).label
    ).toBe('HP Velocidade');

    const kits = Object.values(TOWER_EV_KITS);
    expect(kits).toHaveLength(10);
    for (const kit of kits) {
      expect(kit.label.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    }

    expect(TOWER_NATURE_LIST).toHaveLength(25);
    expect(new Set(TOWER_NATURE_LIST.map((n) => n.name)).size).toBe(25);
    expect(TOWER_NATURE_LIST.find((n) => n.name === 'Jolly')).toMatchObject({
      plus: 'spe',
      minus: 'spa',
    });

    // Verifica ordem matricial 5x5 (+stat nas linhas, -stat nas colunas, diagonal neutra)
    TOWER_NATURE_STAT_ORDER.forEach((rowStat, r) => {
      TOWER_NATURE_STAT_ORDER.forEach((colStat, c) => {
        const nat = TOWER_NATURE_LIST[r * 5 + c];
        if (r === c) {
          expect(nat.plus).toBeNull();
          expect(nat.minus).toBeNull();
        } else {
          expect(nat.plus).toBe(rowStat);
          expect(nat.minus).toBe(colStat);
        }
      });
    });

    // Busca digitada por nome, modificadores (+/-) e aliases em PT-BR
    expect(filterTowerNatures('jol').map((n) => n.name)).toEqual(['Jolly']);
    expect(filterTowerNatures('+spe -spa').map((n) => n.name)).toEqual(['Jolly']);
    expect(filterTowerNatures('+vel -atq').map((n) => n.name)).toEqual(['Timid']);
    expect(filterTowerNatures('+spa').map((n) => n.name)).toEqual([
      'Modest',
      'Mild',
      'Rash',
      'Quiet',
    ]);
    expect(filterTowerNatures('neutra')).toHaveLength(5);
  });

  it('calcula o valor de venda (30%) para itens regulares, assinatura e Mega Pedras', () => {
    expect(getTowerItemSellValueClient('Life Orb')).toBe(21);
    expect(getTowerItemSellValueClient("King's Rock")).toBe(21);
    expect(getTowerItemSellValueClient('Light Ball')).toBe(29);
    expect(getTowerItemSellValueClient('Soul Dew')).toBe(29);
    expect(getTowerItemSellValueClient('Charizardite Y')).toBe(42);
    expect(getTowerItemSellValueClient('')).toBe(0);
  });
});


