import crypto from 'node:crypto';
import { CompetitiveBattleAI } from './battleAiEngine.js';
import {
  computeNextStreak,
  getDailyChallengeForDate,
  getDailyEntryKey,
  getDailyTowerSummary,
  getEffectiveCurrentStreak,
  getTodayDateKey,
  getTowerFloorMeta,
  MAX_DAILY_RANKED_ATTEMPTS,
  ROGUELIKE_AUGMENTS_DOUBLES_FORMAT,
  ROGUELIKE_AUGMENTS_SINGLES_FORMAT,
  ROGUELIKE_DOUBLES_FORMAT,
  ROGUELIKE_SINGLES_FORMAT,
  TOWER_SECTORS,
  TOWER_TOTAL_FLOORS,
} from './pveCatalog.js';
import showdownPkg from 'pokemon-showdown';
import {
  advancePartyEvolutions,
  buildMemberPreview,
  buildRoguelikeBossForFloor,
  buildRoguelikePartyPokePaste,
  buildRoguelikePartyPreviews,
  buildTowerRouteGraph,
  getBuildForMember,
  getCuratedShopMovesForMember,
  getEvolutionLine,
  getFloorShopDivisionAssignments,
  getLegalAbilitiesForMember,
  getLineDexKey,
  getPlayerLineMinFloor,
  getRouteNodeForFloor,
  getShopDivisionForTier,
  getSignatureMovesForFinalSpecies,
  getStageBranches,
  getTierForShopDivision,
  getMysteryEventPreview,
  getTowerCoinsRewardForFloor,
  getTowerCoinsRewardForTier,
  getTowerDailySeedKey,
  getTowerEventForNode,
  getTowerItemSellValue,
  getTowerMegaStoneByName,
  getTowerShopRerollCost,
  getTowerSignatureItemByName,
  getTowerTrainerForTier,
  getTowerWorkshopRewardPreview,
  hasEvolutionLine,
  isAbilityLegalForSpecies,
  isMegaStoneCompatibleWithMember,
  isMoveLegalForSpecies,
  isSignatureItemCompatibleWithMember,
  resolveEvolvedCustomAbility,
  resolveStageFromLine,
  resolveUniqueChoicePreviews,
  resolveUniqueTeamBuilds,
  rollBonusShopDivision,
  rollSelectiveRandomChoices,
  rollTowerMegaEventForFloor,
  rollTowerShopItems,
  sanitizeCustomMovesForStage,
  sanitizeTowerSpMap,
  TOWER_ENEMY_TIER_CONFIG,
  TOWER_ENEMY_TIERS,
  TOWER_EV_KITS,
  TOWER_ITEMLESS_SENTINEL,
  TOWER_MEGA_STONES,
  TOWER_SHOP_COSTS,
  TOWER_SHOP_DIVISION_META,
  TOWER_SHOP_DIVISIONS,
  TOWER_SHOP_ITEMS,
} from './roguelikeTowerEngine.js';
import {
  getOrBuildSpecialEventForRun,
  resolveSpecialEventAction,
} from './towerSpecialEvents.js';
import {
  applyAugmentImmediateEffects,
  applyBossAugmentToMembers,
  AUGMENT_BASE_LEVEL,
  AUGMENT_TIER_LABELS,
  computeAugmentModifiers,
  getBossAugmentForFloor,
  getPlayerAugmentById,
  PLAYER_AUGMENT_FLOORS,
  rerollAugmentDraftSlot,
  rollAugmentDraftForFloor,
  serializePlayerAugment,
} from './towerAugments.js';

const { Dex } = showdownPkg;

const PVE_SESSION_TTL_MS = 45 * 60 * 1000;
export const MAX_TOWER_SAVES = 3;
export const MAX_TOWER_INVENTORY_SLOTS = 6;
export const MAX_TOWER_SHOP_USES_PER_CATEGORY = 3;
export const MAX_STARTER_REROLLS = 2;
export const SPECIAL_SHOP_ITEM_DISCOUNT = 0.8;

function normalizeFloorPurchaseCount(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(MAX_TOWER_SHOP_USES_PER_CATEGORY, Math.floor(value)));
  }
  return value ? 1 : 0;
}
const PVE_TOKEN_SECRET =
  process.env.SHOWDOWN_TOKEN_SECRET ||
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

function signPvEToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', PVE_TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyPvEToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', PVE_TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function sanitizeNick(name, fallback = 'Treinador') {
  const cleaned = String(name || fallback)
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .slice(0, 18);
  return cleaned || fallback;
}

export class PvEManager {
  constructor({ showdownLocalServer, storage, aiDecisionDelayMs = 550 }) {
    this.showdownLocalServer = showdownLocalServer;
    this.storage = storage;
    this.aiDecisionDelayMs = aiDecisionDelayMs;
    this.sessions = new Map();
    this.roomToSessionId = new Map();

    this._cleanupTimer = setInterval(() => this.cleanupExpiredSessions(), 2 * 60 * 1000);
    if (typeof this._cleanupTimer.unref === 'function') {
      this._cleanupTimer.unref();
    }
  }

  cleanupExpiredSessions() {
    const now = Date.now();
    const completedTtlMs = 5 * 60 * 1000;
    for (const [sessionId, session] of this.sessions.entries()) {
      const isCompleted = session.status !== 'active' || Boolean(session.completedAt);
      const age = now - (session.completedAt || session.createdAt);
      const ttl = isCompleted ? completedTtlMs : PVE_SESSION_TTL_MS;
      if (age > ttl) {
        if (session.battleRoomId) {
          this.roomToSessionId.delete(session.battleRoomId);
          if (session.status === 'active') {
            this.showdownLocalServer?.forfeitPvERoom?.(session.battleRoomId);
          }
        }
        this.sessions.delete(sessionId);
      }
    }
  }

  createDefaultProfile(userId) {
    return {
      userId,
      currentStreak: 0,
      bestStreak: 0,
      lastDailyWinDate: null,
      unlockedTowerFloor: 1,
      bestTowerFloor: 0,
      totalWins: 0,
      totalBattles: 0,
      towerRun: null,
      towerSaves: [],
      updatedAt: new Date().toISOString(),
    };
  }

  isSaveableTowerRun(run) {
    if (!run || !run.runId) return false;
    if (
      !['drafting_starter', 'augment_draft', 'ready', 'event_choice', 'reward_draft'].includes(
        run.phase
      )
    ) {
      return false;
    }
    if (run.phase === 'drafting_starter' && (run.pendingChoices || []).length !== 6) return false;
    if (
      (run.phase === 'ready' ||
        run.phase === 'event_choice' ||
        run.phase === 'reward_draft' ||
        run.phase === 'augment_draft') &&
      (run.party || []).length < 4
    ) {
      return false;
    }
    return true;
  }

  normalizeTowerSaves(profile) {
    const rawList = [];
    if (Array.isArray(profile?.towerSaves)) {
      rawList.push(...profile.towerSaves);
    }
    if (profile?.towerRun && this.isSaveableTowerRun(profile.towerRun)) {
      rawList.push(profile.towerRun);
    }

    const byId = new Map();
    for (const candidate of rawList) {
      if (!this.isSaveableTowerRun(candidate)) continue;
      const existing = byId.get(candidate.runId);
      if (
        !existing ||
        String(candidate.updatedAt || '') >= String(existing.updatedAt || '')
      ) {
        byId.set(candidate.runId, candidate);
      }
    }

    return Array.from(byId.values())
      .sort((a, b) =>
        String(b.updatedAt || b.startedAt || '').localeCompare(
          String(a.updatedAt || a.startedAt || '')
        )
      )
      .slice(0, MAX_TOWER_SAVES);
  }

  applyTowerRunState(profile, nextActiveRun, { removeRunId = null } = {}) {
    const now = new Date().toISOString();
    let saves = this.normalizeTowerSaves(profile);

    if (removeRunId) {
      saves = saves.filter((s) => s.runId !== removeRunId);
    }

    if (nextActiveRun && nextActiveRun.runId) {
      if (this.isSaveableTowerRun(nextActiveRun)) {
        const filtered = saves.filter((s) => s.runId !== nextActiveRun.runId);
        saves = [nextActiveRun, ...filtered]
          .sort((a, b) =>
            String(b.updatedAt || b.startedAt || '').localeCompare(
              String(a.updatedAt || a.startedAt || '')
            )
          )
          .slice(0, MAX_TOWER_SAVES);
      } else {
        // Run encerrada (vitória/derrota) libera o slot de save automaticamente
        saves = saves.filter((s) => s.runId !== nextActiveRun.runId);
      }
    }

    return {
      ...profile,
      towerRun: nextActiveRun,
      towerSaves: saves,
      updatedAt: now,
    };
  }

  buildLocalCacheSnapshotFromProfile(profile) {
    const safe = profile || this.createDefaultProfile('local');
    const safeTowerRun =
      safe.towerRun && this.isSaveableTowerRun(safe.towerRun) ? safe.towerRun : null;
    const safeTowerSaves = this.normalizeTowerSaves({
      towerRun: safeTowerRun,
      towerSaves: Array.isArray(safe.towerSaves) ? safe.towerSaves : [],
    });
    const now = new Date().toISOString();
    return {
      version: 1,
      savedAt: now,
      profile: {
        currentStreak: Math.max(0, Math.floor(Number(safe.currentStreak) || 0)),
        bestStreak: Math.max(0, Math.floor(Number(safe.bestStreak) || 0)),
        lastDailyWinDate: typeof safe.lastDailyWinDate === 'string' ? safe.lastDailyWinDate : null,
        unlockedTowerFloor: Math.max(
          1,
          Math.min(TOWER_TOTAL_FLOORS, Math.floor(Number(safe.unlockedTowerFloor) || 1))
        ),
        bestTowerFloor: Math.max(
          0,
          Math.min(TOWER_TOTAL_FLOORS, Math.floor(Number(safe.bestTowerFloor) || 0))
        ),
        totalWins: Math.max(0, Math.floor(Number(safe.totalWins) || 0)),
        totalBattles: Math.max(0, Math.floor(Number(safe.totalBattles) || 0)),
        towerRun: safeTowerRun,
        towerSaves: safeTowerSaves,
        updatedAt: typeof safe.updatedAt === 'string' ? safe.updatedAt : now,
      },
    };
  }

  hasPvEProfileProgress(profile) {
    if (!profile || typeof profile !== 'object') return false;
    return Boolean(
      (profile.towerRun && this.isSaveableTowerRun(profile.towerRun)) ||
        (Array.isArray(profile.towerSaves) &&
          profile.towerSaves.some((save) => this.isSaveableTowerRun(save))) ||
        (Number(profile.bestTowerFloor) || 0) > 0 ||
        (Number(profile.unlockedTowerFloor) || 1) > 1 ||
        (Number(profile.totalBattles) || 0) > 0 ||
        (Number(profile.totalWins) || 0) > 0 ||
        (Number(profile.currentStreak) || 0) > 0 ||
        (Number(profile.bestStreak) || 0) > 0
    );
  }

  async restoreLocalCacheSnapshot(userId, snapshot) {
    const existing = await this.storage.getPvEProfile(userId);
    if (!snapshot || typeof snapshot !== 'object' || snapshot.version !== 1 || !snapshot.profile) {
      return { restored: false, profile: existing || this.createDefaultProfile(userId) };
    }
    const raw = snapshot.profile;
    const rawTowerRun =
      raw.towerRun && typeof raw.towerRun === 'object' && this.isSaveableTowerRun(raw.towerRun)
        ? raw.towerRun
        : null;
    const rawSaves = Array.isArray(raw.towerSaves)
      ? raw.towerSaves.filter((save) => save && typeof save === 'object' && this.isSaveableTowerRun(save))
      : [];
    const normalizedSaves = this.normalizeTowerSaves({
      towerRun: rawTowerRun,
      towerSaves: rawSaves,
    });
    const sanitized = {
      userId,
      currentStreak: Math.max(0, Math.floor(Number(raw.currentStreak) || 0)),
      bestStreak: Math.max(0, Math.floor(Number(raw.bestStreak) || 0)),
      lastDailyWinDate: typeof raw.lastDailyWinDate === 'string' ? raw.lastDailyWinDate : null,
      unlockedTowerFloor: Math.max(
        1,
        Math.min(TOWER_TOTAL_FLOORS, Math.floor(Number(raw.unlockedTowerFloor) || 1))
      ),
      bestTowerFloor: Math.max(
        0,
        Math.min(TOWER_TOTAL_FLOORS, Math.floor(Number(raw.bestTowerFloor) || 0))
      ),
      totalWins: Math.max(0, Math.floor(Number(raw.totalWins) || 0)),
      totalBattles: Math.max(0, Math.floor(Number(raw.totalBattles) || 0)),
      towerRun: rawTowerRun,
      towerSaves: normalizedSaves,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    };

    const existingHasProgress = this.hasPvEProfileProgress(existing);
    const incomingHasProgress = this.hasPvEProfileProgress(sanitized);
    const shouldRestore =
      !existing ||
      (!existingHasProgress && incomingHasProgress) ||
      String(sanitized.updatedAt || '') > String(existing.updatedAt || '');

    if (!shouldRestore) {
      return { restored: false, profile: existing };
    }

    await this.storage.savePvEProfile(sanitized);
    return { restored: true, profile: sanitized };
  }

  serializeTowerSaveSummary(run, todayDateKey = getTodayDateKey(), activeRunId = null) {
    if (!run || !run.runId) return null;
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const cycleKey = run.dateKey || run.weekKey || todayDateKey;
    const dailyInfo = getDailyTowerSummary(cycleKey, format);
    const party = (run.party || [])
      .map((member) => buildMemberPreview(member, format))
      .filter(Boolean)
      .map((p) => ({
        species: p.species,
        spriteId: p.spriteId,
        dexNum: p.dexNum,
      }));

    const towerMode = run.towerMode === 'augments' ? 'augments' : 'classic';
    const activeAugmentsCount = Array.isArray(run.activeAugments) ? run.activeAugments.length : 0;

    return {
      runId: run.runId,
      dateKey: cycleKey,
      dateLabel: dailyInfo.dateRangeLabel,
      isToday: cycleKey === todayDateKey,
      themeName: dailyInfo.themeName,
      format,
      formatLabel:
        format === 'doubles' ? 'Doubles (VGC · Escolhe 4)' : 'Singles (Gen 9)',
      towerMode,
      activeAugmentsCount,
      phase: run.phase,
      currentFloor: Math.max(1, Math.min(TOWER_TOTAL_FLOORS, Number(run.currentFloor) || 1)),
      totalFloors: TOWER_TOTAL_FLOORS,
      floorsCleared: Number(run.floorsCleared) || 0,
      coins: Number(run.coins) || 0,
      party,
      isActive: Boolean(activeRunId && activeRunId === run.runId),
      startedAt: run.startedAt || null,
      updatedAt: run.updatedAt || null,
    };
  }

  serializeTowerSavesList(profile, todayDateKey = getTodayDateKey()) {
    const activeRunId = profile?.towerRun?.runId || null;
    return this.normalizeTowerSaves(profile)
      .map((r) => this.serializeTowerSaveSummary(r, todayDateKey, activeRunId))
      .filter(Boolean);
  }

  serializeDailyChallenge(dailyChallenge) {
    const rentalOptions = (dailyChallenge.rentalOptions || []).map((opt, idx) => ({
      id: opt.id || `rental-${idx + 1}`,
      index: typeof opt.index === 'number' ? opt.index : idx,
      name: opt.name || `Opção ${idx + 1}`,
      preview: opt.preview || [],
    }));

    return {
      dateKey: dailyChallenge.dateKey,
      challengeId: dailyChallenge.challengeId,
      title: dailyChallenge.title,
      subtitle: dailyChallenge.subtitle,
      format: dailyChallenge.format,
      formatLabel: dailyChallenge.formatLabel,
      difficulty: dailyChallenge.difficulty,
      difficultyLabel: dailyChallenge.difficultyLabel,
      opponentName: dailyChallenge.opponentName,
      opponentTitle: dailyChallenge.opponentTitle,
      archetype: dailyChallenge.archetype,
      briefing: dailyChallenge.briefing,
      rulesSummary: dailyChallenge.rulesSummary,
      maxRankedAttempts: dailyChallenge.maxRankedAttempts,
      opponentPreview: dailyChallenge.opponentPreview,
      rentalTeamName: dailyChallenge.rentalTeamName,
      rentalPreview: dailyChallenge.rentalPreview,
      rentalOptions,
    };
  }

  ensureFloorUsage(run, floorNum) {
    const safeFloor = Math.max(1, Number(floorNum ?? run?.currentFloor) || 1);
    const prevRuntime = run?.augmentRuntime || {};
    const isSameFloor = prevRuntime.floorUsage && prevRuntime.floorUsage.floor === safeFloor;
    const prevUsage = isSameFloor
      ? {
          floor: safeFloor,
          shopRerollsUsed: Number(prevRuntime.floorUsage.shopRerollsUsed) || 0,
          freeShopRerollsUsed:
            prevRuntime.floorUsage.freeShopRerollsUsed !== undefined
              ? Number(prevRuntime.floorUsage.freeShopRerollsUsed) || 0
              : Number(prevRuntime.floorUsage.shopRerollsUsed) || 0,
          itemShopPaidRerollsUsed: Number(prevRuntime.floorUsage.itemShopPaidRerollsUsed) || 0,
          specialShopRerollsUsed: Number(prevRuntime.floorUsage.specialShopRerollsUsed) || 0,
          specialShopPaidRerollsUsed: Number(prevRuntime.floorUsage.specialShopPaidRerollsUsed) || 0,
          freeAnyUsed: Number(prevRuntime.floorUsage.freeAnyUsed) || 0,
          freeMoveUsed: Number(prevRuntime.floorUsage.freeMoveUsed) || 0,
          freeItemUsed: Number(prevRuntime.floorUsage.freeItemUsed) || 0,
          recruitRerollsUsed: Number(prevRuntime.floorUsage.recruitRerollsUsed) || 0,
        }
      : {
          floor: safeFloor,
          shopRerollsUsed: 0,
          freeShopRerollsUsed: 0,
          itemShopPaidRerollsUsed: 0,
          specialShopRerollsUsed: 0,
          specialShopPaidRerollsUsed: 0,
          freeAnyUsed: 0,
          freeMoveUsed: 0,
          freeItemUsed: 0,
          recruitRerollsUsed: 0,
        };
    return {
      ...prevRuntime,
      floorUsage: prevUsage,
    };
  }

  getActiveEventDebuffsForFloor(run, floorNum) {
    const num = Math.max(1, Number(floorNum) || 1);
    const list = Array.isArray(run?.eventDebuffs) ? run.eventDebuffs : [];
    return list.filter((d) => d && Number(d.targetFloor) === num);
  }

  computeEffectiveTowerModifiers(run) {
    const baseMods = computeAugmentModifiers(run);
    const floorUsage = run?.augmentRuntime?.floorUsage;
    const safeFloor = Math.max(1, Number(run?.currentFloor) || 1);
    const activeEventDebuffs = this.getActiveEventDebuffsForFloor(run, safeFloor);
    const hasEventDebuff = (type) => activeEventDebuffs.some((d) => d.type === type);

    const hasShopMarkup = hasEventDebuff('shop_price_markup');
    const hasLockItemShop = hasEventDebuff('lock_item_shop');
    const hasNoRerolls = hasEventDebuff('no_rerolls');
    const hasSkipRecruit = hasEventDebuff('skip_recruit');
    const hasLimitShopOne = hasEventDebuff('limit_shop_one');

    const isSameFloor = Boolean(floorUsage && floorUsage.floor === safeFloor);
    const shopRerollsUsed = isSameFloor ? Number(floorUsage.shopRerollsUsed) || 0 : 0;
    const freeShopRerollsUsed = isSameFloor
      ? floorUsage.freeShopRerollsUsed !== undefined
        ? Number(floorUsage.freeShopRerollsUsed) || 0
        : shopRerollsUsed
      : 0;
    const itemShopPaidRerollsUsed = isSameFloor
      ? Number(floorUsage.itemShopPaidRerollsUsed) || 0
      : 0;
    const specialShopRerollsUsed = isSameFloor
      ? Number(floorUsage.specialShopRerollsUsed) || 0
      : 0;
    const specialShopPaidRerollsUsed = isSameFloor
      ? Number(floorUsage.specialShopPaidRerollsUsed) || 0
      : 0;
    const recruitRerollsUsed = isSameFloor ? Number(floorUsage.recruitRerollsUsed) || 0 : 0;

    const recruitBlocked = Boolean(baseMods.recruitBlocked || hasSkipRecruit);
    const recruitBlockedBy = baseMods.recruitBlocked
      ? baseMods.recruitBlockedBy
      : hasSkipRecruit
        ? 'Evento: Sem recrutamento nesta parada'
        : null;

    const itemShopBlocked = Boolean(baseMods.itemShopBlocked || hasLockItemShop);
    const itemShopBlockedBy = baseMods.itemShopBlocked
      ? baseMods.itemShopBlockedBy
      : hasLockItemShop
        ? 'Evento: Loja de Itens bloqueada nesta parada'
        : null;

    const augmentFreeShopRerollsRemaining = hasNoRerolls
      ? 0
      : Math.max(0, baseMods.freeShopRerollsPerFloor - freeShopRerollsUsed);
    const bonusShopRerolls = Math.max(0, Number(run?.bonusShopRerolls) || 0);
    const freeShopRerollsRemaining = hasNoRerolls
      ? 0
      : augmentFreeShopRerollsRemaining + bonusShopRerolls;
    const freeRecruitRerollsRemaining =
      recruitBlocked || hasNoRerolls
        ? 0
        : Math.max(
            0,
            (baseMods.freeRecruitRerollsPerFloor || 0) - recruitRerollsUsed
          );

    const sigBaseCost = Math.round(
      TOWER_SHOP_COSTS.signatureItem * (1 - (baseMods.itemAbilityDiscountPct || 0) / 100)
    );
    const priceMultiplier = hasShopMarkup ? 1.35 : 1;
    const scaleCost = (cost) =>
      cost <= 0 ? 0 : Math.max(1, Math.round(cost * priceMultiplier));

    const itemShopNextPaidCost = scaleCost(
      getTowerShopRerollCost('items', itemShopPaidRerollsUsed)
    );
    const itemShopRerollCost = freeShopRerollsRemaining > 0 ? 0 : itemShopNextPaidCost;
    const specialShopNextPaidCost = scaleCost(
      getTowerShopRerollCost('special', specialShopPaidRerollsUsed)
    );
    const specialShopRerollCost = freeShopRerollsRemaining > 0 ? 0 : specialShopNextPaidCost;

    return {
      ...baseMods,
      recruitBlocked,
      recruitBlockedBy,
      itemShopBlocked,
      itemShopBlockedBy,
      rerollsBlockedByEvent: hasNoRerolls,
      maxShopPurchasesPerCategory: hasLimitShopOne ? 1 : MAX_TOWER_SHOP_USES_PER_CATEGORY,
      activeEventDebuffs,
      augmentFreeShopRerollsRemaining,
      bonusShopRerolls,
      freeShopRerollsRemaining,
      itemShopRerollsUsed: shopRerollsUsed,
      itemShopPaidRerollsUsed,
      itemShopNextPaidCost,
      itemShopRerollCost,
      specialShopRerollsUsed,
      specialShopPaidRerollsUsed,
      specialShopNextPaidCost,
      specialShopRerollCost,
      freeRecruitRerollsRemaining,
      freeNatureSwaps: Math.max(0, Number(run?.freeNatureSwaps) || 0),
      freeEvSwaps: Math.max(0, Number(run?.freeEvSwaps) || 0),
      forceMegaEvent: Boolean(run?.forceMegaEvent),
      recruitCount: Math.max(2, baseMods.recruitCount),
      shopCosts: {
        itemSwap: scaleCost(baseMods.shopCosts.itemSwap),
        moveSwap: scaleCost(baseMods.shopCosts.moveSwap),
        abilitySwap: scaleCost(baseMods.shopCosts.abilitySwap),
        megaStone: scaleCost(baseMods.shopCosts.megaStone),
        signatureItem: scaleCost(sigBaseCost),
        natureSwap: scaleCost(baseMods.shopCosts.natureSwap),
        evKitSwap: scaleCost(baseMods.shopCosts.evKitSwap),
        baseItemSwap: baseMods.shopCosts.baseItemSwap,
        baseMoveSwap: baseMods.shopCosts.baseMoveSwap,
        baseAbilitySwap: baseMods.shopCosts.baseAbilitySwap,
        baseMegaStone: baseMods.shopCosts.baseMegaStone,
        baseSignatureItem: TOWER_SHOP_COSTS.signatureItem,
        baseNatureSwap: baseMods.shopCosts.baseNatureSwap,
        baseEvKitSwap: baseMods.shopCosts.baseEvKitSwap,
      },
    };
  }

  getReachableLanesSetForFloor(run, floorNum, routeGraph) {
    const num = Math.max(1, Number(floorNum) || 1);
    const floorRow = (routeGraph || []).find((r) => Number(r.floor) === num);
    const allFloorLanes = Array.isArray(floorRow?.lanes) && floorRow.lanes.length > 0
      ? floorRow.lanes.map((l, idx) => (typeof l.laneIndex === 'number' ? l.laneIndex : idx))
      : [0, 1, 2];

    const applyBlockExtraRouteDebuff = (candidates) => {
      if (!Array.isArray(candidates) || candidates.length < 2) {
        return candidates;
      }
      const debuffs = this.getActiveEventDebuffsForFloor(run, num);
      if (!debuffs.some((d) => d.type === 'block_extra_route')) {
        return candidates;
      }
      const sorted = [...candidates].sort((a, b) => a - b);
      const key = `${run?.runId || 'tower'}:block-route:f${num}`;
      let hash = 2166136261;
      for (let i = 0; i < key.length; i += 1) {
        hash ^= key.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const dropIdx = (hash >>> 0) % sorted.length;
      return sorted.filter((_, idx) => idx !== dropIdx);
    };

    if (num <= 1 || allFloorLanes.length <= 1) {
      return new Set(allFloorLanes);
    }
    const prevEntry = (Array.isArray(run?.routeHistory) ? run.routeHistory : []).find(
      (h) => Number(h.floor) === num - 1
    );
    if (!prevEntry) {
      return new Set(applyBlockExtraRouteDebuff(allFloorLanes));
    }
    const prevNode = getRouteNodeForFloor(routeGraph, num - 1, {
      laneIndex: typeof prevEntry.laneIndex === 'number' ? prevEntry.laneIndex : undefined,
      division: prevEntry.shopDivision || undefined,
      tier: prevEntry.tier || undefined,
    });
    if (prevNode && Array.isArray(prevNode.nextLanes) && prevNode.nextLanes.length > 0) {
      const validSet = new Set(allFloorLanes);
      const filtered = prevNode.nextLanes.filter((idx) => validSet.has(idx));
      if (filtered.length > 0) {
        return new Set(applyBlockExtraRouteDebuff(filtered));
      }
    }
    return new Set(applyBlockExtraRouteDebuff(allFloorLanes));
  }

  resolveEffectiveLaneIndex(run, floorMeta, laneIndexOverride = null, tierOverride = null) {
    const cycleKey = run?.dateKey || run?.weekKey || getTodayDateKey();
    const format = run?.format === 'doubles' ? 'doubles' : 'singles';
    const floorNum = Math.max(1, Number(floorMeta?.floor || run?.currentFloor) || 1);
    const seedKey = getTowerDailySeedKey(cycleKey, format);
    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const reachableSet = this.getReachableLanesSetForFloor(run, floorNum, routeGraph);
    const floorRow = routeGraph.find((r) => r.floor === floorNum);
    const floorLanes = Array.isArray(floorRow?.lanes) ? floorRow.lanes : [];
    const reachableLanes = floorLanes.filter((l) => reachableSet.has(l.laneIndex));

    if (
      typeof laneIndexOverride === 'number' &&
      Number.isInteger(laneIndexOverride) &&
      reachableSet.has(laneIndexOverride)
    ) {
      return laneIndexOverride;
    }

    if (tierOverride) {
      const matchOverride = reachableLanes.find((l) => l.tier === tierOverride);
      if (matchOverride) return matchOverride.laneIndex;
    }

    if (
      typeof run?.selectedLaneIndex === 'number' &&
      Number.isInteger(run.selectedLaneIndex) &&
      reachableSet.has(run.selectedLaneIndex)
    ) {
      return run.selectedLaneIndex;
    }

    if (run?.selectedEnemyTier) {
      const matchTier = reachableLanes.find((l) => l.tier === run.selectedEnemyTier);
      if (matchTier) return matchTier.laneIndex;
    }

    if (reachableLanes.length > 0) {
      return reachableLanes[0].laneIndex;
    }
    return floorLanes[0]?.laneIndex ?? 0;
  }

  resolveEffectiveEnemyTier(run, floorMeta, tierOverride = null) {
    if (tierOverride && (tierOverride === 'milestone' || TOWER_ENEMY_TIERS.includes(tierOverride))) {
      return tierOverride;
    }
    const cycleKey = run?.dateKey || run?.weekKey || getTodayDateKey();
    const format = run?.format === 'doubles' ? 'doubles' : 'singles';
    const floorNum = Math.max(1, Number(floorMeta?.floor || run?.currentFloor) || 1);
    const seedKey = getTowerDailySeedKey(cycleKey, format);
    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const laneIdx = this.resolveEffectiveLaneIndex(run, floorMeta, null, tierOverride);
    const laneNode = getRouteNodeForFloor(routeGraph, floorNum, { laneIndex: laneIdx });
    if (laneNode?.tier) return laneNode.tier;
    return floorMeta?.isMilestone ? 'milestone' : 'normal';
  }

  buildFloorLaneBossDataList({ run, floorNum, format, cycleKey }) {
    const towerMode = run?.towerMode === 'augments' ? 'augments' : 'classic';
    const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
    const mods = computeAugmentModifiers(run);
    const floorMeta = getTowerFloorMeta(floorNum, cycleKey, normalizedFormat);
    const seedKey = getTowerDailySeedKey(cycleKey, normalizedFormat);
    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const floorRow = routeGraph.find((r) => r.floor === floorNum);
    const assignments = floorRow?.lanes || getFloorShopDivisionAssignments(seedKey, floorNum);
    const bossAugment =
      towerMode === 'augments'
        ? getBossAugmentForFloor({ floorNumber: floorNum, cycleKey })
        : null;
    const extraEnemyLevelBonus =
      towerMode === 'augments'
        ? mods.enemyLevelBonus + (floorMeta.isMilestone ? mods.milestoneBossExtraLevelBonus : 0)
        : 0;
    const explicitLevelBase = towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null;
    const allowMega = floorNum >= 10;

    const usedLineIds = [];
    const usedTrainerNames = new Set();

    return assignments.map((laneNode, idx) => {
      const nodeKind =
        laneNode?.nodeKind ||
        (floorMeta.isMilestone ? 'milestone' : laneNode?.tier === 'hard' ? 'elite' : 'standard');
      const isNonBattle = nodeKind === 'workshop' || nodeKind === 'event';
      const effectiveTier =
        nodeKind === 'milestone' || floorMeta.isMilestone
          ? 'milestone'
          : TOWER_ENEMY_TIERS.includes(laneNode?.tier)
            ? laneNode.tier
            : 'normal';
      const laneIndex = typeof laneNode?.laneIndex === 'number' ? laneNode.laneIndex : idx;
      const division = laneNode?.division || getShopDivisionForTier(seedKey, floorNum, effectiveTier);
      const shopLabel = laneNode?.label || TOWER_SHOP_DIVISION_META[division]?.label || 'Loja da Torre';
      const pathNode = getRouteNodeForFloor(routeGraph, floorNum, { laneIndex });
      const tierCfg = TOWER_ENEMY_TIER_CONFIG[effectiveTier] || TOWER_ENEMY_TIER_CONFIG.normal;

      if (isNonBattle) {
        const workshopData =
          nodeKind === 'workshop' ? getTowerWorkshopRewardPreview(floorNum, division) : null;
        // Nunca revelar opções/título do evento antes do jogador confirmar a entrada
        const eventData = nodeKind === 'event' ? getMysteryEventPreview() : null;
        return {
          laneNode,
          laneIndex,
          nodeKind,
          isNonBattle: true,
          workshopData,
          eventData,
          tier: effectiveTier,
          division,
          shopLabel,
          bossData: null,
          bossAugment: null,
          pathNode,
          floorMeta: {
            ...floorMeta,
            bossName: workshopData ? workshopData.title : eventData?.title || 'Evento Misterioso',
            bossTitle: workshopData
              ? workshopData.subtitle
              : eventData?.subtitle || 'Encontro sem batalha',
            difficulty: 'tactical',
            difficultyLabel: nodeKind === 'workshop' ? 'Oficina' : 'Evento',
            tier: effectiveTier,
            tierLabel: nodeKind === 'workshop' ? 'Oficina' : 'Evento',
            rewardShopDivision: division,
            rewardShopLabel: shopLabel,
            rewardMultiplier: 1.0,
            difficultyNote:
              nodeKind === 'workshop'
                ? 'Parada segura sem combate'
                : 'Escolha de risco e recompensa',
          },
        };
      }

      const trainer = getTowerTrainerForTier({
        floorNumber: floorNum,
        tier: effectiveTier,
        seedKey,
        laneIndex,
        usedNames: usedTrainerNames,
        baseBossName: floorMeta.bossName,
        baseBossTitle: floorMeta.bossTitle,
      });
      usedTrainerNames.add(trainer.name);

      const bossData = buildRoguelikeBossForFloor({
        floorNumber: floorNum,
        format,
        seedKey,
        excludeLineIds: [...usedLineIds],
        explicitLevelBase,
        tier: effectiveTier,
        laneIndex,
        allowMega,
        playerParty: run?.party || [],
        transformMembers:
          towerMode === 'augments' && (bossAugment || extraEnemyLevelBonus !== 0)
            ? (members) =>
                applyBossAugmentToMembers({
                  members,
                  bossAugment,
                  format,
                  extraEnemyLevelBonus,
                }).members
            : null,
      });

      for (const m of bossData?.members || []) {
        if (m?.lineId) usedLineIds.push(m.lineId);
      }

      return {
        laneNode,
        laneIndex,
        nodeKind,
        isNonBattle: false,
        workshopData: null,
        eventData: null,
        tier: effectiveTier,
        division,
        shopLabel,
        bossData,
        bossAugment,
        pathNode,
        floorMeta: {
          ...floorMeta,
          bossName: trainer.name,
          bossTitle: trainer.title,
          difficulty: floorMeta.isMilestone ? floorMeta.difficulty : tierCfg.difficulty,
          difficultyLabel: floorMeta.isMilestone ? floorMeta.difficultyLabel : tierCfg.difficultyLabel,
          tier: effectiveTier,
          tierLabel: tierCfg.label,
          rewardShopDivision: division,
          rewardShopLabel: shopLabel,
          rewardMultiplier: tierCfg.rewardMultiplier,
          difficultyNote: tierCfg.difficultyNote,
        },
      };
    });
  }

  buildBossDataForRun({ run, floorNum, format, cycleKey, tierOverride = null, laneIndexOverride = null }) {
    const floorMeta = getTowerFloorMeta(floorNum, cycleKey, format);
    const effectiveLaneIdx = this.resolveEffectiveLaneIndex(
      run,
      floorMeta,
      laneIndexOverride,
      tierOverride
    );
    const laneResults = this.buildFloorLaneBossDataList({ run, floorNum, format, cycleKey });
    const exactMatch = laneResults.find((entry) => entry.laneIndex === effectiveLaneIdx);
    const matched =
      exactMatch && !exactMatch.isNonBattle
        ? exactMatch
        : laneResults.find((entry) => !entry.isNonBattle && (!tierOverride || entry.tier === tierOverride)) ||
          laneResults.find((entry) => !entry.isNonBattle) ||
          laneResults[0];
    return {
      bossData: matched.bossData,
      bossAugment: matched.bossAugment,
      pathNode: exactMatch?.pathNode || matched.pathNode,
      selectedNode: exactMatch || matched,
      floorMeta: matched.floorMeta,
    };
  }

  buildFloorEnemyOptions({ run, floorNum, format, cycleKey }) {
    const floorMeta = getTowerFloorMeta(floorNum, cycleKey, format);
    const mods = computeAugmentModifiers(run);
    const interestCoins =
      mods.interestRatePct > 0
        ? Math.min(
            mods.interestMaxCoins,
            Math.floor((Number(run?.coins) || 0) * (mods.interestRatePct / 100))
          )
        : 0;

    const seedKey = getTowerDailySeedKey(cycleKey, format);
    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const reachableSet = this.getReachableLanesSetForFloor(run, floorNum, routeGraph);
    const laneResults = this.buildFloorLaneBossDataList({ run, floorNum, format, cycleKey });

    return laneResults.map(
      ({
        laneNode,
        laneIndex,
        nodeKind,
        isNonBattle,
        workshopData,
        eventData,
        tier,
        division,
        shopLabel,
        bossData,
        bossAugment,
        floorMeta: tierMeta,
      }) => {
        const hasCoinPenalty = this.getActiveEventDebuffsForFloor(run, floorNum).some(
          (d) => d.type === 'coin_penalty_next'
        );
        const eventCoinFactor = hasCoinPenalty ? 0.65 : 1;
        const estimatedCoins = isNonBattle
          ? workshopData
            ? workshopData.bonusCoins
            : 0
          : Math.max(
              0,
              Math.round(
                getTowerCoinsRewardForTier(floorNum, floorMeta.isMilestone, tier) *
                  mods.coinsMultiplier *
                  eventCoinFactor
              ) + interestCoins
            );
        const summary = bossData?.summary || {
          dominantType: 'Normal',
          dominantTypeLabel: 'Normal',
          specialty: nodeKind === 'workshop' ? 'Oficina' : nodeKind === 'event' ? 'Evento' : 'Equilibrado',
          keySprites: [],
        };
        return {
          tier,
          laneIndex,
          visualOrder: typeof laneNode?.visualOrder === 'number' ? laneNode.visualOrder : laneIndex,
          xSlot: typeof laneNode?.xSlot === 'number' ? laneNode.xSlot : laneIndex * 2,
          xJitter: typeof laneNode?.xJitter === 'number' ? laneNode.xJitter : 0,
          nodeKind,
          isNonBattle: Boolean(isNonBattle),
          workshopData: workshopData || null,
          eventData: eventData || null,
          reachable: reachableSet.has(laneIndex),
          label: shopLabel,
          rewardShopDivision: division,
          rewardShopLabel: shopLabel,
          modifierId: null,
          gainLabel: '',
          limitationLabel: '',
          nextLanes: Array.isArray(laneNode?.nextLanes) ? laneNode.nextLanes : [],
          nextDivisions: Array.isArray(laneNode?.nextDivisions) ? laneNode.nextDivisions : [],
          trainerName: tierMeta.bossName,
          trainerTitle: tierMeta.bossTitle,
          specialty: summary.specialty,
          dominantType: summary.dominantType,
          dominantTypeLabel: summary.dominantTypeLabel,
          keySprites: summary.keySprites,
          hasMegaAce: Boolean(bossData?.hasMegaAce),
          megaAce: bossData?.megaAce || null,
          teamSize: bossData?.teamSize || 0,
          rewardMultiplier: tierMeta.rewardMultiplier,
          estimatedCoins,
          difficulty: tierMeta.difficulty,
          difficultyLabel: tierMeta.difficultyLabel,
          difficultyNote: tierMeta.difficultyNote,
          isMilestone: Boolean(floorMeta.isMilestone),
          bossAugment: bossAugment
            ? {
                id: bossAugment.id,
                floor: bossAugment.floor,
                name: bossAugment.name,
                icon: bossAugment.icon,
                summary: bossAugment.summary,
                description: bossAugment.description,
              }
            : null,
        };
      }
    );
  }

  buildTowerMapNodes({ run, cycleKey, currentFloor, phase }) {
    const towerMode = run?.towerMode === 'augments' ? 'augments' : 'classic';
    const format = run?.format === 'doubles' ? 'doubles' : 'singles';
    const seedKey = getTowerDailySeedKey(cycleKey, format);
    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const historyByFloor = new Map(
      (Array.isArray(run?.routeHistory) ? run.routeHistory : []).map((entry) => [
        Number(entry.floor),
        entry,
      ])
    );
    const clearedCount = Math.max(0, Number(run?.floorsCleared) || 0);
    const currentReachable = this.getReachableLanesSetForFloor(run, currentFloor, routeGraph);
    const currentRow = routeGraph.find((r) => r.floor === currentFloor);
    const currentLanes = Array.isArray(currentRow?.lanes) ? currentRow.lanes : [];
    const selectedLaneIndex =
      typeof run?.selectedLaneIndex === 'number' &&
      Number.isInteger(run.selectedLaneIndex) &&
      currentReachable.has(run.selectedLaneIndex)
        ? run.selectedLaneIndex
        : run?.selectedEnemyTier
          ? currentLanes.find(
              (l) => l.tier === run.selectedEnemyTier && currentReachable.has(l.laneIndex)
            )?.laneIndex ?? null
          : null;

    const nodes = [];
    for (let floor = 1; floor <= TOWER_TOTAL_FLOORS; floor += 1) {
      const meta = getTowerFloorMeta(floor, cycleKey, format);
      const historyEntry = historyByFloor.get(floor) || null;
      const floorRow = routeGraph.find((r) => r.floor === floor);
      let state = 'upcoming';
      if (phase === 'victory' || floor <= clearedCount) {
        state = 'cleared';
      } else if (floor === currentFloor && phase !== 'victory') {
        state = 'current';
      }

      const prevHistory = historyByFloor.get(floor - 1) || null;
      const floorLaneIndices = (floorRow?.lanes || []).map((l, idx) =>
        typeof l.laneIndex === 'number' ? l.laneIndex : idx
      );
      let floorReachableSet = null;
      if (floor === 1 || floorLaneIndices.length <= 1) {
        floorReachableSet = new Set(floorLaneIndices);
      } else if (floor === currentFloor) {
        floorReachableSet = currentReachable;
      } else if (prevHistory) {
        floorReachableSet = this.getReachableLanesSetForFloor(run, floor, routeGraph);
      }

      const lanes = (floorRow?.lanes || []).map((lane) => {
        const chosenInHistory = Boolean(
          historyEntry &&
            (typeof historyEntry.laneIndex === 'number'
              ? historyEntry.laneIndex === lane.laneIndex
              : historyEntry.shopDivision
                ? historyEntry.shopDivision === lane.division
                : historyEntry.tier === lane.tier)
        );
        const isCurrentSelected = Boolean(
          state === 'current' &&
            selectedLaneIndex !== null &&
            lane.laneIndex === selectedLaneIndex &&
            currentReachable.has(lane.laneIndex)
        );
        const isReachable = floorReachableSet ? floorReachableSet.has(lane.laneIndex) : true;

        return {
          ...lane,
          reachable: isReachable,
          selected: isCurrentSelected || chosenInHistory,
          cleared: state === 'cleared' && chosenInHistory,
        };
      });

      nodes.push({
        floor,
        sectorId: meta.sectorId,
        sectorName: meta.sectorName,
        isMilestone: Boolean(meta.isMilestone),
        hasAugment: towerMode === 'augments' && PLAYER_AUGMENT_FLOORS.includes(floor),
        state,
        historyEntry,
        lanes,
      });
    }
    return nodes;
  }

  serializeTowerRun(run, currentCycleKey = getTodayDateKey()) {
    if (!run || !run.runId) return null;
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const towerMode = run.towerMode === 'augments' ? 'augments' : 'classic';
    const cycleKey = run.dateKey || run.weekKey || currentCycleKey;
    const mods = this.computeEffectiveTowerModifiers(run);
    const explicitLevelBase = towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null;
    const itemInventory = Array.isArray(run.itemInventory)
      ? run.itemInventory.filter(Boolean).slice(0, MAX_TOWER_INVENTORY_SLOTS)
      : [];
    const maxShopPurchases = mods.maxShopPurchasesPerCategory || MAX_TOWER_SHOP_USES_PER_CATEGORY;
    const itemPurchasesUsed = normalizeFloorPurchaseCount(run.itemPurchasedThisFloor);
    const movePurchasesUsed = normalizeFloorPurchaseCount(run.movePurchasedThisFloor);
    const abilityPurchasesUsed = normalizeFloorPurchaseCount(run.abilityPurchasedThisFloor);
    const itemPurchasedThisFloor = itemPurchasesUsed >= maxShopPurchases;
    const movePurchasedThisFloor = movePurchasesUsed >= maxShopPurchases;
    const abilityPurchasedThisFloor = abilityPurchasesUsed >= maxShopPurchases;
    const starterRerollsUsed = Math.max(
      0,
      Math.min(MAX_STARTER_REROLLS, Number(run.starterRerollsUsed) || 0)
    );
    const validRewardSteps = ['time', 'loja', 'moves', 'abilities', 'items'];
    const rewardStepsDone = Array.isArray(run.rewardStepsDone)
      ? Array.from(new Set(run.rewardStepsDone.filter((s) => validRewardSteps.includes(s))))
      : [];
    const rewardStepsSkipped = Array.isArray(run.rewardStepsSkipped)
      ? Array.from(new Set(run.rewardStepsSkipped.filter((s) => validRewardSteps.includes(s) && !rewardStepsDone.includes(s))))
      : [];

    const party = buildRoguelikePartyPreviews(run.party || [], format, {
      explicitLevelBase,
      teamLevelBonus: mods.playerLevelBonus,
    });

    const rawChoicesForPreview =
      run.phase === 'reward_draft'
        ? (run.pendingChoices || []).map((c) => ({ ...c, customItem: TOWER_ITEMLESS_SENTINEL }))
        : run.pendingChoices || [];
    const pendingChoices = resolveUniqueChoicePreviews(
      rawChoicesForPreview,
      run.party || [],
      format,
      {
        explicitLevelBase,
        teamLevelBonus: mods.playerLevelBonus,
      }
    );

    const pendingBranchEvolutions = (run.pendingBranchEvolutions || [])
      .map((pending) => {
        const member = (run.party || [])[pending.partyIndex];
        const line = member ? getEvolutionLine(member.lineId) : null;
        if (!member || !line) return null;
        const maxStage = line.stages.length - 1;
        if ((member.stageIndex || 0) >= pending.targetStageIndex) return null;
        const branches = getStageBranches(line, pending.targetStageIndex);
        const isBranched = branches.length > 0 && !member.branchId;
        const fromSp = Dex.species.get(pending.fromSpecies || '');
        const currentPreview = buildMemberPreview(member, format, {
          explicitLevelBase,
          teamLevelBonus: mods.playerLevelBonus,
        });
        const existingMoves = currentPreview?.moves || [];

        const buildOptPreview = (branchIdVal) => {
          const effectiveBranchId = branchIdVal === '__linear__' ? null : branchIdVal;
          const targetStage = resolveStageFromLine(
            line,
            pending.targetStageIndex,
            effectiveBranchId
          );
          const baseBuild = format === 'doubles' ? targetStage.doubles : targetStage.singles;
          const preservedMoves = sanitizeCustomMovesForStage(
            targetStage.species,
            existingMoves,
            baseBuild.moves
          );
          const nextCustomItem =
            member.customItem === TOWER_ITEMLESS_SENTINEL
              ? TOWER_ITEMLESS_SENTINEL
              : member.customItem || currentPreview?.item || TOWER_ITEMLESS_SENTINEL;
          const nextCustomAbility =
            member.customAbility && isAbilityLegalForSpecies(targetStage.species, member.customAbility)
              ? member.customAbility
              : null;
          return buildMemberPreview(
            {
              ...member,
              stageIndex: pending.targetStageIndex,
              branchId: effectiveBranchId,
              customItem: nextCustomItem,
              customMoves: preservedMoves,
              customAbility: nextCustomAbility,
            },
            format,
            {
              explicitLevelBase,
              teamLevelBonus: mods.playerLevelBonus,
            }
          );
        };

        const buildOptEntry = (bId) => {
          const preview = buildOptPreview(bId);
          if (!preview) return null;
          const isFinal = pending.targetStageIndex >= maxStage;
          const freeSignatureMoves = isFinal
            ? getSignatureMovesForFinalSpecies(
                preview.species,
                pending.fromSpecies,
                preview.moves || [],
                format,
                3
              ).map((m) => m.name)
            : [];
          return {
            branchId: bId,
            preview,
            freeSignatureMoves,
          };
        };

        const options = isBranched
          ? branches.map(({ branchId }) => buildOptEntry(branchId)).filter(Boolean)
          : (() => {
              const bId = member.branchId || '__linear__';
              const entry = buildOptEntry(bId);
              return entry ? [entry] : [];
            })();

        if (options.length === 0) return null;

        return {
          partyIndex: pending.partyIndex,
          lineId: member.lineId,
          fromSpecies: pending.fromSpecies,
          fromSpriteId:
            fromSp?.exists && fromSp.spriteid
              ? fromSp.spriteid
              : String(pending.fromSpecies || '').toLowerCase(),
          fromDexNum: fromSp?.exists ? fromSp.num : 0,
          targetStageIndex: pending.targetStageIndex,
          isBranched,
          autoTriggeredByFloor7: false,
          options,
        };
      })
      .filter(Boolean);

    const floorNum = Math.max(1, Math.min(TOWER_TOTAL_FLOORS, Number(run.currentFloor) || 1));
    const routeHistory = Array.isArray(run.routeHistory) ? run.routeHistory : [];
    const mapNodes = this.buildTowerMapNodes({
      run,
      cycleKey,
      currentFloor: floorNum,
      phase: run.phase,
    });
    const currentFloorMapNode = mapNodes.find((n) => n.floor === floorNum);
    const currentFloorLanes = Array.isArray(currentFloorMapNode?.lanes) ? currentFloorMapNode.lanes : [];
    const selectedLaneObj =
      typeof run.selectedLaneIndex === 'number'
        ? currentFloorLanes.find((l) => l.laneIndex === run.selectedLaneIndex && l.reachable) || null
        : run.selectedEnemyTier
          ? currentFloorLanes.find((l) => l.tier === run.selectedEnemyTier && l.reachable) || null
          : currentFloorLanes.length === 1 && currentFloorLanes[0].reachable
            ? currentFloorLanes[0]
            : null;
    const selectedLaneIndex = selectedLaneObj ? selectedLaneObj.laneIndex : null;
    const selectedEnemyTier = selectedLaneObj
      ? selectedLaneObj.tier
      : run.selectedEnemyTier === 'milestone' || TOWER_ENEMY_TIERS.includes(run.selectedEnemyTier)
        ? run.selectedEnemyTier
        : null;
    const selectedShopDivision = selectedLaneObj
      ? selectedLaneObj.division
      : selectedEnemyTier && selectedEnemyTier !== 'milestone'
        ? getShopDivisionForTier(getTowerDailySeedKey(cycleKey, format), floorNum, selectedEnemyTier)
        : null;
    const chosenShopDivision =
      run.phase === 'reward_draft' && TOWER_SHOP_DIVISIONS.includes(run.chosenShopDivision)
        ? run.chosenShopDivision
        : null;
    const routeFreeRewardClaimed =
      run.phase === 'reward_draft' ? Boolean(run.routeFreeRewardClaimed) : false;
    const bonusShopDivision =
      run.phase === 'reward_draft'
        ? this.resolveBonusShopDivision(run, chosenShopDivision, mods.itemShopBlocked)
        : null;

    let enemyOptions = [];
    let currentBoss = null;

    if (run.phase === 'ready') {
      enemyOptions = this.buildFloorEnemyOptions({
        run,
        floorNum,
        format,
        cycleKey,
      });
    }

    if (run.phase === 'defeated') {
      const { bossData, bossAugment, floorMeta } = this.buildBossDataForRun({
        run,
        floorNum,
        format,
        cycleKey,
      });
      currentBoss = {
        floor: floorMeta.floor,
        sectorId: floorMeta.sectorId,
        sectorName: floorMeta.sectorName,
        isMilestone: floorMeta.isMilestone,
        difficulty: floorMeta.difficulty,
        difficultyLabel: floorMeta.difficultyLabel,
        bossName: floorMeta.bossName,
        bossTitle: floorMeta.bossTitle,
        teamSize: bossData.teamSize,
        preview: bossData.preview,
        bossAugment: bossAugment
          ? {
              id: bossAugment.id,
              floor: bossAugment.floor,
              name: bossAugment.name,
              icon: bossAugment.icon,
              summary: bossAugment.summary,
              description: bossAugment.description,
            }
          : null,
      };
    }

    const activeAugments =
      towerMode === 'augments' && Array.isArray(run.activeAugments)
        ? run.activeAugments
            .map((entry) => serializePlayerAugment(getPlayerAugmentById(entry.id), entry.floor))
            .filter(Boolean)
        : [];

    let pendingAugmentDraft = null;
    if (towerMode === 'augments' && run.phase === 'augment_draft' && run.pendingAugmentDraft) {
      const draft = run.pendingAugmentDraft;
      const upcomingBossAugment = getBossAugmentForFloor({
        floorNumber: draft.floor,
        cycleKey,
      });
      const upcomingMeta = getTowerFloorMeta(draft.floor, cycleKey, format);
      pendingAugmentDraft = {
        floor: draft.floor,
        pickIndex: activeAugments.length + 1,
        totalPicks: PLAYER_AUGMENT_FLOORS.length,
        tier: draft.tier,
        tierLabel: AUGMENT_TIER_LABELS[draft.tier] || draft.tier,
        options: (draft.optionIds || [])
          .map((id) => serializePlayerAugment(getPlayerAugmentById(id)))
          .filter(Boolean),
        rerolledSlots: Array.isArray(draft.rerolledSlots)
          ? draft.rerolledSlots.slice(0, 3).map(Boolean)
          : [false, false, false],
        upcomingBossName: upcomingBossAugment ? upcomingMeta.bossName : null,
        upcomingBossAugment: upcomingBossAugment
          ? {
              id: upcomingBossAugment.id,
              floor: upcomingBossAugment.floor,
              name: upcomingBossAugment.name,
              icon: upcomingBossAugment.icon,
              summary: upcomingBossAugment.summary,
              description: upcomingBossAugment.description,
            }
          : null,
      };
    }

    const shopAvailable = run.phase === 'reward_draft';
    const shopStock = shopAvailable ? this.getShopStockForRun(run, format, floorNum, mods) : [];
    const megaEvent = shopAvailable
      ? this.getMegaEventForRun(run, format, floorNum, mods)
      : null;
    const specialEvent =
      shopAvailable && !megaEvent?.active
        ? getOrBuildSpecialEventForRun({ run, format, floorNum, mods })
        : null;
    const shop = {
      available: shopAvailable,
      costs: mods.shopCosts,
      items: shopStock,
      stockSize: mods.shopStockSize,
      freeShopRerollsRemaining: mods.freeShopRerollsRemaining,
      bonusShopRerolls: mods.bonusShopRerolls,
      itemShopRerollsUsed: mods.itemShopRerollsUsed,
      itemShopRerollCost: mods.itemShopRerollCost,
      itemShopNextPaidCost: mods.itemShopNextPaidCost,
      specialShopRerollsUsed: mods.specialShopRerollsUsed,
      specialShopRerollCost: mods.specialShopRerollCost,
      specialShopNextPaidCost: mods.specialShopNextPaidCost,
      freeAnyShopRemaining: mods.freeAnyShopRemaining,
      freeMoveSwapRemaining: mods.freeMoveSwapRemaining,
      freeItemSwapRemaining: mods.freeItemSwapRemaining,
      freeNatureSwaps: mods.freeNatureSwaps,
      freeEvSwaps: mods.freeEvSwaps,
      itemShopBlocked: mods.itemShopBlocked,
      itemShopBlockedBy: mods.itemShopBlockedBy,
      recruitBlocked: mods.recruitBlocked,
      recruitBlockedBy: mods.recruitBlockedBy,
      rerollsBlockedByEvent: Boolean(mods.rerollsBlockedByEvent),
      itemPurchasedThisFloor,
      itemPurchasesUsed,
      itemPurchasesRemaining: Math.max(0, maxShopPurchases - itemPurchasesUsed),
      maxItemPurchasesPerFloor: maxShopPurchases,
      movePurchasedThisFloor,
      movePurchasesUsed,
      movePurchasesRemaining: Math.max(0, maxShopPurchases - movePurchasesUsed),
      maxMovePurchasesPerFloor: maxShopPurchases,
      abilityPurchasedThisFloor,
      abilityPurchasesUsed,
      abilityPurchasesRemaining: Math.max(0, maxShopPurchases - abilityPurchasesUsed),
      maxAbilityPurchasesPerFloor: maxShopPurchases,
      megaEvent,
      specialEvent,
      moveOptionsByPartyIndex: shopAvailable
        ? (run.party || []).map((member) => getCuratedShopMovesForMember(member, format, 200))
        : [],
      abilityOptionsByPartyIndex: shopAvailable
        ? (run.party || []).map((member) => getLegalAbilitiesForMember(member, format))
        : [],
    };

    const dailyInfo = getDailyTowerSummary(cycleKey, format);
    return {
      runId: run.runId,
      dateKey: cycleKey,
      dateLabel: dailyInfo.dateRangeLabel,
      themeName: dailyInfo.themeName,
      isToday: cycleKey === currentCycleKey,
      weekKey: cycleKey,
      towerMode,
      format,
      formatLabel:
        format === 'doubles'
          ? towerMode === 'augments'
            ? 'Doubles (VGC · Escolhe 4 · Augments)'
            : 'Doubles (VGC · Escolhe 4 · Nv. 50)'
          : towerMode === 'augments'
            ? 'Singles (Gen 9 · Augments)'
            : 'Singles (Gen 9)',
      phase: run.phase,
      currentFloor: floorNum,
      totalFloors: TOWER_TOTAL_FLOORS,
      floorsCleared: run.floorsCleared || 0,
      coins: Number(run.coins) || 0,
      lastCoinsEarned: Number(run.lastCoinsEarned) || 0,
      freeNatureSwaps: Math.max(0, Number(run.freeNatureSwaps) || 0),
      freeEvSwaps: Math.max(0, Number(run.freeEvSwaps) || 0),
      starterTarget: 4,
      starterPoolSize: 6,
      starterRerollsUsed,
      starterRerollsRemaining: Math.max(0, MAX_STARTER_REROLLS - starterRerollsUsed),
      party,
      itemInventory,
      maxInventorySlots: MAX_TOWER_INVENTORY_SLOTS,
      currentFloorRewardModifiers: null,
      rewardStepsDone,
      rewardStepsSkipped,
      pendingChoices,
      pendingBranchEvolutions,
      pendingSignatureMoves: Array.isArray(run.pendingSignatureMoves)
        ? run.pendingSignatureMoves.filter((item) => {
            const m = run.party?.[item?.partyIndex];
            return Boolean(m && item && Array.isArray(item.moves) && item.moves.length > 0);
          })
        : [],
      lastEvolutions: Array.isArray(run.lastEvolutions) ? run.lastEvolutions : [],
      activeAugments,
      pendingAugmentDraft,
      lastAugmentNotice: run.lastAugmentNotice || null,
      augmentModifiers:
        towerMode === 'augments'
          ? {
              shopDiscountPct: mods.shopDiscountPct,
              coinsBonusPct: mods.coinsBonusPct,
              interestRatePct: mods.interestRatePct,
              interestMaxCoins: mods.interestMaxCoins,
              playerLevelBonus: mods.playerLevelBonus,
              enemyLevelBonus: mods.enemyLevelBonus,
              milestoneBossExtraLevelBonus: mods.milestoneBossExtraLevelBonus,
              recruitCount: mods.recruitCount,
              freeRecruitRerollsRemaining: mods.freeRecruitRerollsRemaining,
              recruitBlocked: mods.recruitBlocked,
              recruitBlockedBy: mods.recruitBlockedBy,
              itemShopBlocked: mods.itemShopBlocked,
              itemShopBlockedBy: mods.itemShopBlockedBy,
              forceFinalEvolutionFloor: mods.forceFinalEvolutionFloor,
              coinPenaltyFloorsLeft: mods.coinPenaltyFloorsLeft,
            }
          : null,
      shop: {
        ...shop,
        chosenDivision: chosenShopDivision,
        routeFreeRewardClaimed,
        bonusDivision: bonusShopDivision,
      },
      selectedEnemyTier,
      selectedLaneIndex,
      selectedShopDivision,
      chosenShopDivision,
      routeFreeRewardClaimed,
      bonusShopDivision,
      lastSpecialNodeNotice: run.lastSpecialNodeNotice || null,
      pendingEvent: run.phase === 'event_choice' && run.pendingEvent ? run.pendingEvent : null,
      activeEventDebuffs: this.getActiveEventDebuffsForFloor(run, floorNum),
      routeHistory,
      mapNodes,
      enemyOptions,
      currentBoss,
      startedAt: run.startedAt || null,
      updatedAt: run.updatedAt || null,
    };
  }

  createEmptyDailyEntry(userId, dateKey) {
    return {
      userId,
      dateKey,
      attemptsUsed: 0,
      completed: false,
      bestScore: 0,
      bestBreakdown: null,
      bestTeamSource: null,
      bestTurns: null,
      bestRemainingPokemon: null,
      updatedAt: null,
    };
  }

  resolveBonusShopDivision(run, chosenDivision = null, itemShopBlocked = false) {
    if (!run || run.phase !== 'reward_draft') return null;
    const saved = run.bonusShopDivision;
    if (TOWER_SHOP_DIVISIONS.includes(saved) && !(itemShopBlocked && saved === 'items')) {
      return saved;
    }
    if (!chosenDivision) return null;
    const floorSeed = Number(run.floorsCleared) || Number(run.currentFloor) || 1;
    return rollBonusShopDivision(
      `${run.runId || 'run'}:bonus-shop:f${floorSeed}`,
      chosenDivision,
      itemShopBlocked
    );
  }

  getShopStockForRun(run, format = 'singles', floorNum = null, modsOverride = null) {
    const safeFloor = Math.max(1, Number(floorNum ?? run?.currentFloor) || 1);
    const clearedCount = Math.max(0, Number(run?.floorsCleared) || 0);
    const mods = modsOverride || computeAugmentModifiers(run);
    const floorUsage = run?.augmentRuntime?.floorUsage;
    const rerollsUsed =
      floorUsage && floorUsage.floor === safeFloor ? Number(floorUsage.shopRerollsUsed) || 0 : 0;
    const seedKey = `${run?.runId || 'run'}:f${safeFloor}:c${clearedCount}:r${rerollsUsed}`;
    const stockKey = `${seedKey}:fmt:${format}:cnt:${mods.shopStockSize}`;

    const cached =
      run?.itemShopStock &&
      run.itemShopStock.key === stockKey &&
      Array.isArray(run.itemShopStock.items)
        ? run.itemShopStock
        : null;

    let stock = cached;
    if (!stock) {
      const rolled = rollTowerShopItems({
        seedKey,
        format,
        party: Array.isArray(run?.party) ? run.party : [],
        inventoryItems: Array.isArray(run?.itemInventory) ? run.itemInventory : [],
        count: mods.shopStockSize,
      });
      stock = {
        key: stockKey,
        items: Array.isArray(rolled) ? rolled : [],
        purchasedNames: [],
      };
      if (run && typeof run === 'object') {
        run.itemShopStock = stock;
      }
    }

    const purchasedSet = new Set(
      (Array.isArray(stock.purchasedNames) ? stock.purchasedNames : []).map((n) => Dex.toID(n))
    );

    return stock.items.map((item) => ({
      ...item,
      purchased: purchasedSet.has(Dex.toID(item.name)),
    }));
  }

  ensureLockedFloorShopStocks(run, format = 'singles', modsOverride = null) {
    if (!run || run.phase !== 'reward_draft') return;
    const safeFloor = Math.max(1, Number(run.currentFloor) || 1);
    const mods = modsOverride || this.computeEffectiveTowerModifiers(run);
    this.getShopStockForRun(run, format, safeFloor, mods);
    this.getMegaEventForRun(run, format, safeFloor, mods);
  }

  getMegaEventForRun(run, format = 'singles', floorNum = null, modsOverride = null) {
    const safeFloor = Math.max(1, Number(floorNum ?? run?.currentFloor) || 1);
    const clearedCount = Math.max(0, Number(run?.floorsCleared) || 0);
    const mods = modsOverride || this.computeEffectiveTowerModifiers(run);
    const floorUsage = run?.augmentRuntime?.floorUsage;
    const specialRerollsUsed =
      floorUsage && floorUsage.floor === safeFloor
        ? Number(floorUsage.specialShopRerollsUsed) || 0
        : 0;
    const seedKey = `${run?.runId || 'run'}:f${safeFloor}:c${clearedCount}:sr${specialRerollsUsed}`;
    const stockKey = `${seedKey}:fmt:${format}`;

    const cached =
      run?.megaEventStock && run.megaEventStock.key === stockKey && Array.isArray(run.megaEventStock.items)
        ? run.megaEventStock
        : null;

    let stock = cached;
    if (!stock) {
      const rolled = rollTowerMegaEventForFloor({
        seedKey,
        floorNumber: safeFloor,
        floorsCleared: clearedCount,
        format,
        party: run?.party || [],
        inventoryItems: Array.isArray(run?.itemInventory) ? run.itemInventory : [],
        count: 6,
        forceActive: Boolean(run?.forceMegaEvent || mods.forceMegaEvent || specialRerollsUsed > 0),
      });
      stock = {
        key: stockKey,
        active: Boolean(rolled.active),
        isMilestoneSpecial: Boolean(rolled.isMilestoneSpecial),
        isThreeTurnSpecial: Boolean(rolled.isThreeTurnSpecial),
        title: rolled.title || 'Mercado Mega',
        subtitle: rolled.subtitle || '',
        items: Array.isArray(rolled.items) ? rolled.items : [],
        purchasedNames: [],
      };
      if (run && typeof run === 'object') {
        run.megaEventStock = stock;
      }
    }

    if (!stock.active) {
      return {
        active: false,
        title: stock.title,
        subtitle: '',
        cost: mods.shopCosts.megaStone,
        baseCost: mods.shopCosts.baseMegaStone,
        signatureCost: mods.shopCosts.signatureItem,
        itemCost: Math.round(mods.shopCosts.itemSwap * SPECIAL_SHOP_ITEM_DISCOUNT),
        baseItemCost: mods.shopCosts.baseItemSwap,
        items: [],
      };
    }

    const purchasedSet = new Set(
      (Array.isArray(stock.purchasedNames) ? stock.purchasedNames : []).map((n) => Dex.toID(n))
    );

    const enrichedItems = stock.items.map((item) => {
      const matchingPartyIndices = [];
      const readyPartyIndices = [];
      (run?.party || []).forEach((m, idx) => {
        if (item.isSignatureItem) {
          const compat = isSignatureItemCompatibleWithMember(m, item.name, format);
          if (compat.compatible) {
            matchingPartyIndices.push(idx);
            if (compat.readyNow) readyPartyIndices.push(idx);
          }
        } else if (item.isMegaStone) {
          const compat = isMegaStoneCompatibleWithMember(m, item.name, format);
          if (compat.compatible) {
            matchingPartyIndices.push(idx);
            if (compat.readyNow) readyPartyIndices.push(idx);
          }
        } else {
          const built = getBuildForMember(m, format);
          const line = getEvolutionLine(m.lineId);
          const isFinal = line ? (built?.stageIdx ?? 0) >= line.stages.length - 1 : true;
          if (!item.requiresNotFullyEvolved || !isFinal) {
            matchingPartyIndices.push(idx);
            readyPartyIndices.push(idx);
          }
        }
      });
      const cost = item.isSignatureItem
        ? mods.shopCosts.signatureItem
        : item.isMegaStone
          ? mods.shopCosts.megaStone
          : Math.round(mods.shopCosts.itemSwap * SPECIAL_SHOP_ITEM_DISCOUNT);
      const baseCost = item.isSignatureItem
        ? mods.shopCosts.baseSignatureItem
        : item.isMegaStone
          ? mods.shopCosts.baseMegaStone
          : mods.shopCosts.baseItemSwap;
      return {
        ...item,
        purchased: purchasedSet.has(Dex.toID(item.name)),
        cost,
        baseCost,
        matchingPartyIndices,
        readyPartyIndices,
      };
    });

    return {
      active: true,
      isMilestoneSpecial: Boolean(stock.isMilestoneSpecial),
      isThreeTurnSpecial: Boolean(stock.isThreeTurnSpecial),
      title: stock.title,
      subtitle: stock.subtitle,
      cost: mods.shopCosts.megaStone,
      baseCost: mods.shopCosts.baseMegaStone,
      signatureCost: mods.shopCosts.signatureItem,
      itemCost: Math.round(mods.shopCosts.itemSwap * SPECIAL_SHOP_ITEM_DISCOUNT),
      baseItemCost: mods.shopCosts.baseItemSwap,
      items: enrichedItems,
    };
  }

  async getOverviewForUser(userId, username) {
    const todayDateKey = getTodayDateKey();
    const dailyTower = getDailyTowerSummary(todayDateKey);
    const singlesChallenge = getDailyChallengeForDate(todayDateKey, 'singles', userId);
    const doublesChallenge = getDailyChallengeForDate(todayDateKey, 'doubles', userId);

    const rawProfile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const effectiveStreak = getEffectiveCurrentStreak(rawProfile, todayDateKey);
    const profile = {
      userId: rawProfile.userId || userId,
      currentStreak: effectiveStreak,
      bestStreak: rawProfile.bestStreak || 0,
      lastDailyWinDate: rawProfile.lastDailyWinDate || null,
      unlockedTowerFloor: Math.max(
        1,
        Math.min(TOWER_TOTAL_FLOORS, rawProfile.unlockedTowerFloor || 1)
      ),
      bestTowerFloor: Math.max(0, Math.min(TOWER_TOTAL_FLOORS, rawProfile.bestTowerFloor || 0)),
      totalWins: rawProfile.totalWins || 0,
      totalBattles: rawProfile.totalBattles || 0,
      updatedAt: rawProfile.updatedAt || new Date().toISOString(),
    };

    const singlesEntryKey = getDailyEntryKey(todayDateKey, 'singles');
    const doublesEntryKey = getDailyEntryKey(todayDateKey, 'doubles');

    const [
      singlesEntryRaw,
      doublesEntryRaw,
      legacyTodayEntry,
      singlesLeaderboard,
      doublesLeaderboard,
    ] = await Promise.all([
      this.storage.getPvEDailyEntry(userId, singlesEntryKey),
      this.storage.getPvEDailyEntry(userId, doublesEntryKey),
      this.storage.getPvEDailyEntry(userId, todayDateKey),
      this.buildFriendsLeaderboard({
        userId,
        username,
        dateKey: todayDateKey,
        entryKey: singlesEntryKey,
      }),
      this.buildFriendsLeaderboard({
        userId,
        username,
        dateKey: todayDateKey,
        entryKey: doublesEntryKey,
      }),
    ]);

    const singlesEntry =
      singlesEntryRaw ||
      (legacyTodayEntry && getDailyChallengeForDate(todayDateKey).format === 'singles'
        ? legacyTodayEntry
        : this.createEmptyDailyEntry(userId, todayDateKey));

    const doublesEntry =
      doublesEntryRaw ||
      (legacyTodayEntry && getDailyChallengeForDate(todayDateKey).format === 'doubles'
        ? legacyTodayEntry
        : this.createEmptyDailyEntry(userId, todayDateKey));

    const defaultFormat = getDailyChallengeForDate(todayDateKey).format;
    const defaultChallenge = defaultFormat === 'doubles' ? doublesChallenge : singlesChallenge;
    const defaultEntry = defaultFormat === 'doubles' ? doublesEntry : singlesEntry;
    const defaultLeaderboard = defaultFormat === 'doubles' ? doublesLeaderboard : singlesLeaderboard;

    // Mantém runs salvas (inclusive de dias anteriores); só descarta formatos legados corrompidos (< 4 iniciais)
    let activeRawRun = rawProfile.towerRun || null;
    if (activeRawRun) {
      const isOldDraftFormat =
        activeRawRun.phase === 'drafting_starter' && (activeRawRun.pendingChoices || []).length !== 6;
      const isOldPartySize =
        (activeRawRun.phase === 'ready' ||
          activeRawRun.phase === 'event_choice' ||
          activeRawRun.phase === 'reward_draft' ||
          activeRawRun.phase === 'augment_draft') &&
        (activeRawRun.party || []).length < 4;
      if (isOldDraftFormat || isOldPartySize) {
        activeRawRun = null;
        await this.storage.savePvEProfile(
          this.applyTowerRunState(rawProfile, null, { removeRunId: rawProfile.towerRun?.runId })
        );
      } else if (activeRawRun.phase === 'drafting_starter') {
        const currentChoices = Array.isArray(activeRawRun.pendingChoices)
          ? [...activeRawRun.pendingChoices]
          : [];
        const isAllowedOnStarterFloor = (lineId) => {
          const line = getEvolutionLine(lineId);
          return Boolean(line) && hasEvolutionLine(line) && getPlayerLineMinFloor(line) <= 1;
        };
        const hasDisallowedStarter = currentChoices.some(
          (choice) => !isAllowedOnStarterFloor(choice?.lineId)
        );
        if (hasDisallowedStarter) {
          const validLineIds = currentChoices
            .filter((choice) => isAllowedOnStarterFloor(choice?.lineId))
            .map((choice) => choice.lineId);
          const excludeLineIds = Array.from(
            new Set([
              ...validLineIds,
              ...currentChoices.map((choice) => choice?.lineId).filter(Boolean),
              ...(Array.isArray(activeRawRun.rerolledStarterLineIds)
                ? activeRawRun.rerolledStarterLineIds
                : []),
            ])
          );
          const format = activeRawRun.format === 'doubles' ? 'doubles' : 'singles';
          const cycleKey = activeRawRun.dateKey || activeRawRun.weekKey || todayDateKey;
          const sanitizedChoices = [...currentChoices];
          for (let i = 0; i < sanitizedChoices.length; i += 1) {
            const choice = sanitizedChoices[i];
            if (isAllowedOnStarterFloor(choice?.lineId)) continue;
            const replacement = rollSelectiveRandomChoices({
              party: [],
              floorNumber: 1,
              format,
              seedKey: `${userId}:${activeRawRun.runId}:${cycleKey}:starter-evo-fix-${i}`,
              count: 1,
              excludeLineIds,
              explicitLevelBase:
                activeRawRun.towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
              useStarterArchetypes: false,
              requireEvolution: true,
            })[0];
            if (replacement) {
              excludeLineIds.push(replacement.lineId);
              sanitizedChoices[i] = {
                choiceId: `starter-evo-${i}-${replacement.lineId}`,
                lineId: replacement.lineId,
                stageIndex: 0,
                branchId: replacement.branchId || null,
                setIndex: replacement.setIndex || 0,
                levelOffset: 0,
                customItem: replacement.customItem || null,
                customAbility: replacement.customAbility || null,
                customNature: replacement.customNature || null,
              };
            }
          }
          activeRawRun = {
            ...activeRawRun,
            pendingChoices: sanitizedChoices,
            updatedAt: new Date().toISOString(),
          };
          await this.storage.savePvEProfile(this.applyTowerRunState(rawProfile, activeRawRun));
        }
      } else if (
        activeRawRun.phase === 'reward_draft' &&
        Number(activeRawRun.currentFloor) < 3 &&
        Array.isArray(activeRawRun.pendingChoices) &&
        activeRawRun.pendingChoices.length > 0
      ) {
        const draftFloor = Math.max(1, Number(activeRawRun.currentFloor) || 2);
        const currentChoices = [...activeRawRun.pendingChoices];
        const isAllowedOnFloor = (lineId) => {
          const line = getEvolutionLine(lineId);
          return Boolean(line) && getPlayerLineMinFloor(line) <= draftFloor;
        };
        if (currentChoices.some((choice) => !isAllowedOnFloor(choice?.lineId))) {
          const excludeLineIds = Array.from(
            new Set(currentChoices.map((choice) => choice?.lineId).filter(Boolean))
          );
          const format = activeRawRun.format === 'doubles' ? 'doubles' : 'singles';
          const cycleKey = activeRawRun.dateKey || activeRawRun.weekKey || todayDateKey;
          const sanitizedChoices = [...currentChoices];
          for (let i = 0; i < sanitizedChoices.length; i += 1) {
            const choice = sanitizedChoices[i];
            if (isAllowedOnFloor(choice?.lineId)) continue;
            const replacement = rollSelectiveRandomChoices({
              party: activeRawRun.party || [],
              floorNumber: draftFloor,
              format,
              seedKey: `${userId}:${activeRawRun.runId}:${cycleKey}:reward-f${draftFloor}-fix-${i}`,
              count: 1,
              excludeLineIds,
              explicitLevelBase:
                activeRawRun.towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
            })[0];
            if (replacement) {
              excludeLineIds.push(replacement.lineId);
              sanitizedChoices[i] = {
                choiceId: `reward-f${draftFloor}-fix-${i}-${replacement.lineId}`,
                lineId: replacement.lineId,
                stageIndex: replacement.stageIndex,
                branchId: replacement.branchId || null,
                setIndex: replacement.setIndex || 0,
                levelOffset: Number(replacement.levelOffset) || 0,
                customItem: TOWER_ITEMLESS_SENTINEL,
                customAbility: replacement.customAbility || null,
                customNature: replacement.customNature || null,
              };
            }
          }
          activeRawRun = {
            ...activeRawRun,
            pendingChoices: sanitizedChoices,
            updatedAt: new Date().toISOString(),
          };
          await this.storage.savePvEProfile(this.applyTowerRunState(rawProfile, activeRawRun));
        }
      }
    }

    const hydratedProfile = { ...rawProfile, towerRun: activeRawRun };
    const towerRun = this.serializeTowerRun(activeRawRun, todayDateKey);
    const savedRuns = this.serializeTowerSavesList(hydratedProfile, todayDateKey);

    return {
      todayDateKey,
      profile,
      dailyChallenge: this.serializeDailyChallenge(defaultChallenge),
      todayEntry: defaultEntry,
      friendsLeaderboard: defaultLeaderboard,
      dailyByFormat: {
        singles: {
          challenge: this.serializeDailyChallenge(singlesChallenge),
          todayEntry: singlesEntry,
          friendsLeaderboard: singlesLeaderboard,
        },
        doubles: {
          challenge: this.serializeDailyChallenge(doublesChallenge),
          todayEntry: doublesEntry,
          friendsLeaderboard: doublesLeaderboard,
        },
      },
      tower: {
        weekly: dailyTower,
        sectors: TOWER_SECTORS.map((s) => ({
          id: s.id,
          name: s.name,
          floorsRange: s.floorsRange,
          difficulty: s.difficulty,
          description: s.description,
        })),
        bestFloor: profile.bestTowerFloor,
        totalFloors: TOWER_TOTAL_FLOORS,
        activeRun: towerRun,
        savedRuns,
        maxSaves: MAX_TOWER_SAVES,
      },
    };
  }

  async buildFriendsLeaderboard({ userId, username, dateKey, entryKey = dateKey }) {
    const scopedUsers = new Map();
    const acceptedFriends = await this.storage.getAcceptedFriendsForUser(userId);
    scopedUsers.set(userId, { userId, username: username || 'Você', isSelf: true });

    for (const friend of acceptedFriends || []) {
      if (!friend?.userId) continue;
      scopedUsers.set(friend.userId, {
        userId: friend.userId,
        username: friend.username || 'Treinador',
        isSelf: friend.userId === userId,
      });
    }

    const userIds = Array.from(scopedUsers.keys());
    const [entries, legacyEntries, profiles] = await Promise.all([
      this.storage.getPvEDailyEntriesForUsers(userIds, entryKey),
      entryKey !== dateKey
        ? this.storage.getPvEDailyEntriesForUsers(userIds, dateKey)
        : Promise.resolve([]),
      this.storage.getPvEProfilesForUsers(userIds),
    ]);

    const entryByUser = new Map();
    const defaultFormat = getDailyChallengeForDate(dateKey).format;
    const matchesLegacyFormat = entryKey === getDailyEntryKey(dateKey, defaultFormat);
    if (matchesLegacyFormat) {
      for (const legacy of legacyEntries) {
        entryByUser.set(legacy.userId, legacy);
      }
    }
    for (const entry of entries) {
      entryByUser.set(entry.userId, entry);
    }
    const profileByUser = new Map(profiles.map((p) => [p.userId, p]));

    const rows = userIds.map((uid) => {
      const meta = scopedUsers.get(uid);
      const entry = entryByUser.get(uid);
      const prof = profileByUser.get(uid);
      const streak = getEffectiveCurrentStreak(prof, dateKey);

      return {
        userId: uid,
        username: meta.username,
        isSelf: meta.isSelf,
        completed: Boolean(entry?.completed),
        attemptsUsed: entry?.attemptsUsed || 0,
        bestTurns: entry?.bestTurns ?? null,
        bestRemainingPokemon: entry?.bestRemainingPokemon ?? null,
        currentStreak: streak,
        bestStreak: prof?.bestStreak || 0,
        bestTowerFloor: prof?.bestTowerFloor || 0,
        status: entry?.completed
          ? 'completed'
          : (entry?.attemptsUsed || 0) > 0
            ? 'attempted'
            : 'pending',
      };
    });

    // Ranking puramente por Streak Diário entre o usuário e seus amigos aceitos
    rows.sort((a, b) => {
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
      if (a.completed !== b.completed) return a.completed ? -1 : 1;
      return a.username.localeCompare(b.username);
    });

    return rows.map((row, index) => ({
      rank: index + 1,
      ...row,
    }));
  }

  // ======================================================
  // TORRE ROGUELIKE: INICIAR, DRAFTAR E REINICIAR RUN
  // ======================================================

  async startTowerRun({ userId, format = 'singles', towerMode = 'classic' }) {
    if (!userId) {
      throw new Error('Sessão inválida para iniciar a Torre.');
    }

    const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';
    const normalizedTowerMode = towerMode === 'augments' ? 'augments' : 'classic';
    const todayDateKey = getTodayDateKey();
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);

    const existingSaves = this.normalizeTowerSaves(profile);
    if (existingSaves.length >= MAX_TOWER_SAVES) {
      throw new Error(
        `Limite de ${MAX_TOWER_SAVES} saves na Torre atingido. Apague um save antigo para iniciar uma nova escalada.`
      );
    }

    const runId = `run-${crypto.randomBytes(8).toString('hex')}`;
    const choices = rollSelectiveRandomChoices({
      party: [],
      floorNumber: 1,
      format: normalizedFormat,
      seedKey: `${userId}:${runId}:${todayDateKey}:starter-6`,
      count: 6,
      explicitLevelBase: normalizedTowerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
      requireEvolution: true,
    });

    const now = new Date().toISOString();
    const towerRun = {
      runId,
      dateKey: todayDateKey,
      weekKey: todayDateKey,
      towerMode: normalizedTowerMode,
      format: normalizedFormat,
      phase: 'drafting_starter',
      currentFloor: 1,
      floorsCleared: 0,
      coins: 0,
      lastCoinsEarned: 0,
      party: [],
      pendingChoices: choices.map((c) => ({
        choiceId: c.choiceId,
        lineId: c.lineId,
        stageIndex: 0,
        branchId: c.branchId || null,
        setIndex: c.setIndex || 0,
        levelOffset: 0,
        customItem: c.customItem || null,
        customAbility: c.customAbility || null,
        customNature: c.customNature || null,
      })),
      pendingBranchEvolutions: [],
      pendingSignatureMoves: [],
      lastEvolutions: [],
      activeAugments: [],
      pendingAugmentDraft: null,
      augmentRuntime: {},
      lastAugmentNotice: null,
      selectedEnemyTier: null,
      chosenShopDivision: null,
      routeFreeRewardClaimed: false,
      bonusShopDivision: null,
      routeHistory: [],
      starterRerollsUsed: 0,
      itemInventory: [],
      itemPurchasedThisFloor: 0,
      movePurchasedThisFloor: 0,
      abilityPurchasedThisFloor: 0,
      rewardStepsDone: [],
      rewardStepsSkipped: [],
      currentFloorRewardModifiers: null,
      pendingEvent: null,
      eventDebuffs: [],
      freeNatureSwaps: 0,
      freeEvSwaps: 0,
      startedAt: now,
      updatedAt: now,
    };

    const nextProfile = this.applyTowerRunState(profile, towerRun);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(towerRun, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async pickTowerChoice({
    userId,
    choiceId,
    choiceIds = null,
    replaceIndex = null,
    skip = false,
    proceed = false,
  }) {
    if (!userId) {
      throw new Error('Sessão inválida para escolher Pokémon.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run) {
      throw new Error('Nenhuma escalada ativa na Torre.');
    }
    if (run.phase !== 'drafting_starter' && run.phase !== 'reward_draft') {
      throw new Error('Não há escolha de Pokémon pendente nesta etapa.');
    }

    const todayDateKey = getTodayDateKey();
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const mods = computeAugmentModifiers(run);
    const nextParty = Array.isArray(run.party) ? run.party.map((m) => ({ ...m })) : [];
    const now = new Date().toISOString();
    let storedReplacedItem = null;

    if (run.phase === 'drafting_starter') {
      const requestedIds = Array.isArray(choiceIds)
        ? Array.from(new Set(choiceIds.map((id) => String(id || '').trim()).filter(Boolean)))
        : choiceId
          ? [String(choiceId).trim()]
          : [];

      if (requestedIds.length !== 4) {
        throw new Error('Escolha exatamente 4 dos 6 Pokémon Base para iniciar a Torre.');
      }

      const resolvedStarterChoices = resolveUniqueChoicePreviews(
        run.pendingChoices || [],
        [],
        format
      );
      const availableById = new Map(resolvedStarterChoices.map((c) => [c.choiceId, c]));
      const pickedList = requestedIds.map((id) => availableById.get(id)).filter(Boolean);
      if (pickedList.length !== 4) {
        throw new Error('Uma ou mais opções iniciais escolhidas são inválidas.');
      }

      const seenStarterDexKeys = new Set();
      for (const picked of pickedList) {
        const dexKey = getLineDexKey(picked.lineId);
        if (dexKey && seenStarterDexKeys.has(dexKey)) {
          throw new Error('Não é permitido escolher dois Pokémon da mesma espécie na equipe inicial.');
        }
        if (dexKey) seenStarterDexKeys.add(dexKey);
      }

      run.party = pickedList.map((picked) => ({
        lineId: picked.lineId,
        stageIndex: 0,
        branchId: picked.branchId || null,
        setIndex: picked.setIndex || 0,
        customItem: picked.customItem || null,
        customAbility: picked.customAbility || null,
        customNature: picked.customNature || null,
        levelOffset: 0,
        battlesWon: 0,
      }));
      run.currentFloor = 1;
      run.pendingChoices = [];
      run.pendingBranchEvolutions = [];
      run.pendingSignatureMoves = [];

      // No modo Augments, o Andar 1 (Nível 1) exige obrigatoriamente a escolha do 1º Augment antes da 1ª luta!
      if (run.towerMode === 'augments') {
        run.phase = 'augment_draft';
        run.pendingAugmentDraft = rollAugmentDraftForFloor({
          floorNumber: 1,
          runId: run.runId,
          userId,
          activeAugmentIds: [],
        });
      } else {
        run.phase = 'ready';
      }
    } else if (run.phase === 'reward_draft') {
      if (proceed) {
        const activeAugs = Array.isArray(run.activeAugments) ? run.activeAugments : [];
        const needsFloorAugment =
          run.towerMode === 'augments' &&
          PLAYER_AUGMENT_FLOORS.includes(run.currentFloor) &&
          !activeAugs.some((a) => a.floor === run.currentFloor);

        run.pendingChoices = [];
        run.pendingBranchEvolutions = [];
        run.pendingSignatureMoves = [];
        run.lastEvolutions = [];
        run.lastCoinsEarned = 0;
        run.chosenShopDivision = null;
        run.routeFreeRewardClaimed = false;
        run.bonusShopDivision = null;
        run.itemPurchasedThisFloor = 0;
        run.movePurchasedThisFloor = 0;
        run.abilityPurchasedThisFloor = 0;
        run.rewardStepsDone = [];
        run.rewardStepsSkipped = [];
        run.currentFloorRewardModifiers = null;
        run.forceMegaEvent = false;
        run.specialEventStock = null;
        run.lastSpecialNodeNotice = null;
        run.selectedLaneIndex = null;
        run.selectedEnemyTier = null;

        if (needsFloorAugment) {
          run.phase = 'augment_draft';
          run.pendingAugmentDraft = rollAugmentDraftForFloor({
            floorNumber: run.currentFloor,
            runId: run.runId,
            userId,
            activeAugmentIds: activeAugs.map((a) => a.id),
          });
        } else {
          run.phase = 'ready';
        }
      } else if (skip) {
        if (nextParty.length < 6 && !mods.recruitBlocked) {
          throw new Error('Escolha 1 dos Pokémon disponíveis para fortalecer sua equipe.');
        }
        run.pendingChoices = [];
        if (!Array.isArray(run.pendingBranchEvolutions) || run.pendingBranchEvolutions.length === 0) {
          const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
          if (!prevDone.includes('time')) run.rewardStepsDone = [...prevDone, 'time'];
          if (Array.isArray(run.rewardStepsSkipped)) {
            run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'time');
          }
        }
      } else {
        this.ensureLockedFloorShopStocks(run, format);
        const resolvedRewardChoices = resolveUniqueChoicePreviews(
          run.pendingChoices || [],
          nextParty,
          format
        );
        const picked = resolvedRewardChoices.find((c) => c.choiceId === choiceId);
        if (!picked) {
          throw new Error('Opção de recompensa inválida.');
        }
        const newMember = {
          lineId: picked.lineId,
          stageIndex: picked.stageIndex || 0,
          branchId: picked.branchId || null,
          setIndex: picked.setIndex || 0,
          customItem: TOWER_ITEMLESS_SENTINEL,
          customAbility: picked.customAbility || null,
          customNature: picked.customNature || null,
          levelOffset: Number(picked.levelOffset) || 0,
          battlesWon: 0,
        };

        const pickedDexKey = getLineDexKey(picked.lineId);
        if (nextParty.length < 6) {
          const hasDuplicate = nextParty.some(
            (m) => m.lineId === picked.lineId || (pickedDexKey && getLineDexKey(m.lineId) === pickedDexKey)
          );
          if (hasDuplicate) {
            throw new Error('Sua equipe já possui um Pokémon desta espécie.');
          }
          nextParty.push(newMember);
        } else {
          const idx = Number(replaceIndex);
          if (!Number.isInteger(idx) || idx < 0 || idx >= nextParty.length) {
            throw new Error('Selecione qual Pokémon da equipe será substituído.');
          }
          const hasDuplicate = nextParty.some(
            (m, i) =>
              i !== idx &&
              (m.lineId === picked.lineId || (pickedDexKey && getLineDexKey(m.lineId) === pickedDexKey))
          );
          if (hasDuplicate) {
            throw new Error('Outro Pokémon da sua equipe já é desta espécie.');
          }
          const uniqueBeforeReplace = resolveUniqueTeamBuilds(nextParty, format);
          const replacedBuild =
            uniqueBeforeReplace[idx]?.resolved || getBuildForMember(nextParty[idx], format);
          const oldItem = replacedBuild?.item || null;
          if (oldItem && oldItem !== TOWER_ITEMLESS_SENTINEL) {
            const inv = Array.isArray(run.itemInventory)
              ? run.itemInventory.filter(Boolean).slice(0, MAX_TOWER_INVENTORY_SLOTS)
              : [];
            if (inv.length < MAX_TOWER_INVENTORY_SLOTS) {
              inv.push(oldItem);
              run.itemInventory = inv;
              storedReplacedItem = oldItem;
            }
          }
          nextParty[idx] = newMember;
          // Remove eventual evolução opcional pendente do Pokémon substituído
          if (Array.isArray(run.pendingBranchEvolutions)) {
            run.pendingBranchEvolutions = run.pendingBranchEvolutions.filter(
              (p) => p.partyIndex !== idx
            );
          }
        }

        // Mantém em reward_draft para NÃO pular as demais abas automaticamente
        run.party = nextParty;
        run.pendingChoices = [];
        if (!Array.isArray(run.pendingBranchEvolutions) || run.pendingBranchEvolutions.length === 0) {
          const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
          if (!prevDone.includes('time')) run.rewardStepsDone = [...prevDone, 'time'];
          if (Array.isArray(run.rewardStepsSkipped)) {
            run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'time');
          }
        }
      }
    }

    run.updatedAt = now;
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      storedReplacedItem,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async chooseTowerAugment({ userId, augmentId }) {
    if (!userId) {
      throw new Error('Sessão inválida para escolher Augment.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.towerMode !== 'augments' || run.phase !== 'augment_draft' || !run.pendingAugmentDraft) {
      throw new Error('Não há escolha de Augment pendente nesta etapa.');
    }

    const requestedId = String(augmentId || '').trim();
    const draft = run.pendingAugmentDraft;
    if (!Array.isArray(draft.optionIds) || !draft.optionIds.includes(requestedId)) {
      throw new Error('Carta de Augment selecionada não faz parte das opções atuais.');
    }
    const aug = getPlayerAugmentById(requestedId);
    if (!aug) {
      throw new Error('Augment inválido.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const todayDateKey = getTodayDateKey();
    const now = new Date().toISOString();

    const activeAugments = Array.isArray(run.activeAugments) ? [...run.activeAugments] : [];
    activeAugments.push({
      id: aug.id,
      floor: draft.floor,
      tier: aug.tier,
    });

    const applied = applyAugmentImmediateEffects({ run, augment: aug, format });

    run.activeAugments = activeAugments;
    run.party = applied.nextParty;
    run.coins = applied.nextCoins;
    run.lastEvolutions = applied.evolutions;
    run.pendingBranchEvolutions = applied.pendingBranchEvolutions;
    run.augmentRuntime = applied.augmentRuntime;
    run.lastAugmentNotice =
      applied.notices.length > 0
        ? `${aug.name}: ${applied.notices.join(' · ')}.`
        : `${aug.name} ativado na run!`;
    run.pendingAugmentDraft = null;
    run.phase = 'ready';
    run.updatedAt = now;

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async rerollTowerStarters({ userId, choiceId }) {
    if (!userId) {
      throw new Error('Sessão inválida para trocar Pokémon inicial.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'drafting_starter') {
      throw new Error('O reroll dos iniciais só está disponível durante o draft inicial.');
    }

    const used = Math.max(0, Number(run.starterRerollsUsed) || 0);
    if (used >= MAX_STARTER_REROLLS) {
      throw new Error(
        `Você já utilizou seus ${MAX_STARTER_REROLLS} rerolls de Pokémon iniciais.`
      );
    }

    const currentChoices = Array.isArray(run.pendingChoices) ? [...run.pendingChoices] : [];
    const targetId = String(choiceId || '').trim();
    if (!targetId) {
      throw new Error('Escolha qual Pokémon inicial você deseja roletar.');
    }
    const targetIndex = currentChoices.findIndex((c) => c?.choiceId === targetId);
    if (targetIndex === -1) {
      throw new Error('O Pokémon inicial selecionado para reroll não está mais disponível.');
    }

    const todayDateKey = getTodayDateKey();
    const cycleKey = run.dateKey || run.weekKey || todayDateKey;
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const currentLineIds = currentChoices.map((c) => c.lineId).filter(Boolean);
    const previouslyRerolled = Array.isArray(run.rerolledStarterLineIds)
      ? run.rerolledStarterLineIds.filter(Boolean)
      : [];
    const excludeLineIds = Array.from(new Set([...currentLineIds, ...previouslyRerolled]));
    const nextUsed = used + 1;

    const rolled = rollSelectiveRandomChoices({
      party: [],
      floorNumber: 1,
      format,
      seedKey: `${userId}:${run.runId}:${cycleKey}:starter-slot-reroll-${nextUsed}-${targetIndex}-${crypto.randomBytes(2).toString('hex')}`,
      count: 1,
      excludeLineIds,
      explicitLevelBase: run.towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
      useStarterArchetypes: false,
      requireEvolution: true,
    });
    const replacement = rolled[0];
    if (!replacement) {
      throw new Error('Não foi possível sortear um novo Pokémon para esta vaga.');
    }

    const replacedLineId = currentChoices[targetIndex]?.lineId || null;
    currentChoices[targetIndex] = {
      choiceId: `starter-r${nextUsed}-${targetIndex}-${replacement.lineId}-${crypto.randomBytes(2).toString('hex')}`,
      lineId: replacement.lineId,
      stageIndex: 0,
      branchId: replacement.branchId || null,
      setIndex: replacement.setIndex || 0,
      levelOffset: 0,
      customItem: replacement.customItem || null,
      customAbility: replacement.customAbility || null,
      customNature: replacement.customNature || null,
    };

    run.starterRerollsUsed = nextUsed;
    run.rerolledStarterLineIds = replacedLineId
      ? Array.from(new Set([...previouslyRerolled, replacedLineId]))
      : previouslyRerolled;
    run.pendingChoices = currentChoices;
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async rerollTowerAugmentSlot({ userId, slotIndex }) {
    if (!userId) {
      throw new Error('Sessão inválida para trocar carta de Augment.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.towerMode !== 'augments' || run.phase !== 'augment_draft' || !run.pendingAugmentDraft) {
      throw new Error('Não há seleção de Augment aberta para trocar cartas.');
    }

    const activeIds = (run.activeAugments || []).map((a) => a.id);
    const nextDraft = rerollAugmentDraftSlot({
      draft: run.pendingAugmentDraft,
      slotIndex,
      activeAugmentIds: activeIds,
      seedKey: `${userId}:${run.runId}`,
    });

    const todayDateKey = getTodayDateKey();
    run.pendingAugmentDraft = nextDraft;
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async rerollTowerShopStock({ userId, target = 'items' }) {
    if (!userId) {
      throw new Error('Sessão inválida para atualizar vitrine.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'reward_draft') {
      throw new Error('A vitrine da Loja só pode ser atualizada na tela de recompensa.');
    }

    const shopTarget = target === 'special' ? 'special' : 'items';
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const mods = this.computeEffectiveTowerModifiers(run);

    if (mods.itemShopBlocked) {
      throw new Error(`A aba de itens está bloqueada: ${mods.itemShopBlockedBy}.`);
    }
    if (mods.rerollsBlockedByEvent) {
      throw new Error('Rerolls da loja estão bloqueados nesta parada pela penalidade do Evento.');
    }

    if (shopTarget === 'special') {
      const currentMega = this.getMegaEventForRun(run, format, run.currentFloor, mods);
      if (!currentMega?.active) {
        throw new Error('A Loja Especial não está aberta neste andar.');
      }
    }

    const todayDateKey = getTodayDateKey();
    const runtime = this.ensureFloorUsage(run, run.currentFloor);

    if (mods.augmentFreeShopRerollsRemaining > 0) {
      runtime.floorUsage.freeShopRerollsUsed =
        (Number(runtime.floorUsage.freeShopRerollsUsed) || 0) + 1;
    } else if (mods.bonusShopRerolls > 0) {
      run.bonusShopRerolls = Math.max(0, (Number(run.bonusShopRerolls) || 0) - 1);
    } else {
      const cost =
        shopTarget === 'special' ? mods.specialShopNextPaidCost : mods.itemShopNextPaidCost;
      const currentCoins = Number(run.coins) || 0;
      if (currentCoins < cost) {
        throw new Error(
          `Moedas insuficientes para rolar a vitrine (necessário ${cost}, você tem ${currentCoins}).`
        );
      }
      run.coins = currentCoins - cost;
      if (shopTarget === 'special') {
        runtime.floorUsage.specialShopPaidRerollsUsed =
          (Number(runtime.floorUsage.specialShopPaidRerollsUsed) || 0) + 1;
      } else {
        runtime.floorUsage.itemShopPaidRerollsUsed =
          (Number(runtime.floorUsage.itemShopPaidRerollsUsed) || 0) + 1;
      }
    }

    this.ensureLockedFloorShopStocks(run, format, mods);

    if (shopTarget === 'special') {
      runtime.floorUsage.specialShopRerollsUsed =
        (Number(runtime.floorUsage.specialShopRerollsUsed) || 0) + 1;
      run.megaEventStock = null;
    } else {
      runtime.floorUsage.shopRerollsUsed = (Number(runtime.floorUsage.shopRerollsUsed) || 0) + 1;
      run.itemShopStock = null;
    }

    run.augmentRuntime = runtime;
    // Congela imediatamente a nova vitrine sorteada para que compras futuras não alterem os itens restantes
    const refreshedMods = this.computeEffectiveTowerModifiers(run);
    this.ensureLockedFloorShopStocks(run, format, refreshedMods);
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async rerollTowerRecruitChoices({ userId }) {
    if (!userId) {
      throw new Error('Sessão inválida para atualizar opções de recrutamento.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'reward_draft' || !(run.pendingChoices || []).length) {
      throw new Error('Não há draft de recrutamento aberto para atualizar.');
    }

    const mods = this.computeEffectiveTowerModifiers(run);
    if (mods.recruitBlocked) {
      throw new Error(`Recrutamento bloqueado: ${mods.recruitBlockedBy}.`);
    }
    if (mods.freeRecruitRerollsRemaining <= 0) {
      throw new Error(
        mods.rerollsBlockedByEvent
          ? 'Rerolls de recrutamento estão bloqueados nesta parada pela penalidade do Evento.'
          : 'Você não tem reroll gratuito de recrutamento disponível neste andar.'
      );
    }

    const todayDateKey = getTodayDateKey();
    const runtime = this.ensureFloorUsage(run, run.currentFloor);
    runtime.floorUsage.recruitRerollsUsed = (Number(runtime.floorUsage.recruitRerollsUsed) || 0) + 1;
    const prevLineIds = (run.pendingChoices || []).map((c) => c.lineId);

    const nextChoices = rollSelectiveRandomChoices({
      party: run.party || [],
      floorNumber: run.currentFloor,
      format: run.format || 'singles',
      seedKey: `${userId}:${run.runId}:recruit-reroll-f${run.currentFloor}-${runtime.floorUsage.recruitRerollsUsed}`,
      count: mods.recruitCount,
      excludeLineIds: prevLineIds,
      forceFinalFloor: mods.forceFinalEvolutionFloor,
      stageBoost: mods.recruitStageBoost,
      forceFinal: mods.recruitForceFinal,
      bonusLevel: mods.recruitBonusLevel,
      explicitLevelBase: run.towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
      teamLevelBonus: mods.playerLevelBonus,
    });

    run.augmentRuntime = runtime;
    run.pendingChoices = nextChoices.map((c) => ({
      choiceId: c.choiceId,
      lineId: c.lineId,
      stageIndex: c.stageIndex,
      branchId: c.branchId || null,
      setIndex: c.setIndex || 0,
      levelOffset: Number(c.levelOffset) || 0,
      customItem: TOWER_ITEMLESS_SENTINEL,
      customAbility: c.customAbility || null,
      customNature: c.customNature || null,
    }));
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async chooseTowerBranchEvolution({ userId, partyIndex, branchId, skip = false }) {
    if (!userId) {
      throw new Error('Sessão inválida para escolher evolução.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run) {
      throw new Error('Nenhuma escalada ativa na Torre.');
    }

    const todayDateKey = getTodayDateKey();

    const idx = Number(partyIndex);
    const pendingList = Array.isArray(run.pendingBranchEvolutions)
      ? [...run.pendingBranchEvolutions]
      : [];
    const pendingPos = pendingList.findIndex((p) => p.partyIndex === idx);
    if (pendingPos === -1) {
      throw new Error('Nenhuma evolução pendente para este Pokémon.');
    }

    const pending = pendingList[pendingPos];
    const member = Array.isArray(run.party) ? run.party[idx] : null;
    if (!member) {
      throw new Error('Pokémon não encontrado na equipe.');
    }

    const shouldSkip = Boolean(skip) || String(branchId || '').trim() === '__skip__';
    const now = new Date().toISOString();

    if (shouldSkip) {
      // Jogador optou por NÃO evoluir — mantém forma atual, Eviolite, habilidade e golpes
      pendingList.splice(pendingPos, 1);
      run.pendingBranchEvolutions = pendingList;
      run.updatedAt = now;

      const nextProfile = this.applyTowerRunState(profile, run);
      await this.storage.savePvEProfile(nextProfile);

      return {
        ok: true,
        skipped: true,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    const line = getEvolutionLine(member.lineId);
    const branches = getStageBranches(line, pending.targetStageIndex);
    const isBranched = branches.length > 0 && !member.branchId;
    const requestedBranchId = String(branchId || '').trim();

    let effectiveBranchId = member.branchId || null;
    if (isBranched) {
      const chosenBranch = branches.find((b) => b.branchId === requestedBranchId);
      if (!chosenBranch) {
        throw new Error('Opção de evolução ramificada inválida.');
      }
      effectiveBranchId = chosenBranch.branchId;
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const targetStage = resolveStageFromLine(line, pending.targetStageIndex, effectiveBranchId);
    const isFinal = pending.targetStageIndex >= line.stages.length - 1;

    // Preserva rigorosamente o item e o moveset atuais do Pokémon ao evoluir
    const uniquePartyBuilds = resolveUniqueTeamBuilds(run.party, format);
    const resolvedEntry = uniquePartyBuilds.find((e) => e.member === member);
    const currentPreview = buildMemberPreview(member, format);
    const currentEquippedItem = resolvedEntry?.resolved?.item ?? currentPreview?.item ?? null;
    const nextCustomItem =
      member.customItem === TOWER_ITEMLESS_SENTINEL
        ? TOWER_ITEMLESS_SENTINEL
        : member.customItem || currentEquippedItem || TOWER_ITEMLESS_SENTINEL;
    const existingMoves = currentPreview?.moves || [];
    const baseBuild = format === 'doubles' ? targetStage.doubles : targetStage.singles;
    const nextCustomMoves = sanitizeCustomMovesForStage(
      targetStage.species,
      existingMoves,
      baseBuild.moves
    );

    const fromStage = resolveStageFromLine(line, member.stageIndex || 0, member.branchId);
    const nextCustomAbility = resolveEvolvedCustomAbility(
      fromStage.species,
      targetStage.species,
      member.customAbility || currentPreview?.ability || null,
      format,
      `${member.lineId}:${pending.targetStageIndex}:${effectiveBranchId || ''}`
    );

    const nextParty = run.party.map((m, i) =>
      i === idx
        ? {
            ...m,
            stageIndex: pending.targetStageIndex,
            branchId: effectiveBranchId,
            battlesWon: 0,
            customItem: nextCustomItem,
            customMoves: nextCustomMoves,
            customAbility: nextCustomAbility,
          }
        : m
    );

    pendingList.splice(pendingPos, 1);

    run.party = nextParty;
    run.pendingBranchEvolutions = pendingList;
    if (
      run.phase === 'reward_draft' &&
      pendingList.length === 0 &&
      (!Array.isArray(run.pendingChoices) || run.pendingChoices.length === 0)
    ) {
      const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
      if (!prevDone.includes('time')) run.rewardStepsDone = [...prevDone, 'time'];
      if (Array.isArray(run.rewardStepsSkipped)) {
        run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'time');
      }
    }
    run.lastEvolutions = [
      ...(Array.isArray(run.lastEvolutions) ? run.lastEvolutions : []),
      {
        lineId: member.lineId,
        fromSpecies: pending.fromSpecies,
        toSpecies: targetStage.species,
      },
    ];

    // Golpe assinatura grátis ao atingir a forma final (não consome o limite 1/1 do Dojo)
    const prevSigList = Array.isArray(run.pendingSignatureMoves)
      ? run.pendingSignatureMoves.filter((item) => item && item.partyIndex !== idx)
      : [];
    if (isFinal) {
      const sigOptions = getSignatureMovesForFinalSpecies(
        targetStage.species,
        pending.fromSpecies,
        nextCustomMoves,
        format,
        3
      );
      if (sigOptions.length > 0) {
        const targetSp = Dex.species.get(targetStage.species);
        prevSigList.push({
          partyIndex: idx,
          lineId: member.lineId,
          species: targetStage.species,
          spriteId:
            targetSp?.exists && targetSp.spriteid
              ? targetSp.spriteid
              : targetStage.species.toLowerCase(),
          dexNum: targetSp?.exists ? targetSp.num : 0,
          fromSpecies: pending.fromSpecies || null,
          moves: sigOptions,
        });
      }
    }
    run.pendingSignatureMoves = prevSigList;
    run.updatedAt = now;

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async claimTowerSignatureMove({
    userId,
    partyIndex,
    moveName,
    moveSlotIndex = 0,
    skip = false,
  }) {
    if (!userId) {
      throw new Error('Sessão inválida para reivindicar o golpe assinatura.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['reward_draft', 'ready', 'augment_draft'].includes(run.phase)) {
      throw new Error('Nenhuma escalada ativa na Torre.');
    }

    const idx = Number(partyIndex);
    const pendingList = Array.isArray(run.pendingSignatureMoves)
      ? [...run.pendingSignatureMoves]
      : [];
    const pendingPos = pendingList.findIndex((p) => p && p.partyIndex === idx);
    if (pendingPos === -1) {
      throw new Error('Nenhum golpe assinatura grátis pendente para este Pokémon.');
    }

    const todayDateKey = getTodayDateKey();
    const now = new Date().toISOString();

    if (Boolean(skip)) {
      pendingList.splice(pendingPos, 1);
      run.pendingSignatureMoves = pendingList;
      run.updatedAt = now;
      const nextProfile = this.applyTowerRunState(profile, run);
      await this.storage.savePvEProfile(nextProfile);
      return {
        ok: true,
        skipped: true,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    const pending = pendingList[pendingPos];
    const member = Array.isArray(run.party) ? run.party[idx] : null;
    if (!member) {
      throw new Error('Pokémon não encontrado na equipe.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const preview = buildMemberPreview(member, format);
    if (!preview) {
      throw new Error('Não foi possível ler os dados atuais deste Pokémon.');
    }

    const cleanMoveName = String(moveName || '').trim();
    const offered = (pending.moves || []).find(
      (m) => Dex.toID(m.name) === Dex.toID(cleanMoveName)
    );
    if (!offered) {
      throw new Error('Este golpe assinatura não está disponível para este Pokémon.');
    }

    const mvObj = Dex.moves.get(offered.name);
    if (!mvObj || !mvObj.exists || !isMoveLegalForSpecies(preview.species, mvObj.name)) {
      throw new Error(`${mvObj?.name || offered.name} não é legal para ${preview.species}.`);
    }

    const currentMoves = Array.isArray(preview.moves) ? [...preview.moves] : [];
    const targetId = Dex.toID(mvObj.name);
    if (currentMoves.some((m) => Dex.toID(m) === targetId)) {
      throw new Error(`${preview.species} já conhece ${mvObj.name}.`);
    }

    const slotIdx = Math.max(0, Math.min(3, Math.floor(Number(moveSlotIndex) || 0)));
    while (currentMoves.length <= slotIdx) currentMoves.push(mvObj.name);
    const nextMoves = currentMoves.slice(0, 4);
    nextMoves[slotIdx] = mvObj.name;

    run.party = run.party.map((m, i) =>
      i === idx
        ? {
            ...m,
            customMoves: nextMoves,
          }
        : m
    );

    pendingList.splice(pendingPos, 1);
    run.pendingSignatureMoves = pendingList;
    run.updatedAt = now;

    // Intencionalmente NÃO altera run.movePurchasedThisFloor nem desconta moedas
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      learnedMove: mvObj.name,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  validateTowerItemForMember(member, resolved, itemName, format = 'singles') {
    if (!itemName) return;
    const itemId = Dex.toID(itemName);
    const line = getEvolutionLine(member.lineId);
    const isFinal = line ? resolved.stageIdx >= line.stages.length - 1 : true;

    if (itemId === 'eviolite' && isFinal) {
      throw new Error(
        `Eviolite só pode ser equipado em Pokémon que ainda podem evoluir (${resolved.stage.species} já está no estágio final).`
      );
    }

    const megaStone = getTowerMegaStoneByName(itemName);
    if (megaStone && !isMegaStoneCompatibleWithMember(member, megaStone.name, format).compatible) {
      throw new Error(
        `${megaStone.name} só pode ser equipada em ${megaStone.megaTargetSpecies} (ou na sua linha evolutiva).`
      );
    }

    const sigItem = getTowerSignatureItemByName(itemName);
    if (
      sigItem?.strictSpeciesLock &&
      !isSignatureItemCompatibleWithMember(member, sigItem.name, format).compatible
    ) {
      throw new Error(
        `${sigItem.name} é um item exclusivo de ${sigItem.targetSpecies.join(' / ')}.`
      );
    }
  }

  async buyTowerShop({
    userId,
    kind,
    partyIndex,
    itemName,
    moveSlotIndex,
    moveName,
    abilityName,
    replaceInventoryIndex = null,
    targetBag = false,
  }) {
    if (!userId) {
      throw new Error('Sessão inválida para usar a Loja da Torre.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'reward_draft') {
      throw new Error('A Loja da Torre só fica aberta entre vitórias na tela de recompensa.');
    }

    const todayDateKey = getTodayDateKey();
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const sendToBag = Boolean(targetBag) && (kind === 'item' || kind === 'mega');

    const idx = Number(partyIndex);
    let member = null;
    let resolved = null;
    if (!sendToBag) {
      if (!Number.isInteger(idx) || !Array.isArray(run.party) || idx < 0 || idx >= run.party.length) {
        throw new Error('Selecione um Pokémon válido da sua equipe.');
      }
      member = { ...run.party[idx] };
      resolved = getBuildForMember(member, format);
      if (!resolved) {
        throw new Error('Não foi possível resolver os dados deste Pokémon.');
      }
    }

    const mods = this.computeEffectiveTowerModifiers(run);
    // Congela ambas as vitrines antes de qualquer alteração em equipe/mochila para que comprar em uma loja nunca atualize a outra nem os itens restantes
    this.ensureLockedFloorShopStocks(run, format, mods);
    const currentCoins = Number(run.coins) || 0;
    const now = new Date().toISOString();

    const storeDisplacedItem = (previousItem) => {
      if (!previousItem || previousItem === TOWER_ITEMLESS_SENTINEL) return null;
      const inv = Array.isArray(run.itemInventory) ? [...run.itemInventory] : [];
      const repIdx =
        replaceInventoryIndex !== null && replaceInventoryIndex !== undefined
          ? Number(replaceInventoryIndex)
          : -1;
      if (Number.isInteger(repIdx) && repIdx >= 0 && repIdx < inv.length) {
        inv[repIdx] = previousItem;
        run.itemInventory = inv.slice(0, MAX_TOWER_INVENTORY_SLOTS);
        return previousItem;
      }
      if (inv.length < MAX_TOWER_INVENTORY_SLOTS) {
        inv.push(previousItem);
        run.itemInventory = inv;
        return previousItem;
      }
      return null;
    };

    const addPurchasedItemToBag = (boughtItemName) => {
      const inv = Array.isArray(run.itemInventory)
        ? run.itemInventory.filter(Boolean).slice(0, MAX_TOWER_INVENTORY_SLOTS)
        : [];
      const repIdx =
        replaceInventoryIndex !== null && replaceInventoryIndex !== undefined
          ? Number(replaceInventoryIndex)
          : -1;
      if (Number.isInteger(repIdx) && repIdx >= 0 && repIdx < inv.length) {
        inv[repIdx] = boughtItemName;
        run.itemInventory = inv;
        return boughtItemName;
      }
      if (inv.length >= MAX_TOWER_INVENTORY_SLOTS) {
        throw new Error(
          `Mochila cheia (${MAX_TOWER_INVENTORY_SLOTS}/${MAX_TOWER_INVENTORY_SLOTS}). Descarte ou equipe um item antes.`
        );
      }
      inv.push(boughtItemName);
      run.itemInventory = inv;
      return boughtItemName;
    };

    const maxShopPurchases = mods.maxShopPurchasesPerCategory || MAX_TOWER_SHOP_USES_PER_CATEGORY;

    // Loja Especial a cada 3 turnos / Marco (Mega Pedras + Itens Assinatura + Itens)
    if (kind === 'mega') {
      const itemCount = normalizeFloorPurchaseCount(run.itemPurchasedThisFloor);
      if (itemCount >= maxShopPurchases) {
        throw new Error(
          `Limite atingido: você só pode comprar até ${maxShopPurchases} ${maxShopPurchases === 1 ? 'item' : 'itens'} por vitória na Loja.`
        );
      }
      if (mods.itemShopBlocked) {
        throw new Error(
          `A compra de itens está bloqueada: ${mods.itemShopBlockedBy}.`
        );
      }
      const floorNum = Math.max(1, Number(run.currentFloor) || 1);
      const megaEvent = this.getMegaEventForRun(run, format, floorNum, mods);
      if (!megaEvent.active) {
        throw new Error('A Loja Especial não está aberta neste andar.');
      }

      const requestedItemName = String(itemName || '').trim();
      const entry = megaEvent.items.find((it) => it.name === requestedItemName);
      if (!entry) {
        const existsGlobal =
          TOWER_MEGA_STONES.some((it) => it.name === requestedItemName) ||
          Boolean(getTowerSignatureItemByName(requestedItemName)) ||
          TOWER_SHOP_ITEMS.some((it) => it.name === requestedItemName);
        throw new Error(
          existsGlobal
            ? 'Este item não está disponível na loja especial deste andar.'
            : 'Item selecionado não existe no catálogo da Torre.'
        );
      }

      if (entry.purchased) {
        throw new Error('Este item já foi comprado na Loja Especial.');
      }

      const cost = Number.isFinite(Number(entry.cost)) ? Number(entry.cost) : megaEvent.cost;
      if (currentCoins < cost) {
        throw new Error(`Moedas insuficientes (${currentCoins}/${cost}).`);
      }

      const markMegaStockPurchased = () => {
        if (run.megaEventStock && Array.isArray(run.megaEventStock.items)) {
          const prevPurchased = Array.isArray(run.megaEventStock.purchasedNames)
            ? run.megaEventStock.purchasedNames
            : [];
          if (!prevPurchased.some((n) => Dex.toID(n) === Dex.toID(entry.name))) {
            run.megaEventStock = {
              ...run.megaEventStock,
              purchasedNames: [...prevPurchased, entry.name],
            };
          }
        }
      };

      if (sendToBag) {
        addPurchasedItemToBag(entry.name);
        markMegaStockPurchased();
        run.coins = currentCoins - cost;
        run.itemPurchasedThisFloor = itemCount + 1;
        {
          const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
          if (!prevDone.includes('loja')) run.rewardStepsDone = [...prevDone, 'loja'];
          if (Array.isArray(run.rewardStepsSkipped)) {
            run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'loja');
          }
        }
        run.updatedAt = now;

        const nextProfile = this.applyTowerRunState(profile, run);
        await this.storage.savePvEProfile(nextProfile);

        return {
          ok: true,
          coinsSpent: cost,
          usedFreeRouteReward: false,
          isMegaEventPurchase: true,
          purchasedToBag: true,
          purchasedItem: entry.name,
          storedPreviousItem: null,
          towerRun: this.serializeTowerRun(run, todayDateKey),
          savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
          maxSaves: MAX_TOWER_SAVES,
        };
      }

      if (entry.isSignatureItem) {
        const compatSig = isSignatureItemCompatibleWithMember(member, entry.name, format);
        if (!compatSig.compatible) {
          throw new Error(
            `${entry.name} é um item assinatura de ${(entry.signatureTargetSpecies || []).join(' / ')}.`
          );
        }
      } else if (entry.isMegaStone) {
        const compat = isMegaStoneCompatibleWithMember(member, entry.name, format);
        if (!compat.compatible) {
          throw new Error(
            `${entry.name} só pode ser equipada em ${entry.megaTargetSpecies} (ou na sua linha evolutiva).`
          );
        }
      } else {
        this.validateTowerItemForMember(member, resolved, entry.name, format);
      }

      const uniquePartyBuilds = resolveUniqueTeamBuilds(run.party, format);
      const effectiveMemberItem = uniquePartyBuilds[idx]?.resolved?.item || null;
      if (effectiveMemberItem && Dex.toID(effectiveMemberItem) === Dex.toID(entry.name)) {
        throw new Error(`${resolved.stage.species} já está segurando ${entry.name}.`);
      }
      const duplicateHolder = uniquePartyBuilds.find(
        (other, otherIdx) =>
          otherIdx !== idx &&
          other.resolved?.item &&
          Dex.toID(other.resolved.item) === Dex.toID(entry.name)
      );
      if (duplicateHolder) {
        throw new Error(
          `Item Clause: outro Pokémon da equipe já está usando ${entry.name}.`
        );
      }

      const storedPreviousItem = storeDisplacedItem(effectiveMemberItem);
      member.customItem = entry.name;
      run.party = run.party.map((m, i) => (i === idx ? member : m));
      markMegaStockPurchased();
      run.coins = currentCoins - cost;
      run.itemPurchasedThisFloor = itemCount + 1;
      {
        const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
        if (!prevDone.includes('loja')) run.rewardStepsDone = [...prevDone, 'loja'];
        if (Array.isArray(run.rewardStepsSkipped)) {
          run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'loja');
        }
      }
      run.updatedAt = now;

      const nextProfile = this.applyTowerRunState(profile, run);
      await this.storage.savePvEProfile(nextProfile);

      return {
        ok: true,
        coinsSpent: cost,
        usedFreeRouteReward: false,
        isMegaEventPurchase: true,
        purchasedToBag: false,
        purchasedItem: entry.name,
        storedPreviousItem,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    const requiredDivision =
      kind === 'item' ? 'items' : kind === 'move' ? 'moves' : kind === 'ability' ? 'abilities' : null;
    if (!requiredDivision) {
      throw new Error('Ação da Loja da Torre inválida.');
    }

    const chosenDivision = TOWER_SHOP_DIVISIONS.includes(run.chosenShopDivision)
      ? run.chosenShopDivision
      : null;
    const isFreeRouteReward = Boolean(
      chosenDivision && requiredDivision === chosenDivision && !run.routeFreeRewardClaimed
    );

    if (kind === 'item') {
      const itemCount = normalizeFloorPurchaseCount(run.itemPurchasedThisFloor);
      if (itemCount >= maxShopPurchases) {
        throw new Error(
          `Limite atingido: você só pode adquirir até ${maxShopPurchases} ${maxShopPurchases === 1 ? 'item' : 'itens'} por vitória na Loja.`
        );
      }
      if (mods.itemShopBlocked) {
        throw new Error(
          `A aba de troca de itens está bloqueada: ${mods.itemShopBlockedBy}.`
        );
      }
      const cost = isFreeRouteReward ? 0 : mods.shopCosts.itemSwap;
      if (currentCoins < cost) {
        throw new Error(`Moedas insuficientes (${currentCoins}/${cost}).`);
      }

      const floorNum = Math.max(1, Number(run.currentFloor) || 1);
      const currentStock = this.getShopStockForRun(run, format, floorNum, mods);
      const requestedItemName = String(itemName || '').trim();
      const catalogEntry = currentStock.find((it) => it.name === requestedItemName);
      if (!catalogEntry) {
        const existsInGlobal = TOWER_SHOP_ITEMS.some((it) => it.name === requestedItemName);
        throw new Error(
          existsInGlobal
            ? 'Este item não está no estoque sorteado deste andar.'
            : 'Item selecionado não está disponível na Loja da Torre.'
        );
      }

      if (catalogEntry.purchased) {
        throw new Error('Este item já foi comprado na Loja de Itens.');
      }

      const markItemStockPurchased = () => {
        if (run.itemShopStock && Array.isArray(run.itemShopStock.items)) {
          const prevPurchased = Array.isArray(run.itemShopStock.purchasedNames)
            ? run.itemShopStock.purchasedNames
            : [];
          if (!prevPurchased.some((n) => Dex.toID(n) === Dex.toID(catalogEntry.name))) {
            run.itemShopStock = {
              ...run.itemShopStock,
              purchasedNames: [...prevPurchased, catalogEntry.name],
            };
          }
        }
      };

      const consumeFreeRewardUsage = () => {
        if (isFreeRouteReward) {
          run.routeFreeRewardClaimed = true;
        } else if (mods.freeItemSwapRemaining > 0) {
          const runtime = this.ensureFloorUsage(run, run.currentFloor);
          runtime.floorUsage.freeItemUsed = (Number(runtime.floorUsage.freeItemUsed) || 0) + 1;
          run.augmentRuntime = runtime;
        } else if (mods.freeAnyShopRemaining > 0) {
          const runtime = this.ensureFloorUsage(run, run.currentFloor);
          runtime.floorUsage.freeAnyUsed = (Number(runtime.floorUsage.freeAnyUsed) || 0) + 1;
          run.augmentRuntime = runtime;
        }
      };

      if (sendToBag) {
        addPurchasedItemToBag(catalogEntry.name);
        markItemStockPurchased();
        consumeFreeRewardUsage();
        run.coins = currentCoins - cost;
        run.itemPurchasedThisFloor = itemCount + 1;
        {
          const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
          if (!prevDone.includes('items')) run.rewardStepsDone = [...prevDone, 'items'];
          if (Array.isArray(run.rewardStepsSkipped)) {
            run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'items');
          }
        }
        run.updatedAt = now;

        const nextProfile = this.applyTowerRunState(profile, run);
        await this.storage.savePvEProfile(nextProfile);

        return {
          ok: true,
          coinsSpent: cost,
          usedFreeRouteReward: isFreeRouteReward,
          purchasedToBag: true,
          purchasedItem: catalogEntry.name,
          storedPreviousItem: null,
          towerRun: this.serializeTowerRun(run, todayDateKey),
          savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
          maxSaves: MAX_TOWER_SAVES,
        };
      }

      this.validateTowerItemForMember(member, resolved, catalogEntry.name, format);

      const uniquePartyBuilds = resolveUniqueTeamBuilds(run.party, format);
      const effectiveMemberItem = uniquePartyBuilds[idx]?.resolved?.item || null;
      if (effectiveMemberItem && Dex.toID(effectiveMemberItem) === Dex.toID(catalogEntry.name)) {
        throw new Error(`${resolved.stage.species} já está segurando ${catalogEntry.name}.`);
      }
      const duplicateHolder = uniquePartyBuilds.find(
        (entry, otherIdx) =>
          otherIdx !== idx &&
          entry.resolved?.item &&
          Dex.toID(entry.resolved.item) === Dex.toID(catalogEntry.name)
      );
      if (duplicateHolder) {
        throw new Error(
          `Item Clause: outro Pokémon da equipe já está usando ${catalogEntry.name}.`
        );
      }

      consumeFreeRewardUsage();
      const storedPreviousItem = storeDisplacedItem(effectiveMemberItem);
      member.customItem = catalogEntry.name;
      run.party = run.party.map((m, i) => (i === idx ? member : m));
      markItemStockPurchased();
      run.coins = currentCoins - cost;
      run.itemPurchasedThisFloor = itemCount + 1;
      {
        const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
        if (!prevDone.includes('items')) run.rewardStepsDone = [...prevDone, 'items'];
        if (Array.isArray(run.rewardStepsSkipped)) {
          run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'items');
        }
      }
      run.updatedAt = now;

      const nextProfile = this.applyTowerRunState(profile, run);
      await this.storage.savePvEProfile(nextProfile);

      return {
        ok: true,
        coinsSpent: cost,
        usedFreeRouteReward: isFreeRouteReward,
        purchasedToBag: false,
        purchasedItem: catalogEntry.name,
        storedPreviousItem,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    if (kind === 'move') {
      const moveCount = normalizeFloorPurchaseCount(run.movePurchasedThisFloor);
      if (moveCount >= maxShopPurchases) {
        throw new Error(
          `Limite atingido: você só pode alterar até ${maxShopPurchases} ${maxShopPurchases === 1 ? 'golpe' : 'golpes'} por vitória.`
        );
      }
      const cost = isFreeRouteReward ? 0 : mods.shopCosts.moveSwap;
      if (currentCoins < cost) {
        throw new Error(`Moedas insuficientes (${currentCoins}/${cost}).`);
      }

      const slot = Number(moveSlotIndex);
      if (!Number.isInteger(slot) || slot < 0 || slot > 3) {
        throw new Error('Escolha qual dos 4 golpes será substituído.');
      }

      const requestedMove = String(moveName || '').trim();
      if (!isMoveLegalForSpecies(resolved.stage.species, requestedMove)) {
        throw new Error(`${resolved.stage.species} não pode aprender ${requestedMove}.`);
      }

      const canonicalMove = Dex.moves.get(requestedMove);


      const nextMoves = resolved.moves.slice(0, 4);
      if (nextMoves.some((m) => Dex.toID(m) === canonicalMove.id)) {
        throw new Error(`${resolved.stage.species} já conhece ${canonicalMove.name}.`);
      }

      if (isFreeRouteReward) {
        run.routeFreeRewardClaimed = true;
      } else if (mods.freeMoveSwapRemaining > 0) {
        const runtime = this.ensureFloorUsage(run, run.currentFloor);
        runtime.floorUsage.freeMoveUsed = (Number(runtime.floorUsage.freeMoveUsed) || 0) + 1;
        run.augmentRuntime = runtime;
      } else if (mods.freeAnyShopRemaining > 0) {
        const runtime = this.ensureFloorUsage(run, run.currentFloor);
        runtime.floorUsage.freeAnyUsed = (Number(runtime.floorUsage.freeAnyUsed) || 0) + 1;
        run.augmentRuntime = runtime;
      }

      nextMoves[slot] = canonicalMove.name;
      member.customMoves = nextMoves;
      run.party = run.party.map((m, i) => (i === idx ? member : m));
      run.coins = currentCoins - cost;
      run.movePurchasedThisFloor = moveCount + 1;
      {
        const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
        if (!prevDone.includes('moves')) run.rewardStepsDone = [...prevDone, 'moves'];
        if (Array.isArray(run.rewardStepsSkipped)) {
          run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'moves');
        }
      }
      run.updatedAt = now;

      const nextProfile = this.applyTowerRunState(profile, run);
      await this.storage.savePvEProfile(nextProfile);

      return {
        ok: true,
        coinsSpent: cost,
        usedFreeRouteReward: isFreeRouteReward,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    if (kind === 'ability') {
      const abilityCount = normalizeFloorPurchaseCount(run.abilityPurchasedThisFloor);
      if (abilityCount >= maxShopPurchases) {
        throw new Error(
          `Limite atingido: você só pode alterar até ${maxShopPurchases} ${maxShopPurchases === 1 ? 'habilidade' : 'habilidades'} por vitória.`
        );
      }
      const cost = isFreeRouteReward ? 0 : mods.shopCosts.abilitySwap;
      if (currentCoins < cost) {
        throw new Error(`Moedas insuficientes (${currentCoins}/${cost}).`);
      }

      const requestedAbility = String(abilityName || '').trim();
      if (!isAbilityLegalForSpecies(resolved.stage.species, requestedAbility)) {
        throw new Error(
          `${resolved.stage.species} não pode possuir a habilidade ${requestedAbility}.`
        );
      }

      const canonicalAbility = Dex.abilities.get(requestedAbility);
      if (Dex.toID(resolved.ability) === canonicalAbility.id) {
        throw new Error(`${resolved.stage.species} já está usando ${canonicalAbility.name}.`);
      }

      if (isFreeRouteReward) {
        run.routeFreeRewardClaimed = true;
      } else if (!mods.freeAbilitySwap && mods.freeAnyShopRemaining > 0) {
        const runtime = this.ensureFloorUsage(run, run.currentFloor);
        runtime.floorUsage.freeAnyUsed = (Number(runtime.floorUsage.freeAnyUsed) || 0) + 1;
        run.augmentRuntime = runtime;
      }

      member.customAbility = canonicalAbility.name;
      run.party = run.party.map((m, i) => (i === idx ? member : m));
      run.coins = currentCoins - cost;
      run.abilityPurchasedThisFloor = abilityCount + 1;
      {
        const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
        if (!prevDone.includes('abilities')) run.rewardStepsDone = [...prevDone, 'abilities'];
        if (Array.isArray(run.rewardStepsSkipped)) {
          run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'abilities');
        }
      }
      run.updatedAt = now;

      const nextProfile = this.applyTowerRunState(profile, run);
      await this.storage.savePvEProfile(nextProfile);

      return {
        ok: true,
        coinsSpent: cost,
        usedFreeRouteReward: isFreeRouteReward,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    throw new Error('Ação da Loja da Torre inválida.');
  }

  async resolveTowerSpecialEvent({
    userId,
    partyIndex = null,
    pactId = null,
    forgeSourceIds = null,
    targetItemName = null,
  }) {
    if (!userId) {
      throw new Error('Sessão inválida para resolver o evento.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'reward_draft') {
      throw new Error('Os eventos especiais ficam disponíveis apenas após vencer um andar.');
    }

    const todayDateKey = getTodayDateKey();
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const floorNum = Math.max(1, Number(run.currentFloor) || 1);
    const mods = this.computeEffectiveTowerModifiers(run);
    const megaEvent = this.getMegaEventForRun(run, format, floorNum, mods);
    if (megaEvent?.active) {
      throw new Error('Neste andar o evento aberto é o Mercado Mega.');
    }

    const outcome = resolveSpecialEventAction({
      run,
      format,
      floorNum,
      mods,
      maxInventorySlots: MAX_TOWER_INVENTORY_SLOTS,
      partyIndex,
      pactId,
      forgeSourceIds,
      targetItemName,
    });

    run.updatedAt = new Date().toISOString();
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      eventType: outcome.eventType,
      summary: outcome.summary,
      tradeResult: outcome.tradeResult || null,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async skipTowerRewardStep({ userId, step }) {
    if (!userId) {
      throw new Error('Sessão inválida para pular etapa.');
    }
    const validSteps = ['time', 'loja', 'moves', 'abilities', 'items'];
    const safeStep = String(step || '').trim();
    if (!validSteps.includes(safeStep)) {
      throw new Error('Etapa de recompensa inválida.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'reward_draft') {
      throw new Error('Não há etapas pós-vitória abertas para pular neste momento.');
    }

    const todayDateKey = getTodayDateKey();
    const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
    const prevSkipped = Array.isArray(run.rewardStepsSkipped) ? run.rewardStepsSkipped : [];

    if (safeStep === 'time') {
      run.pendingChoices = [];
      run.pendingBranchEvolutions = [];
      run.pendingSignatureMoves = [];
    }

    if (!prevDone.includes(safeStep) && !prevSkipped.includes(safeStep)) {
      run.rewardStepsSkipped = [...prevSkipped, safeStep];
    }
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      step: safeStep,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async swapTowerPartyItems({ userId, fromIndex, toIndex }) {
    if (!userId) {
      throw new Error('Sessão inválida para trocar itens da equipe.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('Só é possível trocar itens entre a equipe durante uma escalada ativa na Torre.');
    }

    if (!Array.isArray(run.party) || run.party.length < 2) {
      throw new Error('É necessário ter pelo menos 2 Pokémon na equipe para trocar itens.');
    }

    const idxA = Number(fromIndex);
    const idxB = Number(toIndex);
    if (
      !Number.isInteger(idxA) ||
      !Number.isInteger(idxB) ||
      idxA < 0 ||
      idxA >= run.party.length ||
      idxB < 0 ||
      idxB >= run.party.length
    ) {
      throw new Error('Selecione dois Pokémon válidos da equipe para trocar os itens.');
    }
    if (idxA === idxB) {
      throw new Error('Escolha dois Pokémon diferentes para trocar os itens entre si.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    this.ensureLockedFloorShopStocks(run, format);
    const uniquePartyBuilds = resolveUniqueTeamBuilds(run.party, format);
    const rawMemberA = run.party[idxA];
    const rawMemberB = run.party[idxB];
    const entryA = uniquePartyBuilds.find((entry) => entry.member === rawMemberA);
    const entryB = uniquePartyBuilds.find((entry) => entry.member === rawMemberB);

    if (!entryA || !entryB) {
      throw new Error('Não foi possível resolver os builds destes Pokémon para troca de itens.');
    }

    const itemA = entryA.resolved.item || null;
    const itemB = entryB.resolved.item || null;
    if (!itemA && !itemB) {
      throw new Error('Nenhum dos dois Pokémon está segurando um item para trocar.');
    }
    if (itemA && itemB && Dex.toID(itemA) === Dex.toID(itemB)) {
      throw new Error('Os dois Pokémon já estão segurando o mesmo item.');
    }

    this.validateTowerItemForMember(rawMemberA, entryA.resolved, itemB, format);
    this.validateTowerItemForMember(rawMemberB, entryB.resolved, itemA, format);

    const nextMemberA = { ...rawMemberA, customItem: itemB || TOWER_ITEMLESS_SENTINEL };
    const nextMemberB = { ...rawMemberB, customItem: itemA || TOWER_ITEMLESS_SENTINEL };
    run.party = run.party.map((m, idx) => {
      if (idx === idxA) return nextMemberA;
      if (idx === idxB) return nextMemberB;
      return m;
    });
    run.updatedAt = new Date().toISOString();

    const todayDateKey = getTodayDateKey();
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      swapped: {
        fromIndex: idxA,
        toIndex: idxB,
        fromSpecies: entryA.resolved.stage.species,
        toSpecies: entryB.resolved.stage.species,
        fromNewItem: itemB,
        toNewItem: itemA,
      },
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async changeTowerMemberEvKit({ userId, partyIndex, evKitId }) {
    if (!userId) {
      throw new Error('Sessão inválida para alterar o kit de EVs.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('Só é possível trocar o kit de EVs durante uma escalada ativa na Torre.');
    }

    const idx = Number(partyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (run.party?.length || 0)) {
      throw new Error('Selecione um Pokémon válido da equipe para trocar o kit de EVs.');
    }

    const kitKey = String(evKitId || '').trim();
    const kit = TOWER_EV_KITS[kitKey];
    if (!kit) {
      throw new Error('Kit de EVs inválido.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const currentMember = run.party[idx];
    const currentBuild = getBuildForMember(currentMember, format);
    const alreadyEquipped = !currentBuild.isCustomSp && currentBuild.evKitId === kit.id;
    const todayDateKey = getTodayDateKey();

    if (alreadyEquipped) {
      return {
        ok: true,
        unchanged: true,
        cost: 0,
        usedMemberFreeSwap: false,
        usedFreeVoucher: false,
        freeEvSwapUsed: Boolean(currentMember.freeEvSwapUsed),
        freeEvSwaps: Math.max(0, Number(run.freeEvSwaps) || 0),
        evKitId: kit.id,
        evKitLabel: kit.label,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(profile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    const mods = this.computeEffectiveTowerModifiers(run);
    const availableFree = Math.max(0, Number(run.freeEvSwaps) || 0);
    const currentCoins = Math.max(0, Number(run.coins) || 0);
    let cost = 0;
    let usedMemberFreeSwap = false;
    let usedFreeVoucher = false;
    if (!currentMember.freeEvSwapUsed) {
      usedMemberFreeSwap = true;
    } else if (availableFree > 0) {
      run.freeEvSwaps = availableFree - 1;
      usedFreeVoucher = true;
    } else {
      cost = Math.max(0, Number(mods.shopCosts.evKitSwap) || 0);
      if (currentCoins < cost) {
        throw new Error(
          `Moedas insuficientes para trocar os EVs (necessário ${cost}, você tem ${currentCoins}).`
        );
      }
      run.coins = currentCoins - cost;
    }

    run.party = run.party.map((member, memberIdx) =>
      memberIdx === idx
        ? {
            ...member,
            customEvKit: kit.id,
            customSp: null,
            freeEvSwapUsed: true,
          }
        : member
    );
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      cost,
      usedMemberFreeSwap,
      usedFreeVoucher,
      freeEvSwapUsed: true,
      freeEvSwaps: Math.max(0, Number(run.freeEvSwaps) || 0),
      evKitId: kit.id,
      evKitLabel: kit.label,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async changeTowerMemberSp({ userId, partyIndex, spMap }) {
    if (!userId) {
      throw new Error('Sessão inválida para alterar os SPs.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('Só é possível ajustar SPs durante uma escalada ativa na Torre.');
    }

    const idx = Number(partyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (run.party?.length || 0)) {
      throw new Error('Selecione um Pokémon válido da equipe para ajustar os SPs.');
    }

    if (!spMap || typeof spMap !== 'object') {
      throw new Error('Distribuição de EVs inválida.');
    }

    const sanitized = sanitizeTowerSpMap(spMap);
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const currentMember = run.party[idx];
    const currentBuild = getBuildForMember(currentMember, format);
    const currentSp = currentMember.customSp
      ? sanitizeTowerSpMap(currentMember.customSp)
      : (() => {
          const parsed = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
          const raw = String(currentBuild.evs || '');
          const statKeys = { hp: 'hp', atk: 'atk', def: 'def', spa: 'spa', spd: 'spd', spe: 'spe' };
          for (const part of raw.split('/')) {
            const m = part.trim().match(/^(\d+)\s+([a-zA-Z]+)$/);
            if (m && statKeys[m[2].toLowerCase()]) {
              parsed[statKeys[m[2].toLowerCase()]] = Number(m[1]);
            }
          }
          return parsed;
        })();
    const unchanged = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].every(
      (k) => (sanitized[k] || 0) === (currentSp[k] || 0)
    );
    const todayDateKey = getTodayDateKey();

    if (unchanged) {
      return {
        ok: true,
        unchanged: true,
        cost: 0,
        usedMemberFreeSwap: false,
        usedFreeVoucher: false,
        freeEvSwapUsed: Boolean(currentMember.freeEvSwapUsed),
        freeEvSwaps: Math.max(0, Number(run.freeEvSwaps) || 0),
        spMap: sanitized,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(profile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    const mods = this.computeEffectiveTowerModifiers(run);
    const availableFree = Math.max(0, Number(run.freeEvSwaps) || 0);
    const currentCoins = Math.max(0, Number(run.coins) || 0);
    let cost = 0;
    let usedMemberFreeSwap = false;
    let usedFreeVoucher = false;
    if (!currentMember.freeEvSwapUsed) {
      usedMemberFreeSwap = true;
    } else if (availableFree > 0) {
      run.freeEvSwaps = availableFree - 1;
      usedFreeVoucher = true;
    } else {
      cost = Math.max(0, Number(mods.shopCosts.evKitSwap) || 0);
      if (currentCoins < cost) {
        throw new Error(
          `Moedas insuficientes para trocar os EVs (necessário ${cost}, você tem ${currentCoins}).`
        );
      }
      run.coins = currentCoins - cost;
    }

    run.party = run.party.map((member, memberIdx) =>
      memberIdx === idx
        ? {
            ...member,
            customSp: sanitized,
            freeEvSwapUsed: true,
          }
        : member
    );
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      cost,
      usedMemberFreeSwap,
      usedFreeVoucher,
      freeEvSwapUsed: true,
      freeEvSwaps: Math.max(0, Number(run.freeEvSwaps) || 0),
      spMap: sanitized,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async changeTowerMemberNature({ userId, partyIndex, nature }) {
    if (!userId) {
      throw new Error('Sessão inválida para alterar a natureza.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('Só é possível trocar a natureza durante uma escalada ativa na Torre.');
    }

    const idx = Number(partyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (run.party?.length || 0)) {
      throw new Error('Selecione um Pokémon válido da equipe para trocar a natureza.');
    }

    const nat = Dex.natures.get(String(nature || '').trim());
    if (!nat || !nat.exists) {
      throw new Error('Natureza inválida.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const currentMember = run.party[idx];
    const currentBuild = getBuildForMember(currentMember, format);
    const todayDateKey = getTodayDateKey();

    if (currentBuild.nature === nat.name) {
      return {
        ok: true,
        unchanged: true,
        cost: 0,
        usedFreeVoucher: false,
        freeNatureSwaps: Math.max(0, Number(run.freeNatureSwaps) || 0),
        nature: nat.name,
        towerRun: this.serializeTowerRun(run, todayDateKey),
        savedRuns: this.serializeTowerSavesList(profile, todayDateKey),
        maxSaves: MAX_TOWER_SAVES,
      };
    }

    const mods = this.computeEffectiveTowerModifiers(run);
    const availableFree = Math.max(0, Number(run.freeNatureSwaps) || 0);
    const currentCoins = Math.max(0, Number(run.coins) || 0);
    let cost = 0;
    let usedFreeVoucher = false;
    if (availableFree > 0) {
      run.freeNatureSwaps = availableFree - 1;
      usedFreeVoucher = true;
    } else {
      cost = Math.max(0, Number(mods.shopCosts.natureSwap) || 0);
      if (currentCoins < cost) {
        throw new Error(
          `Moedas insuficientes para trocar a natureza (necessário ${cost}, você tem ${currentCoins}).`
        );
      }
      run.coins = currentCoins - cost;
    }

    run.party = run.party.map((member, memberIdx) =>
      memberIdx === idx
        ? {
            ...member,
            customNature: nat.name,
          }
        : member
    );
    run.updatedAt = new Date().toISOString();

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      cost,
      usedFreeVoucher,
      freeNatureSwaps: Math.max(0, Number(run.freeNatureSwaps) || 0),
      nature: nat.name,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async reorderTowerParty({ userId, fromIndex, toIndex }) {
    if (!userId) {
      throw new Error('Sessão inválida para reordenar a equipe.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('Só é possível reordenar a equipe durante uma escalada ativa na Torre.');
    }

    const party = Array.isArray(run.party) ? [...run.party] : [];
    const fromIdx = Number(fromIndex);
    const toIdx = Number(toIndex);
    if (
      !Number.isInteger(fromIdx) ||
      !Number.isInteger(toIdx) ||
      fromIdx < 0 ||
      fromIdx >= party.length ||
      toIdx < 0 ||
      toIdx >= party.length
    ) {
      throw new Error('Posições inválidas para reordenar a equipe.');
    }
    if (fromIdx === toIdx) {
      throw new Error('Escolha outra posição para mover este Pokémon.');
    }

    const indexed = party.map((member, oldIndex) => ({ member, oldIndex }));
    const [moved] = indexed.splice(fromIdx, 1);
    indexed.splice(toIdx, 0, moved);

    const newIndexByOld = new Map();
    indexed.forEach((entry, newIdx) => {
      newIndexByOld.set(entry.oldIndex, newIdx);
    });

    run.party = indexed.map((entry) => entry.member);
    if (Array.isArray(run.pendingBranchEvolutions)) {
      run.pendingBranchEvolutions = run.pendingBranchEvolutions.map((entry) => {
        const mapped = newIndexByOld.get(Number(entry?.partyIndex));
        return Number.isInteger(mapped) ? { ...entry, partyIndex: mapped } : entry;
      });
    }
    if (Array.isArray(run.pendingSignatureMoves)) {
      run.pendingSignatureMoves = run.pendingSignatureMoves.map((entry) => {
        const mapped = newIndexByOld.get(Number(entry?.partyIndex));
        return Number.isInteger(mapped) ? { ...entry, partyIndex: mapped } : entry;
      });
    }
    run.updatedAt = new Date().toISOString();

    const todayDateKey = getTodayDateKey();
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async reorderTowerMoves({ userId, partyIndex, fromSlotIndex, toSlotIndex }) {
    if (!userId) {
      throw new Error('Sessão inválida para reordenar golpes.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('Só é possível reordenar os golpes durante uma escalada ativa na Torre.');
    }

    const idx = Number(partyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (run.party?.length || 0)) {
      throw new Error('Selecione um Pokémon válido da equipe.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const member = { ...run.party[idx] };
    const resolved = getBuildForMember(member, format);
    if (!resolved) {
      throw new Error('Não foi possível resolver os golpes deste Pokémon.');
    }

    const currentMoves = Array.isArray(resolved.moves) ? resolved.moves.slice(0, 4) : [];
    const fromSlot = Number(fromSlotIndex);
    const toSlot = Number(toSlotIndex);
    if (
      !Number.isInteger(fromSlot) ||
      !Number.isInteger(toSlot) ||
      fromSlot < 0 ||
      fromSlot >= currentMoves.length ||
      toSlot < 0 ||
      toSlot >= currentMoves.length
    ) {
      throw new Error('Slots de golpe inválidos.');
    }
    if (fromSlot === toSlot) {
      throw new Error('Escolha outro slot para trocar o golpe de lugar.');
    }

    const nextMoves = [...currentMoves];
    const tmp = nextMoves[fromSlot];
    nextMoves[fromSlot] = nextMoves[toSlot];
    nextMoves[toSlot] = tmp;

    member.customMoves = nextMoves;
    run.party = run.party.map((m, memberIdx) => (memberIdx === idx ? member : m));
    run.updatedAt = new Date().toISOString();

    const todayDateKey = getTodayDateKey();
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      moves: nextMoves,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async manageTowerInventory({ userId, action, inventoryIndex = null, partyIndex = null }) {
    if (!userId) {
      throw new Error('Sessão inválida para gerenciar a Mochila de Itens.');
    }

    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || !['ready', 'reward_draft', 'augment_draft'].includes(run.phase)) {
      throw new Error('A Mochila de Itens só pode ser usada durante uma escalada ativa na Torre.');
    }

    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    this.ensureLockedFloorShopStocks(run, format);
    const inv = Array.isArray(run.itemInventory)
      ? run.itemInventory.filter(Boolean).slice(0, MAX_TOWER_INVENTORY_SLOTS)
      : [];
    const todayDateKey = getTodayDateKey();
    const now = new Date().toISOString();

    let soldItem = null;
    let coinsEarned = 0;

    if (action === 'store') {
      const pIdx = Number(partyIndex);
      if (!Number.isInteger(pIdx) || !Array.isArray(run.party) || pIdx < 0 || pIdx >= run.party.length) {
        throw new Error('Selecione um Pokémon válido para guardar o item.');
      }
      if (inv.length >= MAX_TOWER_INVENTORY_SLOTS) {
        throw new Error(`Mochila cheia (${MAX_TOWER_INVENTORY_SLOTS}/${MAX_TOWER_INVENTORY_SLOTS}). Venda ou equipe um item antes.`);
      }
      const uniquePartyBuilds = resolveUniqueTeamBuilds(run.party, format);
      const rawMember = run.party[pIdx];
      const entry = uniquePartyBuilds.find((e) => e.member === rawMember);
      const currentItem = entry?.resolved?.item || null;
      if (!currentItem) {
        throw new Error(`${entry?.resolved?.stage?.species || 'Este Pokémon'} já está sem item.`);
      }

      inv.push(currentItem);
      run.itemInventory = inv;
      run.party = run.party.map((m, i) =>
        i === pIdx ? { ...m, customItem: TOWER_ITEMLESS_SENTINEL } : m
      );
      run.updatedAt = now;
    } else if (action === 'equip') {
      const invIdx = Number(inventoryIndex);
      const pIdx = Number(partyIndex);
      if (!Number.isInteger(invIdx) || invIdx < 0 || invIdx >= inv.length) {
        throw new Error('Selecione um item válido da Mochila.');
      }
      if (!Number.isInteger(pIdx) || !Array.isArray(run.party) || pIdx < 0 || pIdx >= run.party.length) {
        throw new Error('Selecione um Pokémon válido para equipar o item.');
      }

      const incomingItem = inv[invIdx];
      const uniquePartyBuilds = resolveUniqueTeamBuilds(run.party, format);
      const rawMember = run.party[pIdx];
      const entry = uniquePartyBuilds.find((e) => e.member === rawMember);
      if (!entry) {
        throw new Error('Não foi possível resolver os dados deste Pokémon.');
      }

      const currentItem = entry.resolved.item || null;
      if (currentItem && Dex.toID(currentItem) === Dex.toID(incomingItem)) {
        throw new Error(`${entry.resolved.stage.species} já está segurando ${incomingItem}.`);
      }

      this.validateTowerItemForMember(rawMember, entry.resolved, incomingItem, format);

      const duplicateHolder = uniquePartyBuilds.find(
        (other, otherIdx) =>
          otherIdx !== pIdx &&
          other.resolved?.item &&
          Dex.toID(other.resolved.item) === Dex.toID(incomingItem)
      );
      if (duplicateHolder) {
        throw new Error(`Item Clause: outro Pokémon da equipe já está usando ${incomingItem}.`);
      }

      inv.splice(invIdx, 1);
      if (currentItem) {
        inv.splice(invIdx, 0, currentItem);
      }
      run.itemInventory = inv.slice(0, MAX_TOWER_INVENTORY_SLOTS);
      run.party = run.party.map((m, i) =>
        i === pIdx ? { ...m, customItem: incomingItem } : m
      );
      run.updatedAt = now;
    } else if (action === 'discard') {
      const invIdx = Number(inventoryIndex);
      if (!Number.isInteger(invIdx) || invIdx < 0 || invIdx >= inv.length) {
        throw new Error('Selecione um item válido da Mochila para vender.');
      }
      const [removed] = inv.splice(invIdx, 1);
      soldItem = removed || null;
      coinsEarned = getTowerItemSellValue(soldItem);
      run.itemInventory = inv;
      run.coins = (Number(run.coins) || 0) + coinsEarned;
      run.updatedAt = now;
    } else {
      throw new Error('Ação inválida na Mochila de Itens.');
    }

    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      ...(soldItem ? { soldItem, coinsEarned } : {}),
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async selectTowerEnemy({ userId, laneIndex, tier, division }) {
    if (!userId) {
      throw new Error('Sessão inválida para selecionar o oponente.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'ready') {
      throw new Error('Só é possível escolher a rota antes de iniciar o andar.');
    }
    const todayDateKey = getTodayDateKey();
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const cycleKey = run.dateKey || run.weekKey || todayDateKey;
    const floorNum = Math.max(1, Math.min(TOWER_TOTAL_FLOORS, Number(run.currentFloor) || 1));
    const seedKey = getTowerDailySeedKey(cycleKey, format);

    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const reachableSet = this.getReachableLanesSetForFloor(run, floorNum, routeGraph);
    const floorRow = routeGraph.find((r) => r.floor === floorNum);
    const floorLanes = Array.isArray(floorRow?.lanes) ? floorRow.lanes : [];

    let targetNode = null;
    const parsedLaneIdx =
      laneIndex !== undefined && laneIndex !== null && Number.isInteger(Number(laneIndex))
        ? Number(laneIndex)
        : null;

    if (parsedLaneIdx !== null) {
      targetNode = floorLanes.find((l) => l.laneIndex === parsedLaneIdx) || null;
      if (!targetNode) {
        throw new Error('Rota inválida para este andar.');
      }
      if (!reachableSet.has(targetNode.laneIndex)) {
        throw new Error('Esta rota não está conectada ao caminho escolhido no andar anterior.');
      }
    } else {
      const requestedDiv = String(division || '').trim().toLowerCase();
      const requestedTier = String(tier || '').trim().toLowerCase();
      if (!requestedTier && !requestedDiv) {
        throw new Error('Escolha uma das rotas disponíveis neste andar.');
      }
      const reachableMatches = floorLanes.filter(
        (l) =>
          reachableSet.has(l.laneIndex) &&
          ((requestedTier && l.tier === requestedTier) ||
            (requestedDiv && l.division === requestedDiv))
      );
      if (reachableMatches.length > 0) {
        targetNode = reachableMatches[0];
      } else {
        const anyMatch = floorLanes.find(
          (l) =>
            (requestedTier && l.tier === requestedTier) ||
            (requestedDiv && l.division === requestedDiv)
        );
        if (anyMatch && !reachableSet.has(anyMatch.laneIndex)) {
          throw new Error('Esta rota não está conectada ao caminho escolhido no andar anterior.');
        }
        throw new Error('Escolha uma das rotas disponíveis neste andar.');
      }
    }

    run.selectedLaneIndex = targetNode.laneIndex;
    run.selectedEnemyTier = targetNode.tier;

    run.updatedAt = new Date().toISOString();
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async resolveTowerSpecialNode({ userId, laneIndex, eventOptionId = null }) {
    if (!userId) {
      throw new Error('Sessão inválida para resolver este nó da Torre.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || (run.phase !== 'ready' && run.phase !== 'event_choice')) {
      throw new Error('Esta parada especial só pode ser resolvida na fase de escolha de rota.');
    }

    const todayDateKey = getTodayDateKey();
    const now = new Date().toISOString();
    const format = run.format === 'doubles' ? 'doubles' : 'singles';
    const cycleKey = run.dateKey || run.weekKey || todayDateKey;
    const floorNum = Math.max(1, Math.min(TOWER_TOTAL_FLOORS, Number(run.currentFloor) || 1));
    const seedKey = getTowerDailySeedKey(cycleKey, format);
    const routeGraph = buildTowerRouteGraph({ seedKey, totalFloors: TOWER_TOTAL_FLOORS });
    const floorRow = routeGraph.find((r) => r.floor === floorNum);
    const floorLanes = Array.isArray(floorRow?.lanes) ? floorRow.lanes : [];

    // Etapa 1 -> 2: Se estiver na fase de rota e escolher um Evento, confirma entrada primeiro e revela as 3 cartas
    if (run.phase === 'ready') {
      const reachableSet = this.getReachableLanesSetForFloor(run, floorNum, routeGraph);
      const parsedLaneIdx =
        laneIndex !== undefined && laneIndex !== null && Number.isInteger(Number(laneIndex))
          ? Number(laneIndex)
          : typeof run.selectedLaneIndex === 'number'
            ? run.selectedLaneIndex
            : null;

      if (parsedLaneIdx === null) {
        throw new Error('Selecione primeiro a Oficina ou o Evento no mapa.');
      }

      const targetNode = floorLanes.find((l) => l.laneIndex === parsedLaneIdx) || null;
      if (!targetNode) {
        throw new Error('Nó da rota não encontrado neste andar.');
      }
      if (!reachableSet.has(targetNode.laneIndex)) {
        throw new Error('Esta rota não está conectada ao caminho escolhido no andar anterior.');
      }
      if (targetNode.nodeKind !== 'workshop' && targetNode.nodeKind !== 'event') {
        throw new Error('Este nó exige uma batalha na Arena.');
      }

      if (targetNode.nodeKind === 'event') {
        if (eventOptionId !== undefined && eventOptionId !== null && String(eventOptionId).trim() !== '') {
          throw new Error('Entre no evento antes de visualizar e escolher uma carta.');
        }
        const revealedEvent = getTowerEventForNode(seedKey, floorNum, targetNode.laneIndex);
        run.phase = 'event_choice';
        run.selectedLaneIndex = targetNode.laneIndex;
        run.selectedEnemyTier = targetNode.tier;
        run.pendingEvent = {
          floor: floorNum,
          laneIndex: targetNode.laneIndex,
          division: targetNode.division,
          tier: targetNode.tier,
          eventData: revealedEvent,
        };
        run.updatedAt = now;
        const nextProfile = this.applyTowerRunState(profile, run);
        await this.storage.savePvEProfile(nextProfile);

        return {
          ok: true,
          enteredEvent: true,
          pendingEvent: run.pendingEvent,
          towerRun: this.serializeTowerRun(run, todayDateKey),
          savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
          maxSaves: MAX_TOWER_SAVES,
        };
      }
    }

    let targetNode = null;
    if (run.phase === 'event_choice') {
      const pending = run.pendingEvent;
      if (!pending || !pending.eventData) {
        throw new Error('Nenhum evento aberto para resolver neste momento.');
      }
      targetNode = floorLanes.find((l) => l.laneIndex === pending.laneIndex) || {
        laneIndex: pending.laneIndex,
        division: pending.division,
        tier: pending.tier,
        nodeKind: 'event',
        label: pending.eventData.title,
      };
    } else {
      const parsedLaneIdx =
        laneIndex !== undefined && laneIndex !== null && Number.isInteger(Number(laneIndex))
          ? Number(laneIndex)
          : run.selectedLaneIndex;
      targetNode = floorLanes.find((l) => l.laneIndex === parsedLaneIdx) || null;
    }

    if (!targetNode) {
      throw new Error('Nó da rota não encontrado neste andar.');
    }

    const mods = computeAugmentModifiers(run);
    const currentCoins = Number(run.coins) || 0;
    let coinsEarned = 0;
    let chosenShopDivision = null;
    let routeFreeRewardClaimed = true;
    let forceMegaEvent = false;
    let evolutions = [];
    let pendingBranches = [];
    const grantedItems = [];
    let nodeLabelForHistory = targetNode.label;
    let gainLabelForHistory = '';
    let limitationLabelForHistory = '';
    let notice = '';
    let addedEventDebuff = null;

    const grantRandomCompetitiveItems = (count) => {
      if (count <= 0) return { added: [], overflowCoins: 0 };
      const inv = Array.isArray(run.itemInventory) ? [...run.itemInventory] : [];
      const heldSet = new Set(
        (run.party || [])
          .map((m) => (m?.customItem && m.customItem !== TOWER_ITEMLESS_SENTINEL ? m.customItem : null))
          .filter(Boolean)
      );
      inv.forEach((it) => heldSet.add(it));

      const pool = rollTowerShopItems({
        floorNumber: floorNum,
        format,
        seedKey: `${userId}:${run.runId}:special-items:f${floorNum}:l${targetNode.laneIndex}:${crypto.randomBytes(3).toString('hex')}`,
        count: Math.max(12, count * 4),
        excludeItems: [...heldSet],
      });

      const added = [];
      let overflowCoins = 0;
      for (const candidate of pool) {
        if (added.length >= count) break;
        if (!candidate?.name || heldSet.has(candidate.name)) continue;
        if (inv.length < MAX_TOWER_INVENTORY_SLOTS) {
          inv.push(candidate.name);
          heldSet.add(candidate.name);
          added.push(candidate.name);
        } else {
          overflowCoins += 75;
          added.push(`${candidate.name} (convertido em +75 moedas)`);
        }
      }
      run.itemInventory = inv;
      return { added, overflowCoins };
    };

    const nextFloor = Math.min(TOWER_TOTAL_FLOORS, floorNum + 1);

    if (targetNode.nodeKind === 'workshop') {
      const workshop = getTowerWorkshopRewardPreview(floorNum, targetNode.division);
      coinsEarned = workshop.bonusCoins;
      run.coins = currentCoins + coinsEarned;
      const workshopRerolls = Math.max(0, Number(workshop.bonusShopRerolls) || 0);
      if (workshopRerolls > 0) {
        run.bonusShopRerolls = (Number(run.bonusShopRerolls) || 0) + workshopRerolls;
      }
      const workshopFreeEvs = Math.max(0, Number(workshop.bonusFreeEvSwaps) || 0);
      const workshopFreeNats = Math.max(0, Number(workshop.bonusFreeNatureSwaps) || 0);
      if (workshopFreeEvs > 0) {
        run.freeEvSwaps = Math.max(0, Number(run.freeEvSwaps) || 0) + workshopFreeEvs;
      }
      if (workshopFreeNats > 0) {
        run.freeNatureSwaps = Math.max(0, Number(run.freeNatureSwaps) || 0) + workshopFreeNats;
      }
      chosenShopDivision = workshop.freeDivision;
      routeFreeRewardClaimed = false;
      forceMegaEvent = Boolean(workshop.opensSpecialShop);
      nodeLabelForHistory = workshop.title;
      const freeSwapLabel =
        workshopFreeEvs > 0 || workshopFreeNats > 0
          ? ` · +${workshopFreeEvs} EVs / +${workshopFreeNats} Natureza grátis`
          : '';
      gainLabelForHistory = `+${coinsEarned} moedas · 1 grátis em ${workshop.freeDivisionLabel}${workshopRerolls > 0 ? ` · +${workshopRerolls} roll grátis de loja` : ''}${freeSwapLabel}`;
      notice = `Oficina de Campo: +${coinsEarned} moedas, 1 melhoria grátis em ${workshop.freeDivisionLabel}${workshopRerolls > 0 ? `, +${workshopRerolls} roll grátis de loja` : ''}${freeSwapLabel}.`;
    } else {
      const eventData =
        run.pendingEvent?.eventData || getTowerEventForNode(seedKey, floorNum, targetNode.laneIndex);
      const optId = String(eventOptionId || '').trim();
      const option = (eventData.options || []).find((o) => o.id === optId);
      if (!option) {
        throw new Error('Escolha uma das 3 cartas reveladas deste evento.');
      }
      if (option.coinCost > 0 && currentCoins < option.coinCost) {
        throw new Error(
          `Moedas insuficientes para "${option.label}" (necessário ${option.coinCost}, você tem ${currentCoins}).`
        );
      }

      let netCoins = (option.coinReward || 0) - (option.coinCost || 0);
      const buffParts = [];
      if (option.coinCost > 0) buffParts.push(`-${option.coinCost} moedas`);
      if (option.coinReward > 0) buffParts.push(`+${option.coinReward} moedas`);

      if (option.grantRandomItems > 0) {
        const { added, overflowCoins } = grantRandomCompetitiveItems(option.grantRandomItems);
        grantedItems.push(...added);
        if (overflowCoins > 0) {
          netCoins += overflowCoins;
        }
        if (added.length > 0) {
          buffParts.push(`Itens: ${added.join(', ')}`);
        }
      }

      if (option.grantShopRerolls > 0) {
        run.bonusShopRerolls = (Number(run.bonusShopRerolls) || 0) + option.grantShopRerolls;
        buffParts.push(
          `+${option.grantShopRerolls} ${option.grantShopRerolls === 1 ? 'roll grátis de loja' : 'rolls grátis de loja'}`
        );
      }

      if (option.grantFreeEvSwaps > 0) {
        run.freeEvSwaps = Math.max(0, Number(run.freeEvSwaps) || 0) + option.grantFreeEvSwaps;
        buffParts.push(
          `+${option.grantFreeEvSwaps} ${option.grantFreeEvSwaps === 1 ? 'troca grátis de EVs' : 'trocas grátis de EVs'}`
        );
      }

      if (option.grantFreeNatureSwaps > 0) {
        run.freeNatureSwaps =
          Math.max(0, Number(run.freeNatureSwaps) || 0) + option.grantFreeNatureSwaps;
        buffParts.push(
          `+${option.grantFreeNatureSwaps} ${option.grantFreeNatureSwaps === 1 ? 'troca grátis de Natureza' : 'trocas grátis de Natureza'}`
        );
      }

      if (option.openMegaEvent) {
        forceMegaEvent = true;
        buffParts.push('Loja Especial / Mega aberta');
      }

      if (option.evoTrainingDelta > 0) {
        const evoResult = advancePartyEvolutions({
          party: run.party || [],
          clearedFloor: floorNum,
          format,
          forceFinalFloor: mods.forceFinalEvolutionFloor,
        });
        run.party = evoResult.nextParty;
        evolutions = evoResult.evolutions || [];
        pendingBranches = (evoResult.pendingBranchEvolutions || []).map((p) => ({
          partyIndex: p.partyIndex,
          lineId: p.lineId,
          fromSpecies: p.fromSpecies,
          targetStageIndex: p.targetStageIndex,
          isBranched: Boolean(p.isBranched),
          autoTriggeredByFloor7: false,
        }));
        buffParts.push(
          evolutions.length > 0
            ? `Evoluiu: ${evolutions.map((e) => e.toSpecies).join(', ')}`
            : 'Progresso de evolução +1'
        );
      }

      if (option.rewardDivision && TOWER_SHOP_DIVISIONS.includes(option.rewardDivision)) {
        chosenShopDivision = option.rewardDivision;
        routeFreeRewardClaimed = false;
        buffParts.push(`1 grátis em ${TOWER_SHOP_DIVISION_META[option.rewardDivision].label}`);
      }

      if (option.debuffType) {
        const isNextFloorDebuff =
          option.debuffType === 'block_extra_route' || option.debuffType === 'coin_penalty_next';
        addedEventDebuff = {
          type: option.debuffType,
          label: option.debuffLabel || 'Penalidade fora de batalha ativa',
          targetFloor: nextFloor,
          scope: isNextFloorDebuff ? 'next_floor' : 'shop_stop',
          sourceEventTitle: eventData.title,
          sourceOptionLabel: option.label,
        };
      }

      coinsEarned = netCoins;
      run.coins = Math.max(0, currentCoins + netCoins);
      nodeLabelForHistory = `${eventData.title} · ${option.label}`;
      gainLabelForHistory = option.buffLabel || buffParts.join(' · ');
      limitationLabelForHistory = option.debuffLabel || '';
      notice = `${eventData.title} (${option.label}) — Bônus: ${buffParts.join(' · ')}${option.debuffLabel ? ` · Penalidade: ${option.debuffLabel}` : ''}.`;
    }

    const existingDebuffs = Array.isArray(run.eventDebuffs)
      ? run.eventDebuffs.filter((d) => d && Number(d.targetFloor) >= nextFloor)
      : [];
    run.eventDebuffs = addedEventDebuff
      ? [...existingDebuffs, addedEventDebuff]
      : existingDebuffs;
    run.pendingEvent = null;

    run.lastCoinsEarned = Math.max(0, coinsEarned);
    run.floorsCleared = floorNum;
    run.currentFloor = floorNum >= TOWER_TOTAL_FLOORS ? floorNum : nextFloor;
    run.phase = floorNum >= TOWER_TOTAL_FLOORS ? 'victory' : 'reward_draft';
    run.lastEvolutions = evolutions;
    run.pendingBranchEvolutions = pendingBranches;
    run.lastAugmentNotice = null;
    run.lastSpecialNodeNotice = notice;
    run.selectedLaneIndex = null;
    run.selectedEnemyTier = null;
    run.chosenShopDivision = chosenShopDivision;
    run.routeFreeRewardClaimed = routeFreeRewardClaimed;
    run.forceMegaEvent = forceMegaEvent;
    run.megaEventStock = null;
    run.specialEventStock = null;
    run.itemShopStock = null;
    run.itemPurchasedThisFloor = 0;
    run.movePurchasedThisFloor = 0;
    run.abilityPurchasedThisFloor = 0;
    run.rewardStepsDone = [];
    run.rewardStepsSkipped = [];
    run.currentFloorRewardModifiers = null;

    const effectiveMods = this.computeEffectiveTowerModifiers(run);
    run.bonusShopDivision =
      floorNum >= TOWER_TOTAL_FLOORS
        ? null
        : rollBonusShopDivision(
            `${userId}:${run.runId}:bonus-shop:f${floorNum}`,
            chosenShopDivision,
            effectiveMods.itemShopBlocked
          );

    const prevHistory = Array.isArray(run.routeHistory)
      ? run.routeHistory.filter((h) => Number(h.floor) !== floorNum)
      : [];
    run.routeHistory = [
      ...prevHistory,
      {
        floor: floorNum,
        tier: targetNode.tier,
        laneIndex: targetNode.laneIndex,
        nodeKind: targetNode.nodeKind,
        bossName: nodeLabelForHistory,
        dominantType: null,
        coinsEarned: Math.max(0, coinsEarned),
        shopDivision: targetNode.division,
        gainLabel: gainLabelForHistory,
        limitationLabel: limitationLabelForHistory,
      },
    ].sort((a, b) => Number(a.floor) - Number(b.floor));

    if (floorNum < TOWER_TOTAL_FLOORS) {
      const rewardChoices = effectiveMods.recruitBlocked
        ? []
        : rollSelectiveRandomChoices({
            party: run.party,
            floorNumber: nextFloor,
            format: run.format,
            seedKey: `${userId}:${run.runId}:reward-special-f${floorNum}:${crypto.randomBytes(4).toString('hex')}`,
            count: effectiveMods.recruitCount,
            forceFinalFloor: effectiveMods.forceFinalEvolutionFloor,
            stageBoost: effectiveMods.recruitStageBoost,
            forceFinal: effectiveMods.recruitForceFinal,
            bonusLevel: effectiveMods.recruitBonusLevel,
            explicitLevelBase: run.towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
            teamLevelBonus: effectiveMods.playerLevelBonus,
          });
      run.pendingChoices = rewardChoices.map((c) => ({
        choiceId: c.choiceId,
        lineId: c.lineId,
        stageIndex: c.stageIndex,
        branchId: c.branchId || null,
        setIndex: c.setIndex || 0,
        levelOffset: Number(c.levelOffset) || 0,
        customItem: TOWER_ITEMLESS_SENTINEL,
        customAbility: c.customAbility || null,
        customNature: c.customNature || null,
      }));
    } else {
      run.pendingChoices = [];
    }

    if (run.phase === 'reward_draft') {
      this.ensureLockedFloorShopStocks(run, format, effectiveMods);
    }

    run.updatedAt = now;
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      notice,
      coinsEarned,
      grantedItems,
      evolutions,
      appliedDebuff: addedEventDebuff,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async chooseTowerShopDivision({ userId, division }) {
    if (!userId) {
      throw new Error('Sessão inválida para escolher a divisão da loja.');
    }
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const run = profile.towerRun ? { ...profile.towerRun } : null;
    if (!run || run.phase !== 'reward_draft') {
      throw new Error('A bifurcação da loja só fica disponível após uma vitória.');
    }

    const requested = String(division || '').trim().toLowerCase();
    if (!TOWER_SHOP_DIVISIONS.includes(requested)) {
      throw new Error('Escolha uma divisão válida: Itens, Golpes ou Habilidades.');
    }

    if (run.chosenShopDivision && run.chosenShopDivision !== requested) {
      throw new Error(
        'Você já escolheu a divisão da loja deste andar. Outra escolha será liberada após a próxima vitória.'
      );
    }

    const mods = computeAugmentModifiers(run);
    if (requested === 'items' && mods.itemShopBlocked) {
      throw new Error(
        `A Loja de Itens está bloqueada pelo Augment ${mods.itemShopBlockedBy}.`
      );
    }

    run.chosenShopDivision = requested;
    run.routeFreeRewardClaimed = false;
    if (!TOWER_SHOP_DIVISIONS.includes(run.bonusShopDivision)) {
      const floorSeed = Number(run.floorsCleared) || Number(run.currentFloor) || 1;
      run.bonusShopDivision = rollBonusShopDivision(
        `${userId}:${run.runId}:bonus-shop:f${floorSeed}`,
        requested,
        mods.itemShopBlocked
      );
    }
    if (Array.isArray(run.routeHistory) && run.routeHistory.length > 0) {
      const clearedFloor = Number(run.floorsCleared) || 0;
      run.routeHistory = run.routeHistory.map((entry) =>
        Number(entry.floor) === clearedFloor ? { ...entry, shopDivision: requested } : entry
      );
    }
    run.updatedAt = new Date().toISOString();

    const todayDateKey = getTodayDateKey();
    const nextProfile = this.applyTowerRunState(profile, run);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(run, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async loadTowerSave({ userId, runId }) {
    if (!userId) {
      throw new Error('Sessão inválida.');
    }
    const targetRunId = String(runId || '').trim();
    if (!targetRunId) {
      throw new Error('Informe qual save da Torre deseja continuar.');
    }

    const todayDateKey = getTodayDateKey();
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const saves = this.normalizeTowerSaves(profile);
    const found = saves.find((s) => s.runId === targetRunId);
    if (!found) {
      throw new Error('Save da Torre não encontrado.');
    }

    const resumedRun = {
      ...found,
      updatedAt: new Date().toISOString(),
    };
    const nextProfile = this.applyTowerRunState(profile, resumedRun);
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(resumedRun, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async pauseTowerRun({ userId }) {
    if (!userId) {
      throw new Error('Sessão inválida.');
    }
    const todayDateKey = getTodayDateKey();
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const preservedSaves = this.normalizeTowerSaves(profile);
    const nextProfile = {
      ...profile,
      towerRun: null,
      towerSaves: preservedSaves,
      updatedAt: new Date().toISOString(),
    };
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: null,
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async deleteTowerSave({ userId, runId }) {
    if (!userId) {
      throw new Error('Sessão inválida.');
    }
    const targetRunId = String(runId || '').trim();
    if (!targetRunId) {
      throw new Error('Informe qual save da Torre deseja apagar.');
    }

    const todayDateKey = getTodayDateKey();
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const nextActive =
      profile.towerRun && profile.towerRun.runId === targetRunId ? null : profile.towerRun;
    const nextProfile = this.applyTowerRunState(profile, nextActive, {
      removeRunId: targetRunId,
    });
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(nextProfile.towerRun, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  async abandonTowerRun({ userId, runId = null }) {
    if (!userId) {
      throw new Error('Sessão inválida.');
    }
    const todayDateKey = getTodayDateKey();
    const profile =
      (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
    const targetId = String(runId || profile.towerRun?.runId || '').trim() || null;
    const nextActive =
      !targetId || profile.towerRun?.runId === targetId ? null : profile.towerRun;
    const nextProfile = this.applyTowerRunState(profile, nextActive, {
      removeRunId: targetId,
    });
    await this.storage.savePvEProfile(nextProfile);

    return {
      ok: true,
      towerRun: this.serializeTowerRun(nextProfile.towerRun, todayDateKey),
      savedRuns: this.serializeTowerSavesList(nextProfile, todayDateKey),
      maxSaves: MAX_TOWER_SAVES,
    };
  }

  // ======================================================
  // SESSÃO DE BATALHA SHOWDOWN (DAILY & TORRE ROGUELIKE)
  // ======================================================

  async startSession({
    userId,
    username,
    mode,
    format,
    rentalOptionIndex = 0,
    clientBaseUrl = '/showdown-client',
  }) {
    if (!userId) {
      throw new Error('Sessão inválida para iniciar batalha PvE.');
    }

    const normalizedMode = mode === 'tower' ? 'tower' : 'daily';
    const todayDateKey = getTodayDateKey();

    let targetConfig;
    let isRankedAttempt = false;
    let finalPlayerPaste = '';
    let finalTeamName = '';
    let playerTeamSize = 6;
    let aiTeamSize = 6;
    let runId = null;

    if (normalizedMode === 'daily') {
      const requestedFormat = format === 'doubles' || format === 'singles' ? format : null;
      const daily = getDailyChallengeForDate(todayDateKey, requestedFormat, userId);
      const entryKey = getDailyEntryKey(todayDateKey, daily.format);
      const existingEntry = await this.storage.getPvEDailyEntry(userId, entryKey);
      const used = existingEntry?.attemptsUsed || 0;
      isRankedAttempt = used < MAX_DAILY_RANKED_ATTEMPTS;

      const options = Array.isArray(daily.rentalOptions) ? daily.rentalOptions : [];
      const safeIndex = Math.max(
        0,
        Math.min(Math.max(0, options.length - 1), Number(rentalOptionIndex) || 0)
      );
      const selectedRental = options[safeIndex];

      finalPlayerPaste = selectedRental?.pokePasteText || daily.rentalTeamPaste;
      finalTeamName = selectedRental?.name || daily.rentalTeamName;
      playerTeamSize = daily.format === 'doubles' ? 4 : 6;
      aiTeamSize = daily.format === 'doubles' ? 4 : 6;

      targetConfig = {
        mode: 'daily',
        dateKey: daily.dateKey,
        entryKey,
        challengeId: daily.challengeId,
        title: daily.title,
        format: daily.format,
        formatLabel: daily.formatLabel,
        showdownFormat: daily.showdownFormat,
        difficulty: daily.difficulty,
        difficultyLabel: daily.difficultyLabel,
        opponentName: daily.opponentName,
        opponentTitle: daily.opponentTitle,
        opponentTeamPaste: daily.opponentTeamPaste,
        seed: daily.seed + safeIndex * 101,
        floorNumber: null,
      };
    } else {
      const profile =
        (await this.storage.getPvEProfile(userId)) || this.createDefaultProfile(userId);
      const run = profile.towerRun;
      if (!run || run.phase !== 'ready' || !Array.isArray(run.party) || run.party.length < 4) {
        throw new Error(
          run?.phase === 'augment_draft'
            ? 'Escolha seu Augment antes de iniciar a batalha deste andar.'
            : run?.phase === 'event_choice'
              ? 'Finalize a escolha da carta do Evento antes de iniciar uma batalha.'
              : 'Inicie a Torre e escolha seus 4 iniciais antes de batalhar.'
        );
      }
      const runCycleKey = run.dateKey || run.weekKey;
      const cycleKey = runCycleKey || todayDateKey;
      const floorNum = Math.max(1, Math.min(TOWER_TOTAL_FLOORS, Number(run.currentFloor) || 1));
      const runFormat = run.format === 'doubles' ? 'doubles' : 'singles';
      const towerMode = run.towerMode === 'augments' ? 'augments' : 'classic';
      const mods = computeAugmentModifiers(run);

      const showdownFormat =
        towerMode === 'augments'
          ? runFormat === 'doubles'
            ? ROGUELIKE_AUGMENTS_DOUBLES_FORMAT
            : ROGUELIKE_AUGMENTS_SINGLES_FORMAT
          : runFormat === 'doubles'
            ? ROGUELIKE_DOUBLES_FORMAT
            : ROGUELIKE_SINGLES_FORMAT;

      const { bossData, floorMeta, pathNode, selectedNode } = this.buildBossDataForRun({
        run,
        floorNum,
        format: runFormat,
        cycleKey,
      });

      if (selectedNode?.isNonBattle || pathNode?.nodeKind === 'workshop' || pathNode?.nodeKind === 'event') {
        throw new Error(
          'Esta rota é uma parada sem batalha (Oficina ou Evento). Resolva o encontro antes de avançar.'
        );
      }

      finalPlayerPaste = buildRoguelikePartyPokePaste(run.party, runFormat, {
        explicitLevelBase: towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
        teamLevelBonus: towerMode === 'augments' ? mods.playerLevelBonus : 0,
      });
      finalTeamName =
        towerMode === 'augments'
          ? `Equipe da Torre · Augments (${run.party.length} Pokémon)`
          : `Equipe da Torre (${run.party.length} Pokémon)`;
      playerTeamSize = run.party.length;
      aiTeamSize = bossData.teamSize;
      runId = run.runId;

      targetConfig = {
        mode: 'tower',
        dateKey: todayDateKey,
        challengeId: `roguelike-${cycleKey}-${run.runId}-f${floorNum}`,
        title: `Andar ${floorNum} · ${floorMeta.bossName}`,
        format: runFormat,
        formatLabel:
          runFormat === 'doubles'
            ? towerMode === 'augments'
              ? `Doubles Augments (Escolhe 4 de ${run.party.length})`
              : `Doubles (Escolhe 4 de ${run.party.length} · Nv. 50)`
            : towerMode === 'augments'
              ? `Singles Augments (${run.party.length}v${bossData.teamSize})`
              : `Singles (${run.party.length}v${bossData.teamSize})`,
        showdownFormat,
        difficulty: floorMeta.difficulty,
        difficultyLabel: floorMeta.difficultyLabel,
        opponentName: floorMeta.bossName,
        opponentTitle: floorMeta.bossTitle,
        opponentTeamPaste: bossData.pokePasteText,
        seed: floorNum * 7919 + 31,
        floorNumber: floorNum,
        laneIndex: typeof pathNode?.laneIndex === 'number' ? pathNode.laneIndex : null,
        nodeKind: pathNode?.nodeKind || (floorMeta.isMilestone ? 'milestone' : 'standard'),
        enemyTier: floorMeta.tier || 'normal',
        rewardShopDivision: floorMeta.rewardShopDivision || 'moves',
        enemyDominantType: bossData.summary?.dominantType || null,
        enemyRewardMultiplier: floorMeta.rewardMultiplier || 1.0,
      };
    }

    const sessionId = `pve-${crypto.randomBytes(8).toString('hex')}`;
    const p1Nick = sanitizeNick(username || 'Treinador', 'Treinador');
    const p2Nick = sanitizeNick(targetConfig.opponentName, 'Desafiante');

    const aiAgent = new CompetitiveBattleAI({
      side: 'p2',
      difficulty: targetConfig.difficulty,
      seed: targetConfig.seed,
    });

    const session = {
      sessionId,
      userId,
      username: p1Nick,
      mode: targetConfig.mode,
      runId,
      dateKey: targetConfig.dateKey,
      entryKey: targetConfig.entryKey || targetConfig.dateKey,
      challengeId: targetConfig.challengeId,
      floorNumber: targetConfig.floorNumber,
      laneIndex: typeof targetConfig.laneIndex === 'number' ? targetConfig.laneIndex : null,
      nodeKind: targetConfig.nodeKind || null,
      enemyTier: targetConfig.enemyTier || null,
      rewardShopDivision: targetConfig.rewardShopDivision || null,
      enemyDominantType: targetConfig.enemyDominantType || null,
      enemyRewardMultiplier: targetConfig.enemyRewardMultiplier || 1.0,
      title: targetConfig.title,
      format: targetConfig.format,
      formatLabel: targetConfig.formatLabel,
      showdownFormat: targetConfig.showdownFormat,
      difficulty: targetConfig.difficulty,
      difficultyLabel: targetConfig.difficultyLabel,
      playerAName: p1Nick,
      playerBName: p2Nick,
      opponentTitle: targetConfig.opponentTitle,
      teamSource: 'rental',
      teamName: finalTeamName,
      isRankedAttempt,
      battleRoomId: null,
      status: 'active',
      isCompleted: false,
      winnerName: null,
      playerWon: false,
      turns: 0,
      playerRemaining: playerTeamSize,
      aiRemaining: aiTeamSize,
      resultSummary: null,
      createdAt: Date.now(),
      completedAt: 0,
      aiAgent,
    };

    const roomInfo = await this.showdownLocalServer.startPvEBattle({
      p1Nick,
      p2Nick,
      p1TeamPaste: finalPlayerPaste,
      p2TeamPaste: targetConfig.opponentTeamPaste,
      format: targetConfig.showdownFormat,
      aiAgent,
      aiDecisionDelayMs: this.aiDecisionDelayMs,
      onBattleEnd: async (outcome) => {
        await this.finalizeSession(sessionId, outcome);
      },
    });

    session.battleRoomId = roomInfo.roomId;
    this.sessions.set(sessionId, session);
    this.roomToSessionId.set(roomInfo.roomId, sessionId);

    const token = signPvEToken({
      kind: 'pve',
      sessionId,
      userId,
      nick: p1Nick,
      opponentNick: p2Nick,
      format: targetConfig.showdownFormat,
      role: 'pve',
      battleRoomId: roomInfo.roomId,
      statusEndpoint: `/api/pve/sessions/${encodeURIComponent(sessionId)}/status`,
      roomEndpoint: `/api/pve/sessions/${encodeURIComponent(sessionId)}/room`,
    });

    const rawBase = String(clientBaseUrl || '').trim().replace(/\/+$/, '');
    let base = '/showdown-client';
    if (rawBase.startsWith('/')) {
      base = rawBase;
    } else if (rawBase) {
      try {
        const parsed = new URL(rawBase);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          base = rawBase;
        }
      } catch {
        base = '/showdown-client';
      }
    }
    const battleUrl = `${base}/index.html?embed=1&token=${encodeURIComponent(token)}&room=${encodeURIComponent(roomInfo.roomId)}`;

    return {
      sessionId,
      battleRoomId: roomInfo.roomId,
      battleUrl,
      mode: session.mode,
      title: session.title,
      format: session.format,
      formatLabel: session.formatLabel,
      difficulty: session.difficulty,
      difficultyLabel: session.difficultyLabel,
      playerAName: session.playerAName,
      playerBName: session.playerBName,
      opponentTitle: session.opponentTitle,
      teamSource: session.teamSource,
      teamName: session.teamName,
      floorNumber: session.floorNumber,
      isRankedAttempt: session.isRankedAttempt,
    };
  }

  async finalizeSession(sessionId, outcome) {
    const session = this.sessions.get(sessionId);
    if (!session || session.isCompleted) return session?.resultSummary || null;

    session.isCompleted = true;
    session.status = 'completed';
    session.completedAt = Date.now();
    session.winnerName = outcome.winnerName || null;
    session.turns = Math.max(1, Number(outcome.turns) || session.aiAgent?.tracker?.turn || 1);

    const tracker = session.aiAgent?.tracker;
    const p1Rem =
      typeof outcome.p1Remaining === 'number'
        ? outcome.p1Remaining
        : tracker
          ? tracker.countRemaining('p1')
          : 0;
    const p2Rem =
      typeof outcome.p2Remaining === 'number'
        ? outcome.p2Remaining
        : tracker
          ? tracker.countRemaining('p2')
          : 0;

    session.playerRemaining = Math.max(0, p1Rem);
    session.aiRemaining = Math.max(0, p2Rem);

    const normalizedWinner = String(outcome.winnerName || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const normalizedP1 = session.playerAName.toLowerCase().replace(/[^a-z0-9]/g, '');
    session.playerWon = Boolean(normalizedWinner && normalizedWinner === normalizedP1);

    const existingProfile =
      (await this.storage.getPvEProfile(session.userId)) ||
      this.createDefaultProfile(session.userId);
    const now = new Date().toISOString();
    const nextProfile = {
      ...existingProfile,
      totalBattles: (existingProfile.totalBattles || 0) + 1,
      totalWins: (existingProfile.totalWins || 0) + (session.playerWon ? 1 : 0),
      updatedAt: now,
    };

    let streakInfo = {
      previousStreak: getEffectiveCurrentStreak(existingProfile, session.dateKey),
      currentStreak: getEffectiveCurrentStreak(existingProfile, session.dateKey),
      bestStreak: existingProfile.bestStreak || 0,
      incremented: false,
    };
    let towerUpdate = null;

    if (session.mode === 'daily') {
      const storageDateKey = session.entryKey || getDailyEntryKey(session.dateKey, session.format);
      const existingEntry = (await this.storage.getPvEDailyEntry(
        session.userId,
        storageDateKey
      )) || {
        userId: session.userId,
        dateKey: storageDateKey,
        attemptsUsed: 0,
        completed: false,
        bestScore: 0,
        bestBreakdown: null,
        bestTeamSource: 'rental',
        bestTurns: null,
        bestRemainingPokemon: null,
        updatedAt: now,
      };

      if (session.playerWon) {
        const streakCalc = computeNextStreak(existingProfile, session.dateKey);
        nextProfile.currentStreak = streakCalc.currentStreak;
        nextProfile.bestStreak = streakCalc.bestStreak;
        nextProfile.lastDailyWinDate = streakCalc.lastDailyWinDate;
        streakInfo = {
          previousStreak: getEffectiveCurrentStreak(existingProfile, session.dateKey),
          currentStreak: streakCalc.currentStreak,
          bestStreak: streakCalc.bestStreak,
          incremented: streakCalc.incremented,
        };
      }

      const nextEntry = {
        ...existingEntry,
        attemptsUsed: (existingEntry.attemptsUsed || 0) + 1,
        completed: existingEntry.completed || session.playerWon,
        bestTeamSource: 'rental',
        bestTurns:
          session.playerWon &&
          (existingEntry.bestTurns === null || session.turns < existingEntry.bestTurns)
            ? session.turns
            : existingEntry.bestTurns,
        bestRemainingPokemon:
          session.playerWon &&
          (existingEntry.bestRemainingPokemon === null ||
            session.playerRemaining > existingEntry.bestRemainingPokemon)
            ? session.playerRemaining
            : existingEntry.bestRemainingPokemon,
        updatedAt: now,
      };

      await this.storage.savePvEDailyEntry(nextEntry);
    } else if (session.mode === 'tower') {
      const floorNum = Number(session.floorNumber) || 1;
      const prevBest = existingProfile.bestTowerFloor || 0;
      const run = existingProfile.towerRun ? { ...existingProfile.towerRun } : null;
      let evolutions = [];
      let needsRewardDraft = false;
      let runEnded = false;
      let nextBest = prevBest;

      const runFormat = run?.format === 'doubles' ? 'doubles' : 'singles';
      const floorMeta = getTowerFloorMeta(
        floorNum,
        run?.dateKey || run?.weekKey || getTodayDateKey(),
        runFormat
      );
      let coinsEarned = 0;
      let chosenShopDivision = null;
      let pendingBranchEvolutionsCount = 0;

      if (session.playerWon) {
        nextBest = Math.max(prevBest, floorNum);
        nextProfile.bestTowerFloor = nextBest;
        nextProfile.unlockedTowerFloor = Math.min(
          TOWER_TOTAL_FLOORS,
          Math.max(existingProfile.unlockedTowerFloor || 1, floorNum + 1)
        );

        if (run && (!session.runId || run.runId === session.runId)) {
          const mods = computeAugmentModifiers(run);
          const evoResult = advancePartyEvolutions({
            party: run.party || [],
            clearedFloor: floorNum,
            format: run.format || 'singles',
            forceFinalFloor: mods.forceFinalEvolutionFloor,
          });
          evolutions = evoResult.evolutions;
          const pendingBranches = (evoResult.pendingBranchEvolutions || []).map((p) => ({
            partyIndex: p.partyIndex,
            lineId: p.lineId,
            fromSpecies: p.fromSpecies,
            targetStageIndex: p.targetStageIndex,
            isBranched: Boolean(p.isBranched),
            autoTriggeredByFloor7: false,
          }));
          pendingBranchEvolutionsCount = pendingBranches.length;

          const effectiveTier =
            session.enemyTier === 'milestone' || TOWER_ENEMY_TIERS.includes(session.enemyTier)
              ? session.enemyTier
              : 'normal';
          const cycleKeyForReward = run.dateKey || run.weekKey || getTodayDateKey();
          const rewardFormat = run.format === 'doubles' ? 'doubles' : 'singles';
          const rewardSeedKey = getTowerDailySeedKey(cycleKeyForReward, rewardFormat);
          const routeGraph = buildTowerRouteGraph({
            seedKey: rewardSeedKey,
            totalFloors: TOWER_TOTAL_FLOORS,
          });
          const unlockedShopDivision =
            floorNum >= TOWER_TOTAL_FLOORS
              ? null
              : TOWER_SHOP_DIVISIONS.includes(session.rewardShopDivision)
                ? session.rewardShopDivision
                : getShopDivisionForTier(rewardSeedKey, floorNum, effectiveTier);
          chosenShopDivision = unlockedShopDivision;
          const foughtPathNode = getRouteNodeForFloor(routeGraph, floorNum, {
            laneIndex: typeof session.laneIndex === 'number' ? session.laneIndex : undefined,
            tier: effectiveTier,
            division: unlockedShopDivision || undefined,
          });
          const baseCoins = getTowerCoinsRewardForTier(
            floorNum,
            floorMeta.isMilestone,
            effectiveTier
          );
          const hasEventCoinPenalty = this.getActiveEventDebuffsForFloor(run, floorNum).some(
            (d) => d.type === 'coin_penalty_next'
          );
          const scaledCoins = Math.round(
            baseCoins * mods.coinsMultiplier * (hasEventCoinPenalty ? 0.65 : 1)
          );
          const interestCoins =
            mods.interestRatePct > 0
              ? Math.min(
                  mods.interestMaxCoins,
                  Math.floor((Number(run.coins) || 0) * (mods.interestRatePct / 100))
                )
              : 0;
          coinsEarned = Math.max(0, scaledCoins + interestCoins);
          run.coins = (Number(run.coins) || 0) + coinsEarned;
          run.lastCoinsEarned = coinsEarned;
          run.party = evoResult.nextParty;
          run.floorsCleared = floorNum;
          run.lastEvolutions = evolutions;
          run.pendingBranchEvolutions = pendingBranches;
          run.lastAugmentNotice = null;
          run.lastSpecialNodeNotice = null;
          run.selectedEnemyTier = null;
          run.selectedLaneIndex = null;
          run.chosenShopDivision = unlockedShopDivision;
          run.routeFreeRewardClaimed = false;
          run.forceMegaEvent = false;
          run.itemPurchasedThisFloor = 0;
          run.megaEventStock = null;
          run.specialEventStock = null;
          run.itemShopStock = null;
          run.movePurchasedThisFloor = 0;
          run.abilityPurchasedThisFloor = 0;
          run.rewardStepsDone = [];
          run.rewardStepsSkipped = [];
          run.currentFloorRewardModifiers = null;
          run.pendingEvent = null;
          run.eventDebuffs = Array.isArray(run.eventDebuffs)
            ? run.eventDebuffs.filter((d) => d && Number(d.targetFloor) > floorNum)
            : [];
          const nextFloor = Math.min(TOWER_TOTAL_FLOORS, floorNum + 1);
          run.currentFloor = floorNum >= TOWER_TOTAL_FLOORS ? floorNum : nextFloor;
          run.phase = floorNum >= TOWER_TOTAL_FLOORS ? 'victory' : 'reward_draft';
          const effectiveMods = this.computeEffectiveTowerModifiers(run);
          run.bonusShopDivision =
            floorNum >= TOWER_TOTAL_FLOORS
              ? null
              : rollBonusShopDivision(
                  `${session.userId}:${run.runId}:bonus-shop:f${floorNum}`,
                  unlockedShopDivision,
                  effectiveMods.itemShopBlocked
                );
          const prevHistory = Array.isArray(run.routeHistory)
            ? run.routeHistory.filter((h) => Number(h.floor) !== floorNum)
            : [];
          run.routeHistory = [
            ...prevHistory,
            {
              floor: floorNum,
              tier: effectiveTier,
              laneIndex:
                typeof session.laneIndex === 'number'
                  ? session.laneIndex
                  : foughtPathNode?.laneIndex ?? null,
              nodeKind: session.nodeKind || foughtPathNode?.nodeKind || 'standard',
              bossName: session.playerBName || floorMeta.bossName,
              dominantType: session.enemyDominantType || null,
              coinsEarned,
              shopDivision: unlockedShopDivision,
              gainLabel: '',
              limitationLabel: '',
            },
          ].sort((a, b) => Number(a.floor) - Number(b.floor));
          if (run.augmentRuntime && Number(run.augmentRuntime.coinPenaltyFloorsLeft) > 0) {
            run.augmentRuntime = {
              ...run.augmentRuntime,
              coinPenaltyFloorsLeft: Math.max(0, Number(run.augmentRuntime.coinPenaltyFloorsLeft) - 1),
            };
          }
          run.updatedAt = now;

          if (floorNum >= TOWER_TOTAL_FLOORS) {
            run.phase = 'victory';
            run.pendingChoices = [];
            run.pendingBranchEvolutions = [];
            run.pendingSignatureMoves = [];
            run.pendingAugmentDraft = null;
            runEnded = true;
          } else {
            const rewardChoices = effectiveMods.recruitBlocked
              ? []
              : rollSelectiveRandomChoices({
                  party: run.party,
                  floorNumber: nextFloor,
                  format: run.format,
                  seedKey: `${session.userId}:${run.runId}:reward-f${floorNum}:${crypto.randomBytes(4).toString('hex')}`,
                  count: effectiveMods.recruitCount,
                  forceFinalFloor: effectiveMods.forceFinalEvolutionFloor,
                  stageBoost: effectiveMods.recruitStageBoost,
                  forceFinal: effectiveMods.recruitForceFinal,
                  bonusLevel: effectiveMods.recruitBonusLevel,
                  explicitLevelBase: run.towerMode === 'augments' ? AUGMENT_BASE_LEVEL : null,
                  teamLevelBonus: effectiveMods.playerLevelBonus,
                });
            run.phase = 'reward_draft';
            run.currentFloor = nextFloor;
            run.pendingChoices = rewardChoices.map((c) => ({
              choiceId: c.choiceId,
              lineId: c.lineId,
              stageIndex: c.stageIndex,
              branchId: c.branchId || null,
              setIndex: c.setIndex || 0,
              levelOffset: Number(c.levelOffset) || 0,
              customItem: TOWER_ITEMLESS_SENTINEL,
              customAbility: c.customAbility || null,
              customNature: c.customNature || null,
            }));
            this.ensureLockedFloorShopStocks(run, run.format === 'doubles' ? 'doubles' : 'singles', effectiveMods);
            needsRewardDraft = true;
          }
          const savedProfile = this.applyTowerRunState(nextProfile, run);
          nextProfile.towerRun = savedProfile.towerRun;
          nextProfile.towerSaves = savedProfile.towerSaves;
        }
      } else {
        if (run && (!session.runId || run.runId === session.runId)) {
          run.phase = 'defeated';
          run.pendingChoices = [];
          run.pendingBranchEvolutions = [];
          run.pendingSignatureMoves = [];
          run.lastEvolutions = [];
          run.lastCoinsEarned = 0;
          run.updatedAt = now;
          const savedProfile = this.applyTowerRunState(nextProfile, run);
          nextProfile.towerRun = savedProfile.towerRun;
          nextProfile.towerSaves = savedProfile.towerSaves;
        }
        runEnded = true;
      }

      towerUpdate = {
        floorNumber: floorNum,
        clearedNow: session.playerWon,
        unlockedNextFloor:
          session.playerWon && floorNum < TOWER_TOTAL_FLOORS ? floorNum + 1 : null,
        bestFloor: nextBest,
        isMilestoneCleared: Boolean(session.playerWon && floorMeta.isMilestone),
        towerCompleted: session.playerWon && floorNum >= TOWER_TOTAL_FLOORS,
        evolutions,
        coinsEarned,
        chosenShopDivision,
        pendingBranchEvolutionsCount,
        needsRewardDraft,
        runEnded,
      };
    }

    await this.storage.savePvEProfile(nextProfile);

    if (session.mode === 'tower' && nextProfile.towerRun && (!session.runId || nextProfile.towerRun.runId === session.runId)) {
      try {
        session.completedTowerRun = this.serializeTowerRun(
          nextProfile.towerRun,
          nextProfile.towerRun.dateKey || nextProfile.towerRun.weekKey || getTodayDateKey()
        );
      } catch {
        session.completedTowerRun = null;
      }
    }

    session.resultSummary = {
      sessionId: session.sessionId,
      mode: session.mode,
      title: session.title,
      playerWon: session.playerWon,
      winnerName: session.winnerName,
      turns: session.turns,
      playerRemaining: session.playerRemaining,
      aiRemaining: session.aiRemaining,
      teamSource: 'rental',
      teamName: session.teamName,
      difficulty: session.difficulty,
      difficultyLabel: session.difficultyLabel,
      scoreBreakdown: null,
      isNewDailyRecord: false,
      rankedAttemptCounted: false,
      streak: streakInfo,
      tower: towerUpdate,
    };

    return session.resultSummary;
  }

  getSessionStatus(sessionId, { userId, token } = {}) {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    let authorized = Boolean(userId && session.userId === userId);
    if (!authorized && token) {
      const payload = verifyPvEToken(token);
      if (
        payload &&
        payload.kind === 'pve' &&
        payload.sessionId === sessionId &&
        payload.userId === session.userId
      ) {
        authorized = true;
      }
    }
    if (!authorized) return { forbidden: true };

    return {
      ok: true,
      sessionId: session.sessionId,
      mode: session.mode,
      status: session.status,
      isCompleted: session.isCompleted,
      battleRoomId: session.battleRoomId,
      playerAReady: true,
      playerBReady: true,
      bothPlayersReady: true,
      scoreA: session.isCompleted && session.playerWon ? 1 : 0,
      scoreB: session.isCompleted && !session.playerWon ? 1 : 0,
      winnerId: session.isCompleted ? (session.playerWon ? session.userId : 'pve-opponent') : null,
      winnerName: session.winnerName,
      lastGameWinnerId: session.isCompleted ? (session.playerWon ? session.userId : 'pve-opponent') : null,
      resultSummary: session.resultSummary,
      towerRun: session.isCompleted && session.mode === 'tower' ? session.completedTowerRun || null : null,
    };
  }

  leaveSession(sessionId, userId) {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    if (userId && session.userId !== userId) return false;

    if (!session.isCompleted && session.battleRoomId) {
      this.showdownLocalServer?.forfeitPvERoom?.(session.battleRoomId);
    }
    return true;
  }
}
