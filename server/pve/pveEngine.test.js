import { describe, expect, it } from 'vitest';
import showdownPkg from 'pokemon-showdown';
const { BattleStream, Dex, Teams } = showdownPkg;
import {
  CompetitiveBattleAI,
  estimateExpectedDamageFrac,
  getGuaranteedSpeciesAbilityId,
  getTypeEffectiveness,
  PvEBattleStateTracker,
} from './battleAiEngine.js';
import {
  computeNextStreak,
  getDailyChallengeForDate,
  getDailyTowerSummary,
  getTowerFloorMeta,
  getWeeklyTowerSummary,
  parseTeamPreviewSummary,
  ROGUELIKE_AUGMENTS_DOUBLES_FORMAT,
  ROGUELIKE_AUGMENTS_SINGLES_FORMAT,
  ROGUELIKE_DOUBLES_FORMAT,
  ROGUELIKE_SINGLES_FORMAT,
} from './pveCatalog.js';
import {
  applyAugmentImmediateEffects,
  applyBossAugmentToMembers,
  BOSS_AUGMENT_CATALOG,
  computeAugmentModifiers,
  getBossAugmentForFloor,
  PLAYER_AUGMENT_CATALOG,
} from './towerAugments.js';
import {
  auditPvESetCoherence,
  enforceFormatProtectAndSupportMoves,
  getMegaFormInfoForItem,
  isBadAutoMoveForSpecies,
  isMegaStoneItem,
  isSpecificSinglesProtectBuild,
  NO_PROTECT_ITEMS,
} from './pveSetRules.js';
import { PvEManager } from './pveManager.js';
import {
  createShowdownLocalServer,
  validateTeamAgainstFormat,
} from '../showdownLocalServer.js';
import {
  BALANCED_POKEMON_POOL,
  formatEntryToPokePasteBlock,
  generateDailyBalancedMatchup,
  getMegaBuildOverrideForForm,
  getMovesetVariantsForPoolEntry,
  MEGA_BUILD_OVERRIDES,
} from './balancedRandomTeamBuilder.js';
import {
  advancePartyEvolutions,
  areMonoTypesIncompatible,
  buildMemberPreview,
  buildRoguelikeBossForFloor,
  buildRoguelikePartyPokePaste,
  buildRoguelikePartyPreviews,
  buildTowerRouteGraph,
  detectTeamMonoType,
  findBossMegaStoneForSpecies,
  getBuildForMember,
  getCuratedShopMovesForMember,
  getEvolutionLine,
  getEvolutionStageRequirement,
  getLearnsetMoveIdsForSpecies,
  getPlayerLineMinFloor,
  getSignatureMovesForFinalSpecies,
  getSpeciesDexKey,
  getTowerItemSellValue,
  hasEvolutionLine,
  isMegaStoneCompatibleWithMember,
  isMoveLegalForSpecies,
  isRareLegendaryLine,
  isRestrictedLegendaryLine,
  ROGUELIKE_EVOLUTION_LINES,
  rollSelectiveRandomChoices,
  rollTowerMegaEventForFloor,
  rollTowerShopItems,
  TOWER_ENEMY_EXTRA_LINES,
  TOWER_EV_KITS,
  TOWER_EVENT_CATALOG,
  TOWER_EVENT_DEBUFF_TYPES,
  TOWER_ITEMLESS_SENTINEL,
  TOWER_MEGA_STONES,
  TOWER_SHOP_COSTS,
  TOWER_SHOP_ITEMS,
  TOWER_SHOP_STOCK_SIZE,
  TOWER_SIGNATURE_ITEMS,
} from './roguelikeTowerEngine.js';

describe('PvE Engine, Daily 3-Rentals & Roguelike Tower Integration', () => {
  it('todos os Pokémon do pool aleatório balanceado têm builds válidas em Singles e Doubles VGC', () => {
    expect(BALANCED_POKEMON_POOL.length).toBeGreaterThanOrEqual(45);
    const singlesFmt = 'gen9customgame@@@Species Clause,Sleep Clause Mod,OHKO Clause,Evasion Clause';
    const doublesFmt =
      'gen9doublescustomgame@@@Species Clause,Item Clause=1,Picked Team Size=4,Adjust Level=50';

    for (const entry of BALANCED_POKEMON_POOL) {
      const singlesPaste = formatEntryToPokePasteBlock(entry, 'singles', entry.singles.item);
      const singlesProblems = validateTeamAgainstFormat(singlesPaste, singlesFmt);
      expect(singlesProblems, `Singles inválido para ${entry.species}`).toEqual([]);
    }

    const uniqueTestItems = ['Focus Sash', 'Sitrus Berry', 'Leftovers', 'Life Orb'];
    const pendingDoubles = [...BALANCED_POKEMON_POOL];
    while (pendingDoubles.length > 0) {
      const slice = [];
      const usedBase = new Set();
      for (let j = 0; j < pendingDoubles.length && slice.length < 4; ) {
        const cand = pendingDoubles[j];
        const baseKey = Dex.toID(Dex.species.get(cand.species).baseSpecies || cand.species);
        if (!usedBase.has(baseKey)) {
          slice.push(cand);
          usedBase.add(baseKey);
          pendingDoubles.splice(j, 1);
        } else {
          j += 1;
        }
      }
      for (const fallback of BALANCED_POKEMON_POOL) {
        if (slice.length >= 4) break;
        const baseKey = Dex.toID(Dex.species.get(fallback.species).baseSpecies || fallback.species);
        if (!usedBase.has(baseKey)) {
          slice.push(fallback);
          usedBase.add(baseKey);
        }
      }
      const doublesPaste = slice
        .map((entry, idx) => {
          const reqItem = Dex.species.get(entry.species)?.requiredItem || null;
          return formatEntryToPokePasteBlock(entry, 'doubles', reqItem || uniqueTestItems[idx]);
        })
        .join('\n\n');
      const doublesProblems = validateTeamAgainstFormat(doublesPaste, doublesFmt);
      expect(
        doublesProblems,
        `Doubles inválido para lote ${slice.map((s) => s.species).join(', ')}`
      ).toEqual([]);
    }

    // Verifica que o gerador diário cria 1 oponente + 3 opções de equipe emprestada distintas e válidas
    const matchup = generateDailyBalancedMatchup({
      seedKey: 'test-daily-3-rentals-2026',
      format: 'doubles',
      rentalCount: 3,
    });
    expect(matchup.rentalOptions).toHaveLength(3);
    expect(validateTeamAgainstFormat(matchup.opponentTeamPaste, doublesFmt)).toEqual([]);

    const oppNames = new Set(
      matchup.opponentTeamPaste.split('\n\n').map((b) => b.split('@')[0].trim())
    );
    expect(oppNames.size).toBe(6);

    const rentalSignatures = new Set();
    for (const opt of matchup.rentalOptions) {
      expect(validateTeamAgainstFormat(opt.pokePasteText, doublesFmt)).toEqual([]);
      expect(Math.abs(matchup.opponentPower - opt.totalPower)).toBeLessThanOrEqual(1);
      const names = opt.pokePasteText.split('\n\n').map((b) => b.split('@')[0].trim());
      expect(names).toHaveLength(6);
      for (const n of names) {
        expect(oppNames.has(n)).toBe(false);
      }
      rentalSignatures.add(names.slice().sort().join(','));
    }
    expect(rentalSignatures.size).toBe(3);
  });

  it('TODAS as linhas evolutivas da Torre Roguelike (Base, Intermediário e Final) são 100% válidas em Singles e Doubles', () => {
    expect(ROGUELIKE_EVOLUTION_LINES.length).toBeGreaterThanOrEqual(531);

    for (const line of ROGUELIKE_EVOLUTION_LINES) {
      for (let stageIdx = 0; stageIdx < line.stages.length; stageIdx++) {
        const stage = line.stages[stageIdx];
        const singlesPaste = buildRoguelikePartyPokePaste(
          [{ lineId: line.lineId, stageIndex: stageIdx, battlesWon: 0 }],
          'singles'
        );
        const singlesProblems = validateTeamAgainstFormat(singlesPaste, ROGUELIKE_SINGLES_FORMAT);
        expect(
          singlesProblems,
          `Roguelike Singles inválido: ${line.lineId} stage ${stageIdx} (${stage.species})`
        ).toEqual([]);

        const lineDexKey = getSpeciesDexKey(line.stages[0].species);
        const fillerLineIds = ROGUELIKE_EVOLUTION_LINES.filter(
          (other) => other.lineId !== line.lineId && getSpeciesDexKey(other.stages[0].species) !== lineDexKey
        )
          .slice(0, 3)
          .map((other) => other.lineId);
        const doublesPaste = buildRoguelikePartyPokePaste(
          [
            { lineId: line.lineId, stageIndex: stageIdx, battlesWon: 0 },
            ...fillerLineIds.map((id) => ({ lineId: id, stageIndex: 0, battlesWon: 0 })),
          ],
          'doubles'
        );
        const doublesProblems = validateTeamAgainstFormat(doublesPaste, ROGUELIKE_DOUBLES_FORMAT);
        expect(
          doublesProblems,
          `Roguelike Doubles inválido: ${line.lineId} stage ${stageIdx} (${stage.species})`
        ).toEqual([]);
      }
    }

    // Valida escalonamento dos chefes dos andares 1..15 em ambos formatos (4v4 -> 5v5 -> 6v6)
    for (let floor = 1; floor <= 15; floor++) {
      for (const fmt of ['singles', 'doubles']) {
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: fmt,
          seedKey: 'weekly-tower-2026-W51',
        });
        const expectedSize = Math.min(6, Math.max(4, floor + 3));
        expect(boss.teamSize).toBe(expectedSize);
        const showdownFmt = fmt === 'doubles' ? ROGUELIKE_DOUBLES_FORMAT : ROGUELIKE_SINGLES_FORMAT;
        expect(
          validateTeamAgainstFormat(boss.pokePasteText, showdownFmt),
          `Chefe Andar ${floor} (${fmt})`
        ).toEqual([]);
      }
    }
  }, 20000);

  it('getDailyChallengeForDate gera 3 opções emprestadas aleatórias por usuário e alterna entre dias', () => {
    const singlesU1 = getDailyChallengeForDate('2026-12-17', 'singles', 'user-alpha');
    const singlesU2 = getDailyChallengeForDate('2026-12-17', 'singles', 'user-beta');
    const doublesDay = getDailyChallengeForDate('2026-12-17', 'doubles', 'user-alpha');

    expect(singlesU1.rentalOptions).toHaveLength(3);
    expect(singlesU2.rentalOptions).toHaveLength(3);
    expect(doublesDay.rentalOptions).toHaveLength(3);
    expect(singlesU1.opponentPreview).toHaveLength(6);
    expect(doublesDay.opponentPreview).toHaveLength(6);

    // Oponente do dia é igual para ambos usuários, mas as 3 equipes emprestadas mudam por usuário
    expect(singlesU1.opponentTeamPaste).toBe(singlesU2.opponentTeamPaste);
    const u1Sig = singlesU1.rentalOptions.map((o) => o.pokePasteText).join('||');
    const u2Sig = singlesU2.rentalOptions.map((o) => o.pokePasteText).join('||');
    expect(u1Sig).not.toBe(u2Sig);

    const nextDayDoubles = getDailyChallengeForDate('2026-12-18', 'doubles', 'user-alpha');
    expect(nextDayDoubles.opponentTeamPaste).not.toBe(doublesDay.opponentTeamPaste);
    expect(nextDayDoubles.rentalOptions[0].pokePasteText).not.toBe(
      doublesDay.rentalOptions[0].pokePasteText
    );
  });

  it('Torre Roguelike rotaciona tema, chefes e escalações todo dia e sem Protect nos times da IA', () => {
    const dayA = getDailyTowerSummary('2026-12-17');
    const dayB = getDailyTowerSummary('2026-12-18');
    expect(dayA.dateKey).toBe('2026-12-17');
    expect(dayB.dateKey).toBe('2026-12-18');
    expect(dayA.themeName).not.toBe(dayB.themeName);
    expect(dayA.dateRangeLabel).not.toBe(dayB.dateRangeLabel);
    expect(dayA.resetLabel).toMatch(/todos os dias/i);

    const metaA = getTowerFloorMeta(1, '2026-12-17');
    const metaB = getTowerFloorMeta(1, '2026-12-18');
    expect(metaA.bossName).not.toBe(metaB.bossName);

    const bossA = buildRoguelikeBossForFloor({
      floorNumber: 1,
      format: 'doubles',
      seedKey: 'daily-tower-2026-12-17',
    });
    const bossASingles = buildRoguelikeBossForFloor({
      floorNumber: 1,
      format: 'singles',
      seedKey: 'daily-tower-2026-12-17',
    });
    const bossB = buildRoguelikeBossForFloor({
      floorNumber: 1,
      format: 'doubles',
      seedKey: 'daily-tower-2026-12-18',
    });
    // Singles e Doubles possuem elencos distintos mesmo no mesmo dia
    expect(bossA.preview.map((p) => p.species)).not.toEqual(
      bossASingles.preview.map((p) => p.species)
    );
    // Troca o elenco global no dia seguinte
    expect(bossA.pokePasteText).not.toBe(bossB.pokePasteText);

    // ZERO Protect em todos os 15 andares da IA (Singles e Doubles)
    for (let floor = 1; floor <= 15; floor++) {
      for (const fmt of ['singles', 'doubles']) {
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: fmt,
          seedKey: 'daily-tower-2026-12-18',
        });
        expect(boss.pokePasteText).not.toMatch(/^\-\s*(Protect|Detect)\s*$/mi);
        for (const mon of boss.preview) {
          expect(
            mon.moves.map((m) => m.toLowerCase()),
            `Protect encontrado no Chefe Andar ${floor} (${fmt}) - ${mon.species}`
          ).not.toContain('protect');
        }
      }
    }

    // ZERO Protect nos times adversários da IA do Desafio Diário (Singles e Doubles)
    for (const fmt of ['singles', 'doubles']) {
      for (const dateKey of ['2026-12-17', '2026-12-18', '2026-12-19']) {
        const daily = getDailyChallengeForDate(dateKey, fmt, 'user-check');
        expect(daily.opponentTeamPaste).not.toMatch(/^\-\s*(Protect|Detect)\s*$/mi);
        for (const mon of daily.opponentPreview) {
          expect(
            mon.moves.map((m) => m.toLowerCase()),
            `Protect encontrado no oponente IA Diário ${dateKey} (${fmt}) - ${mon.species}`
          ).not.toContain('protect');
        }
      }
    }
  });

  it('random seletivo nunca repete linhas da equipe e entrega 3 opções distintas', () => {
    const party = [
      { lineId: 'trapinch', stageIndex: 0, battlesWon: 0 },
      { lineId: 'shellos', stageIndex: 0, battlesWon: 0 },
    ];
    const choices = rollSelectiveRandomChoices({
      party,
      floorNumber: 5,
      format: 'doubles',
      seedKey: 'selective-test',
      count: 3,
    });
    expect(choices).toHaveLength(3);
    const choiceIds = new Set(choices.map((c) => c.lineId));
    expect(choiceIds.size).toBe(3);
    expect(choiceIds.has('trapinch')).toBe(false);
    expect(choiceIds.has('shellos')).toBe(false);
  });

  it('computeNextStreak progride corretamente em dias consecutivos e reseta após falha', () => {
    const s1 = computeNextStreak(
      { currentStreak: 0, bestStreak: 0, lastDailyWinDate: null },
      '2026-12-16'
    );
    expect(s1.currentStreak).toBe(1);
    expect(s1.incremented).toBe(true);

    const s2 = computeNextStreak(s1, '2026-12-17');
    expect(s2.currentStreak).toBe(2);
    expect(s2.bestStreak).toBe(2);

    const sSameDay = computeNextStreak(s2, '2026-12-17');
    expect(sSameDay.currentStreak).toBe(2);
    expect(sSameDay.incremented).toBe(false);

    const sGap = computeNextStreak(s2, '2026-12-20');
    expect(sGap.currentStreak).toBe(1);
    expect(sGap.bestStreak).toBe(2);
  });

  it('motor de IA respeita imunidades e evita fogo amigo em Doubles', () => {
    expect(getTypeEffectiveness('Ice', ['Dragon', 'Ground'])).toBe(4);
    expect(getTypeEffectiveness('Ground', ['Flying'])).toBe(0);

    const tracker = new PvEBattleStateTracker('p2');
    const dmgIntoLevitate = estimateExpectedDamageFrac({
      moveId: 'earthquake',
      attacker: { species: 'Garchomp', level: 100, hpFrac: 1, boosts: {} },
      attackerStats: { hp: 357, atk: 359, def: 226, spa: 176, spd: 206, spe: 333 },
      defender: { species: 'Rotom-Wash', level: 100, hpFrac: 1, revealedAbility: 'Levitate', boosts: {} },
      defenderStats: { hp: 304, atk: 149, def: 344, spa: 246, spd: 251, spe: 208 },
      defenderSideConditions: {},
      tracker,
    });
    expect(dmgIntoLevitate.frac).toBe(0);

    const ai = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 99 });
    ai.observeProtocol([
      '|gametype|doubles',
      '|switch|p1a: Incineroar|Incineroar, L50|100/100',
      '|switch|p1b: Rillaboom|Rillaboom, L50|100/100',
      '|switch|p2a: Garchomp|Garchomp, L50|100/100',
      '|switch|p2b: Heatran|Heatran, L50|100/100',
      '|turn|1',
    ]);
    const choice = ai.chooseAction({
      active: [
        {
          moves: [
            { move: 'Earthquake', id: 'earthquake', target: 'allAdjacent' },
            { move: 'Stomping Tantrum', id: 'stompingtantrum', target: 'normal' },
          ],
        },
        {
          moves: [
            { move: 'Heat Wave', id: 'heatwave', target: 'allAdjacentFoes' },
            { move: 'Protect', id: 'protect', target: 'self' },
          ],
        },
      ],
      side: {
        pokemon: [
          {
            details: 'Garchomp, L50',
            condition: '183/183',
            active: true,
            stats: { atk: 182, def: 115, spa: 90, spd: 105, spe: 169 },
            moves: ['earthquake', 'stompingtantrum'],
            baseAbility: 'roughskin',
            item: 'lifeorb',
            teraType: 'Ground',
          },
          {
            details: 'Heatran, L50',
            condition: '198/198',
            active: true,
            stats: { atk: 99, def: 126, spa: 200, spd: 126, spe: 97 },
            moves: ['heatwave', 'protect'],
            baseAbility: 'flashfire',
            item: 'leftovers',
            teraType: 'Grass',
          },
        ],
      },
    });
    expect(choice).not.toBe('move 1, move 1');
  });

  it('ciclo completo: Desafio Diário (Opção 2) + Torre Roguelike 2v2 em Doubles e Singles no BattleStream + placar por Streak', async () => {
    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const dailyEntries = new Map();

    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async getPvEProfilesForUsers(uids) {
        return uids.map((u) => profiles.get(u)).filter(Boolean);
      },
      async savePvEProfile(p) {
        profiles.set(p.userId, p);
      },
      async getPvEDailyEntry(uid, dk) {
        return dailyEntries.get(`${uid}__${dk}`) || null;
      },
      async getPvEDailyEntriesForUsers(uids, dk) {
        return uids.map((u) => dailyEntries.get(`${u}__${dk}`)).filter(Boolean);
      },
      async savePvEDailyEntry(e) {
        dailyEntries.set(`${e.userId}__${e.dateKey}`, e);
      },
      async getAcceptedFriendsForUser(uid) {
        return uid === 'u1' ? [{ userId: 'u-friend', username: 'cynthia' }] : [];
      },
      async getAllUsers() {
        return [
          { userId: 'u1', username: 'TreinadorTeste' },
          { userId: 'u-friend', username: 'cynthia' },
          { userId: 'u-stranger', username: 'red' },
        ];
      },
    };

    const today = getDailyChallengeForDate().dateKey;
    await storage.savePvEProfile({
      userId: 'u-friend',
      currentStreak: 5,
      bestStreak: 7,
      lastDailyWinDate: today,
      bestTowerFloor: 4,
    });
    await storage.savePvEProfile({
      userId: 'u-stranger',
      currentStreak: 99,
      bestStreak: 99,
      lastDailyWinDate: today,
    });

    const manager = new PvEManager({
      showdownLocalServer: localServer,
      storage,
      aiDecisionDelayMs: 0,
    });

    async function playFullBattleToEnd(roomId) {
      const room = localServer.rooms.get(roomId);
      expect(room).toBeTruthy();
      const p1Bot = new CompetitiveBattleAI({ side: 'p1', difficulty: 'tactical', seed: 777 });

      const deadline = Date.now() + 12000;
      let lastRqid = 0;
      let seenChunks = 0;

      while (!room.ended && Date.now() < deadline) {
        while (seenChunks < room.rawUpdateChunks.length) {
          p1Bot.observeProtocol(room.rawUpdateChunks[seenChunks]);
          seenChunks += 1;
        }
        const rawReq = room.lastRequest.p1;
        if (rawReq && rawReq.startsWith('|request|')) {
          const parsed = JSON.parse(rawReq.slice('|request|'.length));
          if (parsed && !parsed.wait && parsed.rqid !== lastRqid) {
            lastRqid = parsed.rqid;
            const cmd = p1Bot.chooseAction(parsed) || 'default';
            await Promise.resolve(room.stream.write(`>p1 ${cmd}`));
          }
        }
        await new Promise((r) => setTimeout(r, 15));
      }

      expect(room.ended).toBe(true);
      await new Promise((r) => setTimeout(r, 40));
    }

    // 1. Desafio Diário com Opção 2 (índice 1) em Singles
    const dailySession = await manager.startSession({
      userId: 'u1',
      username: 'TreinadorTeste',
      mode: 'daily',
      format: 'singles',
      rentalOptionIndex: 1,
    });
    expect(dailySession.teamName).toContain('Opção 2');
    await playFullBattleToEnd(dailySession.battleRoomId);
    const dailyStatus = manager.getSessionStatus(dailySession.sessionId, { userId: 'u1' });
    expect(dailyStatus.isCompleted).toBe(true);
    expect(dailyStatus.resultSummary.scoreBreakdown).toBeNull();

    // 2. Torre Roguelike: 6 Base sorteados por usuário -> escolhe 4 -> 4v4 no Andar 1 contra IA global!
    const startRunU1 = await manager.startTowerRun({ userId: 'u1', format: 'doubles' });
    const startRunU2 = await manager.startTowerRun({ userId: 'u-friend', format: 'singles' });
    expect(startRunU1.towerRun.phase).toBe('drafting_starter');
    expect(startRunU1.towerRun.starterTarget).toBe(4);
    expect(startRunU1.towerRun.pendingChoices).toHaveLength(6);
    expect(startRunU2.towerRun.pendingChoices).toHaveLength(6);

    // Cada usuário recebe um sorteio distinto de 6 Pokémon Base
    const poolU1 = startRunU1.towerRun.pendingChoices.map((c) => c.lineId).sort().join(',');
    const poolU2 = startRunU2.towerRun.pendingChoices.map((c) => c.lineId).sort().join(',');
    expect(poolU1).not.toBe(poolU2);

    // Escolhe 4 de 6 Pokémon Base de uma vez e vai direto para o Andar 1 (4v4)
    const chosenFourIds = startRunU1.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    const picked = await manager.pickTowerChoice({
      userId: 'u1',
      choiceIds: chosenFourIds,
    });
    const pickedU2 = await manager.pickTowerChoice({
      userId: 'u-friend',
      choiceIds: startRunU2.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId),
    });
    expect(picked.towerRun.phase).toBe('ready');
    expect(picked.towerRun.party).toHaveLength(4);
    expect(picked.towerRun.enemyOptions).toHaveLength(3);
    expect(picked.towerRun.enemyOptions[1].teamSize).toBe(4);

    // Singles e Doubles têm rotas, treinadores e elencos inimigos próprios no mesmo dia
    expect(picked.towerRun.enemyOptions.map((o) => o.trainerName)).not.toEqual(
      pickedU2.towerRun.enemyOptions.map((o) => o.trainerName)
    );
    expect(picked.towerRun.enemyOptions.map((o) => o.keySprites.map((s) => s.species))).not.toEqual(
      pickedU2.towerRun.enemyOptions.map((o) => o.keySprites.map((s) => s.species))
    );

    const towerSession = await manager.startSession({
      userId: 'u1',
      username: 'TreinadorTeste',
      mode: 'tower',
    });
    await playFullBattleToEnd(towerSession.battleRoomId);
    const towerStatus = manager.getSessionStatus(towerSession.sessionId, { userId: 'u1' });
    expect(towerStatus.isCompleted).toBe(true);
    expect(towerStatus.resultSummary.tower).toBeTruthy();

    // Verifica que overview traz rotação diária da Torre e ranking restrito ao usuário e amigos aceitos
    const overview = await manager.getOverviewForUser('u1', 'TreinadorTeste');
    expect(overview.tower.weekly).toBeTruthy();
    expect(overview.tower.weekly.weekKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(overview.friendsLeaderboard[0].userId).toBe('u-friend');
    expect(overview.friendsLeaderboard[0].currentStreak).toBe(5);
    expect(overview.friendsLeaderboard.map((r) => r.userId)).toEqual(['u-friend', 'u1']);
    expect(overview.friendsLeaderboard.some((r) => r.userId === 'u-stranger')).toBe(false);
  }, 25000);

  it('remove completamente Terastallization do PvE (regras, payloads, comandos e zero Tera Blast)', async () => {
    expect(ROGUELIKE_SINGLES_FORMAT).toContain('Terastal Clause');
    expect(ROGUELIKE_DOUBLES_FORMAT).toContain('Terastal Clause');

    // Nenhum moveset da Torre ou do Pool Balanceado pode conter Tera Blast
    for (const line of ROGUELIKE_EVOLUTION_LINES) {
      for (const stage of line.stages) {
        const variants = stage.branches ? Object.values(stage.branches) : [stage];
        for (const variant of variants) {
          for (const fmt of ['singlesSets', 'doublesSets']) {
            for (const set of variant[fmt] || []) {
              expect(
                set.moves.map((m) => m.toLowerCase()),
                `Tera Blast encontrado em ${variant.species} (${fmt})`
              ).not.toContain('tera blast');
            }
          }
        }
      }
    }
    for (const entry of BALANCED_POKEMON_POOL) {
      for (const fmt of ['singles', 'doubles']) {
        const variants = getMovesetVariantsForPoolEntry(entry, fmt);
        for (const set of variants) {
          expect(
            set.moves.map((m) => m.toLowerCase()),
            `Tera Blast encontrado no pool ${entry.species} (${fmt})`
          ).not.toContain('tera blast');
        }
      }
    }

    // Inicia batalha PvE real no Showdown local e verifica ausência de canTerastallize no |request|
    const localServer = createShowdownLocalServer({});
    const teamA = buildRoguelikePartyPokePaste(
      [{ lineId: 'trapinch', stageIndex: 2, battlesWon: 6 }],
      'singles'
    );
    const teamB = buildRoguelikePartyPokePaste(
      [{ lineId: 'growlithe-hisui', stageIndex: 1, battlesWon: 6 }],
      'singles'
    );
    const started = await localServer.startPvEBattle({
      format: ROGUELIKE_SINGLES_FORMAT,
      p1Nick: 'PlayerPvE',
      p2Nick: 'BossPvE',
      p1TeamPaste: teamA,
      p2TeamPaste: teamB,
    });
    const room = localServer.rooms.get(started.roomId);
    expect(room).toBeTruthy();
    const deadline = Date.now() + 5000;
    while (!room.lastRequest.p1 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(room.lastRequest.p1).toBeTruthy();
    const reqJson = JSON.parse(room.lastRequest.p1.slice('|request|'.length));
    expect(reqJson.active?.[0]?.canTerastallize).toBeUndefined();
    expect(reqJson.active?.[0]?.canTerastall).toBeUndefined();
    for (const p of reqJson.side?.pokemon || []) {
      expect(p.teraType).toBeUndefined();
    }

    // Enviar comando com terastallize deve ter o sufixo removido pelo servidor PvE
    const fakeClient = { userid: room.p1Id, nick: 'PlayerPvE', ws: { readyState: 1, OPEN: 1, send: () => {} }, rooms: new Set([room.roomId]) };
    localServer.handleRoomCommand(fakeClient, room.roomId, '/choose move 1 terastallize');
    await room.stream.write('>p2 move 1');
    await new Promise((r) => setTimeout(r, 80));
    const joinedLogs = room.publicLogs.join('\n');
    expect(joinedLogs).not.toContain('|-terastallize|');
  });

  it('todos os Pokémon da Torre e do Pool Balanceado possuem 2+ movesets distintos e legais', () => {
    for (const line of ROGUELIKE_EVOLUTION_LINES) {
      for (const stage of line.stages) {
        const variants = stage.branches ? Object.values(stage.branches) : [stage];
        for (const variant of variants) {
          const sp = Dex.species.get(variant.species);
          expect(sp.exists, `Espécie inválida: ${variant.species}`).toBe(true);
          const allowedAbilities = Object.values(sp.abilities);

          for (const key of ['singlesSets', 'doublesSets']) {
            const sets = variant[key];
            expect(sets.length, `${variant.species} ${key} precisa de >= 2 sets`).toBeGreaterThanOrEqual(2);
            const sigs = new Set();
            for (const set of sets) {
              expect(
                allowedAbilities,
                `Habilidade inválida ${set.ability} em ${variant.species}`
              ).toContain(set.ability);
              expect(set.moves).toHaveLength(4);
              for (const mv of set.moves) {
                expect(
                  isMoveLegalForSpecies(variant.species, mv),
                  `Golpe ilegal "${mv}" em ${variant.species} (${key})`
                ).toBe(true);
              }
              sigs.add(set.moves.slice().sort().join('|') + '@' + set.item);
            }
            expect(sigs.size, `${variant.species} ${key} precisa de variação real`).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }

    for (const entry of BALANCED_POKEMON_POOL) {
      for (const fmt of ['singles', 'doubles']) {
        const variants = getMovesetVariantsForPoolEntry(entry, fmt);
        expect(variants.length, `Pool ${entry.species} ${fmt} precisa de >= 2 sets`).toBeGreaterThanOrEqual(2);
        for (const set of variants) {
          expect(set.moves).toHaveLength(4);
          for (const mv of set.moves) {
            expect(
              isMoveLegalForSpecies(entry.species, mv),
              `Golpe ilegal "${mv}" no pool ${entry.species} (${fmt})`
            ).toBe(true);
          }
        }
      }
    }
  });

  it('IA reconhece habilidades únicas (Gastly -> Levitate), respeita ocultas e aprende por experiência durante toda a batalha', () => {
    // 1. Conhecimento público legítimo: Gastly só tem Levitate
    expect(getGuaranteedSpeciesAbilityId('Gastly')).toBe('levitate');
    expect(getGuaranteedSpeciesAbilityId('Rotom-Wash')).toBe('levitate');
    // Multi-habilidade: NÃO pode roubar info oculta antes da revelação
    expect(getGuaranteedSpeciesAbilityId('Bronzong')).toBeFalsy();
    expect(getGuaranteedSpeciesAbilityId('Gastrodon')).toBeFalsy();

    const aiGastly = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 42 });
    aiGastly.observeProtocol([
      '|gametype|singles',
      '|switch|p1a: Gastly|Gastly, L50|100/100',
      '|switch|p2a: Excadrill|Excadrill, L50|100/100',
      '|turn|1',
    ]);
    const vsGastly = aiGastly.chooseAction({
      active: [
        {
          moves: [
            { move: 'Earthquake', id: 'earthquake', target: 'allAdjacent' },
            { move: 'Iron Head', id: 'ironhead', target: 'normal' },
          ],
        },
      ],
      side: {
        pokemon: [
          {
            details: 'Excadrill, L50',
            condition: '185/185',
            active: true,
            stats: { atk: 187, def: 80, spa: 63, spd: 85, spe: 154 },
            moves: ['earthquake', 'ironhead'],
            baseAbility: 'sandrush',
            item: 'focussash',
          },
        ],
      },
    });
    // Deve escolher Iron Head (move 2), nunca Earthquake (move 1) contra Gastly
    expect(vsGastly).toBe('move 2');

    // 2. Aprendizado por experiência contra Bronzong (pode ter Levitate ou Heatproof)
    const aiLearn = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 42 });
    aiLearn.observeProtocol([
      '|gametype|singles',
      '|switch|p1a: Bronzong|Bronzong, L50|100/100',
      '|switch|p2a: Garchomp|Garchomp, L50|100/100',
      '|turn|1',
    ]);
    // Antes de descobrir Levitate, Earthquake parece forte contra Steel
    const reqVsBronzong = {
      active: [
        {
          moves: [
            { move: 'Earthquake', id: 'earthquake', target: 'allAdjacent' },
            { move: 'Crunch', id: 'crunch', target: 'normal' },
          ],
        },
      ],
      side: {
        pokemon: [
          {
            details: 'Garchomp, L50',
            condition: '183/183',
            active: true,
            stats: { atk: 182, def: 115, spa: 90, spd: 105, spe: 169 },
            moves: ['earthquake', 'crunch'],
            baseAbility: 'roughskin',
            item: 'lifeorb',
          },
        ],
      },
    };
    expect(aiLearn.chooseAction(reqVsBronzong)).toBe('move 1');

    // IA tenta Earthquake, erra por imunidade e aprende que este Bronzong tem Levitate
    aiLearn.observeProtocol([
      '|move|p2a: Garchomp|Earthquake|p1a: Bronzong',
      '|-immune|p1a: Bronzong|[from] ability: Levitate',
      '|turn|2',
      // Mesmo se Bronzong sair e voltar depois, a IA lembra durante toda a batalha!
      '|switch|p1a: Incineroar|Incineroar, L50|100/100',
      '|turn|3',
      '|switch|p1a: Bronzong|Bronzong, L50|100/100',
      '|turn|4',
    ]);
    expect(aiLearn.chooseAction(reqVsBronzong)).toBe('move 2');

    // 3. Aprendizado por cura/absorção (Gastrodon Storm Drain)
    const aiStorm = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 11 });
    aiStorm.observeProtocol([
      '|gametype|singles',
      '|switch|p1a: Gastrodon|Gastrodon, L50|100/100',
      '|switch|p2a: Milotic|Milotic, L50|100/100',
      '|turn|1',
      '|move|p2a: Milotic|Scald|p1a: Gastrodon',
      '|-ability|p1a: Gastrodon|Storm Drain|boost',
      '|-boost|p1a: Gastrodon|spa|1',
      '|turn|2',
    ]);
    const choiceVsGastrodon = aiStorm.chooseAction({
      active: [
        {
          moves: [
            { move: 'Scald', id: 'scald', target: 'normal' },
            { move: 'Ice Beam', id: 'icebeam', target: 'normal' },
          ],
        },
      ],
      side: {
        pokemon: [
          {
            details: 'Milotic, L50',
            condition: '202/202',
            active: true,
            stats: { atk: 72, def: 144, spa: 120, spd: 145, spe: 101 },
            moves: ['scald', 'icebeam'],
            baseAbility: 'competitive',
            item: 'leftovers',
          },
        ],
      },
    });
    expect(choiceVsGastrodon).toBe('move 2');
  });

  it('IA nunca combina Helping Hand + Protect/Status/Fake Out em Doubles e evita Protect sem sentido em Singles', () => {
    const aiDoubles = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 7 });
    aiDoubles.observeProtocol([
      '|gametype|doubles',
      '|switch|p1a: Garchomp|Garchomp, L50|100/100',
      '|switch|p1b: Arcanine|Arcanine, L50|100/100',
      '|switch|p2a: Clefairy|Clefairy, L50|100/100',
      '|switch|p2b: Flutter Mane|Flutter Mane, L50|100/100',
      '|turn|1',
    ]);
    const doublesChoice = aiDoubles.chooseAction({
      active: [
        {
          moves: [
            { move: 'Helping Hand', id: 'helpinghand', target: 'adjacentAlly' },
            { move: 'Dazzling Gleam', id: 'dazzlinggleam', target: 'allAdjacentFoes' },
          ],
        },
        {
          moves: [
            { move: 'Protect', id: 'protect', target: 'self' },
            { move: 'Moonblast', id: 'moonblast', target: 'normal' },
          ],
        },
      ],
      side: {
        pokemon: [
          {
            details: 'Clefairy, L50',
            condition: '177/177',
            active: true,
            stats: { atk: 58, def: 110, spa: 80, spd: 85, spe: 55 },
            moves: ['helpinghand', 'dazzlinggleam'],
            baseAbility: 'friendguard',
            item: 'eviolite',
          },
          {
            details: 'Flutter Mane, L50',
            condition: '131/131',
            active: true,
            stats: { atk: 67, def: 75, spa: 187, spd: 155, spe: 205 },
            moves: ['protect', 'moonblast'],
            baseAbility: 'protosynthesis',
            item: 'choicespecs',
          },
        ],
      },
    });
    // Helping Hand (move 1) jamais pode ser pareado com Protect (move 1)
    expect(doublesChoice).not.toMatch(/^move 1\b.*,\s*move 1\b/);

    // Singles: sem Leftovers/Wish/burn no alvo, IA ataca ao invés de spamar Protect
    const aiSingles = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 13 });
    aiSingles.observeProtocol([
      '|gametype|singles',
      '|switch|p1a: Scizor|Scizor, L50|100/100',
      '|switch|p2a: Arcanine|Arcanine, L50|100/100',
      '|turn|1',
    ]);
    const singlesChoice = aiSingles.chooseAction({
      active: [
        {
          moves: [
            { move: 'Protect', id: 'protect', target: 'self' },
            { move: 'Flare Blitz', id: 'flareblitz', target: 'normal' },
          ],
        },
      ],
      side: {
        pokemon: [
          {
            details: 'Arcanine, L50',
            condition: '165/165',
            active: true,
            stats: { atk: 162, def: 100, spa: 120, spd: 100, spe: 161 },
            moves: ['protect', 'flareblitz'],
            baseAbility: 'intimidate',
            item: 'lifeorb',
          },
        ],
      },
    });
    expect(singlesChoice).toBe('move 2');
  });

  it('evoluções ramificadas (Scyther -> Scizor/Kleavor), regra Andar 10+ 100% evoluído, loja 3/3 e sprites Hisui', async () => {
    // 1. Sprites Hisui e formas alternativas retornam spriteId exato do Showdown
    const hisuiChecks = [
      [{ lineId: 'growlithe-hisui', stageIndex: 1, battlesWon: 6 }, 'arcanine-hisui'],
      [{ lineId: 'oshawott', stageIndex: 2, battlesWon: 7 }, 'samurott-hisui'],
      [{ lineId: 'goomy', stageIndex: 2, branchId: 'goodra-hisui', battlesWon: 8 }, 'goodra-hisui'],
      [{ lineId: 'cyndaquil', stageIndex: 2, battlesWon: 7 }, 'typhlosion-hisui'],
      [{ lineId: 'zorua-hisui', stageIndex: 1, battlesWon: 6 }, 'zoroark-hisui'],
      [{ lineId: 'wooper-paldea', stageIndex: 0, battlesWon: 0 }, 'wooper-paldea'],
      [{ lineId: 'scyther', stageIndex: 1, branchId: 'kleavor', battlesWon: 6 }, 'kleavor'],
    ];
    for (const [member, expectedSpriteId] of hisuiChecks) {
      const preview = buildMemberPreview(member, 'singles');
      expect(preview.spriteId).toBe(expectedSpriteId);
      const paste = buildRoguelikePartyPokePaste([member], 'singles');
      const parsed = parseTeamPreviewSummary(paste);
      expect(parsed[0].spriteId).toBe(expectedSpriteId);
    }

    // 2. Andares 1-4 base, 5-9 pré-evoluções e Andar 10+: ZERO Pokémon não evoluídos nos chefes da IA
    for (let floor = 10; floor <= 15; floor++) {
      for (const fmt of ['singles', 'doubles']) {
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: fmt,
          seedKey: 'floor10-rule-check',
        });
        for (const mon of boss.preview) {
          const sp = Dex.species.get(mon.species);
          expect(
            sp.evos?.length || 0,
            `Boss Andar ${floor} (${fmt}) trouxe não evoluído: ${mon.species}`
          ).toBe(0);
        }

        const recruits = rollSelectiveRandomChoices({
          party: [],
          floorNumber: floor,
          format: fmt,
          seedKey: `floor10-recruit-${floor}-${fmt}`,
          count: 3,
        });
        for (const rec of recruits) {
          const sp = Dex.species.get(rec.species);
          expect(
            sp.evos?.length || 0,
            `Recruta Andar ${floor} (${fmt}) trouxe não evoluído: ${rec.species}`
          ).toBe(0);
        }
      }
    }

    // 3. Ao concluir o Andar 7 (entrando no Andar 8), membros do jogador NÃO evoluem automaticamente:
    // tanto lineares (Trapinch/Vibrava) quanto ramificados (Scyther) viram opções opcionais em pendingBranchEvolutions
    const stepFloor7 = advancePartyEvolutions({
      party: [
        { lineId: 'trapinch', stageIndex: 1, battlesWon: 6, customItem: 'Eviolite' },
        { lineId: 'scyther', stageIndex: 0, battlesWon: 5 },
      ],
      clearedFloor: 7,
      format: 'singles',
    });
    expect(stepFloor7.evolutions).toHaveLength(0);
    expect(stepFloor7.nextParty[0].stageIndex).toBe(1); // NÃO evoluiu automaticamente!
    expect(stepFloor7.nextParty[1].stageIndex).toBe(0);
    expect(stepFloor7.pendingBranchEvolutions).toHaveLength(2);
    expect(stepFloor7.pendingBranchEvolutions[0].lineId).toBe('trapinch');
    expect(stepFloor7.pendingBranchEvolutions[0].isBranched).toBe(false);
    expect(stepFloor7.pendingBranchEvolutions[0].options).toHaveLength(1);
    expect(stepFloor7.pendingBranchEvolutions[1].lineId).toBe('scyther');
    expect(stepFloor7.pendingBranchEvolutions[1].isBranched).toBe(true);
    expect(
      stepFloor7.pendingBranchEvolutions[1].options.map((o) => o.preview.species).sort()
    ).toEqual(['Kleavor', 'Scizor']);

    // 4. Fluxo completo no PvEManager: recusar evolução (manter Eviolite), escolher ramificada + comprar na loja
    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });
    await manager.startTowerRun({ userId: 'u-shop', format: 'singles' });
    const profile = await storage.getPvEProfile('u-shop');
    // Coloca a run em reward_draft com moedas, Vibrava (com Eviolite) e Scyther com evoluções opcionais pendentes
    profile.towerRun.phase = 'reward_draft';
    profile.towerRun.currentFloor = 8;
    profile.towerRun.highestFloorCleared = 7;
    profile.towerRun.coins = 800;
    profile.towerRun.lastCoinsEarned = 165;
    profile.towerRun.party = [
      { lineId: 'trapinch', stageIndex: 1, battlesWon: 7, setIndex: 0, customItem: 'Eviolite' },
      { lineId: 'scyther', stageIndex: 0, battlesWon: 6, setIndex: 0 },
    ];
    profile.towerRun.pendingBranchEvolutions = stepFloor7.pendingBranchEvolutions;
    profile.towerRun.pendingChoices = rollSelectiveRandomChoices({
      party: profile.towerRun.party,
      floorNumber: 8,
      format: 'singles',
      seedKey: 'shop-test',
      count: 3,
    });
    await storage.savePvEProfile(profile);

    // Recusa evoluir Vibrava -> mantém Vibrava com Eviolite intacto
    const kept = await manager.chooseTowerBranchEvolution({
      userId: 'u-shop',
      partyIndex: 0,
      branchId: '__skip__',
      skip: true,
    });
    expect(kept.skipped).toBe(true);
    expect(kept.towerRun.pendingBranchEvolutions).toHaveLength(1);
    expect(kept.towerRun.party[0].species).toBe('Vibrava');
    expect(kept.towerRun.party[0].item).toBe('Eviolite');

    // Escolhe evoluir Scyther -> Kleavor
    const evolved = await manager.chooseTowerBranchEvolution({
      userId: 'u-shop',
      partyIndex: 1,
      branchId: 'kleavor',
    });
    expect(evolved.towerRun.pendingBranchEvolutions).toHaveLength(0);
    expect(evolved.towerRun.party[1].species).toBe('Kleavor');
    expect(evolved.towerRun.party[1].spriteId).toBe('kleavor');
    expect(evolved.towerRun.shop).toBeTruthy();
    expect(evolved.towerRun.shop.items).toHaveLength(TOWER_SHOP_STOCK_SIZE);

    // Estoque da loja sorteia itens competitivos aleatórios diferentes entre andares
    const otherFloorStock = rollTowerShopItems({
      seedKey: 'different-floor-seed',
      format: 'singles',
      party: profile.towerRun.party,
      count: TOWER_SHOP_STOCK_SIZE,
    });
    expect(otherFloorStock).toHaveLength(TOWER_SHOP_STOCK_SIZE);
    const currentNames = evolved.towerRun.shop.items.map((it) => it.name).sort().join(',');
    const otherNames = otherFloorStock.map((it) => it.name).sort().join(',');
    expect(currentNames).not.toBe(otherNames);

    // Escolhe a divisão de Itens na rota: 1º uso é GRÁTIS (0 moedas) e uma Loja Bônus é sorteada
    const pickedItemsDiv = await manager.chooseTowerShopDivision({ userId: 'u-shop', division: 'items' });
    expect(pickedItemsDiv.towerRun.chosenShopDivision).toBe('items');
    expect(pickedItemsDiv.towerRun.routeFreeRewardClaimed).toBe(false);
    expect(pickedItemsDiv.towerRun.bonusShopDivision).toBeTruthy();
    expect(pickedItemsDiv.towerRun.bonusShopDivision).not.toBe('items');

    // Rejeita item fora do estoque aleatório atual do andar
    const rolledNameSet = new Set(evolved.towerRun.shop.items.map((it) => it.name));
    const unrolledItem = TOWER_SHOP_ITEMS.find(
      (it) => !rolledNameSet.has(it.name) && it.name !== evolved.towerRun.party[0].item
    );
    expect(unrolledItem).toBeTruthy();
    await expect(
      manager.buyTowerShop({
        userId: 'u-shop',
        kind: 'item',
        partyIndex: 0,
        itemName: unrolledItem.name,
      })
    ).rejects.toThrow(/estoque/i);

    // 1º uso na rota escolhida (Itens) é GRÁTIS (0 moedas) e marca routeFreeRewardClaimed = true
    const buyableItem = evolved.towerRun.shop.items.find(
      (it) =>
        it.name !== evolved.towerRun.party[0].item &&
        it.name !== 'Assault Vest' &&
        !it.requiresNotFullyEvolved
    );
    expect(buyableItem).toBeTruthy();
    const afterFreeItem = await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'item',
      partyIndex: 0,
      itemName: buyableItem.name,
    });
    expect(afterFreeItem.usedFreeRouteReward).toBe(true);
    expect(afterFreeItem.coinsSpent).toBe(0);
    expect(afterFreeItem.towerRun.coins).toBe(800);
    expect(afterFreeItem.towerRun.routeFreeRewardClaimed).toBe(true);
    expect(afterFreeItem.towerRun.party[0].item).toBe(buyableItem.name);
    expect(afterFreeItem.towerRun.shop.itemPurchasesUsed).toBe(1);
    expect(afterFreeItem.towerRun.shop.itemPurchasesRemaining).toBe(2);

    // Comprar 2º e 3º itens na mesma vitória é permitido (limite 3 itens por vitória)
    const secondBuyableItem = afterFreeItem.towerRun.shop.items.find(
      (it) =>
        it.name !== buyableItem.name &&
        it.name !== evolved.towerRun.party[1]?.item &&
        it.name !== 'Assault Vest' &&
        !it.requiresNotFullyEvolved
    );
    expect(secondBuyableItem).toBeTruthy();
    const afterPaidItem = await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'item',
      partyIndex: 0,
      itemName: secondBuyableItem.name,
    });
    expect(afterPaidItem.usedFreeRouteReward).toBe(false);
    expect(afterPaidItem.storedPreviousItem).toBe(buyableItem.name);
    expect(afterPaidItem.towerRun.itemInventory).toContain(buyableItem.name);
    expect(afterPaidItem.towerRun.coins).toBe(800 - TOWER_SHOP_COSTS.itemSwap);
    expect(afterPaidItem.towerRun.party[0].item).toBe(secondBuyableItem.name);
    expect(afterPaidItem.towerRun.shop.itemPurchasesUsed).toBe(2);
    expect(afterPaidItem.towerRun.shop.itemPurchasesRemaining).toBe(1);

    const thirdBuyableItem = afterPaidItem.towerRun.shop.items.find(
      (it) =>
        !it.purchased &&
        it.name !== secondBuyableItem.name &&
        it.name !== evolved.towerRun.party[1]?.item &&
        it.name !== 'Assault Vest' &&
        !it.requiresNotFullyEvolved
    );
    expect(thirdBuyableItem).toBeTruthy();
    const afterThirdItem = await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'item',
      partyIndex: 0,
      itemName: thirdBuyableItem.name,
    });
    expect(afterThirdItem.towerRun.shop.itemPurchasesUsed).toBe(3);
    expect(afterThirdItem.towerRun.shop.itemPurchasesRemaining).toBe(0);
    expect(afterThirdItem.towerRun.shop.itemPurchasedThisFloor).toBe(true);

    // 4ª compra de item na mesma vitória é rejeitada pelo limite de 3 itens por vitória
    const fourthBuyableItem = afterThirdItem.towerRun.shop.items.find(
      (it) =>
        !it.purchased &&
        it.name !== thirdBuyableItem.name &&
        it.name !== evolved.towerRun.party[1]?.item &&
        !it.requiresNotFullyEvolved
    );
    expect(fourthBuyableItem).toBeTruthy();
    await expect(
      manager.buyTowerShop({
        userId: 'u-shop',
        kind: 'item',
        partyIndex: 0,
        itemName: fourthBuyableItem.name,
      })
    ).rejects.toThrow(/3 itens por vitória/i);

    // Todas as 3 divisões ficam abertas a cada vitória (3 golpes, 3 habilidades e 3 itens por vitória)
    // Rejeita golpe ilegal na loja (Spore no Vibrava)
    await expect(
      manager.buyTowerShop({
        userId: 'u-shop',
        kind: 'move',
        partyIndex: 0,
        moveSlotIndex: 3,
        moveName: 'Spore',
      })
    ).rejects.toThrow(/não pode aprender/i);

    // Compra até 3 golpes legais na mesma vitória
    const legalOptions = getCuratedShopMovesForMember(
      { lineId: 'trapinch', stageIndex: 1, battlesWon: 7, setIndex: 0 },
      'singles'
    );
    expect(legalOptions.length).toBeGreaterThanOrEqual(4);
    const chosenMove1 = legalOptions[0].name;
    const afterMove1 = await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'move',
      partyIndex: 0,
      moveSlotIndex: 3,
      moveName: chosenMove1,
    });
    expect(afterMove1.towerRun.party[0].moves[3]).toBe(chosenMove1);
    expect(afterMove1.towerRun.shop.movePurchasesUsed).toBe(1);
    expect(afterMove1.towerRun.shop.movePurchasedThisFloor).toBe(false);
    expect(afterMove1.towerRun.rewardStepsDone).toContain('moves');

    const chosenMove2 = legalOptions.find((m) => m.name !== chosenMove1).name;
    await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'move',
      partyIndex: 0,
      moveSlotIndex: 2,
      moveName: chosenMove2,
    });
    const chosenMove3 = legalOptions.find((m) => m.name !== chosenMove1 && m.name !== chosenMove2).name;
    const afterMove3 = await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'move',
      partyIndex: 0,
      moveSlotIndex: 1,
      moveName: chosenMove3,
    });
    expect(afterMove3.towerRun.shop.movePurchasesUsed).toBe(3);
    expect(afterMove3.towerRun.shop.movePurchasedThisFloor).toBe(true);

    // 4º golpe na mesma vitória é rejeitado pelo servidor
    const chosenMove4 = legalOptions.find(
      (m) => m.name !== chosenMove1 && m.name !== chosenMove2 && m.name !== chosenMove3
    ).name;
    await expect(
      manager.buyTowerShop({
        userId: 'u-shop',
        kind: 'move',
        partyIndex: 0,
        moveSlotIndex: 0,
        moveName: chosenMove4,
      })
    ).rejects.toThrow(/3 golpes por vitória/i);

    // Rejeita habilidade ilegal na loja (Wonder Guard no Kleavor)
    await expect(
      manager.buyTowerShop({
        userId: 'u-shop',
        kind: 'ability',
        partyIndex: 1,
        abilityName: 'Wonder Guard',
      })
    ).rejects.toThrow(/habilidade/i);

    // Compra até 3 trocas de habilidade legais na mesma vitória
    const kleavorAbilities = afterMove3.towerRun.shop.abilityOptionsByPartyIndex[1];
    expect(kleavorAbilities.length).toBeGreaterThanOrEqual(2);
    const abilA = afterMove3.towerRun.party[1].ability;
    const abilB = kleavorAbilities.find((ab) => ab.name !== abilA).name;
    await manager.buyTowerShop({ userId: 'u-shop', kind: 'ability', partyIndex: 1, abilityName: abilB });
    await manager.buyTowerShop({ userId: 'u-shop', kind: 'ability', partyIndex: 1, abilityName: abilA });
    const afterAbility3 = await manager.buyTowerShop({
      userId: 'u-shop',
      kind: 'ability',
      partyIndex: 1,
      abilityName: abilB,
    });
    expect(afterAbility3.towerRun.party[1].ability).toBe(abilB);
    expect(afterAbility3.towerRun.shop.abilityPurchasesUsed).toBe(3);
    expect(afterAbility3.towerRun.shop.abilityPurchasedThisFloor).toBe(true);
    expect(afterAbility3.towerRun.rewardStepsDone).toContain('abilities');

    // Tentar comprar uma 4ª habilidade na mesma vitória é rejeitado pelo servidor
    await expect(
      manager.buyTowerShop({
        userId: 'u-shop',
        kind: 'ability',
        partyIndex: 1,
        abilityName: abilA,
      })
    ).rejects.toThrow(/3 habilidades por vitória/i);

    const updatedProfile = await storage.getPvEProfile('u-shop');
    const updatedPaste = buildRoguelikePartyPokePaste(updatedProfile.towerRun.party, 'singles');
    expect(updatedPaste).toContain(`Ability: ${abilB}`);
    expect(validateTeamAgainstFormat(updatedPaste, ROGUELIKE_SINGLES_FORMAT)).toEqual([]);

    // Recoloca uma evolução opcional pendente no Vibrava para confirmar que NÃO bloqueia recrutamento nem loja nem avanço
    const profWithOpt = await storage.getPvEProfile('u-shop');
    profWithOpt.towerRun.pendingBranchEvolutions = [stepFloor7.pendingBranchEvolutions[0]];
    await storage.savePvEProfile(profWithOpt);

    // Escolher o Pokémon de recrutamento NÃO pula a loja automaticamente e funciona mesmo com evolução opcional pendente
    const recruitChoiceId = afterAbility3.towerRun.pendingChoices[0].choiceId;
    const afterRecruit = await manager.pickTowerChoice({
      userId: 'u-shop',
      choiceId: recruitChoiceId,
    });
    expect(afterRecruit.towerRun.phase).toBe('reward_draft');
    expect(afterRecruit.towerRun.pendingChoices).toHaveLength(0);
    expect(afterRecruit.towerRun.shop.available).toBe(true);
    expect(afterRecruit.towerRun.party).toHaveLength(3);
    expect(afterRecruit.towerRun.party[2].item).toBeNull();
    expect(afterRecruit.towerRun.pendingBranchEvolutions).toHaveLength(1);

    // Só sai da tela da loja quando o jogador clicar explicitamente em Avançar (proceed: true)
    const afterProceed = await manager.pickTowerChoice({
      userId: 'u-shop',
      proceed: true,
    });
    expect(afterProceed.towerRun.phase).toBe('ready');
    expect(afterProceed.towerRun.party[0].species).toBe('Vibrava'); // continua sem evoluir!
  });

  it('batalhas Doubles PvE (Desafio Diário e Torre Roguelike) usam Bring-6 Pick-4 e a IA escolhe exatamente 4 Pokémon', () => {
    expect(ROGUELIKE_DOUBLES_FORMAT).toContain('Picked Team Size=4');
    expect(ROGUELIKE_DOUBLES_FORMAT).toContain('Terastal Clause');

    const ai = new CompetitiveBattleAI({
      aiSideId: 'p2',
      opponentSideId: 'p1',
      format: 'doubles',
      difficulty: 'elite',
    });
    const pickCmd = ai.chooseAction({
      teamPreview: true,
      maxChosenTeamSize: 4,
      side: {
        id: 'p2',
        pokemon: [
          { ident: 'p2: Incineroar', details: 'Incineroar, L50, M', condition: '100/100', active: false, stats: { atk: 135, def: 110, spa: 90, spd: 110, spe: 80 }, moves: ['fakeout', 'flareblitz', 'knockoff', 'partingshot'], baseAbility: 'intimidate', item: 'sitrusberry' },
          { ident: 'p2: Flutter Mane', details: 'Flutter Mane, L50', condition: '100/100', active: false, stats: { atk: 55, def: 75, spa: 187, spd: 155, spe: 205 }, moves: ['moonblast', 'shadowball', 'dazzlinggleam', 'icywind'], baseAbility: 'protosynthesis', item: 'focusash' },
          { ident: 'p2: Rillaboom', details: 'Rillaboom, L50, M', condition: '100/100', active: false, stats: { atk: 175, def: 110, spa: 72, spd: 95, spe: 105 }, moves: ['fakeout', 'grassyglide', 'woodhammer', 'uturn'], baseAbility: 'grassysurge', item: 'assaultvest' },
          { ident: 'p2: Landorus', details: 'Landorus-Therian, L50, M', condition: '100/100', active: false, stats: { atk: 197, def: 110, spa: 112, spd: 100, spe: 143 }, moves: ['stompingtantrum', 'rockslide', 'uturn', 'crunch'], baseAbility: 'intimidate', item: 'choicescarf' },
          { ident: 'p2: Amoonguss', details: 'Amoonguss, L50, F', condition: '100/100', active: false, stats: { atk: 85, def: 120, spa: 105, spd: 115, spe: 50 }, moves: ['spore', 'ragepowder', 'pollenpuff', 'sludgebomb'], baseAbility: 'regenerator', item: 'rockyhelmet' },
          { ident: 'p2: Chien-Pao', details: 'Chien-Pao, L50', condition: '100/100', active: false, stats: { atk: 172, def: 100, spa: 99, spd: 85, spe: 205 }, moves: ['iciclecrash', 'suckerpunch', 'sacredsword', 'iceshard'], baseAbility: 'swordofruin', item: 'lifeorb' },
        ],
      },
    });
    expect(pickCmd).toMatch(/^team [1-6]{4}$/);
    const digits = pickCmd.replace('team ', '').split('');
    expect(new Set(digits).size).toBe(4);
  });

  it('memória da Torre suporta até 3 saves por conta (inclusive de dias anteriores), pausar, continuar e apagar', async () => {
    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });

    // 1. Cria Save #1 (Singles), escolhe 4 iniciais e simula que foi salvo em um dia anterior
    const s1 = await manager.startTowerRun({ userId: 'u-saves', format: 'singles' });
    await manager.pickTowerChoice({
      userId: 'u-saves',
      choiceIds: s1.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId),
    });
    const prof1 = await storage.getPvEProfile('u-saves');
    prof1.towerRun.dateKey = '2026-12-10';
    prof1.towerRun.weekKey = '2026-12-10';
    prof1.towerSaves = prof1.towerSaves.map((r) =>
      r.runId === s1.towerRun.runId ? { ...r, dateKey: '2026-12-10', weekKey: '2026-12-10' } : r
    );
    await storage.savePvEProfile(prof1);

    // Recarrega o overview (simulando fechar o site e voltar em outro dia) — Save #1 permanece ativo!
    const overviewAfterReopen = await manager.getOverviewForUser('u-saves', 'JogadorSaves');
    expect(overviewAfterReopen.tower.activeRun?.runId).toBe(s1.towerRun.runId);
    expect(overviewAfterReopen.tower.activeRun?.dateKey).toBe('2026-12-10');
    expect(overviewAfterReopen.tower.activeRun?.isToday).toBe(false);
    expect(overviewAfterReopen.tower.savedRuns).toHaveLength(1);
    expect(overviewAfterReopen.tower.maxSaves).toBe(3);

    // 2. Pausa Save #1 (sem apagar) e cria Save #2 (Doubles) e Save #3 (Singles)
    const paused = await manager.pauseTowerRun({ userId: 'u-saves' });
    expect(paused.towerRun).toBeNull();
    expect(paused.savedRuns).toHaveLength(1);

    const s2 = await manager.startTowerRun({ userId: 'u-saves', format: 'doubles' });
    expect(s2.savedRuns).toHaveLength(2);
    await manager.pauseTowerRun({ userId: 'u-saves' });

    const s3 = await manager.startTowerRun({ userId: 'u-saves', format: 'singles' });
    expect(s3.savedRuns).toHaveLength(3);

    // 3. Tentar criar um 4º save deve ser bloqueado até apagar um dos 3 existentes
    await expect(
      manager.startTowerRun({ userId: 'u-saves', format: 'doubles' })
    ).rejects.toThrow(/Limite de 3 saves/i);

    // 4. Carrega o Save #1 (de um dia anterior) e confirma que pode iniciar batalha normalmente
    const loadedOld = await manager.loadTowerSave({ userId: 'u-saves', runId: s1.towerRun.runId });
    expect(loadedOld.towerRun.runId).toBe(s1.towerRun.runId);
    expect(loadedOld.towerRun.dateKey).toBe('2026-12-10');
    const oldSession = await manager.startSession({
      userId: 'u-saves',
      username: 'JogadorSaves',
      mode: 'tower',
    });
    expect(oldSession.battleRoomId).toBeTruthy();

    // 5. Apaga Save #2 e verifica que libera vaga para iniciar um novo save
    const afterDelete = await manager.deleteTowerSave({ userId: 'u-saves', runId: s2.towerRun.runId });
    expect(afterDelete.savedRuns).toHaveLength(2);
    expect(afterDelete.savedRuns.map((s) => s.runId)).not.toContain(s2.towerRun.runId);
    expect(afterDelete.towerRun?.runId).toBe(s1.towerRun.runId);

    const s4 = await manager.startTowerRun({ userId: 'u-saves', format: 'doubles' });
    expect(s4.savedRuns).toHaveLength(3);
  });

  it('Modo Augments (Cartas Táticas): Augment obrigatório no Andar 1, reroll individual, marcos 5/10, modificadores de loja/risco, Chefes Marco e persistência em save', async () => {
    expect(PLAYER_AUGMENT_CATALOG.length).toBeGreaterThanOrEqual(24);
    expect(BOSS_AUGMENT_CATALOG.length).toBe(6);

    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });

    // 1. Inicia run no modo Augments (Doubles) e escolhe 4 iniciais -> entra OBRIGATORIAMENTE em augment_draft no Andar 1
    const started = await manager.startTowerRun({
      userId: 'u-aug',
      format: 'doubles',
      towerMode: 'augments',
    });
    expect(started.towerRun.towerMode).toBe('augments');
    expect(started.towerRun.phase).toBe('drafting_starter');

    const afterStarters = await manager.pickTowerChoice({
      userId: 'u-aug',
      choiceIds: started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId),
    });
    expect(afterStarters.towerRun.phase).toBe('augment_draft');
    expect(afterStarters.towerRun.currentFloor).toBe(1);
    expect(afterStarters.towerRun.pendingAugmentDraft).toBeTruthy();
    expect(afterStarters.towerRun.pendingAugmentDraft.floor).toBe(1);
    expect(afterStarters.towerRun.pendingAugmentDraft.pickIndex).toBe(1);
    expect(afterStarters.towerRun.pendingAugmentDraft.totalPicks).toBe(3);
    expect(afterStarters.towerRun.pendingAugmentDraft.options).toHaveLength(3);
    expect(afterStarters.towerRun.pendingAugmentDraft.rerolledSlots).toEqual([false, false, false]);
    expect(afterStarters.towerRun.pendingAugmentDraft.upcomingBossAugment).toBeNull();

    // Não permite iniciar batalha do Andar 1 antes de escolher o 1º Augment
    await expect(
      manager.startSession({ userId: 'u-aug', username: 'AugPlayer', mode: 'tower' })
    ).rejects.toThrow(/Augment/i);

    // 2. Reroll individual gratuito no slot 1 (troca só o slot 1, bloqueia 2º reroll no mesmo slot)
    const originalIds = afterStarters.towerRun.pendingAugmentDraft.options.map((o) => o.id);
    const afterReroll = await manager.rerollTowerAugmentSlot({ userId: 'u-aug', slotIndex: 1 });
    const rerolledIds = afterReroll.towerRun.pendingAugmentDraft.options.map((o) => o.id);
    expect(rerolledIds[0]).toBe(originalIds[0]);
    expect(rerolledIds[2]).toBe(originalIds[2]);
    expect(rerolledIds[1]).not.toBe(originalIds[1]);
    expect(new Set(rerolledIds).size).toBe(3);
    expect(afterReroll.towerRun.pendingAugmentDraft.rerolledSlots).toEqual([false, true, false]);

    await expect(
      manager.rerollTowerAugmentSlot({ userId: 'u-aug', slotIndex: 1 })
    ).rejects.toThrow(/reroll gratuito/i);

    // 3. Persistência no save durante augment_draft: pausar e recarregar preserva cartas e rerolledSlots exatos
    await manager.pauseTowerRun({ userId: 'u-aug' });
    const reloaded = await manager.loadTowerSave({
      userId: 'u-aug',
      runId: started.towerRun.runId,
    });
    expect(reloaded.towerRun.phase).toBe('augment_draft');
    expect(reloaded.towerRun.pendingAugmentDraft.options.map((o) => o.id)).toEqual(rerolledIds);
    expect(reloaded.towerRun.pendingAugmentDraft.rerolledSlots).toEqual([false, true, false]);
    expect(reloaded.savedRuns[0].towerMode).toBe('augments');
    expect(reloaded.savedRuns[0].phase).toBe('augment_draft');

    // 4. Escolhe o 1º Augment -> avança para ready no Andar 1 com 1 Augment ativo
    const chosenFirstId = reloaded.towerRun.pendingAugmentDraft.options[0].id;
    const afterFirstPick = await manager.chooseTowerAugment({
      userId: 'u-aug',
      augmentId: chosenFirstId,
    });
    expect(afterFirstPick.towerRun.phase).toBe('ready');
    expect(afterFirstPick.towerRun.activeAugments).toHaveLength(1);
    expect(afterFirstPick.towerRun.activeAugments[0].id).toBe(chosenFirstId);
    expect(afterFirstPick.towerRun.enemyOptions).toHaveLength(3);
    expect(afterFirstPick.towerRun.enemyOptions.every((o) => o.bossAugment === null)).toBe(true);

    // 5. Transição para Andar 5 (1º Chefe Marco): reward_draft -> proceed -> augment_draft com upcomingBossAugment visível
    const prof = await storage.getPvEProfile('u-aug');
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.currentFloor = 5;
    prof.towerRun.highestFloorCleared = 4;
    prof.towerRun.pendingChoices = [];
    prof.towerRun.pendingBranchEvolutions = [];
    prof.towerRun.coins = 0;
    prof.towerRun.activeAugments = [{ id: 'vitrine-expandida', floor: 1 }];
    await storage.savePvEProfile(prof);

    // Verifica reroll gratuito da vitrine da loja fornecido por Vitrine Expandida
    const overviewShop = await manager.getOverviewForUser('u-aug', 'AugPlayer');
    expect(overviewShop.tower.activeRun.shop.items.length).toBeGreaterThanOrEqual(11);
    expect(overviewShop.tower.activeRun.shop.freeShopRerollsRemaining).toBe(1);
    const beforeShopNames = overviewShop.tower.activeRun.shop.items.map((i) => i.name).join(',');
    // Escolhe a divisão de Itens antes de usar o reroll gratuito da vitrine
    await manager.chooseTowerShopDivision({ userId: 'u-aug', division: 'items' });
    const afterShopReroll = await manager.rerollTowerShopStock({ userId: 'u-aug' });
    expect(afterShopReroll.towerRun.shop.freeShopRerollsRemaining).toBe(0);
    expect(afterShopReroll.towerRun.shop.items.map((i) => i.name).join(',')).not.toBe(beforeShopNames);
    await expect(manager.rerollTowerShopStock({ userId: 'u-aug' })).rejects.toThrow(/Moedas insuficientes|rolar/i);

    // Avançar do reward_draft no Andar 5 abre o 2º Augment Draft (Andar 5) com preview do Chefe Marco
    const floor5Draft = await manager.pickTowerChoice({ userId: 'u-aug', proceed: true });
    expect(floor5Draft.towerRun.phase).toBe('augment_draft');
    expect(floor5Draft.towerRun.pendingAugmentDraft.floor).toBe(5);
    expect(floor5Draft.towerRun.pendingAugmentDraft.pickIndex).toBe(2);
    expect(floor5Draft.towerRun.pendingAugmentDraft.upcomingBossAugment).toBeTruthy();
    expect(floor5Draft.towerRun.pendingAugmentDraft.upcomingBossAugment.floor).toBe(5);

    const expectedFloor5BossAug = getBossAugmentForFloor({
      floorNumber: 5,
      cycleKey: floor5Draft.towerRun.dateKey,
    });
    expect(floor5Draft.towerRun.pendingAugmentDraft.upcomingBossAugment.id).toBe(
      expectedFloor5BossAug.id
    );

    // Força escolha de Tudo ou Nada no draft do Andar 5 para validar risco/recompensa + níveis dinâmicos no Showdown
    const profF5 = await storage.getPvEProfile('u-aug');
    profF5.towerRun.pendingAugmentDraft.optionIds[0] = 'tudo-ou-nada';
    await storage.savePvEProfile(profF5);

    const afterFloor5Aug = await manager.chooseTowerAugment({
      userId: 'u-aug',
      augmentId: 'tudo-ou-nada',
    });
    expect(afterFloor5Aug.towerRun.phase).toBe('ready');
    expect(afterFloor5Aug.towerRun.activeAugments.map((a) => a.id)).toContain('tudo-ou-nada');
    // Andar 5 é Chefe Único de Ato (1 nó convergente)
    expect(afterFloor5Aug.towerRun.enemyOptions).toHaveLength(1);
    for (const opt of afterFloor5Aug.towerRun.enemyOptions) {
      expect(opt.bossAugment?.id).toBe(expectedFloor5BossAug.id);
    }
    // Jogador ganhou +1 nível (Nv. 51) — rebalanceado para interferir menos nas batalhas
    expect(afterFloor5Aug.towerRun.party[0].level).toBe(51);

    // Inicia batalha real no Showdown no modo Augments e valida que o nível 51 é preservado sem clamp para 50
    const augSession = await manager.startSession({
      userId: 'u-aug',
      username: 'AugPlayer',
      mode: 'tower',
    });
    expect(augSession.format).toBe('doubles');
    const augRoom = localServer.rooms.get(augSession.battleRoomId);
    expect(augRoom).toBeTruthy();
    const deadline = Date.now() + 5000;
    while (!augRoom.lastRequest.p1 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 15));
    }
    const reqJson = JSON.parse(augRoom.lastRequest.p1.slice('|request|'.length));
    expect(reqJson.side.pokemon[0].details).toContain('L51');

    // 6. Valida bloqueio da loja de itens com Tudo ou Nada + Draft de Campeão (5 opções + reroll)
    const profRisk = await storage.getPvEProfile('u-aug');
    profRisk.towerRun.phase = 'reward_draft';
    profRisk.towerRun.currentFloor = 6;
    profRisk.towerRun.coins = 500;
    profRisk.towerRun.activeAugments = [
      { id: 'tudo-ou-nada', floor: 1 },
      { id: 'draft-de-campeao', floor: 5 },
    ];
    profRisk.towerRun.pendingChoices = rollSelectiveRandomChoices({
      party: profRisk.towerRun.party,
      floorNumber: 6,
      format: 'doubles',
      seedKey: 'champ-draft-test',
      count: 5,
      bonusLevel: 2,
    });
    await storage.savePvEProfile(profRisk);

    const riskOverview = await manager.getOverviewForUser('u-aug', 'AugPlayer');
    expect(riskOverview.tower.activeRun.shop.itemShopBlocked).toBe(true);
    expect(riskOverview.tower.activeRun.pendingChoices).toHaveLength(5);
    expect(riskOverview.tower.activeRun.augmentModifiers.freeRecruitRerollsRemaining).toBe(1);

    await expect(
      manager.chooseTowerShopDivision({ userId: 'u-aug', division: 'items' })
    ).rejects.toThrow(/bloquead/i);

    await expect(
      manager.buyTowerShop({
        userId: 'u-aug',
        kind: 'item',
        partyIndex: 0,
        itemName: 'Life Orb',
      })
    ).rejects.toThrow(/divisão|bloquead/i);

    const beforeRecruitIds = riskOverview.tower.activeRun.pendingChoices.map((c) => c.lineId).join(',');
    const afterRecruitReroll = await manager.rerollTowerRecruitChoices({ userId: 'u-aug' });
    expect(afterRecruitReroll.towerRun.pendingChoices).toHaveLength(5);
    expect(afterRecruitReroll.towerRun.pendingChoices.map((c) => c.lineId).join(',')).not.toBe(
      beforeRecruitIds
    );
    expect(afterRecruitReroll.towerRun.augmentModifiers.freeRecruitRerollsRemaining).toBe(0);

    // 7. Valida que TODOS os Chefes Marco (5, 10, 15) com qualquer Augment de Chefe geram times 100% válidos e sem Protect
    for (const floor of [5, 10, 15]) {
      for (const fmt of ['singles', 'doubles']) {
        const bossAug = getBossAugmentForFloor({
          floorNumber: floor,
          cycleKey: '2026-12-18',
        });
        expect(bossAug).toBeTruthy();
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: fmt,
          seedKey: 'daily-tower-2026-12-18',
          includeExplicitLevels: true,
          teamLevelOffset: bossAug.effects.bossLevelDelta || 0,
        });
        const showdownFmt =
          fmt === 'doubles'
            ? ROGUELIKE_AUGMENTS_DOUBLES_FORMAT
            : ROGUELIKE_AUGMENTS_SINGLES_FORMAT;
        expect(validateTeamAgainstFormat(boss.pokePasteText, showdownFmt)).toEqual([]);
        expect(boss.pokePasteText).not.toMatch(/^\-\s*(Protect|Detect)\s*$/mi);
      }
    }
  });

  it('Rebalanceamento dos Augments: limita bônus de combate, descontos e evita evoluções globais imediatas', () => {
    for (const aug of PLAYER_AUGMENT_CATALOG) {
      const fx = aug.effects || {};
      expect(fx.playerLevelBonus || 0, `${aug.id} playerLevelBonus`).toBeLessThanOrEqual(1);
      expect(fx.enemyLevelBonus || 0, `${aug.id} enemyLevelBonus`).toBeLessThanOrEqual(1);
      expect(
        fx.milestoneBossExtraLevelBonus || 0,
        `${aug.id} milestoneBossExtraLevelBonus`
      ).toBeLessThanOrEqual(1);
      expect(Boolean(fx.instantEvolveFinal), `${aug.id} instantEvolveFinal`).toBe(false);
      expect(fx.instantEvolveSteps || 0, `${aug.id} instantEvolveSteps`).toBe(0);
      expect(Boolean(fx.instantFinalAce), `${aug.id} instantFinalAce`).toBe(false);
      expect(fx.instantEliteItemsCount || 0, `${aug.id} instantEliteItemsCount`).toBeLessThanOrEqual(1);
      expect(fx.shopDiscountPct || 0, `${aug.id} shopDiscountPct`).toBeLessThanOrEqual(30);
      expect(fx.coinsBonusPct || 0, `${aug.id} coinsBonusPct`).toBeLessThanOrEqual(45);
      expect(fx.instantCoins || 0, `${aug.id} instantCoins`).toBeLessThanOrEqual(160);
    }

    for (const bossAug of BOSS_AUGMENT_CATALOG) {
      const fx = bossAug.effectsForFloor(15);
      expect(fx.bossLevelBonus || 0, `${bossAug.id} bossLevelBonus`).toBeLessThanOrEqual(1);
      expect(fx.bossEarlyFinalCount || 0, `${bossAug.id} bossEarlyFinalCount`).toBeLessThanOrEqual(2);
      expect(Boolean(fx.bossEliteItems), `${bossAug.id} bossEliteItems`).toBe(false);
      expect(Boolean(fx.bossDefensiveItems), `${bossAug.id} bossDefensiveItems`).toBe(false);
      expect(Boolean(fx.bossOptimalAbilities), `${bossAug.id} bossOptimalAbilities`).toBe(false);
      expect(Boolean(fx.bossCoverageMoves), `${bossAug.id} bossCoverageMoves`).toBe(false);
      if (fx.bossEliteItemsCount) expect(fx.bossEliteItemsCount).toBeLessThanOrEqual(2);
      if (fx.bossDefensiveItemsCount) expect(fx.bossDefensiveItemsCount).toBeLessThanOrEqual(2);
      if (fx.bossOptimalAbilitiesLimit) expect(fx.bossOptimalAbilitiesLimit).toBeLessThanOrEqual(2);
      if (fx.bossCoverageMovesLimit) expect(fx.bossCoverageMovesLimit).toBeLessThanOrEqual(2);
    }

    // Despertar de Habilidade agora corta 50% do custo da Loja (80 -> 40) sem otimizar o time inteiro de graça
    const modsAbility = computeAugmentModifiers({
      towerMode: 'augments',
      currentFloor: 1,
      activeAugments: [{ id: 'despertar-de-habilidade', floor: 1 }],
    });
    expect(modsAbility.freeAbilitySwap).toBe(false);
    expect(modsAbility.shopCosts.abilitySwap).toBe(40);
    expect(modsAbility.freeShopRerollsRemaining).toBe(1);

    // Forma Suprema evolui APENAS 1 Pokémon (líder) em +1 estágio, mantendo o resto em estágio 0
    const formaSuprema = PLAYER_AUGMENT_CATALOG.find((a) => a.id === 'forma-suprema');
    const applied = applyAugmentImmediateEffects({
      run: {
        runId: 'test-bal',
        currentFloor: 1,
        coins: 100,
        party: [
          { lineId: 'chimchar', stageIndex: 0, branchId: null, setIndex: 0, battlesWon: 0 },
          { lineId: 'piplup', stageIndex: 0, branchId: null, setIndex: 0, battlesWon: 0 },
          { lineId: 'gastly', stageIndex: 0, branchId: null, setIndex: 0, battlesWon: 0 },
        ],
      },
      augment: formaSuprema,
      format: 'doubles',
    });
    expect(applied.nextParty[0].stageIndex).toBe(1);
    expect(applied.nextParty[1].stageIndex).toBe(0);
    expect(applied.nextParty[2].stageIndex).toBe(0);

    // Boss Arsenal Competitivo aplica no máximo 2 itens
    const bossRes = applyBossAugmentToMembers({
      members: [
        { lineId: 'chimchar', stageIndex: 2, branchId: null, setIndex: 0 },
        { lineId: 'piplup', stageIndex: 2, branchId: null, setIndex: 0 },
        { lineId: 'gastly', stageIndex: 2, branchId: null, setIndex: 0 },
        { lineId: 'deino', stageIndex: 2, branchId: null, setIndex: 0 },
      ],
      bossAugment: getBossAugmentForFloor({ floorNumber: 10, cycleKey: '2026-12-18' }),
      format: 'doubles',
    });
    expect(bossRes.members.length).toBe(4);
    expect(bossRes.members.filter((m) => Boolean(m.customItem)).length).toBeLessThanOrEqual(2);
    expect(bossRes.members.filter((m) => Boolean(m.customAbility)).length).toBeLessThanOrEqual(2);
    expect(bossRes.members.filter((m) => Boolean(m.customMoves)).length).toBeLessThanOrEqual(2);
    for (const m of bossRes.members) {
      expect(m.levelOffset || 0).toBeLessThanOrEqual(1);
    }

    // Teto defensivo de níveis acumulados (mesmo combinando 3 cartas de risco de nível)
    const stackedMods = computeAugmentModifiers({
      towerMode: 'augments',
      currentFloor: 10,
      activeAugments: [
        { id: 'treino-espartano', floor: 1 },
        { id: 'tudo-ou-nada', floor: 5 },
        { id: 'ascensao-perigosa', floor: 10 },
      ],
    });
    expect(stackedMods.playerLevelBonus).toBeLessThanOrEqual(2);
  });

  it('garante pool expandido (90 linhas) e zero itens ou Pokémon repetidos no time do player e do inimigo (Singles e Doubles)', async () => {
    expect(ROGUELIKE_EVOLUTION_LINES.length).toBeGreaterThanOrEqual(237);
    const lineIds = new Set(ROGUELIKE_EVOLUTION_LINES.map((l) => l.lineId));
    expect(lineIds.size).toBe(ROGUELIKE_EVOLUTION_LINES.length);
    for (const expectedId of ['eevee', 'applin', 'tyrogue', 'poliwag', 'snorunt', 'rowlet', 'dratini', 'gible', 'larvitar', 'beldum', 'dreepy', 'larvesta', 'gimmighoul', 'honedge', 'ferroseed', 'togepi', 'abra']) {
      expect(lineIds.has(expectedId), `Linha esperada ausente: ${expectedId}`).toBe(true);
    }

    // 1. Mesmo forçando formas regionais da mesma espécie (ex.: Vulpix + Vulpix-Alola, Growlithe + Growlithe-Hisui),
    // resolveUniqueTeamBuilds/buildRoguelikePartyPokePaste/buildRoguelikePartyPreviews deduplicam por Pokédex
    const dupRegionalParty = [
      { lineId: 'vulpix', stageIndex: 1, setIndex: 0 },
      { lineId: 'vulpix-alola', stageIndex: 1, setIndex: 0 },
      { lineId: 'growlithe', stageIndex: 1, setIndex: 0 },
      { lineId: 'growlithe-hisui', stageIndex: 1, setIndex: 0 },
    ];
    for (const fmt of ['singles', 'doubles']) {
      const previews = buildRoguelikePartyPreviews(dupRegionalParty, fmt);
      const speciesKeys = previews.map((p) => getSpeciesDexKey(p.species));
      expect(new Set(speciesKeys).size).toBe(previews.length);
      expect(previews.length).toBe(2);
    }

    // 2. Equipe com 6 Pokémon cujos itens padrão colidem (ex.: 6 Eviolite / Focus Sash) recebe 6 itens únicos
    // e o preview exibido ao jogador bate 1:1 com o PokéPaste usado na batalha
    const collidingParty = [
      { lineId: 'dratini', stageIndex: 0, setIndex: 0 },
      { lineId: 'gible', stageIndex: 0, setIndex: 0 },
      { lineId: 'larvitar', stageIndex: 0, setIndex: 0 },
      { lineId: 'beldum', stageIndex: 0, setIndex: 0 },
      { lineId: 'mankey', stageIndex: 0, setIndex: 0 },
      { lineId: 'pawniard', stageIndex: 0, setIndex: 0 },
    ];
    for (const fmt of ['singles', 'doubles']) {
      const previews = buildRoguelikePartyPreviews(collidingParty, fmt);
      const paste = buildRoguelikePartyPokePaste(collidingParty, fmt);
      const pasteItems = paste
        .split('\n\n')
        .map((blk) => blk.split('\n')[0].split(' @ ')[1]?.trim());
      const previewItems = previews.map((p) => p.item);

      expect(previews.length).toBe(6);
      expect(pasteItems).toEqual(previewItems);
      expect(new Set(previewItems.map((it) => Dex.toID(it))).size).toBe(6);
      expect(new Set(previews.map((p) => getSpeciesDexKey(p.species))).size).toBe(6);
    }

    // 3. Random Seletivo não oferece forma regional da mesma espécie já presente na equipe
    const offerFromVulpix = rollSelectiveRandomChoices({
      party: [{ lineId: 'vulpix', stageIndex: 0, setIndex: 0 }],
      floorNumber: 3,
      format: 'doubles',
      seedKey: 'regional-species-check',
      count: 60,
    });
    expect(offerFromVulpix.some((c) => c.lineId === 'vulpix-alola')).toBe(false);
    expect(
      new Set(offerFromVulpix.map((c) => getSpeciesDexKey(c.preview.species))).size
    ).toBe(offerFromVulpix.length);

    // 4. Chefes da Torre nos Andares 1..15 (Singles e Doubles, incluindo Augments de Chefe em 5/10/15)
    // nunca têm espécies repetidas (nem regionais) nem itens repetidos em battle ou preview
    for (let floor = 1; floor <= 15; floor++) {
      for (const fmt of ['singles', 'doubles']) {
        const bossAug = [5, 10, 15].includes(floor)
          ? getBossAugmentForFloor({ floorNumber: floor, cycleKey: '2026-12-18' })
          : null;
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: fmt,
          seedKey: 'no-dup-check-2026-12-18',
          transformMembers: bossAug
            ? (members) => applyBossAugmentToMembers({ members, bossAugment: bossAug, format: fmt }).members
            : null,
        });
        const bossSpeciesKeys = boss.preview.map((p) => getSpeciesDexKey(p.species));
        const bossItems = boss.preview.map((p) => Dex.toID(p.item));
        expect(new Set(bossSpeciesKeys).size, `Chefe F${floor} ${fmt} espécie repetida`).toBe(boss.preview.length);
        expect(new Set(bossItems).size, `Chefe F${floor} ${fmt} item repetido`).toBe(boss.preview.length);
        const pasteLines = boss.pokePasteText.split('\n\n').map((b) => b.split('\n')[0]);
        const pasteItems = pasteLines.map((l) => Dex.toID(l.split(' @ ')[1] || ''));
        expect(pasteItems).toEqual(bossItems);
      }
    }

    // 5. Desafio Diário (oponente + 3 rentals) sem espécies nem itens repetidos em Singles e Doubles
    for (const fmt of ['singles', 'doubles']) {
      const daily = generateDailyBalancedMatchup({
        seedKey: 'daily-no-dup-2026-12-18',
        playerSeedKey: 'u-check',
        format: fmt,
      });
      for (const paste of [daily.opponentTeamPaste, ...daily.rentalOptions.map((r) => r.pokePasteText)]) {
        const headers = paste.split('\n\n').map((b) => b.split('\n')[0]);
        const spKeys = headers.map((h) => getSpeciesDexKey(h.split(' @ ')[0]));
        const items = headers.map((h) => Dex.toID(h.split(' @ ')[1] || ''));
        expect(new Set(spKeys).size).toBe(headers.length);
        expect(new Set(items).size).toBe(headers.length);
        const parsedPreview = parseTeamPreviewSummary(paste);
        expect(parsedPreview.filter((m) => m.isMegaHolder && m.megaFormSpecies)).toHaveLength(1);
      }
    }

    // 6. Loja da Torre bloqueia item duplicado também em Singles (não apenas em Doubles)
    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });
    const runStart = await manager.startTowerRun({
      userId: 'u-item-clause',
      format: 'singles',
      towerMode: 'classic',
    });
    // Todos os 6 Pokémon iniciais exibidos no draft têm itens únicos (sem repetição de Eviolite/Focus Sash)
    const starterItems = runStart.towerRun.pendingChoices.map((c) => Dex.toID(c.preview.item));
    expect(starterItems).toHaveLength(6);
    expect(new Set(starterItems).size).toBe(6);

    const starterIds = runStart.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    const expectedPickedItems = runStart.towerRun.pendingChoices
      .slice(0, 4)
      .map((c) => c.preview.item);
    const afterStart = await manager.pickTowerChoice({
      userId: 'u-item-clause',
      choiceIds: starterIds,
    });
    expect(afterStart.towerRun.party.map((p) => p.item)).toEqual(expectedPickedItems);

    // Run antiga salva (como no print: Mankey, Deino, Goomy, Cleffa, Scorbunny, Larvesta sem customItem)
    // também exibe 6 itens distintos ao carregar via getOverviewForUser
    await storage.savePvEProfile({
      userId: 'u-legacy-draft',
      towerRun: {
        runId: 'run-legacy-draft',
        dateKey: '2026-12-18',
        format: 'doubles',
        towerMode: 'classic',
        phase: 'drafting_starter',
        currentFloor: 1,
        floorsCleared: 0,
        coins: 0,
        party: [],
        pendingChoices: [
          { choiceId: 'c1', lineId: 'mankey', stageIndex: 0, setIndex: 1 },
          { choiceId: 'c2', lineId: 'deino', stageIndex: 0, setIndex: 1 },
          { choiceId: 'c3', lineId: 'goomy', stageIndex: 0, setIndex: 0 },
          { choiceId: 'c4', lineId: 'cleffa', stageIndex: 0, setIndex: 1 },
          { choiceId: 'c5', lineId: 'scorbunny', stageIndex: 0, setIndex: 1 },
          { choiceId: 'c6', lineId: 'larvesta', stageIndex: 0, setIndex: 1 },
        ],
      },
      towerSaves: [],
    });
    const legacyOverview = await manager.getOverviewForUser('u-legacy-draft', 'LegacyUser');
    const legacyItems = legacyOverview.tower.activeRun.pendingChoices.map((c) => c.preview.item);
    expect(legacyItems).toHaveLength(6);
    expect(new Set(legacyItems.map((it) => Dex.toID(it))).size).toBe(6);

    const prof = await storage.getPvEProfile('u-item-clause');
    prof.towerRun.coins = 999;
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.chosenShopDivision = 'moves';
    prof.towerRun.routeFreeRewardClaimed = true;
    prof.towerRun.bonusShopDivision = 'items';
    await storage.savePvEProfile(prof);
    const shopOverview = await manager.getOverviewForUser('u-item-clause', 'ItemClauseTester');
    const partyWithItem = shopOverview.tower.activeRun.party;
    expect(new Set(partyWithItem.map((p) => Dex.toID(p.item))).size).toBe(partyWithItem.length);
    const targetItem = shopOverview.tower.activeRun.shop.items.find(
      (it) =>
        !it.requiresNotFullyEvolved &&
        it.name !== 'Assault Vest' &&
        partyWithItem[0].item !== it.name
    );
    expect(targetItem).toBeTruthy();
    const holderIdx = partyWithItem.findIndex((p) => p.item === targetItem.name);
    if (holderIdx >= 0) {
      const otherIdx = holderIdx === 0 ? 1 : 0;
      await expect(
        manager.buyTowerShop({
          userId: 'u-item-clause',
          kind: 'item',
          partyIndex: otherIdx,
          itemName: targetItem.name,
        })
      ).rejects.toThrow(/Item Clause/i);
    } else {
      const boughtFirst = await manager.buyTowerShop({
        userId: 'u-item-clause',
        kind: 'item',
        partyIndex: 0,
        itemName: targetItem.name,
      });
      // Item recém-comprado permanece fixo na vitrine marcado como comprado (sem atualizar a loja)
      expect(
        boughtFirst.towerRun.shop.items.find((it) => it.name === targetItem.name)?.purchased
      ).toBe(true);
      await expect(
        manager.buyTowerShop({
          userId: 'u-item-clause',
          kind: 'item',
          partyIndex: 1,
          itemName: targetItem.name,
        })
      ).rejects.toThrow(/já foi comprado|Item Clause/i);
    }
  });

  it('mapa vertical da Torre, sempre 3 inimigos ligados às divisões da loja, sprites completos do time inimigo e liberação automática da loja na vitória', async () => {
    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });

    const started = await manager.startTowerRun({
      userId: 'u-map',
      format: 'singles',
      towerMode: 'classic',
    });
    const starterIds = started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    const readyRun = await manager.pickTowerChoice({ userId: 'u-map', choiceIds: starterIds });
    expect(readyRun.towerRun.phase).toBe('ready');
    expect(readyRun.towerRun.mapNodes).toHaveLength(15);
    expect(readyRun.towerRun.mapNodes[0].state).toBe('current');
    expect(readyRun.towerRun.mapNodes[1].state).toBe('upcoming');

    // Andar 1: sempre 3 opções cobrindo as 3 divisões da loja (em ordem orgânica embaralhada), sem spoiler completo em currentBoss
    expect(readyRun.towerRun.currentBoss).toBeNull();
    expect(readyRun.towerRun.enemyOptions).toHaveLength(3);
    expect(new Set(readyRun.towerRun.enemyOptions.map((o) => o.rewardShopDivision))).toEqual(
      new Set(['items', 'moves', 'abilities'])
    );
    // As 3 faixas implícitas (easy, normal, hard) estão presentes no Andar 1
    const easyOpt = readyRun.towerRun.enemyOptions.find((o) => o.tier === 'easy');
    const normalOpt = readyRun.towerRun.enemyOptions.find((o) => o.tier === 'normal');
    const hardOpt = readyRun.towerRun.enemyOptions.find((o) => o.tier === 'hard');
    expect(easyOpt && normalOpt && hardOpt).toBeTruthy();
    expect(easyOpt.rewardMultiplier).toBeLessThan(normalOpt.rewardMultiplier);
    expect(hardOpt.rewardMultiplier).toBeGreaterThan(normalOpt.rewardMultiplier);
    expect(easyOpt.estimatedCoins).toBeGreaterThan(0);
    expect(normalOpt.estimatedCoins).toBeGreaterThan(0);
    expect(hardOpt.estimatedCoins).toBeGreaterThan(0);

    for (const opt of readyRun.towerRun.enemyOptions) {
      expect(opt.trainerName).toBeTruthy();
      expect(opt.rewardShopLabel).toBeTruthy();
      // Andar 1 é 4v4: todos os 4 sprites do inimigo aparecem
      expect(opt.keySprites).toHaveLength(opt.teamSize);
      expect(opt.keySprites).toHaveLength(4);
      expect(opt.preview).toBeUndefined();
    }

    // Seleciona rota pela faixa implícita e valida selectedShopDivision persistido
    const selectedHard = await manager.selectTowerEnemy({
      userId: 'u-map',
      laneIndex: hardOpt.laneIndex,
      tier: 'hard',
    });
    expect(selectedHard.towerRun.selectedEnemyTier).toBe('hard');
    expect(selectedHard.towerRun.selectedLaneIndex).toBe(hardOpt.laneIndex);
    expect(selectedHard.towerRun.selectedShopDivision).toBe(hardOpt.rewardShopDivision);

    // Todos os 15 andares respeitam largura variável (3..5 nos andares normais, 1 Chefe Único em 5/10/15)
    // e nós de batalha exibem todos os Pokémon do time inimigo (4 no Andar 1, 5 no Andar 2, 6 nos Andares 3-15).
    for (let floor = 1; floor <= 15; floor++) {
      const prof = await storage.getPvEProfile('u-map');
      prof.towerRun.phase = 'ready';
      prof.towerRun.currentFloor = floor;
      prof.towerRun.floorsCleared = floor - 1;
      await storage.savePvEProfile(prof);
      const ov = await manager.getOverviewForUser('u-map', 'MapPlayer');
      const expectedTeamSize = floor === 1 ? 4 : floor === 2 ? 5 : 6;
      expect(ov.tower.activeRun.currentBoss).toBeNull();
      const isBossFloor = floor % 5 === 0 || floor === 15;
      if (isBossFloor) {
        expect(ov.tower.activeRun.enemyOptions).toHaveLength(1);
        expect(ov.tower.activeRun.enemyOptions[0].nodeKind).toBe('milestone');
      } else {
        expect(ov.tower.activeRun.enemyOptions.length).toBeGreaterThanOrEqual(3);
        expect(ov.tower.activeRun.enemyOptions.length).toBeLessThanOrEqual(5);
      }

      for (const opt of ov.tower.activeRun.enemyOptions) {
        if (opt.isNonBattle) {
          expect(opt.teamSize).toBe(0);
          expect(['workshop', 'event']).toContain(opt.nodeKind);
        } else {
          expect(opt.teamSize).toBe(expectedTeamSize);
          expect(opt.keySprites).toHaveLength(expectedTeamSize);
        }
      }

      if (floor >= 10) {
        for (const tier of ['easy', 'normal', 'hard']) {
          const generated = buildRoguelikeBossForFloor({
            floorNumber: floor,
            format: 'singles',
            seedKey: `daily-tower-${ov.tower.activeRun.dateKey}`,
            tier,
          });
          for (const m of generated.preview) {
            expect(Dex.species.get(m.species).evos?.length || 0).toBe(0);
          }
        }
      }
    }

    // Vitória em uma rota desbloqueia automaticamente a divisão da loja daquela rota
    const profBeforeWin = await storage.getPvEProfile('u-map');
    profBeforeWin.towerRun.phase = 'ready';
    profBeforeWin.towerRun.currentFloor = 1;
    profBeforeWin.towerRun.floorsCleared = 0;
    profBeforeWin.towerRun.selectedEnemyTier = hardOpt.tier;
    profBeforeWin.towerRun.routeHistory = [];
    await storage.savePvEProfile(profBeforeWin);

    const winSession = await manager.startSession({
      userId: 'u-map',
      username: 'MapPlayer',
      mode: 'tower',
    });
    await manager.finalizeSession(winSession.sessionId, {
      winnerName: 'MapPlayer',
      turns: 6,
      p1Remaining: 3,
      p2Remaining: 0,
    });

    const winStatus = manager.getSessionStatus(winSession.sessionId, { userId: 'u-map' });
    expect(winStatus.isCompleted).toBe(true);
    expect(winStatus.resultSummary.tower.coinsEarned).toBeGreaterThan(0);
    expect(winStatus.resultSummary.tower.chosenShopDivision).toBe(hardOpt.rewardShopDivision);
    expect(winStatus.towerRun).toBeTruthy();
    expect(winStatus.towerRun.phase).toBe('reward_draft');
    expect(winStatus.towerRun.lastCoinsEarned).toBe(winStatus.resultSummary.tower.coinsEarned);
    expect(winStatus.towerRun.pendingChoices.length).toBeGreaterThan(0);

    const afterWin = await manager.getOverviewForUser('u-map', 'MapPlayer');
    expect(afterWin.tower.activeRun.phase).toBe('reward_draft');
    expect(afterWin.tower.activeRun.chosenShopDivision).toBe(hardOpt.rewardShopDivision);
    expect(afterWin.tower.activeRun.routeFreeRewardClaimed).toBe(false);
    expect(afterWin.tower.activeRun.bonusShopDivision).toBeTruthy();
    expect(afterWin.tower.activeRun.bonusShopDivision).not.toBe(hardOpt.rewardShopDivision);
    expect(afterWin.tower.activeRun.routeHistory[0].shopDivision).toBe(hardOpt.rewardShopDivision);

    // As 3 divisões ficam liberadas após a vitória (3 itens, 3 golpes e 3 habilidades por vitória)
    expect(afterWin.tower.activeRun.shop.movePurchasesRemaining).toBe(3);
    expect(afterWin.tower.activeRun.shop.abilityPurchasesRemaining).toBe(3);
    expect(afterWin.tower.activeRun.shop.itemPurchasesRemaining).toBe(3);

    // Compatibilidade com saves antigos sem chosenShopDivision nem bonusShopDivision
    const profReward = await storage.getPvEProfile('u-map');
    profReward.towerRun.phase = 'reward_draft';
    profReward.towerRun.currentFloor = 2;
    profReward.towerRun.floorsCleared = 1;
    profReward.towerRun.coins = 300;
    profReward.towerRun.chosenShopDivision = null;
    profReward.towerRun.routeFreeRewardClaimed = false;
    profReward.towerRun.bonusShopDivision = null;
    profReward.towerRun.routeHistory = [
      { floor: 1, tier: 'hard', bossName: hardOpt.trainerName, dominantType: hardOpt.dominantType, coinsEarned: 122, shopDivision: null },
    ];
    await storage.savePvEProfile(profReward);

    const pickedDiv = await manager.chooseTowerShopDivision({ userId: 'u-map', division: 'moves' });
    expect(pickedDiv.towerRun.chosenShopDivision).toBe('moves');
    expect(pickedDiv.towerRun.routeFreeRewardClaimed).toBe(false);
    expect(pickedDiv.towerRun.bonusShopDivision).toBeTruthy();
    expect(pickedDiv.towerRun.bonusShopDivision).not.toBe('moves');
    expect(pickedDiv.towerRun.routeHistory[0].shopDivision).toBe('moves');

    await expect(
      manager.chooseTowerShopDivision({ userId: 'u-map', division: 'abilities' })
    ).rejects.toThrow(/já escolheu/i);
  });

  it('catálogos expandidos (Torre, Inimigos Exclusivos e Desafio Diário) são 100% válidos e o Dojo atualiza golpes ao evoluir', async () => {
    expect(ROGUELIKE_EVOLUTION_LINES.length).toBeGreaterThanOrEqual(160);
    expect(TOWER_ENEMY_EXTRA_LINES.length).toBeGreaterThanOrEqual(55);
    expect(BALANCED_POKEMON_POOL.length).toBeGreaterThanOrEqual(130);

    // Todos os inimigos exclusivos da Torre são estágio final, válidos em Singles e Doubles, sem Tera Blast
    for (const enemyLine of TOWER_ENEMY_EXTRA_LINES) {
      expect(enemyLine.enemyOnly).toBe(true);
      const stage = enemyLine.stages[0];
      const sp = Dex.species.get(stage.species);
      expect(sp.exists, `Espécie inválida em inimigos extras: ${stage.species}`).toBe(true);
      expect(sp.evos?.length || 0, `Inimigo exclusivo precisa ser estágio final: ${stage.species}`).toBe(0);

      const singlesPaste = buildRoguelikePartyPokePaste(
        [{ lineId: enemyLine.lineId, stageIndex: 0, battlesWon: 0, forbidProtect: true }],
        'singles'
      );
      expect(
        validateTeamAgainstFormat(singlesPaste, ROGUELIKE_SINGLES_FORMAT),
        `Inimigo exclusivo Singles inválido: ${stage.species}`
      ).toEqual([]);
      expect(singlesPaste).not.toMatch(/^\-\s*(Protect|Detect)\s*$/mi);

      const doublesPaste = buildRoguelikePartyPokePaste(
        [
          { lineId: enemyLine.lineId, stageIndex: 0, battlesWon: 0, forbidProtect: true },
          { lineId: 'riolu', stageIndex: 1, battlesWon: 0, forbidProtect: true },
          { lineId: 'gastly', stageIndex: 2, battlesWon: 0, forbidProtect: true },
          { lineId: 'shellos', stageIndex: 1, battlesWon: 0, forbidProtect: true },
        ],
        'doubles'
      );
      expect(
        validateTeamAgainstFormat(doublesPaste, ROGUELIKE_DOUBLES_FORMAT),
        `Inimigo exclusivo Doubles inválido: ${stage.species}`
      ).toEqual([]);
    }

    // Verifica que inimigos exclusivos aparecem efetivamente nos andares médios/altos da Torre
    let sawEnemyExclusive = false;
    for (let floor = 5; floor <= 15; floor++) {
      const boss = buildRoguelikeBossForFloor({
        floorNumber: floor,
        format: 'singles',
        seedKey: 'verify-enemy-exclusive-presence',
      });
      if (boss.members.some((m) => String(m.lineId).startsWith('enemy-'))) {
        sawEnemyExclusive = true;
        break;
      }
    }
    expect(sawEnemyExclusive).toBe(true);

    // Ao evoluir um Pokémon na Torre (Scyther -> Scizor / Kleavor, Bisharp -> Kingambit),
    // o Dojo de Golpes atualiza imediatamente com os golpes exclusivos da nova evolução
    const scytherMoves = getCuratedShopMovesForMember(
      { lineId: 'scyther', stageIndex: 0, battlesWon: 3, setIndex: 0 },
      'singles',
      30
    );
    expect(scytherMoves.map((m) => m.name)).not.toContain('Bullet Punch');
    expect(scytherMoves.map((m) => m.name)).not.toContain('Stone Axe');

    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });
    await manager.startTowerRun({ userId: 'u-evo-moves', format: 'singles' });
    const prof = await storage.getPvEProfile('u-evo-moves');
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.currentFloor = 9;
    prof.towerRun.floorsCleared = 8;
    prof.towerRun.chosenShopDivision = 'moves';
    prof.towerRun.routeFreeRewardClaimed = false;
    prof.towerRun.bonusShopDivision = 'items';
    prof.towerRun.party = [
      { lineId: 'scyther', stageIndex: 0, battlesWon: 6, setIndex: 0 },
      { lineId: 'pawniard', stageIndex: 1, battlesWon: 7, setIndex: 0 },
    ];
    const evoStep = advancePartyEvolutions({
      party: prof.towerRun.party,
      clearedFloor: 8,
      format: 'singles',
    });
    prof.towerRun.pendingBranchEvolutions = evoStep.pendingBranchEvolutions;
    await storage.savePvEProfile(prof);

    // Evolui Scyther -> Scizor e verifica Bullet Punch recém-desbloqueado no Dojo
    const afterScizor = await manager.chooseTowerBranchEvolution({
      userId: 'u-evo-moves',
      partyIndex: 0,
      branchId: 'scizor',
    });
    expect(afterScizor.towerRun.party[0].species).toBe('Scizor');
    const scizorShopMoves = afterScizor.towerRun.shop.moveOptionsByPartyIndex[0];
    const bulletPunchOpt = scizorShopMoves.find((m) => m.name === 'Bullet Punch');
    expect(bulletPunchOpt, 'Bullet Punch deveria aparecer no Dojo após evoluir para Scizor').toBeTruthy();
    expect(bulletPunchOpt.isEvolutionMove).toBe(true);
    for (const opt of scizorShopMoves) {
      expect(isMoveLegalForSpecies('Scizor', opt.name), `Golpe ilegal oferecido para Scizor: ${opt.name}`).toBe(true);
    }

    // Evolui Bisharp -> Kingambit e verifica Kowtow Cleave recém-desbloqueado no Dojo
    const afterKingambit = await manager.chooseTowerBranchEvolution({
      userId: 'u-evo-moves',
      partyIndex: 1,
      branchId: null,
    });
    expect(afterKingambit.towerRun.party[1].species).toBe('Kingambit');
    const kingambitShopMoves = afterKingambit.towerRun.shop.moveOptionsByPartyIndex[1];
    const kowtowOpt = kingambitShopMoves.find((m) => m.name === 'Kowtow Cleave');
    expect(kowtowOpt, 'Kowtow Cleave deveria aparecer no Dojo após evoluir para Kingambit').toBeTruthy();
    expect(kowtowOpt.isEvolutionMove).toBe(true);
    for (const opt of kingambitShopMoves) {
      expect(isMoveLegalForSpecies('Kingambit', opt.name), `Golpe ilegal oferecido para Kingambit: ${opt.name}`).toBe(true);
    }

    // Testa também Scyther -> Kleavor com Stone Axe
    const kleavorMoves = getCuratedShopMovesForMember(
      { lineId: 'scyther', stageIndex: 1, branchId: 'kleavor', battlesWon: 4, setIndex: 0, customMoves: ['U-turn', 'Dual Wingbeat', 'Quick Attack', 'Swords Dance'] },
      'singles',
      30
    );
    const stoneAxeOpt = kleavorMoves.find((m) => m.name === 'Stone Axe');
    expect(stoneAxeOpt, 'Stone Axe deveria aparecer no Dojo após evoluir para Kleavor').toBeTruthy();
    expect(stoneAxeOpt.isEvolutionMove).toBe(true);
  });

  it('evento especial Mercado Mega na loja de moedas prioriza equipe, preserva pedra ao evoluir e ativa Mega Evolução ao vivo em batalha', async () => {
    expect(TOWER_MEGA_STONES.length).toBeGreaterThanOrEqual(40);
    expect(TOWER_SHOP_COSTS.megaStone).toBe(140);

    // 1. Inativo na primeira vitória (andar 1), garantido nos marcos (5 e 10) e prioriza Pokémon da equipe
    const earlyRoll = rollTowerMegaEventForFloor({
      seedKey: 'mega-test-seed',
      floorNumber: 2,
      floorsCleared: 1,
      format: 'singles',
      party: [{ lineId: 'riolu', stageIndex: 1, battlesWon: 1 }],
    });
    expect(earlyRoll.active).toBe(false);

    const milestoneRoll = rollTowerMegaEventForFloor({
      seedKey: 'mega-test-seed',
      floorNumber: 6,
      floorsCleared: 5,
      format: 'singles',
      party: [
        { lineId: 'riolu', stageIndex: 0, battlesWon: 4 },
        { lineId: 'trapinch', stageIndex: 2, battlesWon: 5 },
      ],
    });
    expect(milestoneRoll.active).toBe(true);
    expect(milestoneRoll.isMilestoneSpecial).toBe(true);
    expect(milestoneRoll.items).toHaveLength(3);
    expect(milestoneRoll.items.some((s) => s.isMegaStone && s.megaTargetSpecies === 'Lucario')).toBe(true);
    expect(milestoneRoll.items.some((s) => s.isSignatureItem)).toBe(true);
    expect(milestoneRoll.items.some((s) => s.isRegularShopItem)).toBe(true);

    // Cadência a cada 3 vitórias (3, 6, 9, 12) também abre a Loja Especial com Mega + Assinatura + Item regular
    for (const clearedCount of [3, 6, 9, 12]) {
      const cadenceRoll = rollTowerMegaEventForFloor({
        seedKey: 'mega-test-seed',
        floorNumber: clearedCount + 1,
        floorsCleared: clearedCount,
        format: 'singles',
        party: [{ lineId: 'riolu', stageIndex: 0, battlesWon: 4 }],
      });
      expect(cadenceRoll.active).toBe(true);
      expect(cadenceRoll.isThreeTurnSpecial).toBe(true);
      expect(cadenceRoll.items.some((s) => s.isMegaStone)).toBe(true);
      expect(cadenceRoll.items.some((s) => s.isSignatureItem)).toBe(true);
      expect(cadenceRoll.items.some((s) => s.isRegularShopItem)).toBe(true);
    }

    // Compatibilidade: Lucarionite compatível com Riolu (pré-evo) e Lucario (pronto), nunca com Flygon
    expect(
      isMegaStoneCompatibleWithMember({ lineId: 'riolu', stageIndex: 0, battlesWon: 2 }, 'Lucarionite', 'singles')
    ).toMatchObject({ compatible: true, readyNow: false });
    expect(
      isMegaStoneCompatibleWithMember({ lineId: 'riolu', stageIndex: 1, battlesWon: 4 }, 'Lucarionite', 'singles')
    ).toMatchObject({ compatible: true, readyNow: true });
    expect(
      isMegaStoneCompatibleWithMember({ lineId: 'trapinch', stageIndex: 2, battlesWon: 5 }, 'Lucarionite', 'singles')
    ).toMatchObject({ compatible: false });

    // 2. Fluxo completo no PvEManager: compra por moedas mesmo fora da divisão de itens, sem consumir recompensa grátis
    const localServer = createShowdownLocalServer({});
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: localServer, storage, aiDecisionDelayMs: 0 });
    await manager.startTowerRun({ userId: 'u-mega', format: 'singles' });
    const prof = await storage.getPvEProfile('u-mega');
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.currentFloor = 6;
    prof.towerRun.floorsCleared = 5;
    prof.towerRun.coins = 250;
    prof.towerRun.chosenShopDivision = 'moves';
    prof.towerRun.routeFreeRewardClaimed = false;
    prof.towerRun.bonusShopDivision = 'abilities';
    prof.towerRun.party = [
      { lineId: 'riolu', stageIndex: 0, battlesWon: 5, setIndex: 0 },
      { lineId: 'trapinch', stageIndex: 2, battlesWon: 7, setIndex: 0 },
    ];
    const evoStep = advancePartyEvolutions({
      party: prof.towerRun.party,
      clearedFloor: 5,
      format: 'singles',
    });
    prof.towerRun.pendingBranchEvolutions = evoStep.pendingBranchEvolutions;
    await storage.savePvEProfile(prof);

    // Rejeita equipar Lucarionite no Flygon (incompatível)
    await expect(
      manager.buyTowerShop({
        userId: 'u-mega',
        kind: 'mega',
        partyIndex: 1,
        itemName: 'Lucarionite',
      })
    ).rejects.toThrow(/só pode ser equipada em Lucario/i);

    // Equipa Lucarionite no Riolu usando moedas (sem consumir a recompensa grátis de Golpes)
    const bought = await manager.buyTowerShop({
      userId: 'u-mega',
      kind: 'mega',
      partyIndex: 0,
      itemName: 'Lucarionite',
    });
    expect(bought.ok).toBe(true);
    expect(bought.coinsSpent).toBe(140);
    expect(bought.usedFreeRouteReward).toBe(false);
    expect(bought.isMegaEventPurchase).toBe(true);
    expect(bought.towerRun.coins).toBe(110);
    expect(bought.towerRun.routeFreeRewardClaimed).toBe(false);
    expect(bought.towerRun.party[0].item).toBe('Lucarionite');
    expect(bought.towerRun.shop.megaEvent.active).toBe(true);

    // Evolui Riolu -> Lucario e verifica que a Lucarionite é preservada
    const evolved = await manager.chooseTowerBranchEvolution({
      userId: 'u-mega',
      partyIndex: 0,
      branchId: null,
    });
    expect(evolved.towerRun.party[0].species).toBe('Lucario');
    expect(evolved.towerRun.party[0].item).toBe('Lucarionite');
    expect(evolved.towerRun.party[0].battlesWon).toBe(0);

    // 3. Batalha real no BattleStream: valida Mega Evolução ao vivo (|-mega|) com Tera 100% bloqueado
    const playerPaste = buildRoguelikePartyPokePaste(
      [{ lineId: 'riolu', stageIndex: 1, battlesWon: 5, setIndex: 0, customItem: 'Lucarionite' }],
      'singles'
    );
    const enemyPaste = buildRoguelikePartyPokePaste(
      [{ lineId: 'trapinch', stageIndex: 2, battlesWon: 5, setIndex: 0 }],
      'singles'
    );
    expect(validateTeamAgainstFormat(playerPaste, ROGUELIKE_SINGLES_FORMAT)).toEqual([]);

    const started = await localServer.startPvEBattle({
      format: ROGUELIKE_SINGLES_FORMAT,
      p1Nick: 'MegaTester',
      p2Nick: 'BossTest',
      p1TeamPaste: playerPaste,
      p2TeamPaste: enemyPaste,
    });
    const room = localServer.rooms.get(started.roomId);
    expect(room).toBeTruthy();
    const deadline = Date.now() + 5000;
    while (!room.lastRequest.p1 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 15));
    }
    const fakeClient = {
      userid: room.p1Id,
      nick: 'MegaTester',
      ws: { readyState: 1, OPEN: 1, send: () => {} },
      rooms: new Set([room.roomId]),
    };

    const parseP1Req = () =>
      room.lastRequest.p1 ? JSON.parse(room.lastRequest.p1.slice('|request|'.length)) : null;

    let reqJson = parseP1Req();
    if (reqJson?.teamPreview) {
      localServer.handleRoomCommand(fakeClient, room.roomId, '/choose team 1');
      await room.stream.write('>p2 team 1');
      const turnDeadline = Date.now() + 5000;
      while ((!parseP1Req()?.active) && Date.now() < turnDeadline) {
        await new Promise((r) => setTimeout(r, 15));
      }
      reqJson = parseP1Req();
    }

    expect(reqJson?.active?.[0]?.canMegaEvo).toBe(true);
    expect(reqJson?.active?.[0]?.canTerastallize).toBeUndefined();

    localServer.handleRoomCommand(fakeClient, room.roomId, '/choose move 1 mega');
    await room.stream.write('>p2 move 1');
    await new Promise((r) => setTimeout(r, 120));
    const logs = room.publicLogs.join('\n');
    expect(logs).toContain('|-mega|p1a: Lucario|Lucario|Lucarionite');
    expect(logs).not.toContain('|-terastallize|');
  });

  it('100% dos sets do Desafio Diário, Torre, Inimigos e Dojo são coerentes (zero Belch sem Berry, Assault Vest com Status, Choice+Setup, Dream Eater sem Sleep etc.)', () => {
    // 1. Pool do Desafio Diário (todas as variantes Singles e Doubles)
    for (const entry of BALANCED_POKEMON_POOL) {
      for (const fmt of ['singles', 'doubles']) {
        const variants = getMovesetVariantsForPoolEntry(entry, fmt);
        variants.forEach((v, idx) => {
          const issues = auditPvESetCoherence({
            species: entry.species,
            format: fmt,
            item: v.item,
            ability: v.ability,
            nature: v.nature,
            moves: v.moves,
          });
          expect(issues, `Daily ${entry.species} (${fmt} #${idx}) @ ${v.item}: ${v.moves.join(', ')}`).toEqual([]);
        });
      }
    }

    // 2. Matchups reais gerados do Desafio Diário (após Item Clause e troca de itens)
    for (let d = 1; d <= 10; d++) {
      const dateKey = `2026-08-${String(d).padStart(2, '0')}`;
      for (const fmt of ['singles', 'doubles']) {
        const matchup = generateDailyBalancedMatchup({ dateKey, format: fmt, seedSalt: `coh-${d}` });
        const pastes = [
          matchup.aiPokePaste,
          ...(matchup.rentalOptions || []).map((opt) => opt.pokePaste),
        ];
        for (const paste of pastes) {
          const parsed = parseTeamPreviewSummary(paste);
          for (const mon of parsed) {
            const issues = auditPvESetCoherence({
              species: mon.species,
              format: fmt,
              item: mon.item || '',
              ability: mon.ability || '',
              moves: mon.moves || [],
            });
            expect(issues, `Live Daily ${dateKey} ${fmt} ${mon.species} @ ${mon.item}: ${mon.moves.join(', ')}`).toEqual([]);
          }
        }
      }
    }

    // 3. Todas as linhas da Torre e Inimigos Exclusivos
    for (const line of [...ROGUELIKE_EVOLUTION_LINES, ...TOWER_ENEMY_EXTRA_LINES]) {
      for (const stage of line.stages) {
        const variants = stage.branches ? Object.values(stage.branches) : [stage];
        for (const variant of variants) {
          for (const [key, fmt] of [['singlesSets', 'singles'], ['doublesSets', 'doubles']]) {
            (variant[key] || []).forEach((s, idx) => {
              const issues = auditPvESetCoherence({
                species: variant.species,
                format: fmt,
                item: s.item,
                ability: s.ability,
                nature: s.nature,
                moves: s.moves,
              });
              expect(issues, `Tower ${variant.species} (${fmt} #${idx}) @ ${s.item}: ${s.moves.join(', ')}`).toEqual([]);
            });
          }
        }
      }
    }

    // 4. Dojo da Torre nunca recomenda golpes gimmick/inutilizáveis nem golpes de Doubles em Singles
    const dojoChecks = [
      { lineId: 'toxel', stageIndex: 1, battlesWon: 4 },
      { lineId: 'gastly', stageIndex: 2, battlesWon: 6 },
      { lineId: 'slowpoke', stageIndex: 1, branchId: 'slowbro', battlesWon: 4 },
    ];
    for (const member of dojoChecks) {
      const singlesMoves = getCuratedShopMovesForMember(member, 'singles', 30).map((m) => m.name);
      expect(singlesMoves).not.toContain('Belch');
      expect(singlesMoves).not.toContain('Dream Eater');
      expect(singlesMoves).not.toContain('Last Resort');
      expect(singlesMoves).not.toContain('Helping Hand');
      expect(singlesMoves).not.toContain('Follow Me');
    }
  });

  it('resumo da equipe da Torre expõe todos os dados competitivos (nature, EVs, IVs, stats finais, BST e movesMeta)', () => {
    const member = { lineId: 'gible', stageIndex: 2, setIndex: 0 };
    const singles = buildMemberPreview(member, 'singles');
    const doubles = buildMemberPreview(member, 'doubles');
    const aug = buildMemberPreview(member, 'singles', {
      explicitLevelBase: 50,
      teamLevelBonus: 4,
    });

    expect(singles.nature).toBeTruthy();
    expect(singles.evs).toMatch(/\d+\s+(HP|Atk|Def|SpA|SpD|Spe)/);
    expect(singles.evsMap).toBeDefined();
    expect(singles.ivsMap).toEqual({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 });
    expect(singles.statsLevel).toBe(50);
    expect(doubles.statsLevel).toBe(50);
    expect(aug.statsLevel).toBe(54);
    expect(singles.stats.hp).toBe(doubles.stats.hp);
    expect(singles.bst).toBe(600);
    expect(singles.movesMeta).toHaveLength(singles.moves.length);
    for (const mm of singles.movesMeta) {
      expect(mm.name).toBeTruthy();
      expect(mm.type).toBeTruthy();
      expect(['Physical', 'Special', 'Status']).toContain(mm.category);
    }
  });

  it('treinadores difíceis da Torre não empilham dragões e mantêm alta variedade de espécies', () => {
    expect(ROGUELIKE_EVOLUTION_LINES.length).toBeGreaterThanOrEqual(200);
    expect(TOWER_ENEMY_EXTRA_LINES.length).toBeGreaterThanOrEqual(80);

    for (const floor of [1, 5, 10, 15]) {
      const cap = floor <= 3 ? 1 : 2;
      const seenSpecies = new Set();
      for (let d = 1; d <= 12; d++) {
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: 'doubles',
          seedKey: `2026-12-${String(d).padStart(2, '0')}`,
          tier: 'hard',
        });
        const dragonCount = boss.preview.filter((p) => p.types.includes('Dragon')).length;
        expect(dragonCount, `Floor ${floor} d${d} dragons: ${boss.preview.map((p) => p.species).join(', ')}`).toBeLessThanOrEqual(cap);
        boss.preview.forEach((p) => seenSpecies.add(p.species));
      }
      expect(seenSpecies.size).toBeGreaterThanOrEqual(floor <= 3 ? 25 : 40);
    }
  });

  it('permite trocar itens entre os Pokémon da equipe na Torre respeitando Eviolite, Assault Vest, Mega Pedras e persistência', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async getPvEProfilesForUsers(uids) {
        return uids.map((u) => profiles.get(u)).filter(Boolean);
      },
      async savePvEProfile(p) {
        profiles.set(p.userId, p);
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

    const todayKey = getDailyChallengeForDate().dateKey;
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });
    const runId = 'swap-items-test-run';
    const baseRun = {
      runId,
      dateKey: todayKey,
      weekKey: todayKey,
      towerMode: 'classic',
      format: 'doubles',
      phase: 'ready',
      currentFloor: 5,
      totalFloors: 15,
      floorsCleared: 4,
      coins: 120,
      party: [
        { lineId: 'gible', stageIndex: 2, setIndex: 0, customItem: 'Life Orb', battlesWon: 4 },
        { lineId: 'ralts', stageIndex: 2, branchId: 'gardevoir', setIndex: 0, customItem: 'Focus Sash', battlesWon: 4 },
        { lineId: 'trapinch', stageIndex: 0, setIndex: 0, customItem: 'Eviolite', battlesWon: 0 },
        { lineId: 'riolu', stageIndex: 1, setIndex: 0, customItem: 'Lucarionite', battlesWon: 4 },
      ],
      pendingChoices: [],
      pendingBranchEvolutions: [],
      lastEvolutions: [],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await storage.savePvEProfile({
      ...manager.createDefaultProfile('u-swap'),
      towerRun: baseRun,
      towerSaves: [baseRun],
    });

    // Troca válida entre Garchomp (Life Orb) e Gardevoir (Focus Sash) na fase ready
    const swapped = await manager.swapTowerPartyItems({ userId: 'u-swap', fromIndex: 0, toIndex: 1 });
    expect(swapped.ok).toBe(true);
    expect(swapped.towerRun.party[0].item).toBe('Focus Sash');
    expect(swapped.towerRun.party[1].item).toBe('Life Orb');

    // Persiste ao recarregar o overview
    const overviewAfter = await manager.getOverviewForUser('u-swap', 'TreinadorSwap');
    expect(overviewAfter.tower.activeRun.party[0].item).toBe('Focus Sash');
    expect(overviewAfter.tower.activeRun.party[1].item).toBe('Life Orb');

    // Também funciona em reward_draft
    const prof = await storage.getPvEProfile('u-swap');
    prof.towerRun.phase = 'reward_draft';
    await storage.savePvEProfile(prof);
    const swappedBack = await manager.swapTowerPartyItems({ userId: 'u-swap', fromIndex: 0, toIndex: 1 });
    expect(swappedBack.towerRun.party[0].item).toBe('Life Orb');
    expect(swappedBack.towerRun.party[1].item).toBe('Focus Sash');

    // Bloqueia Eviolite indo para Pokémon em estágio final (Garchomp)
    await expect(
      manager.swapTowerPartyItems({ userId: 'u-swap', fromIndex: 0, toIndex: 2 })
    ).rejects.toThrow(/Eviolite/i);

    // Bloqueia Mega Pedra indo para Pokémon incompatível (Lucarionite -> Garchomp)
    await expect(
      manager.swapTowerPartyItems({ userId: 'u-swap', fromIndex: 0, toIndex: 3 })
    ).rejects.toThrow(/Lucarionite/i);

    // Bloqueia índices iguais ou fora dos limites
    await expect(
      manager.swapTowerPartyItems({ userId: 'u-swap', fromIndex: 0, toIndex: 0 })
    ).rejects.toThrow();
    await expect(
      manager.swapTowerPartyItems({ userId: 'u-swap', fromIndex: 0, toIndex: 9 })
    ).rejects.toThrow();
  });

  it('libera Mega Evoluções inimigas a partir do Andar 10 (10-15), cobre todas as Megas e garante mega evolução em Singles e Doubles', async () => {
    const megaStoneNames = new Set(TOWER_MEGA_STONES.map((s) => s.name));
    expect(findBossMegaStoneForSpecies('Garchomp')?.name).toBe('Garchompite');
    expect(findBossMegaStoneForSpecies('Zygarde-Complete')?.name).toBe('Zygardite');
    expect(TOWER_MEGA_STONES.length).toBeGreaterThanOrEqual(89);

    // Todas as 96 formas Mega não-CAP têm override no Desafio Diário
    for (const sp of Dex.species.all()) {
      if (sp.exists && sp.isNonstandard !== 'CAP' && sp.isMega && sp.requiredItem) {
        expect(MEGA_BUILD_OVERRIDES[sp.name], `Override ausente para ${sp.name}`).toBeTruthy();
      }
    }

    // Andares anteriores ao 10 (1-9) NÃO podem ter Mega Stones nos inimigos
    for (const floor of [1, 3, 4, 5, 6, 8, 9]) {
      for (const tier of ['easy', 'normal', 'hard']) {
        const boss = buildRoguelikeBossForFloor({
          floorNumber: floor,
          format: 'singles',
          seedKey: '2026-12-20',
          tier,
          allowMega: true,
        });
        expect(boss.megaAce).toBeNull();
        expect(boss.preview.some((m) => m.item && megaStoneNames.has(m.item))).toBe(false);
      }
    }

    // Todos os andares de formas finais (10 a 15) recebem 1 Mega Pedra compatível por padrão
    for (const floor of [10, 11, 12, 13, 14, 15]) {
      const boss = buildRoguelikeBossForFloor({
        floorNumber: floor,
        format: 'singles',
        seedKey: '2026-12-20',
        tier: 'normal',
      });
      const megaHolders = boss.preview.filter(
        (m) => m.item && (megaStoneNames.has(m.item) || isMegaStoneItem(m.item))
      );
      expect(megaHolders.length).toBe(1);
      expect(boss.megaAce).toBeTruthy();
      expect(megaHolders[0].item).toBe(boss.megaAce.stoneName);
    }

    // Garante que CompetitiveBattleAI sempre inclui "mega" em Doubles quando canMegaEvo está disponível
    const doublesAi = new CompetitiveBattleAI({ side: 'p1', gameType: 'doubles', difficulty: 'master' });
    const doublesCmd = doublesAi.chooseAction({
      active: [
        {
          canMegaEvo: true,
          moves: [
            { move: 'Earthquake', id: 'earthquake', target: 'allAdjacent' },
            { move: 'Dragon Claw', id: 'dragonclaw', target: 'normal' },
            { move: 'Rock Slide', id: 'rockslide', target: 'allAdjacentFoes' },
            { move: 'Protect', id: 'protect', target: 'self' },
          ],
        },
        {
          moves: [
            { move: 'Protect', id: 'protect', target: 'self' },
            { move: 'Dazzling Gleam', id: 'dazzlinggleam', target: 'allAdjacentFoes' },
          ],
        },
      ],
      side: {
        id: 'p1',
        pokemon: [
          { ident: 'p1: Garchomp', details: 'Garchomp, L50', active: true, condition: '183/183', item: 'garchompite', ability: 'roughskin', baseAbility: 'roughskin', moves: ['earthquake', 'dragonclaw', 'rockslide', 'protect'], stats: { atk: 182, def: 115, spa: 90, spd: 105, spe: 169 } },
          { ident: 'p1: Clefable', details: 'Clefable, L50', active: true, condition: '202/202', item: 'sitrusberry', ability: 'magicguard', baseAbility: 'magicguard', moves: ['protect', 'dazzlinggleam'], stats: { atk: 70, def: 120, spa: 130, spd: 125, spe: 80 } },
        ],
      },
    });
    expect(doublesCmd).toMatch(/\bmega\b/);

    // Valida que CompetitiveBattleAI envia "move X mega" quando recebe canMegaEvo em BattleStream
    const stream = new BattleStream();
    const p1Team = Teams.pack(
      Teams.import(
        [
          'Charizard @ Charizardite Y',
          'Ability: Blaze',
          'EVs: 252 SpA / 4 SpD / 252 Spe',
          'Timid Nature',
          '- Flamethrower',
          '- Solar Beam',
          '- Focus Blast',
          '- Roost',
        ].join('\n')
      )
    );
    const p2Team = Teams.pack(
      Teams.import(
        [
          'Snorlax @ Leftovers',
          'Ability: Thick Fat',
          'EVs: 252 HP / 252 SpD / 4 Def',
          'Careful Nature',
          '- Body Slam',
          '- Rest',
          '- Curse',
          '- Earthquake',
        ].join('\n')
      )
    );

    const p1Ai = new CompetitiveBattleAI({ side: 'p1', difficulty: 'master' });
    const p2Ai = new CompetitiveBattleAI({ side: 'p2', difficulty: 'tactical' });
    let sawMegaProtocol = false;
    let p1SentMegaCmd = false;

    const readLoop = (async () => {
      for await (const chunk of stream) {
        if (chunk.includes('|-mega|')) {
          sawMegaProtocol = true;
        }
        const lines = chunk.split('\n');
        p1Ai.observeProtocol(lines);
        p2Ai.observeProtocol(lines);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.startsWith('|request|')) {
            const payload = line.slice('|request|'.length);
            if (!payload) continue;
            const req = JSON.parse(payload);
            const sideId = req?.side?.id;
            if (sideId === 'p1') {
              const cmd = p1Ai.chooseAction(req);
              if (cmd) {
                if (cmd.includes(' mega')) p1SentMegaCmd = true;
                await stream.write(`>p1 ${cmd}`);
              }
            } else if (sideId === 'p2') {
              const cmd = p2Ai.chooseAction(req);
              if (cmd) {
                await stream.write(`>p2 ${cmd}`);
              }
            }
          }
        }
        if (chunk.includes('|win|') || chunk.includes('|tie|')) break;
      }
    })();

    await stream.write(`>start {"formatid":"gen9customgame"}`);
    await stream.write(`>player p1 {"name":"Chefe","team":"${p1Team}"}`);
    await stream.write(`>player p2 {"name":"Desafiante","team":"${p2Team}"}`);
    await readLoop;

    expect(p1SentMegaCmd).toBe(true);
    expect(sawMegaProtocol).toBe(true);
  });

  it('oferece itens assinatura compatíveis no Mercado Mega e respeita Mochila de 6 slots + 1 item/vitória', async () => {
    const sigItems = TOWER_SIGNATURE_ITEMS.map((s) => s.name);
    expect(sigItems).toContain('Light Ball');
    expect(sigItems).toContain('Thick Club');
    expect(sigItems).toContain('Soul Dew');
    expect(sigItems).not.toContain('Flame Orb');
    expect(sigItems).not.toContain('Toxic Orb');

    const regularShopNames = TOWER_SHOP_ITEMS.map((it) => it.name);
    expect(regularShopNames).toContain('Flame Orb');
    expect(regularShopNames).toContain('Toxic Orb');

    // Loja Especial a cada 3 turnos inclui Mega Pedra + Item Assinatura + Item regular
    const partyWithPika = [
      { lineId: 'pichu', stageIndex: 1, setIndex: 0, customItem: 'Focus Sash', battlesWon: 4 },
      { lineId: 'gible', stageIndex: 2, setIndex: 0, customItem: 'Life Orb', battlesWon: 4 },
    ];
    const event = rollTowerMegaEventForFloor({
      seedKey: '2026-12-20',
      floorNumber: 4,
      floorsCleared: 3,
      party: partyWithPika,
      format: 'singles',
    });
    expect(event.active).toBe(true);
    expect(event.isThreeTurnSpecial).toBe(true);
    expect(event.items).toHaveLength(3);
    const sigEntry = event.items.find((it) => it.isSignatureItem);
    expect(sigEntry).toBeTruthy();
    expect(sigEntry.name).toBe('Light Ball');
    expect(sigEntry.signatureMatchSpecies).toBe('Pikachu');
    expect(event.items.some((it) => it.isMegaStone)).toBe(true);
    expect(event.items.some((it) => it.isRegularShopItem)).toBe(true);

    // Testa Mochila de Itens (6 slots), compras diretas para Mochila em ambas as lojas e preservação ao substituir Pokémon
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
      async getAllUsers() { return []; },
    };
    const todayKey = getDailyChallengeForDate().dateKey;
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });

    const run = {
      runId: 'inv-and-sig-run',
      dateKey: todayKey,
      weekKey: todayKey,
      towerMode: 'classic',
      format: 'singles',
      phase: 'reward_draft',
      currentFloor: 4,
      totalFloors: 15,
      floorsCleared: 3,
      coins: 800,
      chosenShopDivision: 'items',
      routeFreeRewardClaimed: true,
      bonusShopDivision: 'moves',
      itemPurchasedThisFloor: false,
      itemInventory: ['Leftovers', 'Heavy-Duty Boots', 'Choice Scarf', 'Assault Vest', 'Choice Band'],
      party: [
        { lineId: 'pichu', stageIndex: 1, setIndex: 0, customItem: 'Focus Sash', battlesWon: 4 },
        { lineId: 'gible', stageIndex: 2, setIndex: 0, customItem: 'Life Orb', battlesWon: 4 },
        { lineId: 'trapinch', stageIndex: 2, setIndex: 0, customItem: 'Sitrus Berry', battlesWon: 4 },
        { lineId: 'riolu', stageIndex: 1, setIndex: 0, customItem: 'Rocky Helmet', battlesWon: 4 },
      ],
      pendingChoices: [
        {
          choiceId: 'swap-choice-1',
          kind: 'recruit',
          lineId: 'charmander',
          stageIndex: 1,
          setIndex: 0,
        },
      ],
      pendingBranchEvolutions: [],
      lastEvolutions: [],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await storage.savePvEProfile({
      ...manager.createDefaultProfile('u-inv'),
      towerRun: run,
      towerSaves: [run],
    });

    // Guardar 6º item na Mochila deixa Pikachu sem item (__none__) e com PokéPaste válido no Showdown
    const stored = await manager.manageTowerInventory({
      userId: 'u-inv',
      action: 'store',
      partyIndex: 0,
    });
    expect(stored.towerRun.itemInventory).toHaveLength(6);
    expect(stored.towerRun.itemInventory[5]).toBe('Focus Sash');
    expect(stored.towerRun.party[0].item).toBeNull();
    const profAfterStore = await storage.getPvEProfile('u-inv');
    expect(profAfterStore.towerRun.party[0].customItem).toBe(TOWER_ITEMLESS_SENTINEL);
    const paste = buildRoguelikePartyPokePaste(profAfterStore.towerRun.party, 'singles');
    expect(validateTeamAgainstFormat(paste, ROGUELIKE_SINGLES_FORMAT)).toEqual([]);

    // Mochila cheia (6/6) rejeita novo store, mas permite equip (substituindo item em Flygon e devolvendo Sitrus Berry à Mochila)
    await expect(
      manager.manageTowerInventory({ userId: 'u-inv', action: 'store', partyIndex: 1 })
    ).rejects.toThrow(/Mochila cheia/i);

    const equipped = await manager.manageTowerInventory({
      userId: 'u-inv',
      action: 'equip',
      inventoryIndex: 0, // Leftovers
      partyIndex: 2, // Flygon segurando Sitrus Berry
    });
    expect(equipped.towerRun.party[2].item).toBe('Leftovers');
    expect(equipped.towerRun.itemInventory[0]).toBe('Sitrus Berry');
    expect(equipped.towerRun.itemInventory).toHaveLength(6);

    // Descartar libera slot na Mochila
    const discarded = await manager.manageTowerInventory({
      userId: 'u-inv',
      action: 'discard',
      inventoryIndex: 3, // Assault Vest
    });
    expect(discarded.towerRun.itemInventory).toHaveLength(5);

    // Loja Especial de 3 turnos traz Mega Pedras + Itens Assinatura + Itens Regulares
    const specialStock = discarded.towerRun.shop.megaEvent.items;
    expect(specialStock.some((it) => it.isMegaStone)).toBe(true);
    expect(specialStock.some((it) => it.isSignatureItem)).toBe(true);
    expect(specialStock.some((it) => it.isRegularShopItem)).toBe(true);

    // Comprar Light Ball (assinatura) no Mercado Especial funciona em Pikachu e consome 1/3 usos de itens na vitória
    const boughtSig = await manager.buyTowerShop({
      userId: 'u-inv',
      kind: 'mega',
      partyIndex: 0,
      itemName: 'Light Ball',
    });
    expect(boughtSig.towerRun.party[0].item).toBe('Light Ball');
    expect(boughtSig.towerRun.shop.itemPurchasesUsed).toBe(1);
    expect(boughtSig.towerRun.shop.itemPurchasesRemaining).toBe(2);
    expect(boughtSig.towerRun.shop.itemPurchasedThisFloor).toBe(false);

    // Comprar da Loja Especial (kind: 'mega') direto para a Mochila funciona até com Mega Pedra sem portador no time
    const specialNamesBefore = specialStock.map((it) => it.name);
    const specialStone = specialStock.find((it) => it.isMegaStone) || specialStock[0];
    const boughtMegaToBag = await manager.buyTowerShop({
      userId: 'u-inv',
      kind: 'mega',
      targetBag: true,
      itemName: specialStone.name,
    });
    expect(boughtMegaToBag.purchasedToBag).toBe(true);
    expect(boughtMegaToBag.purchasedItem).toBe(specialStone.name);
    expect(boughtMegaToBag.towerRun.itemInventory).toContain(specialStone.name);
    expect(boughtMegaToBag.towerRun.itemInventory).toHaveLength(6);

    // Estoque da Loja Especial NÃO substitui itens comprados no mesmo turno; ficam marcados como purchased
    const specialStockAfter = boughtMegaToBag.towerRun.shop.megaEvent.items;
    expect(specialStockAfter.map((it) => it.name)).toEqual(specialNamesBefore);
    expect(specialStockAfter.find((it) => it.name === 'Light Ball')?.purchased).toBe(true);
    expect(specialStockAfter.find((it) => it.name === specialStone.name)?.purchased).toBe(true);
    await expect(
      manager.buyTowerShop({
        userId: 'u-inv',
        kind: 'mega',
        partyIndex: 0,
        itemName: 'Light Ball',
      })
    ).rejects.toThrow(/já foi comprado/i);

    // Libera 1 espaço na Mochila e compra da Loja de Itens comum (kind: 'item') direto para a Mochila
    await manager.manageTowerInventory({
      userId: 'u-inv',
      action: 'discard',
      inventoryIndex: 5,
    });
    const regularShopItem = boughtMegaToBag.towerRun.shop.items[0];
    expect(regularShopItem).toBeTruthy();
    const boughtItemToBag = await manager.buyTowerShop({
      userId: 'u-inv',
      kind: 'item',
      targetBag: true,
      itemName: regularShopItem.name,
    });
    expect(boughtItemToBag.purchasedToBag).toBe(true);
    expect(boughtItemToBag.purchasedItem).toBe(regularShopItem.name);
    expect(boughtItemToBag.towerRun.itemInventory).toContain(regularShopItem.name);
    expect(boughtItemToBag.towerRun.shop.itemPurchasedThisFloor).toBe(true);

    // Ao substituir um Pokémon em equipe completa (6 membros), o item do Pokémon antigo vai para a Mochila
    const swapProfile = await storage.getPvEProfile('u-inv');
    swapProfile.towerRun.itemInventory = ['Leftovers'];
    swapProfile.towerRun.party = [
      { lineId: 'pichu', stageIndex: 1, setIndex: 0, customItem: 'Light Ball', battlesWon: 4 },
      { lineId: 'gible', stageIndex: 2, setIndex: 0, customItem: 'Life Orb', battlesWon: 4 },
      { lineId: 'trapinch', stageIndex: 2, setIndex: 0, customItem: 'Sitrus Berry', battlesWon: 4 },
      { lineId: 'riolu', stageIndex: 1, setIndex: 0, customItem: 'Rocky Helmet', battlesWon: 4 },
      { lineId: 'eevee', stageIndex: 1, branchId: 'espeon', setIndex: 0, customItem: 'Choice Specs', battlesWon: 4 },
      { lineId: 'bulbasaur', stageIndex: 2, setIndex: 0, customItem: 'Black Sludge', battlesWon: 4 },
    ];
    await storage.savePvEProfile(swapProfile);

    const afterSwap = await manager.pickTowerChoice({
      userId: 'u-inv',
      choiceId: 'swap-choice-1',
      replaceIndex: 3, // Lucario segurando Rocky Helmet
    });
    expect(afterSwap.storedReplacedItem).toBe('Rocky Helmet');
    expect(afterSwap.towerRun.itemInventory).toContain('Rocky Helmet');
    expect(afterSwap.towerRun.party[3].species).toBe('Charmeleon');
    expect(afterSwap.towerRun.party[3].item).toBeNull();

    // Golpes continuam liberados normalmente (3/3)
    const dojoMoves = getCuratedShopMovesForMember(afterSwap.towerRun.party[1], 'singles');
    expect(dojoMoves.length).toBeGreaterThan(0);
    const boughtMove = await manager.buyTowerShop({
      userId: 'u-inv',
      kind: 'move',
      partyIndex: 1,
      moveSlotIndex: 3,
      moveName: dojoMoves[0].name,
    });
    expect(boughtMove.ok).toBe(true);
    expect(boughtMove.towerRun.shop.movePurchasesUsed).toBe(1);
    expect(boughtMove.towerRun.shop.movePurchasesRemaining).toBe(2);
  });

  it('constrói grafo planar de largura variável com Chefe Único (5/10/15), Oficina, Evento e bloqueia rotas desconectadas', async () => {
    const graph = buildTowerRouteGraph({ seedKey: 'daily-tower-2026-12-20', totalFloors: 15 });
    expect(graph).toHaveLength(15);

    const seenWidths = new Set();
    let workshopCount = 0;
    let eventCount = 0;

    for (let idx = 0; idx < graph.length; idx++) {
      const floorNode = graph[idx];
      const isBossFloor = floorNode.floor % 5 === 0 || floorNode.floor === 15;
      seenWidths.add(floorNode.lanes.length);

      if (isBossFloor) {
        // Todos os ramos convergem para 1 único Chefe centralizado no slot 2
        expect(floorNode.lanes).toHaveLength(1);
        expect(floorNode.lanes[0].xSlot).toBe(2);
        expect(floorNode.lanes[0].nodeKind).toBe('milestone');
      } else {
        expect(floorNode.lanes.length).toBeGreaterThanOrEqual(3);
        expect(floorNode.lanes.length).toBeLessThanOrEqual(5);
      }

      const slots = floorNode.lanes.map((l) => l.xSlot);
      expect(new Set(slots).size).toBe(floorNode.lanes.length);
      for (let i = 1; i < slots.length; i++) {
        // Nós ordenados estritamente da esquerda para a direita
        expect(slots[i]).toBeGreaterThan(slots[i - 1]);
      }

      for (const lane of floorNode.lanes) {
        expect(lane.gainLabel).toBe('');
        expect(lane.limitationLabel).toBe('');
        if (lane.nodeKind === 'workshop') workshopCount += 1;
        if (lane.nodeKind === 'event') eventCount += 1;
        if (floorNode.floor < 15) {
          expect(lane.nextLanes.length).toBeGreaterThanOrEqual(1);
        } else {
          expect(lane.nextLanes).toEqual([]);
        }
      }

      if (floorNode.floor < 15) {
        const upperLanes = graph[idx + 1].lanes;
        const incoming = new Set();
        // Verifica planaridade estrita (zero arestas cruzando): max(edges[i]) <= min(edges[j]) para i < j
        for (let i = 0; i < floorNode.lanes.length; i++) {
          const edgesI = floorNode.lanes[i].nextLanes;
          edgesI.forEach((t) => incoming.add(t));
          if (i + 1 < floorNode.lanes.length) {
            const edgesNext = floorNode.lanes[i + 1].nextLanes;
            const maxLeft = Math.max(...edgesI);
            const minRight = Math.min(...edgesNext);
            expect(
              maxLeft,
              `Cruzamento de arestas detectado no Andar ${floorNode.floor} entre lane ${i} e ${i + 1}`
            ).toBeLessThanOrEqual(minRight);
          }
        }
        // Nenhum nó órfão no andar superior
        expect(incoming.size).toBe(upperLanes.length);
      }
    }

    // Largura varia entre 1 (Chefe), 3, 4 e 5 (diamante real) e há Oficinas + Eventos na escalada
    expect(seenWidths.has(1)).toBe(true);
    expect(seenWidths.has(3)).toBe(true);
    expect(seenWidths.has(4) || seenWidths.has(5)).toBe(true);
    expect(workshopCount).toBeGreaterThanOrEqual(3);
    expect(eventCount).toBeGreaterThanOrEqual(3);

    // Divergência real de ramos: escolher extrema esquerda vs extrema direita no Andar 1 alcança conjuntos distintos no Andar 2
    const leftF2 = new Set(graph[0].lanes[0].nextLanes);
    const rightF2 = new Set(graph[0].lanes[graph[0].lanes.length - 1].nextLanes);
    expect([...leftF2].some((x) => !rightF2.has(x))).toBe(true);
    expect([...rightF2].some((x) => !leftF2.has(x))).toBe(true);

    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
      async getAllUsers() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });

    // No Andar 1 todas as 3 rotas estão abertas e o Andar 15 converge para 1 único Campeão
    const started = await manager.startTowerRun({ userId: 'u-graph', format: 'singles' });
    const picks = started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    const floor1Ready = await manager.pickTowerChoice({ userId: 'u-graph', choiceIds: picks });

    expect(floor1Ready.towerRun.mapNodes).toHaveLength(15);
    expect(floor1Ready.towerRun.mapNodes[4].lanes).toHaveLength(1);
    expect(floor1Ready.towerRun.mapNodes[9].lanes).toHaveLength(1);
    expect(floor1Ready.towerRun.mapNodes[14].lanes).toHaveLength(1);
    expect(floor1Ready.towerRun.enemyOptions.every((o) => o.reachable === true)).toBe(true);
    expect(floor1Ready.towerRun.enemyOptions.every((o) => !o.hasMegaAce)).toBe(true);

    // Simula vitória na lane 0 no Andar 1 → no Andar 2 apenas as nextLanes dessa rota ficam acessíveis
    const floor1Node0 = floor1Ready.towerRun.mapNodes[0].lanes[0];
    const allowedFloor2Lanes = new Set(floor1Node0.nextLanes);
    const floor2Lanes = floor1Ready.towerRun.mapNodes[1].lanes;
    const blockedFloor2LaneIdx = floor2Lanes.find((l) => !allowedFloor2Lanes.has(l.laneIndex))?.laneIndex;
    expect(blockedFloor2LaneIdx).toBeDefined();

    const prof = await storage.getPvEProfile('u-graph');
    prof.towerRun.currentFloor = 2;
    prof.towerRun.floorsCleared = 1;
    prof.towerRun.coins = 200;
    prof.towerRun.routeHistory = [
      {
        floor: 1,
        tier: floor1Node0.tier,
        laneIndex: 0,
        bossName: 'Treinador Rota 0',
        dominantType: 'Fire',
        coinsEarned: 90,
        shopDivision: floor1Node0.division,
        gainLabel: '',
        limitationLabel: '',
      },
    ];
    await storage.savePvEProfile(prof);

    const floor2Overview = await manager.getOverviewForUser('u-graph', 'GraphTester');
    const floor2Options = floor2Overview.tower.activeRun.enemyOptions;
    const blockedOption = floor2Options.find((o) => o.laneIndex === blockedFloor2LaneIdx);
    const reachableOptions = floor2Options.filter((o) => o.reachable);
    const reachableOption = reachableOptions[0];
    expect(blockedOption.reachable).toBe(false);
    expect(reachableOptions.length).toBe(floor1Node0.nextLanes.length);
    expect(reachableOption.reachable).toBe(true);

    // Tentar selecionar a rota bloqueada por laneIndex deve falhar no servidor
    await expect(
      manager.selectTowerEnemy({ userId: 'u-graph', laneIndex: blockedOption.laneIndex })
    ).rejects.toThrow(/caminho escolhido no andar anterior/i);

    const okSelect = await manager.selectTowerEnemy({
      userId: 'u-graph',
      laneIndex: reachableOption.laneIndex,
    });
    expect(okSelect.ok).toBe(true);
    expect(okSelect.towerRun.selectedLaneIndex).toBe(reachableOption.laneIndex);

    // Testa resolução de Evento (Andar 2) em 2 etapas (opções ocultas antes de entrar) e Oficina (Andar 3)
    const eventLane = floor2Options.find((o) => o.nodeKind === 'event');
    expect(eventLane).toBeTruthy();
    expect(eventLane.eventData?.hidden).toBe(true);
    expect(eventLane.eventData?.options).toEqual([]);
    // Garante acesso ao nó de Evento para testar resolução completa
    const profEv = await storage.getPvEProfile('u-graph');
    profEv.towerRun.routeHistory = [];
    profEv.towerRun.selectedLaneIndex = eventLane.laneIndex;
    await storage.savePvEProfile(profEv);

    // Tentar abrir batalha em um nó de Evento deve ser bloqueado
    await expect(
      manager.startSession({ userId: 'u-graph', username: 'GraphTester', mode: 'tower' })
    ).rejects.toThrow(/parada sem batalha/i);

    // Tentar enviar eventOptionId direto antes de confirmar entrada deve ser bloqueado
    await expect(
      manager.resolveTowerSpecialNode({
        userId: 'u-graph',
        laneIndex: eventLane.laneIndex,
        eventOptionId: 'safe_coins',
      })
    ).rejects.toThrow(/entre no evento/i);

    // Etapa 1: Confirmar entrada no Evento revela as 3 cartas com bônus + penalidade fora de batalha
    const enteredEv = await manager.resolveTowerSpecialNode({
      userId: 'u-graph',
      laneIndex: eventLane.laneIndex,
    });
    expect(enteredEv.ok).toBe(true);
    expect(enteredEv.enteredEvent).toBe(true);
    expect(enteredEv.towerRun.phase).toBe('event_choice');
    const revealedOpts = enteredEv.towerRun.pendingEvent?.eventData?.options || [];
    expect(revealedOpts.length).toBe(3);
    for (const opt of revealedOpts) {
      expect(opt.buffLabel).toBeTruthy();
      expect(opt.debuffLabel).toBeTruthy();
      expect(TOWER_EVENT_DEBUFF_TYPES).toContain(opt.debuffType);
    }

    // Não pode iniciar batalha enquanto a escolha do evento está pendente
    await expect(
      manager.startSession({ userId: 'u-graph', username: 'GraphTester', mode: 'tower' })
    ).rejects.toThrow(/evento/i);

    // Etapa 2: Confirmar uma das cartas reveladas aplica bônus + debuff fora de batalha
    const chosenEvOpt = revealedOpts[0];
    const resolvedEv = await manager.resolveTowerSpecialNode({
      userId: 'u-graph',
      laneIndex: eventLane.laneIndex,
      eventOptionId: chosenEvOpt.id,
    });
    expect(resolvedEv.ok).toBe(true);
    expect(resolvedEv.towerRun.phase).toBe('reward_draft');
    expect(resolvedEv.towerRun.pendingEvent).toBeNull();
    expect(resolvedEv.towerRun.floorsCleared).toBe(2);
    expect(resolvedEv.towerRun.currentFloor).toBe(3);
    expect(resolvedEv.towerRun.lastSpecialNodeNotice).toBeTruthy();
    expect(resolvedEv.towerRun.activeEventDebuffs?.some((d) => d.type === chosenEvOpt.debuffType)).toBe(true);

    // Avança para o Andar 3 e resolve uma Oficina de Campo
    await manager.pickTowerChoice({ userId: 'u-graph', proceed: true });
    const profWs = await storage.getPvEProfile('u-graph');
    profWs.towerRun.routeHistory = [];
    profWs.towerRun.eventDebuffs = [];
    await storage.savePvEProfile(profWs);
    const floor3Ov = await manager.getOverviewForUser('u-graph', 'GraphTester');
    const workshopLane = floor3Ov.tower.activeRun.enemyOptions.find((o) => o.nodeKind === 'workshop');
    expect(workshopLane).toBeTruthy();
    expect(workshopLane.workshopData?.opensSpecialShop).toBe(false);
    expect(workshopLane.workshopData?.bonusCoins).toBeLessThanOrEqual(45);

    const resolvedWs = await manager.resolveTowerSpecialNode({
      userId: 'u-graph',
      laneIndex: workshopLane.laneIndex,
    });
    expect(resolvedWs.ok).toBe(true);
    expect(resolvedWs.towerRun.phase).toBe('reward_draft');
    expect(resolvedWs.towerRun.floorsCleared).toBe(3);
    expect(resolvedWs.towerRun.currentFloor).toBe(4);
    expect(resolvedWs.towerRun.shop?.megaEvent?.active).toBe(true);
    expect(resolvedWs.towerRun.coins).toBeGreaterThan(resolvedEv.towerRun.coins);
  });

  it('catálogo de Eventos combina bônus + debuff fora de batalha em todas as cartas e servidor aplica cada debuff', async () => {
    // 1. Auditoria completa do catálogo de eventos
    expect(TOWER_EVENT_CATALOG.length).toBeGreaterThanOrEqual(4);
    for (const ev of TOWER_EVENT_CATALOG) {
      expect(ev.options.length).toBe(3);
      for (const opt of ev.options) {
        expect(opt.buffLabel.length).toBeGreaterThan(4);
        expect(opt.debuffLabel.length).toBeGreaterThan(4);
        expect(TOWER_EVENT_DEBUFF_TYPES).toContain(opt.debuffType);
        expect(opt.coinCost).toBe(0);
      }
    }

    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
      async getAllUsers() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });
    const started = await manager.startTowerRun({ userId: 'u-evdebuff', format: 'singles' });
    const picks = started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    await manager.pickTowerChoice({ userId: 'u-evdebuff', choiceIds: picks });

    // 2. block_extra_route reduz 1 rota conectada no andar alvo (sem nunca zerar)
    const prof = await storage.getPvEProfile('u-evdebuff');
    const cycleKey = prof.towerRun.dateKey || prof.towerRun.weekKey;
    const graph = buildTowerRouteGraph({
      seedKey: `daily-tower-${cycleKey}-singles`,
      totalFloors: 15,
    });
    const f1NodeWithTwoNext = graph[0].lanes.find((l) => l.nextLanes.length >= 2);
    expect(f1NodeWithTwoNext).toBeTruthy();
    prof.towerRun.currentFloor = 2;
    prof.towerRun.floorsCleared = 1;
    prof.towerRun.phase = 'ready';
    prof.towerRun.routeHistory = [
      {
        floor: 1,
        tier: f1NodeWithTwoNext.tier,
        laneIndex: f1NodeWithTwoNext.laneIndex,
        bossName: 'F1',
        dominantType: 'Fire',
        coinsEarned: 80,
        shopDivision: f1NodeWithTwoNext.division,
      },
    ];
    prof.towerRun.eventDebuffs = [];
    await storage.savePvEProfile(prof);
    const baseF2Reachable = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun.enemyOptions.filter(
      (o) => o.reachable
    );
    expect(baseF2Reachable.length).toBe(f1NodeWithTwoNext.nextLanes.length);

    prof.towerRun.eventDebuffs = [
      { type: 'block_extra_route', label: 'Bloqueia 1 rota extra no próximo andar', targetFloor: 2, scope: 'next_floor' },
    ];
    await storage.savePvEProfile(prof);
    const blockedF2Reachable = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun.enemyOptions.filter(
      (o) => o.reachable
    );
    expect(blockedF2Reachable.length).toBe(baseF2Reachable.length - 1);
    expect(blockedF2Reachable.length).toBeGreaterThanOrEqual(1);

    // 3. coin_penalty_next reduz estimatedCoins das batalhas em ~35%
    prof.towerRun.eventDebuffs = [];
    await storage.savePvEProfile(prof);
    const baseBattleOpt = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun.enemyOptions.find(
      (o) => !o.isNonBattle
    );
    prof.towerRun.eventDebuffs = [
      { type: 'coin_penalty_next', label: '-35% nas moedas ganhas na próxima batalha', targetFloor: 2, scope: 'next_floor' },
    ];
    await storage.savePvEProfile(prof);
    const taxedBattleOpt = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun.enemyOptions.find(
      (o) => o.laneIndex === baseBattleOpt.laneIndex
    );
    expect(taxedBattleOpt.estimatedCoins).toBeLessThan(baseBattleOpt.estimatedCoins);
    expect(taxedBattleOpt.estimatedCoins).toBe(Math.round(baseBattleOpt.estimatedCoins * 0.65));

    // 4. shop_price_markup (+35%), lock_item_shop, skip_recruit, no_rerolls, limit_shop_one
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.coins = 500;
    prof.towerRun.chosenShopDivision = 'moves';
    prof.towerRun.routeFreeRewardClaimed = true;
    prof.towerRun.eventDebuffs = [];
    await storage.savePvEProfile(prof);
    const baseShop = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun.shop;

    prof.towerRun.eventDebuffs = [
      { type: 'shop_price_markup', label: '+35% nos preços das lojas nesta parada', targetFloor: 2, scope: 'shop_stop' },
    ];
    await storage.savePvEProfile(prof);
    const inflatedShop = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun.shop;
    expect(inflatedShop.costs.itemSwap).toBe(Math.round(baseShop.costs.itemSwap * 1.35));
    expect(inflatedShop.costs.moveSwap).toBe(Math.round(baseShop.costs.moveSwap * 1.35));

    prof.towerRun.eventDebuffs = [
      { type: 'lock_item_shop', label: 'Loja de Itens bloqueada nesta parada', targetFloor: 2, scope: 'shop_stop' },
      { type: 'skip_recruit', label: 'Sem recrutamento de Pokémon nesta parada', targetFloor: 2, scope: 'shop_stop' },
      { type: 'no_rerolls', label: 'Sem reroll de loja ou recrutamento nesta parada', targetFloor: 2, scope: 'shop_stop' },
      { type: 'limit_shop_one', label: 'Máximo de 1 compra por divisão nesta loja', targetFloor: 2, scope: 'shop_stop' },
    ];
    await storage.savePvEProfile(prof);
    const restrictedRun = (await manager.getOverviewForUser('u-evdebuff', 'EvTester')).tower.activeRun;
    expect(restrictedRun.shop.itemShopBlocked).toBe(true);
    expect(restrictedRun.shop.recruitBlocked).toBe(true);
    expect(restrictedRun.shop.freeShopRerollsRemaining).toBe(0);
    expect(restrictedRun.shop.maxMovePurchasesPerFloor).toBe(1);
    expect(restrictedRun.shop.maxItemPurchasesPerFloor).toBe(1);

    // Comprar 1 golpe funciona, mas a 2ª compra é bloqueada por limit_shop_one
    const legalMoves = restrictedRun.shop.moveOptionsByPartyIndex[0].filter(
      (m) => !restrictedRun.party[0].moves.includes(m.name)
    );
    expect(legalMoves.length).toBeGreaterThanOrEqual(2);
    const firstMoveBuy = await manager.buyTowerShop({
      userId: 'u-evdebuff',
      kind: 'move',
      partyIndex: 0,
      moveSlotIndex: 0,
      moveName: legalMoves[0].name,
    });
    expect(firstMoveBuy.ok).toBe(true);
    await expect(
      manager.buyTowerShop({
        userId: 'u-evdebuff',
        kind: 'move',
        partyIndex: 0,
        moveSlotIndex: 1,
        moveName: legalMoves[1].name,
      })
    ).rejects.toThrow(/limite atingido.*1 golpe/i);
  });

  it('skipTowerRewardStep valida etapas, limpa pendências ao pular Time, persiste etapas puladas e reseta ao avançar', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
      async getAllUsers() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });

    const started = await manager.startTowerRun({ userId: 'u-skip', format: 'singles' });
    const picks = started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    await manager.pickTowerChoice({ userId: 'u-skip', choiceIds: picks });

    // Coloca a run em reward_draft com recrutamento e evolução opcional pendentes
    const prof = await storage.getPvEProfile('u-skip');
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.pendingChoices = [{ choiceId: 'recruit-1', lineId: 'charmander', species: 'Charmander', label: 'Charmander' }];
    prof.towerRun.pendingBranchEvolutions = [{ evoId: 'evo-1', partyIndex: 0, lineId: 'eevee', options: [] }];
    prof.towerRun.rewardStepsDone = [];
    prof.towerRun.rewardStepsSkipped = [];
    await storage.savePvEProfile(prof);

    await expect(
      manager.skipTowerRewardStep({ userId: 'u-skip', step: 'invalido' })
    ).rejects.toThrow(/etapa/i);

    const skippedTime = await manager.skipTowerRewardStep({ userId: 'u-skip', step: 'time' });
    expect(skippedTime.towerRun.rewardStepsSkipped).toEqual(['time']);
    expect(skippedTime.towerRun.pendingChoices).toEqual([]);
    expect(skippedTime.towerRun.pendingBranchEvolutions).toEqual([]);

    await manager.skipTowerRewardStep({ userId: 'u-skip', step: 'loja' });
    await manager.skipTowerRewardStep({ userId: 'u-skip', step: 'moves' });
    await manager.skipTowerRewardStep({ userId: 'u-skip', step: 'abilities' });
    const skippedAll = await manager.skipTowerRewardStep({ userId: 'u-skip', step: 'items' });
    expect(skippedAll.towerRun.rewardStepsSkipped).toEqual(['time', 'loja', 'moves', 'abilities', 'items']);

    const afterProceed = await manager.pickTowerChoice({ userId: 'u-skip', proceed: true });
    expect(afterProceed.towerRun.phase).toBe('ready');
    expect(afterProceed.towerRun.rewardStepsDone).toEqual([]);
    expect(afterProceed.towerRun.rewardStepsSkipped).toEqual([]);
  });

  it('filtra golpes ruins como Take Down e Double-Edge sem sinergia nos movesets automáticos da Torre e do Pool', () => {
    // Sem sinergia -> bloqueados
    expect(isBadAutoMoveForSpecies('Take Down', { species: 'Heracross', ability: 'Guts', format: 'singles' })).toBe(true);
    expect(isBadAutoMoveForSpecies('Double-Edge', { species: 'Heracross', ability: 'Guts', format: 'singles' })).toBe(true);
    expect(isBadAutoMoveForSpecies('Double-Edge', { species: 'Geodude-Alola', ability: 'Sturdy', format: 'singles' })).toBe(true);
    expect(isBadAutoMoveForSpecies('Thrash', { species: 'Mamoswine', ability: 'Thick Fat', format: 'singles' })).toBe(true);
    expect(isBadAutoMoveForSpecies('Uproar', { species: 'Kilowattrel', ability: 'Volt Absorb', format: 'singles' })).toBe(true);
    expect(isBadAutoMoveForSpecies('Mega Kick', { species: 'Mudsdale', ability: 'Stamina', format: 'singles' })).toBe(true);
    expect(isBadAutoMoveForSpecies('Outrage', { species: 'Feraligatr', ability: 'Sheer Force', format: 'singles' })).toBe(true);

    // Com sinergia competitiva real -> permitidos
    expect(isBadAutoMoveForSpecies('Double-Edge', { species: 'Staraptor', ability: 'Reckless', format: 'singles' })).toBe(false);
    expect(isBadAutoMoveForSpecies('Double-Edge', { species: 'Golem-Alola', ability: 'Galvanize', format: 'singles' })).toBe(false);
    expect(isBadAutoMoveForSpecies('Outrage', { species: 'Flygon', ability: 'Levitate', format: 'singles' })).toBe(false);

    // Nenhum set do Pool Balanceado deve ter esses golpes sem sinergia
    for (const entry of BALANCED_POKEMON_POOL) {
      for (const fmt of ['singles', 'doubles']) {
        for (const variant of getMovesetVariantsForPoolEntry(entry, fmt)) {
          for (const mv of variant.moves) {
            expect(
              isBadAutoMoveForSpecies(mv, { species: entry.species, ability: variant.ability, format: fmt }),
              `Golpe ruim "${mv}" encontrado em ${entry.species} (${fmt})`
            ).toBe(false);
          }
        }
      }
    }

    // Geodude-Alola Singles não deve ter Double-Edge
    const geoLine = [...ROGUELIKE_EVOLUTION_LINES, ...TOWER_ENEMY_EXTRA_LINES].find((l) => l.lineId === 'geodude-alola');
    expect(geoLine).toBeTruthy();
    expect(geoLine.stages[0].singlesSets[0].moves).not.toContain('Double-Edge');
  });

  it('oferece golpe assinatura grátis ao evoluir para a forma final sem gastar moedas nem o limite 1/1 do Dojo', async () => {
    const meowSigs = getSignatureMovesForFinalSpecies('Meowscarada', 'Floragato', ['Knock Off', 'U-turn', 'Play Rough', 'Protect'], 'doubles');
    expect(meowSigs.some((m) => m.name === 'Flower Trick')).toBe(true);

    const skelSigs = getSignatureMovesForFinalSpecies('Skeledirge', 'Crocalor', ['Shadow Ball', 'Slack Off', 'Will-O-Wisp', 'Protect'], 'doubles');
    expect(skelSigs.some((m) => m.name === 'Torch Song')).toBe(true);

    const archSigs = getSignatureMovesForFinalSpecies('Archaludon', 'Duraludon', ['Body Press', 'Flash Cannon', 'Dragon Pulse', 'Stealth Rock'], 'singles');
    expect(archSigs.some((m) => m.name === 'Electro Shot')).toBe(true);
    const archDojo = getCuratedShopMovesForMember(
      { lineId: 'duraludon', stageIndex: 1, moves: ['Body Press', 'Flash Cannon', 'Dragon Pulse', 'Stealth Rock'] },
      'singles',
      200
    );
    expect(archDojo.some((m) => m.name === 'Electro Shot')).toBe(true);

    const sirSigs = getSignatureMovesForFinalSpecies("Sirfetch'd", "Farfetch'd-Galar", ['Close Combat', 'Knock Off', 'Brave Bird', 'First Impression'], 'singles');
    expect(sirSigs.some((m) => m.name === 'Meteor Assault')).toBe(true);

    const houndSigs = getSignatureMovesForFinalSpecies('Houndstone', 'Greavard', ['Play Rough', 'Shadow Sneak', 'Body Press', 'Will-O-Wisp'], 'singles');
    expect(houndSigs.some((m) => m.name === 'Last Respects')).toBe(true);

    const bascSigs = getSignatureMovesForFinalSpecies('Basculegion', 'Basculin-White-Striped', ['Wave Crash', 'Flip Turn', 'Aqua Jet', 'Crunch'], 'singles');
    expect(bascSigs.some((m) => m.name === 'Last Respects')).toBe(true);

    const rabSigs = getSignatureMovesForFinalSpecies('Rabsca', 'Rellor', ['Psychic', 'Bug Buzz', 'Recover', 'Trick Room'], 'doubles');
    expect(rabSigs.some((m) => m.name === 'Revival Blessing')).toBe(true);

    // Se já conhece o golpe assinatura, não oferece duplicado
    const meowDup = getSignatureMovesForFinalSpecies('Meowscarada', 'Floragato', ['Flower Trick', 'Knock Off', 'U-turn', 'Play Rough'], 'singles');
    expect(meowDup.some((m) => m.name === 'Flower Trick')).toBe(false);

    // Integração no PvEManager: evoluir Floragato -> Meowscarada libera Flower Trick grátis
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: null, storage, aiDecisionDelayMs: 0 });
    const line = ROGUELIKE_EVOLUTION_LINES.find((l) => l.stages.some((s) => s.species === 'Meowscarada'));
    expect(line).toBeTruthy();

    profiles.set('u-sig', {
      userId: 'u-sig',
      towerRun: {
        runId: 'run-sig-1',
        towerMode: 'classic',
        format: 'singles',
        phase: 'reward_draft',
        currentFloor: 6,
        floorsCleared: 5,
        coins: 25,
        party: [
          {
            lineId: line.lineId,
            stageIndex: 1,
            branchId: null,
            setIndex: 0,
            battlesWon: 4,
            customMoves: ['Seed Bomb', 'Knock Off', 'U-turn', 'Play Rough'],
          },
        ],
        pendingChoices: [],
        pendingBranchEvolutions: [
          {
            partyIndex: 0,
            lineId: line.lineId,
            fromSpecies: line.stages[1].species,
            targetStageIndex: line.stages.length - 1,
            isBranched: false,
          },
        ],
        pendingSignatureMoves: [],
        itemInventory: [],
        itemPurchasedThisFloor: false,
        movePurchasedThisFloor: false,
        abilityPurchasedThisFloor: false,
        rewardStepsDone: [],
        rewardStepsSkipped: [],
      },
      towerSaves: [],
    });

    const afterEvo = await manager.chooseTowerBranchEvolution({
      userId: 'u-sig',
      partyIndex: 0,
      branchId: '__linear__',
    });
    expect(afterEvo.ok).toBe(true);
    expect(afterEvo.towerRun.pendingSignatureMoves).toHaveLength(1);
    expect(afterEvo.towerRun.pendingSignatureMoves[0].moves.some((m) => m.name === 'Flower Trick')).toBe(true);

    const afterClaim = await manager.claimTowerSignatureMove({
      userId: 'u-sig',
      partyIndex: 0,
      moveName: 'Flower Trick',
      moveSlotIndex: 0,
    });
    expect(afterClaim.ok).toBe(true);
    expect(afterClaim.learnedMove).toBe('Flower Trick');
    expect(afterClaim.towerRun.coins).toBe(25);
    expect(afterClaim.towerRun.shop?.movePurchasedThisFloor).toBe(false);
    expect(afterClaim.towerRun.pendingSignatureMoves).toEqual([]);
    expect(afterClaim.towerRun.party[0].moves[0]).toBe('Flower Trick');
  });

  it('draft inicial de 6 Pokémon tende fortemente a cobrir Tailwind, Trick Room, Fake Out, Setup, Support e 1 aleatório sem expor metadados', () => {
    const setupIds = new Set([
      'swordsdance', 'nastyplot', 'dragondance', 'quiverdance', 'calmmind', 'bulkup',
      'shellsmash', 'bellydrum', 'tailglow', 'irondefense', 'shiftgear', 'agility',
      'rockpolish', 'trailblaze', 'flamecharge', 'curse', 'workup', 'honeclaws',
      'coil', 'victorydance', 'noretreat', 'filletaway', 'growth', 'meteorbeam',
      'clangoroussoul', 'acidarmor', 'amnesia', 'cottonguard', 'tidyup', 'geomancy',
      'cosmicpower', 'poweruppunch', 'chargebeam',
    ]);
    const supportIds = new Set([
      'helpinghand', 'followme', 'ragepowder', 'reflect', 'lightscreen', 'auroraveil',
      'willowisp', 'thunderwave', 'spore', 'sleeppowder', 'yawn', 'toxic',
      'stealthrock', 'spikes', 'stickyweb', 'toxicspikes', 'taunt', 'encore',
      'wideguard', 'quickguard', 'allyswitch', 'pollenpuff', 'healpulse', 'lifedew',
      'lunarblessing', 'roost', 'recover', 'slackoff', 'softboiled', 'moonlight',
      'morningsun', 'synthesis', 'wish', 'partingshot', 'uturn', 'voltswitch',
      'flipturn', 'defog', 'rapidspin', 'icywind', 'electroweb', 'snarl',
      'breakingswipe', 'chillingwater', 'haze', 'clearsmog', 'trick', 'switcheroo',
      'coaching', 'instruct', 'afteryou', 'knockoff', 'leechseed', 'strengthsap',
      'glare', 'nuzzle', 'stunspore', 'safeguard', 'healbell', 'aromatherapy',
      'featherdance', 'charm', 'faketears', 'scaryface', 'strugglebug',
    ]);
    const toId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    for (const fmt of ['doubles', 'singles']) {
      let tailwindHits = 0;
      let trickRoomHits = 0;
      let fakeOutHits = 0;
      let setupHits = 0;
      let supportHits = 0;

      for (let i = 0; i < 15; i++) {
        const choices = rollSelectiveRandomChoices({
          party: [],
          floorNumber: 1,
          format: fmt,
          seedKey: `starter-archetypes-${fmt}-${i}`,
          count: 6,
        });
        expect(choices).toHaveLength(6);
        expect(new Set(choices.map((c) => c.lineId)).size).toBe(6);
        // Não expõe nenhum campo explícito de arquétipo ao front
        for (const c of choices) {
          expect(c.archetype).toBeUndefined();
          expect(c.preview?.archetype).toBeUndefined();
        }

        const allMoves = choices.flatMap((c) => (c.preview?.moves || []).map(toId));
        if (allMoves.includes('tailwind')) tailwindHits += 1;
        if (allMoves.includes('trickroom')) trickRoomHits += 1;
        if (allMoves.includes('fakeout')) fakeOutHits += 1;
        if (allMoves.some((m) => setupIds.has(m))) setupHits += 1;
        if (allMoves.some((m) => supportIds.has(m))) supportHits += 1;
      }

      if (fmt === 'doubles') {
        expect(tailwindHits).toBe(15);
        expect(trickRoomHits).toBe(15);
        expect(fakeOutHits).toBe(15);
        expect(setupHits).toBe(15);
        expect(supportHits).toBe(15);
      } else {
        // Em singles alguns golpes são exclusivos/raros de doubles, mas Setup e Support devem sempre aparecer
        expect(setupHits).toBe(15);
        expect(supportHits).toBe(15);
      }
    }
  }, 15000);

  it('aplica regras de Protect/Support em Doubles vs Singles e passa auditoria de coerência', () => {
    const toId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const protectIds = new Set(['protect', 'detect', 'kingsshield', 'spikyshield', 'banefulbunker', 'obstruct', 'silktrap', 'burningbulwark']);

    for (const fmt of ['doubles', 'singles']) {
      for (const line of ROGUELIKE_EVOLUTION_LINES) {
        const lastIdx = line.stages.length - 1;
        const member = {
          lineId: line.lineId,
          stageIndex: lastIdx,
          branchId: null,
          setIndex: 0,
        };
        const built = getBuildForMember(member, fmt, 0);
        expect(built).toBeTruthy();
        const moveIds = built.moves.map(toId);
        const hasProtect = moveIds.some((id) => protectIds.has(id));

        const issues = auditPvESetCoherence({
          species: built.stage.species,
          ability: built.ability,
          item: built.item,
          moves: built.moves,
          role: line.role,
          format: fmt,
        });
        expect(issues).toEqual([]);

        if (built.item && NO_PROTECT_ITEMS.has(built.item)) {
          expect(hasProtect).toBe(false);
        } else if (fmt === 'doubles') {
          if (line.role === 'support') {
            expect(moveIds.includes('protect')).toBe(false);
          } else {
            const canLearnProtectOrDetect =
              isMoveLegalForSpecies(built.stage.species, 'Protect', 'doubles') ||
              isMoveLegalForSpecies(built.stage.species, 'Detect', 'doubles');
            if (canLearnProtectOrDetect) {
              expect(hasProtect).toBe(true);
            }
          }
        } else if (hasProtect) {
          expect(
            isSpecificSinglesProtectBuild({
              species: built.stage.species,
              ability: built.ability,
              item: built.item,
              moves: built.moves,
              role: line.role,
            })
          ).toBe(true);
        }
      }

      for (const entry of BALANCED_POKEMON_POOL) {
        const variants = getMovesetVariantsForPoolEntry(entry, fmt);
        for (const variant of variants) {
          const itemName = variant.item || entry.item;
          const abilityName = variant.ability || entry.ability;
          const issues = auditPvESetCoherence({
            species: entry.species,
            ability: abilityName,
            item: itemName,
            moves: variant.moves,
            role: entry.role,
            format: fmt,
          });
          expect(issues).toEqual([]);

          const moveIds = variant.moves.map(toId);
          const hasProtect = moveIds.some((id) => protectIds.has(id));
          if (itemName && NO_PROTECT_ITEMS.has(itemName)) {
            expect(hasProtect).toBe(false);
          } else if (fmt === 'doubles' && entry.role !== 'support') {
            const canLearnProtectOrDetect =
              isMoveLegalForSpecies(entry.species, 'Protect', 'doubles') ||
              isMoveLegalForSpecies(entry.species, 'Detect', 'doubles');
            if (canLearnProtectOrDetect) {
              expect(hasProtect).toBe(true);
            }
          } else if (fmt === 'singles' && hasProtect) {
            expect(
              isSpecificSinglesProtectBuild({
                species: entry.species,
                ability: abilityName,
                item: itemName,
                moves: variant.moves,
                role: entry.role,
              })
            ).toBe(true);
          }
        }
      }
    }
  });

  it('mantém IVs sempre maximizados (31 em tudo) e permite trocar kit de EVs pelo título persistindo na run e após evolução', async () => {
    for (const line of ROGUELIKE_EVOLUTION_LINES.slice(0, 25)) {
      const preview = buildMemberPreview(
        { lineId: line.lineId, stageIndex: line.stages.length - 1, branchId: null, setIndex: 0 },
        'doubles',
        0
      );
      expect(preview.ivsMap).toEqual({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 });
      expect(preview.evKitId).toBeTruthy();
      expect(preview.evKitLabel).toBeTruthy();
    }

    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: null, storage, aiDecisionDelayMs: 0 });
    const line = ROGUELIKE_EVOLUTION_LINES.find((l) => l.stages.some((s) => s.species === 'Garchomp'));
    expect(line).toBeTruthy();

    profiles.set('u-ev', {
      userId: 'u-ev',
      towerRun: {
        runId: 'run-ev-1',
        towerMode: 'classic',
        format: 'doubles',
        phase: 'ready',
        currentFloor: 3,
        floorsCleared: 2,
        coins: 200,
        party: [
          {
            lineId: line.lineId,
            stageIndex: 1,
            branchId: null,
            setIndex: 0,
            battlesWon: 7,
          },
        ],
        pendingChoices: [],
        pendingBranchEvolutions: [],
        pendingSignatureMoves: [],
        itemInventory: [],
        rewardStepsDone: [],
        rewardStepsSkipped: [],
      },
      towerSaves: [],
    });

    const initialBuilt = getBuildForMember(profiles.get('u-ev').towerRun.party[0], 'doubles', 0);
    expect(initialBuilt.ivs).toBeNull();

    const changed = await manager.changeTowerMemberEvKit({
      userId: 'u-ev',
      partyIndex: 0,
      evKitId: 'defensive_special',
    });
    expect(changed.ok).toBe(true);
    expect(changed.evKitId).toBe('defensive_special');
    expect(changed.evKitLabel).toBe('Defensivo Especial');

    const updatedMon = changed.towerRun.party[0];
    expect(updatedMon.evKitId).toBe('defensive_special');
    expect(updatedMon.evKitLabel).toBe('Defensivo Especial');
    expect(updatedMon.stats.hp % 2).toBe(0);
    expect(updatedMon.evsMap.spd).toBe(32);
    expect(updatedMon.evsMap.hp).toBeGreaterThanOrEqual(30);
    expect(updatedMon.evsMap.hp + updatedMon.evsMap.def + updatedMon.evsMap.spd).toBe(66);
    expect(updatedMon.ivsMap).toEqual({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 });

    // Paste gerado também usa os novos SP (com HP par) e não contém IVs abaixo de 31
    const rawParty = profiles.get('u-ev').towerRun.party;
    expect(rawParty[0].customEvKit).toBe('defensive_special');
    const paste = buildRoguelikePartyPokePaste(rawParty, 'doubles');
    expect(paste).toContain(`EVs: ${updatedMon.evs}`);
    expect(paste).not.toContain('IVs:');

    // Distribuição manual de SP (0-32 por atributo, teto 66 SP) também persiste e é clampada
    const customSpRes = await manager.changeTowerMemberSp({
      userId: 'u-ev',
      partyIndex: 0,
      spMap: { hp: 20, atk: 32, def: 0, spa: 0, spd: 0, spe: 20 },
    });
    expect(customSpRes.ok).toBe(true);
    const customSpMon = customSpRes.towerRun.party[0];
    expect(customSpMon.evKitLabel).toBe('Personalizado');
    expect(
      customSpMon.evsMap.hp +
        customSpMon.evsMap.atk +
        customSpMon.evsMap.def +
        customSpMon.evsMap.spa +
        customSpMon.evsMap.spd +
        customSpMon.evsMap.spe
    ).toBe(66);
    expect(customSpMon.evsMap.atk).toBe(32);

    // Restaura o kit defensive_special antes de testar preservação na evolução
    await manager.changeTowerMemberEvKit({
      userId: 'u-ev',
      partyIndex: 0,
      evKitId: 'defensive_special',
    });

    // Evolução preserva o customEvKit selecionado tanto na prévia quanto ao confirmar (Garchomp 600 BST libera no Andar 8)
    const evoResult = advancePartyEvolutions({
      party: rawParty,
      clearedFloor: 8,
      format: 'doubles',
    });
    expect(evoResult.pendingBranchEvolutions).toHaveLength(1);
    expect(evoResult.pendingBranchEvolutions[0].options[0].preview.species).toBe('Garchomp');
    expect(evoResult.pendingBranchEvolutions[0].options[0].preview.evKitId).toBe('defensive_special');
    expect(evoResult.pendingBranchEvolutions[0].options[0].preview.evKitLabel).toBe('Defensivo Especial');

    // Simula confirmação da evolução pelo manager
    const runObj = profiles.get('u-ev').towerRun;
    runObj.phase = 'reward_draft';
    runObj.pendingBranchEvolutions = [
      {
        partyIndex: 0,
        lineId: line.lineId,
        fromSpecies: line.stages[1].species,
        targetStageIndex: line.stages.length - 1,
        isBranched: false,
      },
    ];
    const evolved = await manager.chooseTowerBranchEvolution({
      userId: 'u-ev',
      partyIndex: 0,
      branchId: '__linear__',
    });
    expect(evolved.ok).toBe(true);
    expect(evolved.towerRun.party[0].species).toBe('Garchomp');
    expect(evolved.towerRun.party[0].evKitId).toBe('defensive_special');
    expect(evolved.towerRun.party[0].evKitLabel).toBe('Defensivo Especial');

    // Erros claros para entradas inválidas
    await expect(
      manager.changeTowerMemberEvKit({ userId: 'u-ev', partyIndex: 0, evKitId: 'invalido' })
    ).rejects.toThrow('Kit de EVs inválido');
    await expect(
      manager.changeTowerMemberEvKit({ userId: 'u-ev', partyIndex: 9, evKitId: 'special_fast' })
    ).rejects.toThrow('Pokémon válido');
  });

  it('IA evita repetir Yawn, Future Sight, Leech Seed, Taunt e Substitute quando o efeito já está ativo', () => {
    const ai = new CompetitiveBattleAI({ side: 'p2', difficulty: 'master', seed: 7 });
    ai.observeProtocol([
      '|gametype|singles',
      '|switch|p1a: Slowking|Slowking, L50, M|170/170',
      '|switch|p2a: Dondozo|Dondozo, L50, F|225/225',
      '|-start|p1a: Slowking|move: Yawn|[of] p2a: Dondozo',
      '|-start|p1a: Slowking|move: Leech Seed',
      '|-start|p1a: Slowking|move: Taunt',
      '|-start|p2a: Dondozo|Substitute',
      '|move|p2a: Dondozo|Future Sight|p1a: Slowking',
      '|-start|p2a: Dondozo|move: Future Sight',
      '|turn|1',
    ]);

    const p1State = ai.tracker.getActiveMon('p1', 0);
    const p2State = ai.tracker.getActiveMon('p2', 0);
    expect(p1State.volatiles.has('yawn')).toBe(true);
    expect(p1State.volatiles.has('leechseed')).toBe(true);
    expect(p1State.volatiles.has('taunt')).toBe(true);
    expect(p2State.volatiles.has('substitute')).toBe(true);
    expect(ai.tracker.getSide('p1').futureAttacks.has(0)).toBe(true);

    const req = {
      active: [
        {
          moves: [
            { id: 'yawn', move: 'Yawn', pp: 16, maxpp: 16, target: 'normal' },
            { id: 'futuresight', move: 'Future Sight', pp: 16, maxpp: 16, target: 'normal' },
            { id: 'leechseed', move: 'Leech Seed', pp: 16, maxpp: 16, target: 'normal' },
            { id: 'scald', move: 'Scald', pp: 24, maxpp: 24, target: 'normal' },
          ],
        },
      ],
      side: {
        id: 'p2',
        pokemon: [
          {
            ident: 'p2a: Dondozo',
            details: 'Dondozo, L50, F',
            condition: '225/225',
            active: true,
            stats: { atk: 120, def: 135, spa: 85, spd: 85, spe: 55 },
            moves: ['yawn', 'futuresight', 'leechseed', 'scald'],
            baseAbility: 'unaware',
          },
        ],
      },
    };
    const choice = ai.chooseAction(req);
    expect(choice).toBe('move 4');

    // Quando o efeito termina (|-end|), volta a limpar o tracker
    ai.observeProtocol([
      '|-end|p1a: Slowking|move: Yawn|[silent]',
      '|-end|p1a: Slowking|move: Future Sight',
    ]);
    expect(p1State.volatiles.has('yawn')).toBe(false);
    expect(ai.tracker.getSide('p1').futureAttacks.has(0)).toBe(false);
  });

  it('permite 1 reroll grátis dos 6 iniciais, bloqueia o 2º, exclui itens equipados/na mochila da loja e preserva Assault Vest com golpes de Status', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: null, storage, aiDecisionDelayMs: 0 });
    await manager.startTowerRun({ userId: 'u-reroll', format: 'doubles' });

    const beforeOverview = await manager.getOverviewForUser('u-reroll', 'RerollUser');
    const initialChoices = beforeOverview.tower.activeRun.pendingChoices;
    const initialIds = initialChoices.map((c) => c.lineId);
    expect(initialIds).toHaveLength(6);
    expect(beforeOverview.tower.activeRun.starterRerollsUsed).toBe(0);
    expect(beforeOverview.tower.activeRun.starterRerollsRemaining).toBe(2);

    // Reroll geral (sem choiceId) não é mais permitido
    await expect(manager.rerollTowerStarters({ userId: 'u-reroll' })).rejects.toThrow(/roletar|escolha/i);

    // 1º reroll individual: troca apenas o slot 0 e mantém os outros 5 intactos
    const rerolledFirst = await manager.rerollTowerStarters({
      userId: 'u-reroll',
      choiceId: initialChoices[0].choiceId,
    });
    expect(rerolledFirst.ok).toBe(true);
    expect(rerolledFirst.towerRun.starterRerollsUsed).toBe(1);
    expect(rerolledFirst.towerRun.starterRerollsRemaining).toBe(1);
    expect(rerolledFirst.towerRun.pendingChoices).toHaveLength(6);
    const afterFirstIds = rerolledFirst.towerRun.pendingChoices.map((c) => c.lineId);
    expect(afterFirstIds[0]).not.toBe(initialIds[0]);
    expect(afterFirstIds.slice(1)).toEqual(initialIds.slice(1));

    // 2º reroll individual: troca apenas o slot 3 e mantém os outros 5 intactos
    const rerolledSecond = await manager.rerollTowerStarters({
      userId: 'u-reroll',
      choiceId: rerolledFirst.towerRun.pendingChoices[3].choiceId,
    });
    expect(rerolledSecond.ok).toBe(true);
    expect(rerolledSecond.towerRun.starterRerollsUsed).toBe(2);
    expect(rerolledSecond.towerRun.starterRerollsRemaining).toBe(0);
    const afterSecondIds = rerolledSecond.towerRun.pendingChoices.map((c) => c.lineId);
    expect(afterSecondIds[3]).not.toBe(afterFirstIds[3]);
    expect(afterSecondIds[0]).toBe(afterFirstIds[0]);
    expect(afterSecondIds[1]).toBe(afterFirstIds[1]);
    expect(afterSecondIds[2]).toBe(afterFirstIds[2]);
    expect(afterSecondIds[4]).toBe(afterFirstIds[4]);
    expect(afterSecondIds[5]).toBe(afterFirstIds[5]);

    // 3º reroll é bloqueado
    await expect(
      manager.rerollTowerStarters({
        userId: 'u-reroll',
        choiceId: rerolledSecond.towerRun.pendingChoices[1].choiceId,
      })
    ).rejects.toThrow(/reroll/i);

    // Itens da Mochila (itemInventory) e da equipe NUNCA são sorteados na Loja de Itens
    const stockWithBag = rollTowerShopItems({
      seedKey: 'bag-exclusion-seed',
      format: 'doubles',
      party: [{ lineId: 'riolu', stageIndex: 1, setIndex: 0, customItem: 'Focus Sash' }],
      inventoryItems: ['Leftovers', 'Life Orb', 'Assault Vest'],
      count: 6,
    });
    const stockNames = stockWithBag.map((it) => it.name);
    expect(stockNames).not.toContain('Focus Sash');
    expect(stockNames).not.toContain('Leftovers');
    expect(stockNames).not.toContain('Life Orb');
    expect(stockNames).not.toContain('Assault Vest');

    // Trocar/aprender golpe de Status (Protect) em Pokémon com Assault Vest NÃO remove nem altera o item
    const garchompLine = ROGUELIKE_EVOLUTION_LINES.find((l) => l.stages.some((s) => s.species === 'Garchomp'));
    const prof = await storage.getPvEProfile('u-reroll');
    prof.towerRun.phase = 'reward_draft';
    prof.towerRun.currentFloor = 10;
    prof.towerRun.floorsCleared = 9;
    prof.towerRun.coins = 500;
    prof.towerRun.party = [
      {
        lineId: garchompLine.lineId,
        stageIndex: 2,
        setIndex: 0,
        battlesWon: 9,
        customItem: 'Assault Vest',
        customMoves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Iron Head'],
      },
    ];
    prof.towerRun.pendingChoices = [];
    prof.towerRun.pendingBranchEvolutions = [];
    prof.towerRun.pendingSignatureMoves = [
      {
        partyIndex: 0,
        lineId: garchompLine.lineId,
        species: 'Garchomp',
        moves: [{ name: 'Protect', type: 'Normal', category: 'Status', basePower: 0 }],
      },
    ];
    await storage.savePvEProfile(prof);

    const avMoves = getCuratedShopMovesForMember(prof.towerRun.party[0], 'doubles', 20);
    const statusOpt =
      avMoves.find((m) => m.category === 'Status' && m.name !== 'Protect') || {
        name: 'Swords Dance',
      };
    const afterStatusBuy = await manager.buyTowerShop({
      userId: 'u-reroll',
      kind: 'move',
      partyIndex: 0,
      moveSlotIndex: 3,
      moveName: statusOpt.name,
    });
    expect(afterStatusBuy.towerRun.party[0].moves[3]).toBe(statusOpt.name);
    expect(afterStatusBuy.towerRun.party[0].item).toBe('Assault Vest');

    const afterSigStatus = await manager.claimTowerSignatureMove({
      userId: 'u-reroll',
      partyIndex: 0,
      moveName: 'Protect',
      moveSlotIndex: 2,
    });
    expect(afterSigStatus.towerRun.party[0].moves[2]).toBe('Protect');
    expect(afterSigStatus.towerRun.party[0].item).toBe('Assault Vest');

    // Equipar Assault Vest em Pokémon do jogador (sem customMoves explícito) em Doubles NÃO remove Protect
    const playerAvWithDefaultMoves = getBuildForMember(
      {
        lineId: garchompLine.lineId,
        stageIndex: 2,
        setIndex: 0,
        customItem: 'Assault Vest',
      },
      'doubles'
    );
    expect(playerAvWithDefaultMoves.item).toBe('Assault Vest');
    expect(playerAvWithDefaultMoves.moves).toContain('Protect');

    // Já em builds inimigas (forbidProtect: true), Assault Vest continua bloqueando golpes de Status/Protect
    const enemyNoProtectAv = getBuildForMember(
      {
        lineId: garchompLine.lineId,
        stageIndex: 2,
        setIndex: 0,
        customItem: 'Assault Vest',
      },
      'doubles',
      { forbidProtect: true }
    );
    expect(enemyNoProtectAv.moves).not.toContain('Protect');

    // Curva equilibrada de evolução: 3 estágios evoluem em 2 etapas (<=4 por etapa, 5-6 total) e 2 estágios em 5-6 vitórias / Andar 7-8
    for (const line of ROGUELIKE_EVOLUTION_LINES) {
      expect(isRestrictedLegendaryLine(line), `Lendário restrito no pool do player: ${line.lineId}`).toBe(false);
      if (isRareLegendaryLine(line)) {
        expect(getPlayerLineMinFloor(line), `Lendário antes do andar 11: ${line.lineId}`).toBeGreaterThanOrEqual(11);
      }
      const maxStageIdx = line.stages.length - 1;
      for (let stIdx = 0; stIdx < maxStageIdx; stIdx++) {
        const reqEvo = getEvolutionStageRequirement(line, stIdx);
        if (maxStageIdx === 2) {
          expect(reqEvo.requiredBattles).toBeLessThanOrEqual(4);
        } else {
          expect(reqEvo.requiredBattles).toBeGreaterThanOrEqual(5);
          expect(reqEvo.requiredBattles).toBeLessThanOrEqual(6);
          expect(reqEvo.requiredClearedFloor).toBeGreaterThanOrEqual(7);
        }
      }
    }

    // Pool do jogador nunca oferece lendários, sub-lendários, míticos, Ultra Beasts ou Paradoxos em nenhum andar (1-15)
    let rareSeenFloor11Plus = 0;
    const totalDraftSeeds = 40;
    for (let s = 0; s < totalDraftSeeds; s++) {
      const early = rollSelectiveRandomChoices({
        party: [{ lineId: 'charmander', stageIndex: 0, battlesWon: 0 }],
        floorNumber: (s % 10) + 1,
        format: 'singles',
        seedKey: `leg-early-${s}`,
        count: 3,
      });
      for (const ch of early) {
        const line = getEvolutionLine(ch.lineId);
        expect(isRestrictedLegendaryLine(line)).toBe(false);
        expect(isRareLegendaryLine(line)).toBe(false);
      }
      const late = rollSelectiveRandomChoices({
        party: [{ lineId: 'charmander', stageIndex: 2, battlesWon: 4 }],
        floorNumber: 11 + (s % 5),
        format: 'singles',
        seedKey: `leg-late-${s}`,
        count: 3,
      });
      for (const ch of late) {
        const line = getEvolutionLine(ch.lineId);
        expect(isRestrictedLegendaryLine(line)).toBe(false);
        expect(isRareLegendaryLine(line)).toBe(false);
        if (isRareLegendaryLine(line)) rareSeenFloor11Plus += 1;
      }
    }
    expect(rareSeenFloor11Plus).toBe(0);

    // Linhas de 3 estágios: Vibrava (normal) só libera Flygon com 3 vitórias no estágio 1 ou Andar 6 concluído
    const flygonEvoEarly = advancePartyEvolutions({
      party: [{ lineId: 'trapinch', stageIndex: 1, battlesWon: 1 }],
      clearedFloor: 4,
      format: 'singles',
    });
    expect(flygonEvoEarly.pendingBranchEvolutions).toHaveLength(0);
    const flygonEvoReady = advancePartyEvolutions({
      party: flygonEvoEarly.nextParty,
      clearedFloor: 5,
      format: 'singles',
    });
    expect(flygonEvoReady.pendingBranchEvolutions).toHaveLength(1);

    // Garchomp (BST 600) exige 4 vitórias no estágio 1 ou Andar 7 concluído
    const chompEvoTooEarly = advancePartyEvolutions({
      party: [{ lineId: garchompLine.lineId, stageIndex: 1, battlesWon: 2 }],
      clearedFloor: 5,
      format: 'singles',
    });
    expect(chompEvoTooEarly.pendingBranchEvolutions).toHaveLength(0);
    const chompEvoReady = advancePartyEvolutions({
      party: chompEvoTooEarly.nextParty,
      clearedFloor: 6,
      format: 'singles',
    });
    expect(chompEvoReady.pendingBranchEvolutions).toHaveLength(1);

    // Linhas de 2 estágios (Noibat, Girafarig, Mienfoo, Scyther) NÃO evoluem para a forma Final até o Andar 5
    const twoStageFloor4 = advancePartyEvolutions({
      party: [
        { lineId: 'noibat', stageIndex: 0, battlesWon: 3 },
        { lineId: 'girafarig', stageIndex: 0, battlesWon: 3 },
        { lineId: 'mienfoo', stageIndex: 0, battlesWon: 3 },
        { lineId: 'scyther', stageIndex: 0, battlesWon: 3 },
      ],
      clearedFloor: 4,
      format: 'doubles',
    });
    expect(twoStageFloor4.pendingBranchEvolutions).toHaveLength(0);

    // Após vencer o Andar 5 (5 vitórias acumuladas), linhas normais de 2 estágios evoluem no ritmo das linhas de 3 estágios
    const twoStageFloor5 = advancePartyEvolutions({
      party: twoStageFloor4.nextParty,
      clearedFloor: 5,
      format: 'doubles',
    });
    expect(twoStageFloor5.pendingBranchEvolutions).toHaveLength(4);
  });

  it('progride inimigos Base (1-4), Pré-evo (5-9) e Finais (10+) sem repetir espécies nas 3 rotas, permite proceed livre, troca Nature e reordena Time/Golpes', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: null, storage, aiDecisionDelayMs: 0 });
    await manager.startTowerRun({ userId: 'u-ux', format: 'doubles' });

    const prof = await storage.getPvEProfile('u-ux');
    const garchompLine = ROGUELIKE_EVOLUTION_LINES.find((l) => l.stages.some((s) => s.species === 'Garchomp'));
    const trapinchLine = ROGUELIKE_EVOLUTION_LINES.find((l) => l.lineId === 'trapinch');
    prof.towerRun.phase = 'ready';
    prof.towerRun.coins = 200;
    prof.towerRun.party = [
      {
        lineId: garchompLine.lineId,
        stageIndex: 2,
        setIndex: 0,
        battlesWon: 8,
        customMoves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Protect'],
      },
      {
        lineId: trapinchLine.lineId,
        stageIndex: 2,
        setIndex: 0,
        battlesWon: 8,
      },
    ];
    await storage.savePvEProfile(prof);

    // 1. Progressão de inimigos por faixa de andar + ZERO espécies repetidas entre rotas de batalha do mesmo andar
    for (const floor of [1, 4, 5, 8, 9, 10, 12, 15]) {
      const lanes = manager.buildFloorLaneBossDataList({
        run: { ...prof.towerRun, currentFloor: floor },
        floorNum: floor,
        format: 'doubles',
        cycleKey: '2026-12-22',
      });
      const isBossFloor = floor % 5 === 0 || floor === 15;
      if (isBossFloor) {
        expect(lanes).toHaveLength(1);
      } else {
        expect(lanes.length).toBeGreaterThanOrEqual(3);
      }
      const seenKeysAcrossLanes = new Set();
      for (const lane of lanes) {
        if (lane.isNonBattle || !lane.bossData) continue;
        if (floor >= 10) {
          expect(lane.bossData.megaAce, `Andar ${floor} sem Mega Ace`).toBeTruthy();
        }
        for (const mon of lane.bossData.preview) {
          const key = getSpeciesDexKey(mon.species);
          expect(
            seenKeysAcrossLanes.has(key),
            `Espécie repetida ${mon.species} nas rotas do Andar ${floor}`
          ).toBe(false);
          seenKeysAcrossLanes.add(key);

          const sp = Dex.species.get(mon.species);
          if (floor <= 4) {
            expect(mon.stageIndex, `Andar ${floor} esperava Base para ${mon.species}`).toBe(0);
            expect(sp.evos?.length || 0, `Andar ${floor} trouxe estágio único ${mon.species}`).toBeGreaterThan(0);
          } else if (floor <= 9) {
            expect(sp.evos?.length || 0, `Andar ${floor} trouxe estágio final ${mon.species}`).toBeGreaterThan(0);
            expect(lane.bossData.megaAce).toBeNull();
          } else {
            expect(sp.evos?.length || 0, `Andar ${floor} trouxe não evoluído ${mon.species}`).toBe(0);
          }
        }
      }
    }

    // 2. Troca de Natureza independente do Kit de EVs
    const natureChanged = await manager.changeTowerMemberNature({
      userId: 'u-ux',
      partyIndex: 0,
      nature: 'Jolly',
    });
    expect(natureChanged.ok).toBe(true);
    expect(natureChanged.towerRun.party[0].nature).toBe('Jolly');
    expect(natureChanged.towerRun.party[0].naturePlus).toBe('spe');
    expect(natureChanged.towerRun.party[0].natureMinus).toBe('spa');
    const pasteJolly = buildRoguelikePartyPokePaste(
      (await storage.getPvEProfile('u-ux')).towerRun.party,
      'doubles'
    );
    expect(pasteJolly).toContain('Jolly Nature');

    // 3. Reordenar golpes (Slot 0 <-> Slot 2)
    const moveReordered = await manager.reorderTowerMoves({
      userId: 'u-ux',
      partyIndex: 0,
      fromSlotIndex: 0,
      toSlotIndex: 2,
    });
    expect(moveReordered.ok).toBe(true);
    expect(moveReordered.towerRun.party[0].moves[0]).toBe('Rock Slide');
    expect(moveReordered.towerRun.party[0].moves[2]).toBe('Earthquake');

    // 4. Reordenar ordem dos Pokémon no time + sincronizar pendingBranchEvolutions / pendingSignatureMoves
    const pBeforeOrder = await storage.getPvEProfile('u-ux');
    pBeforeOrder.towerRun.phase = 'reward_draft';
    pBeforeOrder.towerRun.party[0].stageIndex = 1; // Gabite pronta para evoluir para Garchomp
    pBeforeOrder.towerRun.pendingBranchEvolutions = [
      { partyIndex: 0, lineId: garchompLine.lineId, fromSpecies: 'Gabite', targetStageIndex: 2, isBranched: false },
    ];
    pBeforeOrder.towerRun.pendingSignatureMoves = [
      { partyIndex: 1, lineId: trapinchLine.lineId, species: 'Flygon', moves: [{ name: 'U-turn' }] },
    ];
    pBeforeOrder.towerRun.pendingChoices = [
      { choiceId: 'c-1', lineId: 'riolu', stageIndex: 0, setIndex: 0 },
    ];
    await storage.savePvEProfile(pBeforeOrder);

    const partyReordered = await manager.reorderTowerParty({
      userId: 'u-ux',
      fromIndex: 0,
      toIndex: 1,
    });
    expect(partyReordered.ok).toBe(true);
    expect(partyReordered.towerRun.party[0].species).toBe('Flygon');
    expect(partyReordered.towerRun.party[1].species).toBe('Gabite');
    expect(partyReordered.towerRun.pendingBranchEvolutions[0].partyIndex).toBe(1);
    expect(partyReordered.towerRun.pendingSignatureMoves[0].partyIndex).toBe(0);

    // 5. proceed: true avança imediatamente para 'ready' mesmo com recrutamento/evolução/loja pendentes
    const proceeded = await manager.pickTowerChoice({
      userId: 'u-ux',
      proceed: true,
    });
    expect(proceeded.towerRun.phase).toBe('ready');
    expect(proceeded.towerRun.pendingChoices).toEqual([]);
    expect(proceeded.towerRun.pendingBranchEvolutions).toEqual([]);
    expect(proceeded.towerRun.pendingSignatureMoves).toEqual([]);
  });

  it('builds de Mega Evolução do Desafio Diário respeitam a forma Mega (stats, tipo, habilidade) e bloqueiam Trick/Acrobatics em Mega Pedra', () => {
    // 1. Todas as 35 formas Mega do pool possuem override dedicado legal e coerente
    expect(Object.keys(MEGA_BUILD_OVERRIDES).length).toBeGreaterThanOrEqual(35);

    const raichuX = getMegaBuildOverrideForForm('Raichu-Mega-X', 'singles');
    expect(raichuX.nature).toBe('Jolly');
    expect(raichuX.evs).toContain('252 Atk');
    expect(raichuX.moves).not.toContain('Thunderbolt');
    expect(raichuX.moves).not.toContain('Nasty Plot');

    const raichuY = getMegaBuildOverrideForForm('Raichu-Mega-Y', 'doubles');
    expect(raichuY.nature).toBe('Timid');
    expect(raichuY.moves).toContain('Thunder');
    expect(raichuY.moves).toContain('Focus Blast');

    const zardX = getMegaBuildOverrideForForm('Charizard-Mega-X', 'singles');
    expect(zardX.nature).toBe('Jolly');
    expect(zardX.moves).toContain('Flare Blitz');
    expect(zardX.moves).toContain('Dragon Claw');

    const zardY = getMegaBuildOverrideForForm('Charizard-Mega-Y', 'singles');
    expect(zardY.nature).toBe('Timid');
    expect(zardY.moves).toContain('Solar Beam');
    expect(zardY.moves).not.toContain('Hurricane');

    const lucarioZ = getMegaBuildOverrideForForm('Lucario-Mega-Z', 'singles');
    expect(lucarioZ.nature).toBe('Timid');
    expect(lucarioZ.moves).toContain('Aura Sphere');
    expect(lucarioZ.moves).toContain('Flash Cannon');

    const gardevoir = getMegaBuildOverrideForForm('Gardevoir-Mega', 'doubles');
    expect(gardevoir.moves).toContain('Hyper Voice');

    const heracross = getMegaBuildOverrideForForm('Heracross-Mega', 'singles');
    expect(heracross.moves).toContain('Pin Missile');
    expect(heracross.moves).toContain('Rock Blast');

    const hawlucha = getMegaBuildOverrideForForm('Hawlucha-Mega', 'singles');
    expect(hawlucha.moves).not.toContain('Acrobatics');
    expect(hawlucha.moves).toContain('High Jump Kick');

    const gengar = getMegaBuildOverrideForForm('Gengar-Mega', 'singles');
    expect(gengar.moves).not.toContain('Trick');

    // 2. auditPvESetCoherence rejeita Trick/Switcheroo/Bestow/Fling em Mega Pedra
    expect(
      auditPvESetCoherence({
        species: 'Gengar',
        format: 'singles',
        item: 'Gengarite',
        ability: 'Cursed Body',
        nature: 'Timid',
        moves: ['Shadow Ball', 'Sludge Wave', 'Focus Blast', 'Trick'],
      }).some((msg) => /transferência de item/i.test(msg))
    ).toBe(true);

    // 3. Charizard-Mega-Y com Solar Beam + Blaze (pré-Mega) é reconhecido como coerente via Drought da Mega
    expect(
      auditPvESetCoherence({
        species: 'Charizard',
        format: 'singles',
        item: 'Charizardite Y',
        ability: 'Blaze',
        nature: 'Timid',
        moves: ['Fire Blast', 'Solar Beam', 'Scorching Sands', 'Focus Blast'],
      })
    ).toEqual([]);

    // 4. Matchups reais gerados do Desafio Diário (oponente + rentals) sempre usam o moveset da Mega forma
    let sawOpponentMega = 0;
    let sawRentalMega = 0;
    for (let i = 1; i <= 10; i++) {
      for (const fmt of ['singles', 'doubles']) {
        const matchup = generateDailyBalancedMatchup({
          seedKey: `mega-audit-2026-12-${i}`,
          format: fmt,
        });
        const aiMons = parseTeamPreviewSummary(matchup.opponentTeamPaste);
        for (const mon of aiMons) {
          if (!isMegaStoneItem(mon.item || '')) continue;
          sawOpponentMega++;
          const megaSp = getMegaFormInfoForItem(mon.species, mon.item);
          expect(megaSp).toBeTruthy();
          const expected = getMegaBuildOverrideForForm(megaSp.name, fmt);
          expect(expected).toBeTruthy();
          const issues = auditPvESetCoherence({
            species: mon.species,
            format: fmt,
            item: mon.item,
            ability: mon.ability,
            moves: mon.moves,
          });
          expect(issues, `${mon.species} @ ${mon.item} (${fmt}): ${mon.moves.join(', ')}`).toEqual([]);
          expect(mon.moves).not.toContain('Trick');
          expect(mon.moves).not.toContain('Acrobatics');
          for (const mv of expected.moves) {
            expect(mon.moves, `${megaSp.name} (${fmt}) esperava ${mv}`).toContain(mv);
          }
        }
        for (const opt of matchup.rentalOptions || []) {
          const rentalMons = parseTeamPreviewSummary(opt.pokePasteText);
          for (const mon of rentalMons) {
            if (!isMegaStoneItem(mon.item || '')) continue;
            sawRentalMega++;
            const issues = auditPvESetCoherence({
              species: mon.species,
              format: fmt,
              item: mon.item,
              ability: mon.ability,
              moves: mon.moves,
            });
            expect(issues, `Rental ${mon.species} @ ${mon.item} (${fmt}): ${mon.moves.join(', ')}`).toEqual([]);
            expect(mon.moves).not.toContain('Trick');
            expect(mon.moves).not.toContain('Acrobatics');
          }
        }
      }
    }
    expect(sawOpponentMega).toBeGreaterThanOrEqual(18);
    expect(sawRentalMega).toBeGreaterThanOrEqual(45);
  });

  it('IA bloqueia Tailwind/Trick Room sem sentido e planeja duplas evitando overkill, status duplicado e velocidade contraditória', () => {
    const makeAiWithState = ({
      difficulty = 'master',
      trickRoom = 0,
      aiTailwind = 0,
      foeMons = [],
      terrain = '',
      gameType = 'singles',
    }) => {
      const ai = new CompetitiveBattleAI({ side: 'p2', difficulty });
      ai.tracker.gameType = gameType;
      ai.tracker.trickRoom = trickRoom;
      ai.tracker.terrain = terrain;
      ai.tracker.sides.p2.conditions.tailwind = aiTailwind;
      for (const f of foeMons) {
        const mon = ai.tracker.ensureMon('p1', f.species, f.level || 50, f.species);
        mon.hpFrac = f.hpFrac ?? 1;
        mon.status = f.status || '';
        mon.volatiles = new Set(f.volatiles || []);
        mon.revealedItem = f.item || '';
        mon.revealedAbility = f.ability || '';
        ai.tracker.sides.p1.active[f.slotIdx] = mon.id;
      }
      return ai;
    };

    const makeMon = ({ species, ident = 'p2: Test', active = true, hp = '200/200', level = 50, stats, ability = 'Pressure', item = '', moves = [] }) => ({
      ident,
      details: `${species}, L${level}`,
      condition: hp,
      active,
      stats: stats || { atk: 140, def: 100, spa: 140, spd: 100, spe: 120 },
      baseAbility: ability,
      ability,
      item,
      moves,
    });

    // 1. Nunca usa Tailwind quando Tailwind já está ativo
    {
      const ai = makeAiWithState({
        aiTailwind: 3,
        foeMons: [{ slotIdx: 0, species: 'Garchomp' }],
      });
      const req = {
        active: [{
          moves: [
            { move: 'Tailwind', id: 'tailwind', target: 'allySide' },
            { move: 'Brave Bird', id: 'bravebird', target: 'normal' },
          ],
        }],
        side: {
          pokemon: [makeMon({ species: 'Corviknight', moves: ['tailwind', 'bravebird'], stats: { atk: 130, def: 125, spa: 70, spd: 105, spe: 80 } })],
        },
      };
      expect(ai.chooseSinglesTurn(req)).toBe('move 2');
    }

    // 2. Nunca usa Tailwind quando Trick Room está ativo
    {
      const ai = makeAiWithState({
        trickRoom: 4,
        foeMons: [{ slotIdx: 0, species: 'Dragapult' }],
      });
      const req = {
        active: [{
          moves: [
            { move: 'Tailwind', id: 'tailwind', target: 'allySide' },
            { move: 'Hurricane', id: 'hurricane', target: 'normal' },
          ],
        }],
        side: {
          pokemon: [makeMon({ species: 'Tornadus', moves: ['tailwind', 'hurricane'], stats: { atk: 120, def: 90, spa: 145, spd: 100, spe: 110 } })],
        },
      };
      expect(ai.chooseSinglesTurn(req)).toBe('move 2');
    }

    // 3. Nunca usa Trick Room quando os Pokémon ativos / time são rápidos
    {
      const ai = makeAiWithState({
        foeMons: [
          { slotIdx: 0, species: 'Torkoal' },
          { slotIdx: 1, species: 'Ursaluna' },
        ],
      });
      const req = {
        active: [
          { moves: [{ move: 'Psychic', id: 'psychic', target: 'normal' }] },
          { moves: [{ move: 'Trick Room', id: 'trickroom', target: 'all' }, { move: 'Moonblast', id: 'moonblast', target: 'normal' }] },
        ],
        side: {
          pokemon: [
            makeMon({ species: 'Dragapult', moves: ['psychic'], stats: { atk: 140, def: 95, spa: 150, spd: 95, spe: 190 } }),
            makeMon({ species: 'Gardevoir', moves: ['trickroom', 'moonblast'], stats: { atk: 70, def: 85, spa: 165, spd: 135, spe: 155 } }),
          ],
        },
      };
      const cmd = ai.chooseDoublesTurn(req);
      const parts = cmd.split(',').map((s) => s.trim());
      expect(parts[1]).not.toMatch(/^move 1\b/);
    }

    // 4. Nunca combina Tailwind + Trick Room no mesmo turno
    {
      const ai = makeAiWithState({
        foeMons: [
          { slotIdx: 0, species: 'Garchomp' },
          { slotIdx: 1, species: 'Incineroar' },
        ],
      });
      const req = {
        active: [
          { moves: [{ move: 'Tailwind', id: 'tailwind', target: 'allySide' }, { move: 'Air Slash', id: 'airslash', target: 'normal' }] },
          { moves: [{ move: 'Trick Room', id: 'trickroom', target: 'all' }, { move: 'Psyshock', id: 'psyshock', target: 'normal' }] },
        ],
        side: {
          pokemon: [
            makeMon({ species: 'Tornadus', moves: ['tailwind', 'airslash'], stats: { atk: 110, def: 90, spa: 145, spd: 100, spe: 150 } }),
            makeMon({ species: 'Slowbro', moves: ['trickroom', 'psyshock'], stats: { atk: 80, def: 130, spa: 120, spd: 100, spe: 40 } }),
          ],
        },
      };
      const cmd = ai.chooseDoublesTurn(req);
      const usesTw = /^move 1\b/.test(cmd);
      const usesTr = /,\s*move 1\b/.test(cmd);
      expect(usesTw && usesTr).toBe(false);
    }

    // 5. Evita dois status principais no mesmo alvo (ex.: Will-O-Wisp + Thunder Wave em Garchomp)
    {
      const ai = makeAiWithState({
        foeMons: [
          { slotIdx: 0, species: 'Garchomp' },
          { slotIdx: 1, species: 'Tyranitar' },
        ],
      });
      const req = {
        active: [
          { moves: [{ move: 'Will-O-Wisp', id: 'willowisp', target: 'normal' }, { move: 'Shadow Ball', id: 'shadowball', target: 'normal' }] },
          { moves: [{ move: 'Thunder Wave', id: 'thunderwave', target: 'normal' }, { move: 'Moonblast', id: 'moonblast', target: 'normal' }] },
        ],
        side: {
          pokemon: [
            makeMon({ species: 'Dragapult', moves: ['willowisp', 'shadowball'], stats: { atk: 120, def: 95, spa: 150, spd: 95, spe: 185 } }),
            makeMon({ species: 'Grimmsnarl', ability: 'Prankster', moves: ['thunderwave', 'moonblast'], stats: { atk: 110, def: 95, spa: 120, spd: 100, spe: 80 } }),
          ],
        },
      };
      const cmd = ai.chooseDoublesTurn(req);
      expect(cmd).not.toBe('move 1 1, move 1 1');
    }

    // 6. Anti-overkill: quando ambos batem super efetivo e 1 já dá OHKO limpo em Garchomp,
    // o parceiro NÃO deve dobrar em Garchomp e deve dividir pressão para o segundo alvo!
    {
      const ai = makeAiWithState({
        foeMons: [
          { slotIdx: 0, species: 'Garchomp', hpFrac: 1.0 },
          { slotIdx: 1, species: 'Corviknight', hpFrac: 1.0 },
        ],
      });
      const req = {
        active: [
          { moves: [{ move: 'Ice Beam', id: 'icebeam', target: 'normal' }, { move: 'Thunderbolt', id: 'thunderbolt', target: 'normal' }] },
          { moves: [{ move: 'Ice Beam', id: 'icebeam', target: 'normal' }, { move: 'Flamethrower', id: 'flamethrower', target: 'normal' }] },
        ],
        side: {
          pokemon: [
            makeMon({ species: 'Greninja', moves: ['icebeam', 'thunderbolt'], stats: { atk: 100, def: 85, spa: 170, spd: 90, spe: 190 } }),
            makeMon({ species: 'Ninetales-Alola', moves: ['icebeam', 'flamethrower'], stats: { atk: 80, def: 95, spa: 165, spd: 120, spe: 175 } }),
          ],
        },
      };
      const cmd = ai.chooseDoublesTurn(req);
      const [partA, partB] = cmd.split(',').map((s) => s.trim());
      const targetA = partA.endsWith(' 1') ? 1 : partA.endsWith(' 2') ? 2 : null;
      const targetB = partB.endsWith(' 1') ? 1 : partB.endsWith(' 2') ? 2 : null;
      expect(targetA === 1 && targetB === 1).toBe(false);
    }

    // 7. Focus fire legítimo: quando nenhum golpe mata sozinho, mas os dois juntos garantem KO, deve focar!
    {
      const ai = makeAiWithState({
        foeMons: [
          { slotIdx: 0, species: 'Incineroar', hpFrac: 0.78 },
          { slotIdx: 1, species: 'Amoonguss', hpFrac: 1.0 },
        ],
      });
      const req = {
        active: [
          { moves: [{ move: 'Water Pulse', id: 'waterpulse', target: 'normal' }] },
          { moves: [{ move: 'Water Pulse', id: 'waterpulse', target: 'normal' }] },
        ],
        side: {
          pokemon: [
            makeMon({ species: 'Swampert', moves: ['waterpulse'], stats: { atk: 100, def: 110, spa: 115, spd: 110, spe: 80 } }),
            makeMon({ species: 'Empoleon', moves: ['waterpulse'], stats: { atk: 100, def: 110, spa: 120, spd: 120, spe: 80 } }),
          ],
        },
      };
      const cmd = ai.chooseDoublesTurn(req);
      expect(cmd).toBe('move 1 1, move 1 1');
    }

    // 8. Disciplina de cura (bug Hippopotas x Vullaby): nunca usa Slack Off com HP cheio/alto, troca quando bloqueado e cura apenas quando ferido
    {
      const ai = makeAiWithState({
        foeMons: [{ slotIdx: 0, species: 'Vullaby', hpFrac: 1.0, status: 'slp' }],
      });
      ai.tracker.sides.p1.conditions.stealthrock = true;
      const makeHippoReq = (hpStr, withBench = true) => ({
        active: [{
          moves: [
            { move: 'Earthquake', id: 'earthquake', target: 'allAdjacent' },
            { move: 'Yawn', id: 'yawn', target: 'normal' },
            { move: 'Stealth Rock', id: 'stealthrock', target: 'foeSide' },
            { move: 'Slack Off', id: 'slackoff', target: 'self' },
          ],
        }],
        side: {
          pokemon: [
            makeMon({ species: 'Hippopotas', hp: hpStr, ability: 'Sand Stream', moves: ['earthquake', 'yawn', 'stealthrock', 'slackoff'], stats: { atk: 90, def: 100, spa: 45, spd: 70, spe: 40 } }),
            ...(withBench
              ? [makeMon({ species: 'Pikachu', active: false, ident: 'p2: Pikachu', hp: '120/120', moves: ['thunderbolt'], stats: { atk: 75, def: 60, spa: 110, spd: 70, spe: 130 } })]
              : []),
          ],
        },
      });
      expect(ai.chooseSinglesTurn(makeHippoReq('170/170', true))).toBe('switch 2');
      expect(ai.chooseSinglesTurn(makeHippoReq('170/170', false))).not.toBe('move 4');
      expect(ai.chooseSinglesTurn(makeHippoReq('150/170', true))).not.toBe('move 4');
      expect(ai.chooseSinglesTurn(makeHippoReq('75/170', false))).toBe('move 4');
    }

    // 9. Nunca usa Heal Pulse no oponente nem Pain Split com HP alto
    {
      const ai = makeAiWithState({
        gameType: 'doubles',
        foeMons: [
          { slotIdx: 0, species: 'Rillaboom', hpFrac: 0.45 },
          { slotIdx: 1, species: 'Gholdengo', hpFrac: 0.6 },
        ],
      });
      const req = {
        active: [
          { moves: [{ move: 'Heal Pulse', id: 'healpulse', target: 'any' }, { move: 'Dazzling Gleam', id: 'dazzlinggleam', target: 'allAdjacentFoes' }] },
          { moves: [{ move: 'Pain Split', id: 'painsplit', target: 'normal' }, { move: 'Shadow Ball', id: 'shadowball', target: 'normal' }] },
        ],
        side: {
          pokemon: [
            makeMon({ species: 'Hatterene', hp: '160/160', moves: ['healpulse', 'dazzlinggleam'], stats: { atk: 90, def: 115, spa: 165, spd: 125, spe: 40 } }),
            makeMon({ species: 'Mimikyu', hp: '130/130', moves: ['painsplit', 'shadowball'], stats: { atk: 120, def: 100, spa: 115, spd: 125, spe: 120 } }),
          ],
        },
      };
      const cmd = ai.chooseDoublesTurn(req);
      expect(cmd).not.toMatch(/^move 1 [12]/);
      expect(cmd).not.toMatch(/,\s*move 1\b/);
    }
  });

  it('permite Thunder e Zap Cannon no Dojo, corrige linha Tynamo e conclui Lote 10 (445 linhas únicas)', () => {
    const eelektrossDojo = getCuratedShopMovesForMember(
      { lineId: 'tynamo', stageIndex: 2, moves: ['Volt Switch'] },
      'singles',
      80
    );
    expect(eelektrossDojo.some((m) => m.name === 'Thunder')).toBe(true);
    expect(eelektrossDojo.some((m) => m.name === 'Zap Cannon')).toBe(true);

    const magnezoneDojo = getCuratedShopMovesForMember(
      { lineId: 'magnemite', stageIndex: 2, moves: ['Volt Switch'] },
      'singles',
      80
    );
    expect(magnezoneDojo.some((m) => m.name === 'Thunder')).toBe(true);
    expect(magnezoneDojo.some((m) => m.name === 'Zap Cannon')).toBe(true);

    const raichuDojo = getCuratedShopMovesForMember(
      { lineId: 'pichu', stageIndex: 2, moves: ['Thunderbolt', 'Volt Switch', 'Surf', 'Nasty Plot'] },
      'singles',
      200
    );
    expect(raichuDojo.some((m) => m.name === 'Zap Cannon')).toBe(true);
    expect(raichuDojo.some((m) => m.name === 'Focus Blast')).toBe(true);
    expect(raichuDojo.some((m) => m.name === 'Rising Voltage')).toBe(true);
    expect(isMoveLegalForSpecies('Raichu', 'Zap Cannon')).toBe(true);
    expect(isMoveLegalForSpecies('Raichu', 'Focus Blast')).toBe(true);
    expect(isMoveLegalForSpecies('Pikachu', 'Zap Cannon')).toBe(true);

    const tynamoLine = getEvolutionLine('tynamo');
    expect(tynamoLine).toBeTruthy();
    const tynamoStage = tynamoLine.stages[0];
    const allTynamoMoves = [
      ...tynamoStage.singlesSets.flatMap((s) => s.moves),
      ...tynamoStage.doublesSets.flatMap((s) => s.moves),
    ];
    expect(allTynamoMoves).not.toContain('Magnet Rise');
    expect(allTynamoMoves).not.toContain('Tackle');

    const ids = ROGUELIKE_EVOLUTION_LINES.map((l) => l.lineId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ROGUELIKE_EVOLUTION_LINES.length).toBeGreaterThanOrEqual(531);
    for (const id of ['mimikyu', 'minior', 'dhelmise', 'dracovish', 'dracozolt', 'indeedee', 'cyclizar', 'orthworm', 'dondozo']) {
      expect(getEvolutionLine(id)).toBeTruthy();
    }
    for (const rareId of ['articuno', 'mew', 'tapukoko', 'kubfu', 'fluttermane', 'ironhands', 'chienpao', 'ogerpon', 'pecharunt']) {
      const rareLine = getEvolutionLine(rareId);
      expect(rareLine, `Faltando linha rara: ${rareId}`).toBeTruthy();
      expect(isRareLegendaryLine(rareLine)).toBe(true);
      expect(getPlayerLineMinFloor(rareLine)).toBeGreaterThanOrEqual(11);
    }
    // Estágio único / espécie já completa escalonada por BST (nunca Dracozolt/Duraludon no Andar 3!)
    for (const highId of ['dracozolt', 'dracovish', 'duraludon', 'lapras', 'dondozo', 'rotom-wash', 'flamigo', 'wishiwashi']) {
      const line = getEvolutionLine(highId);
      expect(line, `Faltando linha forte: ${highId}`).toBeTruthy();
      expect(getPlayerLineMinFloor(line), `${highId} não pode aparecer antes do Andar 8`).toBeGreaterThanOrEqual(8);
    }
    for (const midId of ['mimikyu', 'indeedee', 'spiritomb', 'torkoal', 'skarmory', 'orthworm']) {
      const line = getEvolutionLine(midId);
      expect(line, `Faltando linha intermediária: ${midId}`).toBeTruthy();
      expect(getPlayerLineMinFloor(line), `${midId} não pode aparecer antes do Andar 6`).toBeGreaterThanOrEqual(6);
    }
    for (const lowId of ['spinda', 'delibird', 'pachirisu', 'morpeko']) {
      const line = getEvolutionLine(lowId);
      expect(line, `Faltando linha leve: ${lowId}`).toBeTruthy();
      expect(getPlayerLineMinFloor(line), `${lowId} deve liberar no Andar 3`).toBe(3);
    }
    expect(getEvolutionLine('arceus')).toBeFalsy();
  });

  it('exporta e restaura progresso da Torre do cache do navegador sem sobrescrever progresso mais recente no servidor', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) { return profiles.get(uid) || null; },
      async getPvEProfilesForUsers(uids) { return uids.map((u) => profiles.get(u)).filter(Boolean); },
      async savePvEProfile(p) { profiles.set(p.userId, p); },
      async getPvEDailyEntry() { return null; },
      async getPvEDailyEntriesForUsers() { return []; },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() { return []; },
      async getAllUsers() { return []; },
    };
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage });

    const started = await manager.startTowerRun({ userId: 'guest-cache-1', format: 'singles' });
    const picks = started.towerRun.pendingChoices.slice(0, 4).map((c) => c.choiceId);
    await manager.pickTowerChoice({ userId: 'guest-cache-1', choiceIds: picks });

    const savedProfile = await storage.getPvEProfile('guest-cache-1');
    savedProfile.bestTowerFloor = 6;
    savedProfile.unlockedTowerFloor = 7;
    savedProfile.updatedAt = '2026-12-23T12:00:00.000Z';
    await storage.savePvEProfile(savedProfile);

    const snapshot = manager.buildLocalCacheSnapshotFromProfile(savedProfile);
    expect(snapshot.version).toBe(1);
    expect(snapshot.profile.bestTowerFloor).toBe(6);
    expect(snapshot.profile.towerRun?.runId).toBe(savedProfile.towerRun.runId);
    expect(snapshot.profile.towerSaves).toHaveLength(1);

    // Simula reinício do servidor sem banco de dados (RAM limpa)
    profiles.clear();
    const restored = await manager.restoreLocalCacheSnapshot('guest-cache-1', snapshot);
    expect(restored.restored).toBe(true);
    expect(restored.profile.bestTowerFloor).toBe(6);
    expect(restored.profile.towerRun?.runId).toBe(savedProfile.towerRun.runId);
    expect(restored.profile.towerSaves).toHaveLength(1);

    // Se o servidor já tiver um estado mais recente (ex.: save apagado ou nova batalha), snapshot antigo não sobrescreve
    const newerProfile = {
      ...restored.profile,
      towerRun: null,
      towerSaves: [],
      updatedAt: '2026-12-23T12:05:00.000Z',
    };
    await storage.savePvEProfile(newerProfile);
    const ignored = await manager.restoreLocalCacheSnapshot('guest-cache-1', snapshot);
    expect(ignored.restored).toBe(false);
    expect(ignored.profile.towerRun).toBeNull();
    expect(ignored.profile.towerSaves).toEqual([]);
  });

  it('embaralha os slots da loja de itens da Torre sem travar Choice Scarf ou categorias na mesma posição', () => {
    const scarfIndices = new Set();
    let scarfAppearances = 0;
    const slot0Categories = new Set();
    const slot4Categories = new Set();
    const slot5Categories = new Set();

    for (let i = 0; i < 80; i++) {
      const stock = rollTowerShopItems({
        seedKey: `shop-shuffle-check-${i}`,
        format: i % 2 === 0 ? 'doubles' : 'singles',
        party: [],
        inventoryItems: [],
      });
      expect(stock).toHaveLength(9);
      expect(new Set(stock.map((it) => it.name)).size).toBe(9);
      slot0Categories.add(stock[0].category);
      slot4Categories.add(stock[4].category);
      slot5Categories.add(stock[5].category);

      const scarfIdx = stock.findIndex((it) => it.name === 'Choice Scarf');
      if (scarfIdx >= 0) {
        scarfAppearances += 1;
        scarfIndices.add(scarfIdx);
      }
    }

    // Choice Scarf não aparece forçadamente em 100% das lojas e muda de posição quando aparece
    expect(scarfAppearances).toBeGreaterThanOrEqual(2);
    expect(scarfAppearances).toBeLessThan(80);
    expect(scarfIndices.size).toBeGreaterThanOrEqual(2);
    // Nenhuma posição da grade fica travada em uma única categoria
    expect(slot0Categories.size).toBeGreaterThanOrEqual(4);
    expect(slot4Categories.size).toBeGreaterThanOrEqual(4);
    expect(slot5Categories.size).toBeGreaterThanOrEqual(4);
  });

  it('expande a pool competitiva da loja (Seeds, Loaded Dice, Climáticos, Berries e Boosts) todos válidos na Dex', () => {
    const names = new Set(TOWER_SHOP_ITEMS.map((it) => it.name));
    expect(TOWER_SHOP_ITEMS.length).toBeGreaterThanOrEqual(90);
    for (const required of [
      'Electric Seed',
      'Grassy Seed',
      'Psychic Seed',
      'Misty Seed',
      'Loaded Dice',
      'Terrain Extender',
      'Heat Rock',
      'Damp Rock',
      'Room Service',
      'Blunder Policy',
      'Power Herb',
      'Fairy Feather',
      'Miracle Seed',
      'Custap Berry',
      "King's Rock",
    ]) {
      expect(names.has(required)).toBe(true);
    }
    for (const entry of TOWER_SHOP_ITEMS) {
      const dexItem = Dex.items.get(entry.name);
      expect(dexItem?.exists, `Item inválido na Dex: ${entry.name}`).toBe(true);
      expect(dexItem?.isNonstandard || null, `Item nonstandard: ${entry.name}`).toBeNull();
    }
  });

  it('preserva exatamente o item equipado ao evoluir (inclusive Eviolite em Thwackey -> Rillaboom) e vende itens descartados por 30%', async () => {
    const profiles = new Map();
    const storage = {
      getPvEProfile: async (uid) => profiles.get(uid) || null,
      savePvEProfile: async (p) => {
        profiles.set(p.userId, p);
      },
      listPvEProfiles: async () => Array.from(profiles.values()),
    };
    const manager = new PvEManager({ storage });
    const userId = 'evo-item-sell-user';

    const started = await manager.startTowerRun({ userId, format: 'doubles' });
    const profile = profiles.get(userId);
    const run = profile.towerRun;
    run.phase = 'reward_draft';
    run.coins = 100;
    run.party = [
      { lineId: 'grookey', stageIndex: 1, battlesWon: 5, setIndex: 0, customItem: 'Eviolite' },
      { lineId: 'trapinch', stageIndex: 0, battlesWon: 2, setIndex: 0, customItem: TOWER_ITEMLESS_SENTINEL },
    ];
    run.itemInventory = ['Life Orb', 'Light Ball', 'Charizardite Y'];
    run.pendingBranchEvolutions = [
      {
        partyIndex: 0,
        lineId: 'grookey',
        fromSpecies: 'Thwackey',
        targetStageIndex: 2,
        isBranched: false,
      },
      {
        partyIndex: 1,
        lineId: 'trapinch',
        fromSpecies: 'Trapinch',
        targetStageIndex: 1,
        isBranched: false,
      },
    ];
    await storage.savePvEProfile(profile);

    // 1. Evolui Thwackey com Eviolite -> Rillaboom mantém Eviolite (não vira Miracle Seed!)
    const evolvedRilla = await manager.chooseTowerBranchEvolution({
      userId,
      partyIndex: 0,
      branchId: '__linear__',
    });
    expect(evolvedRilla.towerRun.party[0].species).toBe('Rillaboom');
    expect(evolvedRilla.towerRun.party[0].item).toBe('Eviolite');

    // 2. Evolui Trapinch sem item -> Vibrava continua sem item
    const evolvedVibrava = await manager.chooseTowerBranchEvolution({
      userId,
      partyIndex: 1,
      branchId: '__linear__',
    });
    expect(evolvedVibrava.towerRun.party[1].species).toBe('Vibrava');
    expect(evolvedVibrava.towerRun.party[1].item).toBeNull();

    // 3. Vender itens descartados da mochila devolve 30% do valor total (70 -> 21, 95 -> 29, 140 -> 42)
    expect(getTowerItemSellValue('Life Orb')).toBe(21);
    expect(getTowerItemSellValue('Light Ball')).toBe(29);
    expect(getTowerItemSellValue('Charizardite Y')).toBe(42);

    const sellRegular = await manager.manageTowerInventory({
      userId,
      action: 'discard',
      inventoryIndex: 0,
    });
    expect(sellRegular.soldItem).toBe('Life Orb');
    expect(sellRegular.coinsEarned).toBe(21);
    expect(sellRegular.towerRun.coins).toBe(121);

    const sellSig = await manager.manageTowerInventory({
      userId,
      action: 'discard',
      inventoryIndex: 0,
    });
    expect(sellSig.soldItem).toBe('Light Ball');
    expect(sellSig.coinsEarned).toBe(29);
    expect(sellSig.towerRun.coins).toBe(150);

    const sellMega = await manager.manageTowerInventory({
      userId,
      action: 'discard',
      inventoryIndex: 0,
    });
    expect(sellMega.soldItem).toBe('Charizardite Y');
    expect(sellMega.coinsEarned).toBe(42);
    expect(sellMega.towerRun.coins).toBe(192);
    expect(sellMega.towerRun.itemInventory).toEqual([]);
  });

  it('draft inicial e reroll da Torre PvE nunca sorteiam Pokémon sem evolução (Flamigo, Morpeko, Volbeat, etc.)', async () => {
    // 1. Helper identifica corretamente linhas sem evolução vs linhas evolutivas
    for (const nonEvoId of ['flamigo', 'morpeko', 'volbeat', 'torkoal', 'rotom', 'lapras']) {
      const line = getEvolutionLine(nonEvoId);
      expect(line, `Linha ${nonEvoId} deve existir no catálogo`).toBeTruthy();
      expect(hasEvolutionLine(line), `${nonEvoId} não evolui`).toBe(false);
    }
    for (const evoId of ['slowpoke', 'drilbur', 'drowzee']) {
      const line = getEvolutionLine(evoId);
      expect(line, `Linha ${evoId} deve existir no catálogo`).toBeTruthy();
      expect(hasEvolutionLine(line), `${evoId} evolui`).toBe(true);
    }

    // 2. Em 20 seeds (Singles e Doubles = 120 starters), nenhum starter inicial pode ser single-stage
    for (const format of ['singles', 'doubles']) {
      for (let i = 0; i < 10; i += 1) {
        const starters = rollSelectiveRandomChoices({
          party: [],
          floorNumber: 1,
          format,
          seedKey: `starter-evo-only-${format}-${i}`,
          count: 6,
        });
        expect(starters).toHaveLength(6);
        for (const choice of starters) {
          const line = getEvolutionLine(choice.lineId);
          expect(
            hasEvolutionLine(line),
            `Starter ${choice.lineId} (${format} #${i}) não deveria ser single-stage`
          ).toBe(true);
        }
      }
    }

    // 3. startTowerRun + rerollTowerStarters + sanitização de draft salvo com single-stage
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async getPvEProfilesForUsers(uids) {
        return uids.map((u) => profiles.get(u)).filter(Boolean);
      },
      async savePvEProfile(profile) {
        profiles.set(profile.userId, JSON.parse(JSON.stringify(profile)));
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
    };
    const manager = new PvEManager({ storage });
    const userId = 'u-starter-evo';

    const started = await manager.startTowerRun({ userId, format: 'doubles' });
    expect(started.towerRun.pendingChoices).toHaveLength(6);
    for (const c of started.towerRun.pendingChoices) {
      expect(hasEvolutionLine(getEvolutionLine(c.lineId))).toBe(true);
    }

    // Rerolla 2 slots iniciais e confirma que continuam sendo evolutivos
    const reroll1 = await manager.rerollTowerStarters({
      userId,
      choiceId: started.towerRun.pendingChoices[0].choiceId,
    });
    expect(reroll1.towerRun.pendingChoices).toHaveLength(6);
    for (const c of reroll1.towerRun.pendingChoices) {
      expect(hasEvolutionLine(getEvolutionLine(c.lineId))).toBe(true);
    }

    const reroll2 = await manager.rerollTowerStarters({
      userId,
      choiceId: reroll1.towerRun.pendingChoices[1].choiceId,
    });
    for (const c of reroll2.towerRun.pendingChoices) {
      expect(hasEvolutionLine(getEvolutionLine(c.lineId))).toBe(true);
    }

    // Simula save legado em drafting_starter contendo Flamigo, Morpeko e Volbeat -> getOverview substitui automaticamente
    const stored = profiles.get(userId);
    stored.towerRun.pendingChoices[0].lineId = 'flamigo';
    stored.towerRun.pendingChoices[1].lineId = 'morpeko';
    stored.towerRun.pendingChoices[2].lineId = 'volbeat';
    const overview = await manager.getOverviewForUser(userId);
    expect(overview.tower.activeRun.pendingChoices).toHaveLength(6);
    for (const c of overview.tower.activeRun.pendingChoices) {
      expect(['flamigo', 'morpeko', 'volbeat']).not.toContain(c.lineId);
      expect(hasEvolutionLine(getEvolutionLine(c.lineId))).toBe(true);
    }

    // 4. Recrutamentos em andares seguintes (party.length >= 4) continuam podendo incluir single-stage
    const midParty = [
      { lineId: 'slowpoke', stageIndex: 0 },
      { lineId: 'drilbur', stageIndex: 0 },
      { lineId: 'drowzee', stageIndex: 0 },
      { lineId: 'charmander', stageIndex: 0 },
    ];
    let sawSingleStageRecruit = false;
    for (let i = 0; i < 40; i += 1) {
      const recruits = rollSelectiveRandomChoices({
        party: midParty,
        floorNumber: 4,
        format: 'singles',
        seedKey: `mid-recruit-single-stage-${i}`,
        count: 3,
      });
      if (recruits.some((r) => !hasEvolutionLine(getEvolutionLine(r.lineId)))) {
        sawSingleStageRecruit = true;
        break;
      }
    }
    expect(sawSingleStageRecruit).toBe(true);
  });

  it('Meganium-Mega e Starmie-Mega usam builds adequadas às suas formas Mega e a Torre aplica overrides ao equipar Mega Pedra', () => {
    const meganiumSingles = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, customItem: 'Meganiumite' },
      'singles'
    );
    expect(meganiumSingles.nature).toBe('Modest');
    expect(meganiumSingles.evs).toContain('32 SpA');
    expect(meganiumSingles.moves).toContain('Dazzling Gleam');
    expect(meganiumSingles.moves).toContain('Weather Ball');
    expect(meganiumSingles.moves).toContain('Solar Beam');
    expect(
      auditPvESetCoherence({
        species: 'Meganium',
        format: 'singles',
        item: 'Meganiumite',
        ability: meganiumSingles.ability,
        nature: meganiumSingles.nature,
        moves: meganiumSingles.moves,
      })
    ).toEqual([]);

    const meganiumDoubles = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, customItem: 'Meganiumite' },
      'doubles'
    );
    expect(meganiumDoubles.nature).toBe('Modest');
    expect(meganiumDoubles.moves).toContain('Dazzling Gleam');
    expect(meganiumDoubles.moves).toContain('Weather Ball');
    expect(meganiumDoubles.moves).toContain('Solar Beam');
    expect(meganiumDoubles.moves).toContain('Protect');
    expect(
      auditPvESetCoherence({
        species: 'Meganium',
        format: 'doubles',
        item: 'Meganiumite',
        ability: meganiumDoubles.ability,
        nature: meganiumDoubles.nature,
        moves: meganiumDoubles.moves,
      })
    ).toEqual([]);

    // Inimigo/IA em Doubles não usa Protect e mantém Earth Power
    const meganiumEnemy = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, customItem: 'Meganiumite', forbidProtect: true },
      'doubles',
      { forbidProtect: true, isEnemy: true }
    );
    expect(meganiumEnemy.moves).toContain('Dazzling Gleam');
    expect(meganiumEnemy.moves).toContain('Weather Ball');
    expect(meganiumEnemy.moves).toContain('Solar Beam');
    expect(meganiumEnemy.moves).toContain('Earth Power');
    expect(meganiumEnemy.moves).not.toContain('Protect');

    // Starmie normal é especial, mas Starmie-Mega (Huge Power) é físico em Singles e Doubles
    const starmieBase = getBuildForMember({ lineId: 'staryu', stageIndex: 1 }, 'doubles');
    expect(starmieBase.evs).toContain('32 SpA');
    const starmieMegaDoubles = getBuildForMember(
      { lineId: 'staryu', stageIndex: 1, customItem: 'Starminite' },
      'doubles'
    );
    expect(starmieMegaDoubles.nature).toBe('Jolly');
    expect(starmieMegaDoubles.evs).toContain('32 Atk');
    expect(starmieMegaDoubles.moves).toContain('Liquidation');
    expect(starmieMegaDoubles.moves).toContain('Zen Headbutt');
    expect(starmieMegaDoubles.moves).toContain('Protect');

    const starmieMegaSingles = getBuildForMember(
      { lineId: 'staryu', stageIndex: 1, customItem: 'Starminite' },
      'singles'
    );
    expect(starmieMegaSingles.nature).toBe('Jolly');
    expect(starmieMegaSingles.evs).toContain('32 Atk');
    expect(starmieMegaSingles.moves).toContain('Liquidation');
    expect(starmieMegaSingles.moves).toContain('Zen Headbutt');

    // Customizações explícitas do jogador são preservadas mesmo com Mega Pedra
    const customStarmie = getBuildForMember(
      {
        lineId: 'staryu',
        stageIndex: 1,
        customItem: 'Starminite',
        customNature: 'Timid',
        customMoves: ['Surf', 'Psyshock', 'Ice Beam', 'Recover'],
      },
      'singles'
    );
    expect(customStarmie.nature).toBe('Timid');
    expect(customStarmie.moves).toEqual(['Surf', 'Psyshock', 'Ice Beam', 'Recover']);
  });

  it('Torre impede confrontos mono-tipo espelho ou em desvantagem mútua (ex.: Grama vs Grama / Grama vs Fogo / Fogo vs Grama)', () => {
    expect(areMonoTypesIncompatible('Grass', 'Grass')).toBe(true);
    expect(areMonoTypesIncompatible('Fire', 'Fire')).toBe(true);
    expect(areMonoTypesIncompatible('Grass', 'Fire')).toBe(true);
    expect(areMonoTypesIncompatible('Fire', 'Grass')).toBe(true);
    expect(areMonoTypesIncompatible('Grass', 'Normal')).toBe(false);

    const monoGrassParty = [
      { lineId: 'bulbasaur', stageIndex: 2 },
      { lineId: 'chikorita', stageIndex: 2 },
      { lineId: 'treecko', stageIndex: 2 },
      { lineId: 'turtwig', stageIndex: 2 },
      { lineId: 'snivy', stageIndex: 2 },
      { lineId: 'grookey', stageIndex: 2 },
    ];
    expect(detectTeamMonoType(monoGrassParty, 'singles')).toBe('Grass');

    for (let i = 1; i <= 10; i += 1) {
      const bossGrass = buildRoguelikeBossForFloor({
        floorNumber: 12,
        format: 'singles',
        seedKey: `mono-grass-guard-${i}`,
        playerParty: monoGrassParty,
      });
      expect(areMonoTypesIncompatible(bossGrass.summary.dominantType, 'Grass')).toBe(false);
    }

    const monoFireParty = [
      { lineId: 'charmander', stageIndex: 2 },
      { lineId: 'cyndaquil', stageIndex: 2 },
      { lineId: 'torchic', stageIndex: 2 },
      { lineId: 'chimchar', stageIndex: 2 },
      { lineId: 'tepig', stageIndex: 2 },
      { lineId: 'scorbunny', stageIndex: 2 },
    ];
    expect(detectTeamMonoType(monoFireParty, 'singles')).toBe('Fire');

    for (let i = 1; i <= 10; i += 1) {
      const bossFire = buildRoguelikeBossForFloor({
        floorNumber: 12,
        format: 'singles',
        seedKey: `mono-fire-guard-${i}`,
        playerParty: monoFireParty,
      });
      expect(areMonoTypesIncompatible(bossFire.summary.dominantType, 'Fire')).toBe(false);
    }
  });

  it('Desafio Diário gera times coerentes (sem clima órfão, sem TR em time rápido e com controle de velocidade aleatório em Doubles)', () => {
    const WEATHER_ABUSERS = {
      Chlorophyll: 'sun',
      'Solar Power': 'sun',
      'Leaf Guard': 'sun',
      'Flower Gift': 'sun',
      'Swift Swim': 'rain',
      'Rain Dish': 'rain',
      Hydration: 'rain',
      'Sand Rush': 'sand',
      'Sand Force': 'sand',
      'Sand Veil': 'sand',
      'Slush Rush': 'snow',
      'Snow Cloak': 'snow',
      'Ice Body': 'snow',
    };
    const WEATHER_SETTERS = {
      Drought: 'sun',
      'Orichalcum Pulse': 'sun',
      Drizzle: 'rain',
      'Primordial Sea': 'rain',
      'Sand Stream': 'sand',
      'Sand Spit': 'sand',
      'Snow Warning': 'snow',
    };
    const SPEED_CTRL = new Set([
      'fakeout',
      'tailwind',
      'trickroom',
      'icywind',
      'electroweb',
      'thunderwave',
      'nuzzle',
      'glare',
      'scaryface',
      'bulldoze',
      'stringshot',
      'rocktomb',
      'mudshot',
      'lowsweep',
      'cottonspore',
    ]);

    const speedControlProviders = new Set();

    for (let i = 1; i <= 25; i += 1) {
      for (const fmt of ['singles', 'doubles']) {
        const matchup = generateDailyBalancedMatchup({
          seedKey: `coherence-audit-${i}`,
          format: fmt,
        });
        const allPastes = [
          matchup.opponentTeamPaste,
          ...(matchup.rentalOptions || []).map((o) => o.pokePasteText),
        ];

        for (const paste of allPastes) {
          const team = parseTeamPreviewSummary(paste);
          const setters = new Set();
          for (const mon of team) {
            const megaSp = mon.item ? getMegaFormInfoForItem(mon.species, mon.item) : null;
            const effAb = megaSp?.abilities?.[0] || mon.ability || '';
            if (WEATHER_SETTERS[effAb]) setters.add(WEATHER_SETTERS[effAb]);
          }

          let fastCount = 0;
          let slowCount = 0;
          let hasTR = false;
          let hasSpeedCtrl = false;

          for (const mon of team) {
            const megaSp = mon.item ? getMegaFormInfoForItem(mon.species, mon.item) : null;
            const effSp = megaSp || Dex.species.get(mon.species);
            const effAb = megaSp?.abilities?.[0] || mon.ability || '';
            const neededWeather = WEATHER_ABUSERS[effAb];
            if (neededWeather) {
              expect(
                setters.has(neededWeather),
                `${fmt} seed ${i}: ${mon.species} com ${effAb} sem setter de ${neededWeather}`
              ).toBe(true);
            }
            const baseSpe = effSp?.baseStats?.spe || 80;
            if (baseSpe >= 85) fastCount += 1;
            if (baseSpe <= 75) slowCount += 1;
            if (mon.moves.some((mv) => Dex.toID(mv) === 'trickroom')) hasTR = true;
            if (mon.moves.some((mv) => SPEED_CTRL.has(Dex.toID(mv)))) {
              hasSpeedCtrl = true;
              if (fmt === 'doubles') speedControlProviders.add(mon.species);
            }
          }

          if (hasTR) {
            expect(fastCount, `${fmt} seed ${i}: Trick Room em time rápido demais`).toBeLessThanOrEqual(3);
            expect(slowCount, `${fmt} seed ${i}: Trick Room sem Pokémon lentos suficientes`).toBeGreaterThanOrEqual(2);
          }
          if (fmt === 'doubles') {
            expect(hasSpeedCtrl, `Doubles seed ${i}: time sem controle de velocidade`).toBe(true);
          }
        }
      }
    }

    // Preserva aleatoriedade real entre as espécies responsáveis por controle de velocidade
    expect(speedControlProviders.size).toBeGreaterThanOrEqual(15);
  });

  it('todas as 96 Mega Evoluções possuem overrides legais, coerentes e atualizados para Singles e Doubles (Champions/VGC/NatDex)', () => {
    const allMegas = Dex.species
      .all()
      .filter((s) => s.isMega && s.requiredItem && !s.isNonstandard?.includes?.('CAP') && s.num > 0);
    expect(allMegas.length).toBeGreaterThanOrEqual(96);

    const utilityPhysical = new Set([
      'fakeout', 'rapidspin', 'uturn', 'flipturn', 'knockoff', 'nuzzle', 'feint',
      'iceshard', 'suckerpunch', 'firstimpression', 'bulletpunch', 'aquajet',
      'shadowsneak', 'machpunch', 'extremespeed', 'accelerock', 'quickattack',
      'vacuumwave', 'foulplay', 'bodypress', 'superfang', 'endeavor', 'mortalspin',
    ]);
    const utilitySpecial = new Set([
      'voltswitch', 'icywind', 'snarl', 'clearsmog', 'strugglebug', 'electroweb',
      'acidspray', 'finalgambit', 'nightshade', 'seismictoss', 'mirrorcoat', 'counter',
    ]);

    for (const sp of allMegas) {
      const ov = MEGA_BUILD_OVERRIDES[sp.name];
      expect(ov, `Override ausente para ${sp.name}`).toBeTruthy();

      const baseName = typeof sp.changesFrom === 'string' ? sp.changesFrom : sp.baseSpecies;
      const baseSp = Dex.species.get(baseName);
      const baseAbilities = Object.values(baseSp.abilities || {});
      const baseAbility =
        baseAbilities.find(
          (a) => !['Healer', 'Commander', 'Plus', 'Minus', 'Friend Guard', 'Telepathy'].includes(a)
        ) ||
        baseAbilities[0] ||
        '';
      const learnset = getLearnsetMoveIdsForSpecies(baseName);
      const legalMoveIds = [...learnset];

      for (const fmt of ['singles', 'doubles']) {
        const cfg = ov[fmt];
        expect(cfg?.moves?.length, `${sp.name} (${fmt}) deve ter 4 golpes`).toBe(4);
        const natObj = Dex.natures.get(cfg.nature);
        expect(natObj.exists, `Natureza inválida em ${sp.name} (${fmt}): ${cfg.nature}`).toBe(true);

        for (const mv of cfg.moves) {
          const mObj = Dex.moves.get(mv);
          expect(mObj.exists, `Golpe inexistente em ${sp.name} (${fmt}): ${mv}`).toBe(true);
          expect(
            learnset.has(mObj.id),
            `Golpe ilegal em ${sp.name} (${fmt}) para ${baseName}: ${mv}`
          ).toBe(true);
          if (fmt === 'doubles') {
            expect(
              mObj.target === 'allAdjacent',
              `Golpe que acerta aliado em Doubles para ${sp.name}: ${mv}`
            ).toBe(false);
          }
          if (natObj.minus === 'atk' && mObj.category === 'Physical') {
            expect(
              utilityPhysical.has(mObj.id),
              `${sp.name} (${fmt}) usa ${mv} físico com natureza -Atk (${cfg.nature})`
            ).toBe(true);
          }
          if (natObj.minus === 'spa' && mObj.category === 'Special') {
            expect(
              utilitySpecial.has(mObj.id),
              `${sp.name} (${fmt}) usa ${mv} especial com natureza -SpA (${cfg.nature})`
            ).toBe(true);
          }
        }

        for (const forbidProtect of [false, true]) {
          const finalMoves = enforceFormatProtectAndSupportMoves({
            species: baseName,
            role: ov.role || 'physical',
            format: fmt,
            item: sp.requiredItem,
            ability: baseAbility,
            nature: cfg.nature,
            evs: cfg.evs,
            moves: cfg.moves,
            legalMoveIds,
            forbidProtect,
          });
          expect(finalMoves.length).toBe(4);
          const issues = auditPvESetCoherence({
            species: baseName,
            item: sp.requiredItem,
            ability: baseAbility,
            nature: cfg.nature,
            moves: finalMoves,
            format: fmt,
          });
          expect(issues, `${sp.name} (${fmt}, forbidProtect=${forbidProtect}): ${issues.join('; ')}`).toEqual([]);
        }
      }
    }

    // Amostra de builds atualizadas para o meta Champions/VGC 2026
    expect(MEGA_BUILD_OVERRIDES['Golurk-Mega'].singles.moves).not.toContain('Dynamic Punch');
    expect(MEGA_BUILD_OVERRIDES['Golurk-Mega'].singles.moves).toContain('Headlong Rush');
    expect(MEGA_BUILD_OVERRIDES['Froslass-Mega'].doubles.moves).toContain('Aurora Veil');
    expect(MEGA_BUILD_OVERRIDES['Zeraora-Mega'].singles.moves).toContain('Plasma Fists');
    expect(MEGA_BUILD_OVERRIDES['Zeraora-Mega'].doubles.moves).toContain('Plasma Fists');
    expect(MEGA_BUILD_OVERRIDES['Chimecho-Mega'].singles.moves).toContain('Boomburst');
    expect(MEGA_BUILD_OVERRIDES['Chimecho-Mega'].singles.moves).toContain('Flash Cannon');
    expect(MEGA_BUILD_OVERRIDES['Clefable-Mega'].singles.moves).toContain('Air Slash');
    expect(MEGA_BUILD_OVERRIDES['Staraptor-Mega'].singles.moves).toContain('Close Combat');
    expect(MEGA_BUILD_OVERRIDES['Staraptor-Mega'].singles.moves).not.toContain('Double-Edge');
    expect(MEGA_BUILD_OVERRIDES['Scovillain-Mega'].doubles.moves).toContain('Rage Powder');
    expect(MEGA_BUILD_OVERRIDES['Diancie-Mega'].doubles.nature).toBe('Naive');
    expect(MEGA_BUILD_OVERRIDES['Glalie-Mega'].singles.nature).toBe('Naive');
    expect(MEGA_BUILD_OVERRIDES['Zygarde-Mega'].singles.moves).toContain('Core Enforcer');
  });

  it('Desafio Diário nunca repete Pokémon entre os 3 times selecionáveis (padrão e temáticos)', () => {
    const getBaseKey = (speciesName) => {
      const sp = Dex.species.get(speciesName || '');
      return Dex.toID(sp?.baseSpecies || speciesName || '');
    };

    // 1) 20 seeds padrão em Singles e Doubles: 18 espécies base distintas nos 3 times
    for (let i = 1; i <= 20; i += 1) {
      for (const fmt of ['singles', 'doubles']) {
        const matchup = generateDailyBalancedMatchup({
          seedKey: `daily-unique-rentals-${i}`,
          format: fmt,
          rentalCount: 3,
        });
        expect(matchup.rentalOptions).toHaveLength(3);
        const seen = new Set();
        for (const opt of matchup.rentalOptions) {
          const team = parseTeamPreviewSummary(opt.pokePasteText);
          expect(team).toHaveLength(6);
          for (const mon of team) {
            const key = getBaseKey(mon.species);
            expect(seen.has(key), `${fmt} seed ${i}: repetiu ${mon.species} entre os 3 times`).toBe(false);
            seen.add(key);
          }
        }
        expect(seen.size).toBe(18);
      }
    }

    // 2) 21 dias consecutivos em Singles e Doubles (inclui Normal, Little Cup, Mono Type e Regional)
    for (let d = 0; d < 21; d += 1) {
      const dateKey = new Date(Date.UTC(2026, 4, 1 + d)).toISOString().slice(0, 10);
      for (const fmt of ['singles', 'doubles']) {
        const daily = getDailyChallengeForDate(dateKey, fmt, `u-uniq-${d}`);
        expect(daily.rentalOptions).toHaveLength(3);
        const seen = new Set();
        for (const opt of daily.rentalOptions) {
          expect(opt.preview).toHaveLength(6);
          for (const mon of opt.preview) {
            const key = getBaseKey(mon.species);
            expect(
              seen.has(key),
              `${dateKey} ${fmt} (${daily.theme?.id || 'normal'}): repetiu ${mon.species} entre os 3 times`
            ).toBe(false);
            seen.add(key);
          }
        }
        expect(seen.size).toBe(18);
      }
    }
  });
});



