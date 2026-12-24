import { describe, expect, it } from 'vitest';
import { AuthSession } from '../../domain/models/auth';
import { Regulation } from '../../domain/models/regulation';
import { CompetitiveTeam } from '../../domain/models/team';
import {
  clearTowerLocalCache,
  filterVisibleRegulationsForSession,
  filterVisibleTeamsForSession,
  loadLocalTeamsBackup,
  loadTowerLocalCache,
  loadTowerOverviewFallback,
  LocalPvECacheSnapshot,
  resolveLocalCacheOwnerUserId,
  saveLocalTeamsBackup,
  saveTowerLocalCache,
  saveTowerOverviewFallback,
  shouldUseLocalBrowserCache,
  TEAMS_LOCAL_CACHE_KEY,
  TOWER_LOCAL_CACHE_KEY,
} from './localBrowserCache';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

const accountSession: AuthSession = {
  userId: 'user-ash',
  username: 'ash',
  token: 'tok-ash',
  loggedInAt: '2026-12-23T10:00:00.000Z',
  isGuest: false,
};

const guestSession: AuthSession = {
  userId: 'guest-abc12345',
  username: 'Convidado',
  token: 'tok-guest',
  loggedInAt: '2026-12-23T10:00:00.000Z',
  isGuest: true,
};

const makeTeam = (id: string, ownerUserId?: string): CompetitiveTeam => ({
  id,
  ownerUserId,
  name: `Time ${id}`,
  regulationId: 'reg-1',
  members: [null, null, null, null, null, null],
  updatedAt: '2026-12-23T10:00:00.000Z',
});

const makeRegulation = (id: string, ownerUserId?: string): Regulation => ({
  id,
  ownerUserId,
  name: `Reg ${id}`,
  description: '',
  generation: 9,
  versionGroup: 'scarlet-violet',
  battleFormat: 'doubles',
  ruleType: 'only_selected',
  allowedPokemonIds: [],
  bannedPokemonIds: [],
  updatedAt: '2026-12-23T10:00:00.000Z',
});

describe('localBrowserCache', () => {
  it('determines local browser cache mode and ownerUserId correctly', () => {
    expect(shouldUseLocalBrowserCache({ dbAvailable: false, session: accountSession })).toBe(true);
    expect(shouldUseLocalBrowserCache({ dbAvailable: true, session: guestSession })).toBe(true);
    expect(shouldUseLocalBrowserCache({ dbAvailable: true, session: accountSession })).toBe(false);

    expect(resolveLocalCacheOwnerUserId({ dbAvailable: false, session: guestSession })).toBeUndefined();
    expect(resolveLocalCacheOwnerUserId({ dbAvailable: true, session: guestSession })).toBeUndefined();
    expect(resolveLocalCacheOwnerUserId({ dbAvailable: true, session: accountSession })).toBe('user-ash');
  });

  it('keeps strict account isolation with DB online, and exposes all cached teams/regulations when DB is offline', () => {
    const teams = [
      makeTeam('local', undefined),
      makeTeam('guest-old', 'guest-old-9999'),
      makeTeam('ash', 'user-ash'),
      makeTeam('misty', 'user-misty'),
    ];
    const regs = [
      makeRegulation('r-local', undefined),
      makeRegulation('r-guest-old', 'guest-old-9999'),
      makeRegulation('r-ash', 'user-ash'),
      makeRegulation('r-misty', 'user-misty'),
    ];

    // DB online + conta autenticada: isola estritamente a conta atual + legados sem dono
    expect(
      filterVisibleTeamsForSession(teams, { dbAvailable: true, session: accountSession }).map((t) => t.id)
    ).toEqual(['local', 'ash']);
    expect(
      filterVisibleRegulationsForSession(regs, { dbAvailable: true, session: accountSession }).map((r) => r.id)
    ).toEqual(['r-local', 'r-ash']);

    // DB offline: exibe todos os times e regulações cacheados no navegador
    expect(
      filterVisibleTeamsForSession(teams, { dbAvailable: false, session: guestSession }).map((t) => t.id)
    ).toEqual(['local', 'guest-old', 'ash', 'misty']);
    expect(
      filterVisibleRegulationsForSession(regs, { dbAvailable: false, session: guestSession }).map((r) => r.id)
    ).toEqual(['r-local', 'r-guest-old', 'r-ash', 'r-misty']);

    // DB online + convidado: exibe times locais e de convidado, sem vazar times de contas reais
    expect(
      filterVisibleTeamsForSession(teams, { dbAvailable: true, session: guestSession }).map((t) => t.id)
    ).toEqual(['local', 'guest-old']);
  });

  it('round-trips teams backup and Tower cache safely while ignoring corrupted storage values', () => {
    const storage = createMemoryStorage();
    const teams = [makeTeam('t1', undefined)];

    saveLocalTeamsBackup(teams, 't1', storage);
    const loadedTeams = loadLocalTeamsBackup(storage);
    expect(loadedTeams?.teams).toHaveLength(1);
    expect(loadedTeams?.activeTeamId).toBe('t1');

    const snapshot: LocalPvECacheSnapshot = {
      version: 1,
      savedAt: '2026-12-23T12:00:00.000Z',
      profile: {
        currentStreak: 2,
        bestStreak: 4,
        lastDailyWinDate: '2026-12-23',
        unlockedTowerFloor: 6,
        bestTowerFloor: 5,
        totalWins: 7,
        totalBattles: 9,
        towerRun: { runId: 'run-1', phase: 'ready', currentFloor: 5 },
        towerSaves: [{ runId: 'run-1', phase: 'ready', currentFloor: 5 }],
        updatedAt: '2026-12-23T12:00:00.000Z',
      },
    };
    saveTowerLocalCache(snapshot, storage);
    expect(loadTowerLocalCache(storage)).toEqual(snapshot);

    saveTowerOverviewFallback(
      {
        profile: {
          userId: 'guest-1',
          currentStreak: 2,
          bestStreak: 4,
          lastDailyWinDate: '2026-12-23',
          unlockedTowerFloor: 6,
          bestTowerFloor: 5,
          totalWins: 7,
          totalBattles: 9,
          updatedAt: '2026-12-23T12:00:00.000Z',
        },
        tower: {
          totalFloors: 15,
          unlockedFloor: 6,
          bestFloor: 5,
          sectors: [],
          activeRun: null,
          savedRuns: [],
          maxSaves: 3,
        },
      } as never,
      storage
    );
    expect(loadTowerOverviewFallback(storage)?.tower.bestFloor).toBe(5);

    clearTowerLocalCache(storage);
    expect(loadTowerLocalCache(storage)).toBeNull();
    expect(loadTowerOverviewFallback(storage)).toBeNull();

    storage.setItem(TOWER_LOCAL_CACHE_KEY, '{broken-json');
    storage.setItem(TEAMS_LOCAL_CACHE_KEY, '{"version":99}');
    expect(loadTowerLocalCache(storage)).toBeNull();
    expect(loadLocalTeamsBackup(storage)).toBeNull();
  });
});
