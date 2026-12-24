import { isAuthenticatedAccount } from '../../domain/authAccess';
import { AuthSession } from '../../domain/models/auth';
import { PvEOverviewResponse } from '../../domain/models/pve';
import { Regulation } from '../../domain/models/regulation';
import { CompetitiveTeam } from '../../domain/models/team';

export const TOWER_LOCAL_CACHE_KEY = 'gls-pve-tower-cache-v1';
export const TOWER_OVERVIEW_FALLBACK_KEY = 'gls-pve-overview-fallback-v1';
export const TEAMS_LOCAL_CACHE_KEY = 'gls-local-teams-cache-v1';

export interface LocalPvECacheProfile {
  currentStreak: number;
  bestStreak: number;
  lastDailyWinDate: string | null;
  unlockedTowerFloor: number;
  bestTowerFloor: number;
  totalWins: number;
  totalBattles: number;
  towerRun: Record<string, unknown> | null;
  towerSaves: Record<string, unknown>[];
  updatedAt: string;
}

export interface LocalPvECacheSnapshot {
  version: 1;
  savedAt: string;
  profile: LocalPvECacheProfile;
}

export interface LocalTeamsBackup {
  version: 1;
  savedAt: string;
  teams: CompetitiveTeam[];
  activeTeamId: string | null;
}

export interface LocalCacheAuthContext {
  dbAvailable: boolean;
  session: AuthSession | null;
}

function getSafeStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function shouldUseLocalBrowserCache(ctx: LocalCacheAuthContext): boolean {
  return !ctx.dbAvailable || Boolean(ctx.session?.isGuest);
}

export function resolveLocalCacheOwnerUserId(ctx: LocalCacheAuthContext): string | undefined {
  if (shouldUseLocalBrowserCache(ctx)) {
    return undefined;
  }
  return ctx.session?.userId;
}

export function filterVisibleTeamsForSession(
  teams: CompetitiveTeam[],
  ctx: LocalCacheAuthContext
): CompetitiveTeam[] {
  if (!ctx.dbAvailable) {
    return teams;
  }
  if (isAuthenticatedAccount(ctx.session)) {
    const userId = ctx.session!.userId;
    return teams.filter((team) => !team.ownerUserId || team.ownerUserId === userId);
  }
  const sessionUserId = ctx.session?.userId;
  return teams.filter(
    (team) =>
      !team.ownerUserId ||
      team.ownerUserId.startsWith('guest-') ||
      (Boolean(sessionUserId) && team.ownerUserId === sessionUserId)
  );
}

export function filterVisibleRegulationsForSession(
  regulations: Regulation[],
  ctx: LocalCacheAuthContext
): Regulation[] {
  if (!ctx.dbAvailable) {
    return regulations;
  }
  if (isAuthenticatedAccount(ctx.session)) {
    const userId = ctx.session!.userId;
    return regulations.filter((reg) => !reg.ownerUserId || reg.ownerUserId === userId);
  }
  const sessionUserId = ctx.session?.userId;
  return regulations.filter(
    (reg) =>
      !reg.ownerUserId ||
      reg.ownerUserId.startsWith('guest-') ||
      (Boolean(sessionUserId) && reg.ownerUserId === sessionUserId)
  );
}

export function saveLocalTeamsBackup(
  teams: CompetitiveTeam[],
  activeTeamId: string | null,
  storage?: Storage | null
): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    const payload: LocalTeamsBackup = {
      version: 1,
      savedAt: new Date().toISOString(),
      teams,
      activeTeamId,
    };
    target.setItem(TEAMS_LOCAL_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignora quota ou restrições de storage do navegador
  }
}

export function loadLocalTeamsBackup(storage?: Storage | null): LocalTeamsBackup | null {
  const target = getSafeStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(TEAMS_LOCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalTeamsBackup> | null;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.teams)) {
      return null;
    }
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      teams: parsed.teams as CompetitiveTeam[],
      activeTeamId: typeof parsed.activeTeamId === 'string' ? parsed.activeTeamId : null,
    };
  } catch {
    return null;
  }
}

export function isValidLocalPvECacheSnapshot(value: unknown): value is LocalPvECacheSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<LocalPvECacheSnapshot>;
  if (candidate.version !== 1 || !candidate.profile || typeof candidate.profile !== 'object') {
    return false;
  }
  const profile = candidate.profile as Partial<LocalPvECacheProfile>;
  return (
    typeof profile.updatedAt === 'string' &&
    Array.isArray(profile.towerSaves) &&
    (profile.towerRun === null || (typeof profile.towerRun === 'object' && profile.towerRun !== null))
  );
}

export function saveTowerLocalCache(
  snapshot: LocalPvECacheSnapshot,
  storage?: Storage | null
): void {
  const target = getSafeStorage(storage);
  if (!target || !isValidLocalPvECacheSnapshot(snapshot)) return;
  try {
    target.setItem(TOWER_LOCAL_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignora quota ou restrições de storage do navegador
  }
}

export function loadTowerLocalCache(storage?: Storage | null): LocalPvECacheSnapshot | null {
  const target = getSafeStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(TOWER_LOCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isValidLocalPvECacheSnapshot(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTowerLocalCache(storage?: Storage | null): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    target.removeItem(TOWER_LOCAL_CACHE_KEY);
    target.removeItem(TOWER_OVERVIEW_FALLBACK_KEY);
  } catch {
    // Ignora erro de storage
  }
}

export function saveTowerOverviewFallback(
  overview: PvEOverviewResponse,
  storage?: Storage | null
): void {
  const target = getSafeStorage(storage);
  if (!target || !overview) return;
  try {
    target.setItem(TOWER_OVERVIEW_FALLBACK_KEY, JSON.stringify(overview));
  } catch {
    // Ignora quota ou restrições de storage do navegador
  }
}

export function loadTowerOverviewFallback(storage?: Storage | null): PvEOverviewResponse | null {
  const target = getSafeStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(TOWER_OVERVIEW_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PvEOverviewResponse | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.tower || !parsed.profile) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
