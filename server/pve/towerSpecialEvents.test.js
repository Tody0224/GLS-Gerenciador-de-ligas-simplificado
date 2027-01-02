import { describe, expect, it } from 'vitest';
import { PvEManager } from './pveManager.js';
import {
  getLegalAbilitiesForSpecies,
  pickRandomRegularAbilityForSpecies,
  resolveEvolvedCustomAbility,
  rollSelectiveRandomChoices,
  TOWER_ITEMLESS_SENTINEL,
} from './roguelikeTowerEngine.js';
import {
  getOrBuildSpecialEventForRun,
  resolveSpecialEventAction,
} from './towerSpecialEvents.js';

function createInMemoryStorage() {
  const profiles = new Map();
  return {
    async getPvEProfile(userId) {
      const val = profiles.get(userId);
      return val ? JSON.parse(JSON.stringify(val)) : null;
    },
    async savePvEProfile(profile) {
      profiles.set(profile.userId, JSON.parse(JSON.stringify(profile)));
      return profile;
    },
    async listPvEProfiles() {
      return Array.from(profiles.values()).map((p) => JSON.parse(JSON.stringify(p)));
    },
  };
}

describe('Habilidades aleatórias e 5 novos Eventos Especiais da Torre Roguelike', () => {
  it('randomiza habilidades regulares no draft inicial/recrutamento e nunca concede Habilidade Oculta automaticamente quando há habilidades regulares', () => {
    // 1. Espécie com 2 habilidades regulares + 1 oculta (Snubbull: Intimidate, Run Away, H: Rattled)
    const rolledAbilities = new Set();
    for (let i = 0; i < 40; i++) {
      const ab = pickRandomRegularAbilityForSpecies('Snubbull', () => (i % 2) * 0.6, 'singles');
      rolledAbilities.add(ab);
    }
    expect(rolledAbilities.has('Intimidate')).toBe(true);
    expect(rolledAbilities.has('Run Away')).toBe(true);
    expect(rolledAbilities.has('Rattled')).toBe(false);

    // 2. Draft inicial e recrutamento atribuem customAbility regular legal
    const starterChoices = rollSelectiveRandomChoices({
      seedText: 'seed-random-ability-check-1',
      party: [],
      floorNumber: 1,
      format: 'doubles',
      count: 6,
      isStarter: true,
    });
    expect(starterChoices).toHaveLength(6);
    for (const ch of starterChoices) {
      expect(ch.customAbility).toBeTruthy();
      const legal = getLegalAbilitiesForSpecies(ch.preview.species);
      const hasRegular = legal.some((entry) => !entry.isHidden);
      const matched = legal.find((entry) => entry.name === ch.customAbility);
      expect(matched).toBeTruthy();
      if (hasRegular) {
        expect(matched?.isHidden).toBe(false);
      }
      expect(ch.preview.ability).toBe(ch.customAbility);
    }

    // 3. Ao evoluir, habilidade regular permanece regular (nunca salta de graça para Habilidade Oculta),
    //    mas Habilidade Oculta já desbloqueada é preservada na evolução
    expect(
      resolveEvolvedCustomAbility('Fletchling', 'Fletchinder', 'Big Pecks', 'doubles', 't1')
    ).toBe('Flame Body');
    expect(
      resolveEvolvedCustomAbility('Fletchling', 'Fletchinder', 'Gale Wings', 'doubles', 't2')
    ).toBe('Gale Wings');
    expect(
      resolveEvolvedCustomAbility('Litten', 'Torracat', 'Blaze', 'doubles', 't3')
    ).toBe('Blaze');
    expect(
      resolveEvolvedCustomAbility('Litten', 'Torracat', 'Intimidate', 'doubles', 't4')
    ).toBe('Intimidate');
  });

  it('executa todos os 5 eventos especiais (Altar de Evolução, Mentor de Habilidade Oculta, Troca Misteriosa, Pacto de Risco e Forja de Itens)', async () => {
    const storage = createInMemoryStorage();
    const manager = new PvEManager({ storage });
    const userId = 'u-special-events';

    const started = await manager.startTowerRun({ userId, format: 'doubles' });
    for (const ch of started.towerRun.pendingChoices) {
      const legal = getLegalAbilitiesForSpecies(ch.preview.species);
      const hasRegular = legal.some((entry) => !entry.isHidden);
      const matched = legal.find((entry) => entry.name === ch.preview.ability);
      expect(matched).toBeTruthy();
      if (hasRegular) {
        expect(matched?.isHidden).toBe(false);
      }
    }
    const starterIds = started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    const pickedStarter = await manager.pickTowerChoice({ userId, choiceIds: starterIds });
    for (let i = 0; i < 4; i++) {
      expect(pickedStarter.towerRun.party[i].ability).toBe(
        started.towerRun.pendingChoices[i].preview.ability
      );
    }

    const setRewardRun = async (overrides) => {
      const profile = await storage.getPvEProfile(userId);
      profile.towerRun = {
        ...profile.towerRun,
        phase: 'reward_draft',
        currentFloor: 2,
        floorsCleared: 1,
        coins: 200,
        party: [
          { lineId: 'charmander', stageIndex: 0, branchId: null, setIndex: 0, customItem: 'Sitrus Berry', customAbility: 'Blaze', battlesWon: 1, levelOffset: 0 },
          { lineId: 'litten', stageIndex: 0, branchId: null, setIndex: 0, customItem: 'Lum Berry', customAbility: 'Blaze', battlesWon: 0, levelOffset: 0 },
          { lineId: 'gible', stageIndex: 0, branchId: null, setIndex: 0, customItem: 'Yache Berry', customAbility: 'Sand Veil', battlesWon: 0, levelOffset: 0 },
          { lineId: 'fletchling', stageIndex: 0, branchId: null, setIndex: 0, customItem: 'Focus Sash', customAbility: 'Big Pecks', battlesWon: 0, levelOffset: 0 },
        ],
        itemInventory: ['Muscle Band', 'Wise Glasses'],
        pendingBranchEvolutions: [],
        pendingSignatureMoves: [],
        rewardStepsDone: [],
        rewardStepsSkipped: [],
        eventDebuffs: [],
        megaEventStock: null,
        specialEventStock: null,
        ...overrides,
      };
      await storage.savePvEProfile(profile);
    };

    const forceEventStock = async (type, extra = {}) => {
      const profile = await storage.getPvEProfile(userId);
      const run = profile.towerRun;
      const key = `${run.runId}:${run.currentFloor}:${run.floorsCleared || 0}`;
      run.specialEventStock = {
        key,
        type,
        resolved: false,
        resolvedSummary: null,
        tradeResult: null,
        pacts: [],
        forgeOutputs: [],
        ...extra,
      };
      await storage.savePvEProfile(profile);
    };

    // 1. Altar de Evolução
    await setRewardRun();
    await forceEventStock('evolution_altar');
    const resAltar = await manager.resolveTowerSpecialEvent({ userId, partyIndex: 0 });
    expect(resAltar.ok).toBe(true);
    expect(resAltar.eventType).toBe('evolution_altar');
    expect(resAltar.towerRun.coins).toBe(155); // 200 - 45
    expect(resAltar.towerRun.pendingBranchEvolutions.length).toBeGreaterThanOrEqual(1);
    expect(resAltar.towerRun.rewardStepsDone).toContain('loja');
    expect(resAltar.towerRun.shop.specialEvent.resolved).toBe(true);

    // 2. Mentor de Habilidade Oculta
    await setRewardRun();
    await forceEventStock('hidden_ability_mentor');
    const resMentor = await manager.resolveTowerSpecialEvent({ userId, partyIndex: 1 });
    expect(resMentor.ok).toBe(true);
    expect(resMentor.eventType).toBe('hidden_ability_mentor');
    expect(resMentor.towerRun.coins).toBe(160); // 200 - 40
    expect(resMentor.towerRun.party[1].ability).toBe('Intimidate');
    expect(resMentor.towerRun.rewardStepsDone).toContain('loja');

    // 3. Troca Misteriosa
    await setRewardRun();
    await forceEventStock('mystery_trade');
    const resTrade = await manager.resolveTowerSpecialEvent({ userId, partyIndex: 2 });
    expect(resTrade.ok).toBe(true);
    expect(resTrade.eventType).toBe('mystery_trade');
    expect(resTrade.tradeResult).toBeTruthy();
    expect(resTrade.tradeResult.sentSpecies).toBe('Gible');
    expect(resTrade.tradeResult.receivedSpecies).not.toBe('Gible');
    expect(resTrade.tradeResult.receivedItem).toBeTruthy();
    expect(resTrade.towerRun.party[2].item).toBe(resTrade.tradeResult.receivedItem);
    expect(resTrade.towerRun.itemInventory).toContain('Yache Berry');
    expect(resTrade.towerRun.rewardStepsDone).toContain('loja');

    // 4. Pacto de Risco (Pacto da Fortuna)
    await setRewardRun();
    const profilePact = await storage.getPvEProfile(userId);
    const pactPreview = getOrBuildSpecialEventForRun({
      run: { ...profilePact.towerRun, specialEventStock: null },
      format: 'doubles',
      floorNum: 2,
      mods: { shopCosts: { abilitySwap: 80 } },
    });
    expect(pactPreview.active).toBe(true);
    await forceEventStock('risk_pact', {
      pacts: [
        {
          id: 'pact_gold',
          title: 'Pacto da Fortuna',
          rewardLabel: '+110 moedas imediatas',
          rewardDetail: 'Crédito imediato',
          penaltyLabel: 'Lojas +35% mais caras na próxima parada',
          debuffType: 'shop_price_markup',
          debuffScope: 'shop_stop',
          debuffTargetFloor: 3,
          coinsGain: 110,
          itemGain: null,
          evoBoostAll: 0,
        },
      ],
    });
    const resPact = await manager.resolveTowerSpecialEvent({ userId, pactId: 'pact_gold' });
    expect(resPact.ok).toBe(true);
    expect(resPact.eventType).toBe('risk_pact');
    expect(resPact.towerRun.coins).toBe(310); // 200 + 110
    const savedAfterPact = await storage.getPvEProfile(userId);
    expect(savedAfterPact.towerRun.eventDebuffs.some((d) => d.type === 'shop_price_markup')).toBe(
      true
    );

    // 5. Forja de Itens
    await setRewardRun();
    await forceEventStock('item_forge', {
      forgeOutputs: [
        {
          name: 'Charizardite Y',
          category: 'Mega Pedra',
          description: 'Mega Pedra compatível.',
          isMegaStone: true,
        },
        {
          name: 'Choice Scarf',
          category: 'Velocidade',
          description: '+50% Velocidade.',
          isMegaStone: false,
        },
      ],
    });
    const resForge = await manager.resolveTowerSpecialEvent({
      userId,
      forgeSourceIds: ['bag:0', 'party:0'],
      targetItemName: 'Charizardite Y',
    });
    expect(resForge.ok).toBe(true);
    expect(resForge.eventType).toBe('item_forge');
    expect(resForge.towerRun.itemInventory).toContain('Charizardite Y');
    expect(resForge.towerRun.itemInventory).not.toContain('Muscle Band');
    const savedAfterForge = await storage.getPvEProfile(userId);
    expect(savedAfterForge.towerRun.party[0].customItem).toBe(TOWER_ITEMLESS_SENTINEL);
    expect(resForge.towerRun.rewardStepsDone).toContain('loja');

    // Rejeita tentar resolver duas vezes o mesmo evento
    await expect(
      manager.resolveTowerSpecialEvent({
        userId,
        forgeSourceIds: ['bag:0', 'party:1'],
        targetItemName: 'Choice Scarf',
      })
    ).rejects.toThrow(/já foi concluído/i);
  });

  it('resolveSpecialEventAction não expõe nenhum evento de golpes exclusivos', () => {
    const seenTypes = new Set();
    for (let floor = 1; floor <= 14; floor++) {
      const run = {
        runId: `run-rot-${floor}`,
        floorsCleared: floor - 1,
        currentFloor: floor,
        coins: 200,
        party: [
          { lineId: 'charmander', stageIndex: 0, branchId: null, setIndex: 0, customItem: 'Sitrus Berry', customAbility: 'Blaze', battlesWon: 1, levelOffset: 0 },
          { lineId: 'litten', stageIndex: 0, branchId: null, setIndex: 0, customItem: 'Lum Berry', customAbility: 'Blaze', battlesWon: 0, levelOffset: 0 },
        ],
        itemInventory: ['Muscle Band', 'Wise Glasses'],
        pendingBranchEvolutions: [],
      };
      const ev = getOrBuildSpecialEventForRun({
        run,
        format: 'doubles',
        floorNum: floor,
        mods: { shopCosts: { abilitySwap: 80 } },
      });
      seenTypes.add(ev.type);
    }
    expect(seenTypes.size).toBeGreaterThanOrEqual(3);
    for (const t of seenTypes) {
      expect([
        'evolution_altar',
        'hidden_ability_mentor',
        'mystery_trade',
        'risk_pact',
        'item_forge',
      ]).toContain(t);
    }
  });

  it('cobra moedas para trocar Natureza e EVs, usa vouchers grátis quando disponíveis e rejeita sem saldo', async () => {
    const storage = createInMemoryStorage();
    const manager = new PvEManager({ showdownLocalServer: null, storage, aiDecisionDelayMs: 0 });
    const userId = 'u-cost-swap';
    await storage.savePvEProfile({
      userId,
      towerRun: {
        runId: 'run-cost-swap',
        towerMode: 'classic',
        format: 'doubles',
        phase: 'ready',
        currentFloor: 2,
        floorsCleared: 1,
        coins: 30,
        freeNatureSwaps: 0,
        freeEvSwaps: 0,
        party: [
          {
            lineId: 'charmander',
            stageIndex: 0,
            branchId: null,
            setIndex: 0,
            customItem: 'Sitrus Berry',
            customAbility: 'Blaze',
            customNature: 'Adamant',
            customEvKit: 'physical_fast',
            customSp: null,
            battlesWon: 1,
            levelOffset: 0,
          },
        ],
        itemInventory: [],
        pendingChoices: [],
        pendingBranchEvolutions: [],
        pendingSignatureMoves: [],
        rewardStepsDone: [],
        rewardStepsSkipped: [],
        eventDebuffs: [],
      },
      towerSaves: [],
    });

    // 1. Re-selecionar a mesma natureza ou kit não cobra nada
    const sameNat = await manager.changeTowerMemberNature({
      userId,
      partyIndex: 0,
      nature: 'Adamant',
    });
    expect(sameNat.ok).toBe(true);
    expect(sameNat.unchanged).toBe(true);
    expect(sameNat.cost).toBe(0);
    expect(sameNat.towerRun.coins).toBe(30);

    const sameEv = await manager.changeTowerMemberEvKit({
      userId,
      partyIndex: 0,
      evKitId: 'physical_fast',
    });
    expect(sameEv.ok).toBe(true);
    expect(sameEv.unchanged).toBe(true);
    expect(sameEv.cost).toBe(0);
    expect(sameEv.towerRun.coins).toBe(30);

    // 2. Troca de Natureza cobra 20 moedas (sobram 10)
    const natRes = await manager.changeTowerMemberNature({
      userId,
      partyIndex: 0,
      nature: 'Jolly',
    });
    expect(natRes.ok).toBe(true);
    expect(natRes.cost).toBe(20);
    expect(natRes.usedFreeVoucher).toBe(false);
    expect(natRes.towerRun.coins).toBe(10);

    // 3. A 1ª troca de EVs de cada Pokémon é grátis (não gasta moedas nem voucher)
    const firstMemberFreeEv = await manager.changeTowerMemberEvKit({
      userId,
      partyIndex: 0,
      evKitId: 'special_fast',
    });
    expect(firstMemberFreeEv.ok).toBe(true);
    expect(firstMemberFreeEv.cost).toBe(0);
    expect(firstMemberFreeEv.usedMemberFreeSwap).toBe(true);
    expect(firstMemberFreeEv.usedFreeVoucher).toBe(false);
    expect(firstMemberFreeEv.freeEvSwapUsed).toBe(true);
    expect(firstMemberFreeEv.towerRun.party[0].freeEvSwapUsed).toBe(true);
    expect(firstMemberFreeEv.towerRun.coins).toBe(10);

    // 4. Sem a troca grátis do Pokémon, sem moedas nem vouchers, trocar EVs falha
    await expect(
      manager.changeTowerMemberEvKit({
        userId,
        partyIndex: 0,
        evKitId: 'defensive_special',
      })
    ).rejects.toThrow(/Moedas insuficientes para trocar os EVs/);
    expect((await storage.getPvEProfile(userId)).towerRun.coins).toBe(10);

    // 5. Com voucher grátis de evento, troca de EVs e Natureza custa 0 moedas e decrementa o contador
    const prof2 = await storage.getPvEProfile(userId);
    prof2.towerRun.freeEvSwaps = 1;
    prof2.towerRun.freeNatureSwaps = 1;
    await storage.savePvEProfile(prof2);

    const freeEv = await manager.changeTowerMemberEvKit({
      userId,
      partyIndex: 0,
      evKitId: 'defensive_special',
    });
    expect(freeEv.ok).toBe(true);
    expect(freeEv.cost).toBe(0);
    expect(freeEv.usedMemberFreeSwap).toBe(false);
    expect(freeEv.usedFreeVoucher).toBe(true);
    expect(freeEv.freeEvSwaps).toBe(0);
    expect(freeEv.towerRun.freeEvSwaps).toBe(0);
    expect(freeEv.towerRun.coins).toBe(10);

    const freeNat = await manager.changeTowerMemberNature({
      userId,
      partyIndex: 0,
      nature: 'Timid',
    });
    expect(freeNat.ok).toBe(true);
    expect(freeNat.cost).toBe(0);
    expect(freeNat.usedFreeVoucher).toBe(true);
    expect(freeNat.freeNatureSwaps).toBe(0);
    expect(freeNat.towerRun.freeNatureSwaps).toBe(0);
    expect(freeNat.towerRun.coins).toBe(10);
  });

  it('Pacto de Risco concede trocas grátis de EVs e Natureza e serializa nos dados da Torre', async () => {
    const storage = createInMemoryStorage();
    const manager = new PvEManager({ showdownLocalServer: null, storage, aiDecisionDelayMs: 0 });
    const userId = 'u-pact-vouchers';
    const runId = 'run-pact-vouchers';
    const key = `${runId}:2:1`;
    await storage.savePvEProfile({
      userId,
      towerRun: {
        runId,
        towerMode: 'classic',
        format: 'doubles',
        phase: 'reward_draft',
        currentFloor: 2,
        floorsCleared: 1,
        coins: 100,
        freeNatureSwaps: 0,
        freeEvSwaps: 0,
        party: [
          {
            lineId: 'charmander',
            stageIndex: 0,
            branchId: null,
            setIndex: 0,
            customItem: 'Sitrus Berry',
            customAbility: 'Blaze',
            battlesWon: 1,
            levelOffset: 0,
          },
        ],
        itemInventory: [],
        pendingChoices: [],
        pendingBranchEvolutions: [],
        pendingSignatureMoves: [],
        rewardStepsDone: [],
        rewardStepsSkipped: [],
        eventDebuffs: [],
        specialEventStock: {
          key,
          type: 'risk_pact',
          resolved: false,
          resolvedSummary: null,
          tradeResult: null,
          forgeOutputs: [],
          pacts: [
            {
              id: 'pact_evo',
              title: 'Pacto da Ascensão',
              rewardLabel: '+1 evolução · +2 trocas de EVs e Natureza',
              rewardDetail: 'Teste de voucher grátis.',
              penaltyLabel: '-35% moedas na próxima batalha',
              debuffType: 'coin_penalty_next',
              debuffScope: 'next_floor',
              debuffTargetFloor: 2,
              coinsGain: 0,
              itemGain: null,
              evoBoostAll: 0,
              freeEvSwapsGain: 2,
              freeNatureSwapsGain: 2,
            },
          ],
        },
      },
      towerSaves: [],
    });

    const res = await manager.resolveTowerSpecialEvent({ userId, pactId: 'pact_evo' });
    expect(res.ok).toBe(true);
    expect(res.towerRun.freeEvSwaps).toBe(2);
    expect(res.towerRun.freeNatureSwaps).toBe(2);
    expect(res.towerRun.shop?.freeEvSwaps).toBe(2);
    expect(res.towerRun.shop?.freeNatureSwaps).toBe(2);
  });
});
