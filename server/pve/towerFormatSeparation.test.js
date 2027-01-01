import { describe, expect, it } from 'vitest';
import { getDailyTowerSummary, getTowerFloorMeta } from './pveCatalog.js';
import {
  buildRoguelikeBossForFloor,
  buildTowerRouteGraph,
  getTowerDailySeedKey,
  rollSelectiveRandomChoices,
  rollTowerShopItems,
} from './roguelikeTowerEngine.js';
import { PvEManager } from './pveManager.js';
import { createShowdownLocalServer } from '../showdownLocalServer.js';

function createMemoryStorage() {
  const profiles = new Map();
  return {
    async getPvEProfile(userId) {
      return profiles.get(userId) || null;
    },
    async savePvEProfile(profile) {
      profiles.set(profile.userId, profile);
      return profile;
    },
    async getPvEProfilesForUsers(userIds) {
      return userIds.map((id) => profiles.get(id)).filter(Boolean);
    },
    async getPvEDailyEntry() {
      return null;
    },
    async getPvEDailyEntriesForUsers() {
      return [];
    },
    async savePvEDailyEntry() {},
    async getAcceptedFriendsForUser() {
      return [];
    },
    async getAllUsers() {
      return [];
    },
  };
}

describe('Torre Singles vs Torre Doubles — separação completa', () => {
  const sampleDate = '2026-12-18';

  it('usa temas diários e chefes de andar distintos entre Singles e Doubles no mesmo dia', () => {
    const singlesSummary = getDailyTowerSummary(sampleDate, 'singles');
    const doublesSummary = getDailyTowerSummary(sampleDate, 'doubles');

    expect(singlesSummary.themeName).not.toBe(doublesSummary.themeName);
    expect(singlesSummary.singlesThemeName).toBe(singlesSummary.themeName);
    expect(singlesSummary.doublesThemeName).toBe(doublesSummary.themeName);
    expect(doublesSummary.singlesThemeName).toBe(singlesSummary.themeName);
    expect(doublesSummary.doublesThemeName).toBe(doublesSummary.themeName);

    let differentBossFloors = 0;
    for (let floor = 1; floor <= 15; floor += 1) {
      const sMeta = getTowerFloorMeta(floor, sampleDate, 'singles');
      const dMeta = getTowerFloorMeta(floor, sampleDate, 'doubles');
      if (sMeta.bossName !== dMeta.bossName) {
        differentBossFloors += 1;
      }
    }
    expect(differentBossFloors).toBe(15);
  });

  it('gera mapas de 15 andares e elencos inimigos distintos para Singles e Doubles no mesmo dia', () => {
    const singlesSeed = getTowerDailySeedKey(sampleDate, 'singles');
    const doublesSeed = getTowerDailySeedKey(sampleDate, 'doubles');
    expect(singlesSeed).not.toBe(doublesSeed);

    const singlesGraph = buildTowerRouteGraph({ seedKey: singlesSeed, totalFloors: 15 });
    const doublesGraph = buildTowerRouteGraph({ seedKey: doublesSeed, totalFloors: 15 });

    const serializeGraph = (graph) =>
      graph.map((row) =>
        row.lanes.map((l) => `${l.nodeKind}:${l.division}:${l.nextLanes.join(',')}`).join('|')
      );
    expect(serializeGraph(singlesGraph)).not.toEqual(serializeGraph(doublesGraph));

    let differentEnemyFloors = 0;
    for (let floor = 1; floor <= 15; floor += 1) {
      const sBoss = buildRoguelikeBossForFloor({
        floorNumber: floor,
        format: 'singles',
        seedKey: singlesSeed,
      });
      const dBoss = buildRoguelikeBossForFloor({
        floorNumber: floor,
        format: 'doubles',
        seedKey: doublesSeed,
      });
      if (
        sBoss.preview.map((p) => p.species).join(',') !==
        dBoss.preview.map((p) => p.species).join(',')
      ) {
        differentEnemyFloors += 1;
      }
    }
    expect(differentEnemyFloors).toBe(15);
  });

  it('curadoria de loja separa itens de Singles (Heavy-Duty Boots/Red Card) e Doubles (Clear Amulet/Covert Cloak/Safety Goggles)', () => {
    const singlesItems = new Set();
    const doublesItems = new Set();

    for (let i = 0; i < 40; i += 1) {
      for (const item of rollTowerShopItems({
        floorNumber: 6,
        format: 'singles',
        seedKey: `shop-sep-s-${i}`,
        count: 6,
      })) {
        singlesItems.add(item.name);
      }
      for (const item of rollTowerShopItems({
        floorNumber: 6,
        format: 'doubles',
        seedKey: `shop-sep-d-${i}`,
        count: 6,
      })) {
        doublesItems.add(item.name);
      }
    }

    expect(singlesItems.has('Clear Amulet')).toBe(false);
    expect(singlesItems.has('Covert Cloak')).toBe(false);
    expect(singlesItems.has('Safety Goggles')).toBe(false);

    expect(doublesItems.has('Heavy-Duty Boots')).toBe(false);
    expect(doublesItems.has('Red Card')).toBe(false);
  });

  it('usa arquétipos iniciais próprios de Singles (Hazards/Pivot/Prioridade) em vez de Trick Room/Tailwind/Fake Out', () => {
    const singlesMoves = new Set();
    const doublesMoves = new Set();
    const singlesPicks = [];
    const doublesPicks = [];

    for (let i = 0; i < 12; i += 1) {
      const s = rollSelectiveRandomChoices({
        party: [],
        floorNumber: 1,
        format: 'singles',
        seedKey: `starter-sep-${i}`,
        count: 6,
        useStarterArchetypes: true,
        requireEvolution: true,
      });
      const d = rollSelectiveRandomChoices({
        party: [],
        floorNumber: 1,
        format: 'doubles',
        seedKey: `starter-sep-${i}`,
        count: 6,
        useStarterArchetypes: true,
        requireEvolution: true,
      });
      singlesPicks.push(s.map((c) => c.lineId).join(','));
      doublesPicks.push(d.map((c) => c.lineId).join(','));
      s.forEach((c) => (c.preview?.moves || []).forEach((m) => singlesMoves.add(m)));
      d.forEach((c) => (c.preview?.moves || []).forEach((m) => doublesMoves.add(m)));
    }

    expect(singlesPicks).not.toEqual(doublesPicks);
    const hasSinglesStaple =
      singlesMoves.has('Stealth Rock') ||
      singlesMoves.has('Spikes') ||
      singlesMoves.has('U-turn') ||
      singlesMoves.has('Volt Switch') ||
      singlesMoves.has('Flip Turn') ||
      singlesMoves.has('Quick Attack') ||
      singlesMoves.has('Aqua Jet') ||
      singlesMoves.has('Ice Shard');
    expect(hasSinglesStaple).toBe(true);
    expect(doublesMoves.has('Trick Room') || doublesMoves.has('Tailwind') || doublesMoves.has('Fake Out')).toBe(true);
  });

  it('PvEManager entrega runs ativas de Singles e Doubles com tema, mapa e treinadores distintos no mesmo dia', async () => {
    const storage = createMemoryStorage();
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });

    const sStart = await manager.startTowerRun({ userId: 'u-s', format: 'singles' });
    await manager.pickTowerChoice({
      userId: 'u-s',
      choiceIds: sStart.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId),
    });
    const dStart = await manager.startTowerRun({ userId: 'u-d', format: 'doubles' });
    await manager.pickTowerChoice({
      userId: 'u-d',
      choiceIds: dStart.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId),
    });

    const sRun = (await manager.getOverviewForUser('u-s', 'SPlayer')).tower.activeRun;
    const dRun = (await manager.getOverviewForUser('u-d', 'DPlayer')).tower.activeRun;

    expect(sRun.themeName).not.toBe(dRun.themeName);
    expect(sRun.enemyOptions.map((o) => o.trainerName)).not.toEqual(
      dRun.enemyOptions.map((o) => o.trainerName)
    );
    expect(
      sRun.mapNodes.map((n) => n.lanes.map((l) => `${l.nodeKind}:${l.division}`).join('|'))
    ).not.toEqual(
      dRun.mapNodes.map((n) => n.lanes.map((l) => `${l.nodeKind}:${l.division}`).join('|'))
    );
  });
});
