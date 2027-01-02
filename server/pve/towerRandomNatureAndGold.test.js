import { describe, expect, it } from 'vitest';
import { PvEManager } from './pveManager.js';
import {
  getTowerCoinsRewardForFloor,
  getTowerCoinsRewardForTier,
  pickRandomNature,
  rollSelectiveRandomChoices,
  TOWER_NATURES_LIST,
} from './roguelikeTowerEngine.js';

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

describe('Naturezas aleatórias e ganho de ouro (+10%) na Torre', () => {
  it('sorteia naturezas oficiais variadas em pickRandomNature e aplica em rollSelectiveRandomChoices', () => {
    expect(TOWER_NATURES_LIST.length).toBeGreaterThanOrEqual(25);
    const validNames = new Set(TOWER_NATURES_LIST.map((n) => n.name));

    const sampled = new Set();
    for (let i = 0; i < TOWER_NATURES_LIST.length; i++) {
      const picked = pickRandomNature(() => (i + 0.1) / TOWER_NATURES_LIST.length);
      expect(validNames.has(picked)).toBe(true);
      sampled.add(picked);
    }
    expect(sampled.size).toBeGreaterThan(10);

    const choices = rollSelectiveRandomChoices({
      seedText: 'seed-random-natures-check-1',
      party: [],
      floorNumber: 1,
      format: 'doubles',
      count: 6,
      isStarter: true,
    });
    expect(choices).toHaveLength(6);
    const naturesInDraft = new Set();
    for (const choice of choices) {
      expect(validNames.has(choice.customNature)).toBe(true);
      expect(choice.preview.nature).toBe(choice.customNature);
      naturesInDraft.add(choice.customNature);
    }
    expect(naturesInDraft.size).toBeGreaterThan(1);
  });

  it('preserva customNature ao iniciar run, rerolar inicial e confirmar equipe inicial', async () => {
    const storage = createInMemoryStorage();
    const manager = new PvEManager({ storage });
    const userId = 'nature-test-user';

    const validNames = new Set(TOWER_NATURES_LIST.map((n) => n.name));
    const startRes = await manager.startTowerRun({ userId, format: 'doubles' });
    expect(startRes.towerRun).toBeTruthy();

    const firstChoice = startRes.towerRun.pendingChoices[0];
    expect(validNames.has(firstChoice.preview.nature)).toBe(true);
    const savedInitial = await storage.getPvEProfile(userId);
    expect(savedInitial.towerRun.pendingChoices[0].customNature).toBe(
      firstChoice.preview.nature
    );

    const rerollRes = await manager.rerollTowerStarters({
      userId,
      choiceId: firstChoice.choiceId,
    });
    expect(validNames.has(rerollRes.towerRun.pendingChoices[0].preview.nature)).toBe(true);

    const starterChoices = rerollRes.towerRun.pendingChoices.slice(0, 4);
    const pickRes = await manager.pickTowerChoice({
      userId,
      choiceIds: starterChoices.map((c) => c.choiceId),
    });
    expect(pickRes.towerRun.party).toHaveLength(4);
    for (let i = 0; i < 4; i++) {
      expect(pickRes.towerRun.party[i].nature).toBe(starterChoices[i].preview.nature);
    }

    const saved = await storage.getPvEProfile(userId);
    for (let i = 0; i < 4; i++) {
      expect(saved.towerRun.party[i].customNature).toBe(starterChoices[i].preview.nature);
    }
  });

  it('atribui natureza aleatória oficial na Troca Misteriosa', async () => {
    const storage = createInMemoryStorage();
    const manager = new PvEManager({ storage });
    const userId = 'mystery-trade-nature-user';

    const started = await manager.startTowerRun({ userId, format: 'doubles' });
    await manager.pickTowerChoice({
      userId,
      choiceIds: started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId),
    });

    const profile = await storage.getPvEProfile(userId);
    const run = profile.towerRun;
    run.phase = 'reward_draft';
    run.currentFloor = 2;
    run.floorsCleared = 1;
    run.coins = 200;
    run.specialEventStock = {
      key: `${run.runId}:${run.currentFloor}:${run.floorsCleared}`,
      type: 'mystery_trade',
      resolved: false,
      resolvedSummary: null,
      tradeResult: null,
      pacts: [],
      forgeOutputs: [],
    };
    await storage.savePvEProfile(profile);

    const resTrade = await manager.resolveTowerSpecialEvent({ userId, partyIndex: 0 });
    expect(resTrade.ok).toBe(true);
    expect(resTrade.eventType).toBe('mystery_trade');

    const validNames = new Set(TOWER_NATURES_LIST.map((n) => n.name));
    const afterProfile = await storage.getPvEProfile(userId);
    expect(validNames.has(afterProfile.towerRun.party[0].customNature)).toBe(true);
    expect(resTrade.towerRun.party[0].nature).toBe(afterProfile.towerRun.party[0].customNature);
  });

  it('aplica aumento silencioso de ~10% no ouro das batalhas por dificuldade sem alterar getTowerCoinsRewardForFloor', () => {
    for (const floor of [1, 3, 5, 8, 10, 12, 15]) {
      const isMilestone = floor === 5 || floor === 10 || floor === 15;
      const rawBase = getTowerCoinsRewardForFloor(floor, isMilestone);
      const expectedBase = Math.round(rawBase * 1.1);

      expect(getTowerCoinsRewardForTier(floor, isMilestone, 'normal')).toBe(expectedBase);
      expect(getTowerCoinsRewardForTier(floor, isMilestone, 'easy')).toBe(
        Math.max(15, Math.round(expectedBase * 0.8))
      );
      expect(getTowerCoinsRewardForTier(floor, isMilestone, 'hard')).toBe(
        Math.round(expectedBase * 1.35)
      );
    }
  });
});
