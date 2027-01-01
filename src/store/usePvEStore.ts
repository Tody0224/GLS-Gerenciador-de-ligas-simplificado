import { create } from 'zustand';
import {
  PvEActiveSession,
  PvEEnemyTier,
  PvEEvKitId,
  PvEFormat,
  PvEMode,
  PvEOverviewResponse,
  PvERoguelikeRun,
  PvEShopDivision,
  PvEStatMap,
  PvETowerMode,
  PvETowerRewardStep,
  PvETowerSaveSummary,
} from '../domain/models/pve';
import { useAuthStore } from './useAuthStore';
import {
  isValidLocalPvECacheSnapshot,
  loadTowerLocalCache,
  loadTowerOverviewFallback,
  saveTowerLocalCache,
  saveTowerOverviewFallback,
  shouldUseLocalBrowserCache,
} from '../services/storage/localBrowserCache';

interface StartPvEParams {
  mode: PvEMode;
  format?: PvEFormat;
  rentalOptionIndex?: number;
}

interface PickTowerChoiceParams {
  choiceId?: string;
  choiceIds?: string[];
  replaceIndex?: number;
  skip?: boolean;
  proceed?: boolean;
}

export interface BuyTowerShopParams {
  kind: 'item' | 'move' | 'ability' | 'mega';
  partyIndex?: number;
  targetBag?: boolean;
  itemName?: string;
  moveSlotIndex?: number;
  moveName?: string;
  abilityName?: string;
  replaceInventoryIndex?: number;
}

export interface ManageTowerInventoryParams {
  action: 'store' | 'equip' | 'discard';
  inventoryIndex?: number;
  partyIndex?: number;
}

export interface ChooseTowerBranchParams {
  partyIndex: number;
  branchId: string;
  skip?: boolean;
}

export interface ClaimTowerSignatureMoveParams {
  partyIndex: number;
  moveName?: string;
  moveSlotIndex?: number;
  skip?: boolean;
}

interface PvEState {
  overview: PvEOverviewResponse | null;
  loading: boolean;
  starting: boolean;
  mutatingRun: boolean;
  error: string | null;
  activeTab: PvEMode;
  dailyFormat: PvEFormat;
  activeSession: PvEActiveSession | null;

  setActiveTab: (tab: PvEMode) => void;
  setDailyFormat: (format: PvEFormat) => void;
  clearError: () => void;
  fetchOverview: (silent?: boolean) => Promise<void>;
  startBattle: (params: StartPvEParams) => Promise<{ ok: boolean; error?: string }>;
  startTowerRun: (
    format: PvEFormat,
    towerMode?: PvETowerMode
  ) => Promise<{ ok: boolean; error?: string }>;
  pickTowerChoice: (params: PickTowerChoiceParams) => Promise<{ ok: boolean; error?: string }>;
  pickTowerAugment: (augmentId: string) => Promise<{ ok: boolean; error?: string }>;
  rerollTowerAugmentSlot: (slotIndex: number) => Promise<{ ok: boolean; error?: string }>;
  chooseTowerBranchEvolution: (
    params: ChooseTowerBranchParams
  ) => Promise<{ ok: boolean; error?: string }>;
  claimTowerSignatureMove: (
    params: ClaimTowerSignatureMoveParams
  ) => Promise<{ ok: boolean; error?: string; learnedMove?: string }>;
  buyTowerShop: (
    params: BuyTowerShopParams
  ) => Promise<{
    ok: boolean;
    error?: string;
    storedPreviousItem?: string | null;
    purchasedToBag?: boolean;
    purchasedItem?: string | null;
  }>;
  resolveTowerSpecialEvent: (params: {
    partyIndex?: number | null;
    pactId?: string | null;
    forgeSourceIds?: string[] | null;
    targetItemName?: string | null;
  }) => Promise<{
    ok: boolean;
    error?: string;
    summary?: string;
    eventType?: string;
  }>;
  skipTowerRewardStep: (
    step: PvETowerRewardStep
  ) => Promise<{ ok: boolean; error?: string }>;
  swapTowerPartyItems: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  changeTowerMemberEvKit: (
    partyIndex: number,
    evKitId: PvEEvKitId
  ) => Promise<{ ok: boolean; error?: string }>;
  changeTowerMemberSp: (
    partyIndex: number,
    spMap: PvEStatMap
  ) => Promise<{ ok: boolean; error?: string }>;
  changeTowerMemberNature: (
    partyIndex: number,
    nature: string
  ) => Promise<{ ok: boolean; error?: string }>;
  reorderTowerParty: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  reorderTowerMoves: (
    partyIndex: number,
    fromSlotIndex: number,
    toSlotIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  manageTowerInventory: (
    params: ManageTowerInventoryParams
  ) => Promise<{ ok: boolean; error?: string; coinsEarned?: number; soldItem?: string }>;
  selectTowerEnemy: (
    selection:
      | PvEEnemyTier
      | { laneIndex?: number; tier?: PvEEnemyTier; division?: PvEShopDivision }
  ) => Promise<{ ok: boolean; error?: string }>;
  resolveTowerSpecialNode: (params: {
    laneIndex: number;
    eventOptionId?: string;
  }) => Promise<{ ok: boolean; error?: string; notice?: string }>;
  chooseTowerShopDivision: (division: PvEShopDivision) => Promise<{ ok: boolean; error?: string }>;
  rerollTowerShop: (target?: 'items' | 'special') => Promise<{ ok: boolean; error?: string }>;
  rerollTowerRecruit: () => Promise<{ ok: boolean; error?: string }>;
  rerollTowerStarters: (choiceId: string) => Promise<{ ok: boolean; error?: string }>;
  loadTowerSave: (runId: string) => Promise<{ ok: boolean; error?: string }>;
  pauseTowerRun: () => Promise<{ ok: boolean; error?: string }>;
  deleteTowerSave: (runId: string) => Promise<{ ok: boolean; error?: string }>;
  abandonTowerRun: () => Promise<{ ok: boolean; error?: string }>;
  syncTowerRun: (towerRun: PvERoguelikeRun) => void;
  closeArena: (forfeitIfActive?: boolean) => Promise<void>;
}

async function ensurePvEToken(forceRefresh = false): Promise<string | null> {
  const auth = useAuthStore.getState();
  const currentSession = auth.session;
  if (!forceRefresh && currentSession?.token) {
    return currentSession.token;
  }
  if (!currentSession || currentSession.isGuest || !currentSession.token) {
    const guestSession = await auth.enterGuestMode(forceRefresh);
    return guestSession?.token ?? null;
  }
  return currentSession.token ?? null;
}

function captureLocalPvECachePayload(data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const { dbAvailable, session } = useAuthStore.getState();
  if (!shouldUseLocalBrowserCache({ dbAvailable, session })) return;
  const payload = data as { localCacheSnapshot?: unknown };
  if (isValidLocalPvECacheSnapshot(payload.localCacheSnapshot)) {
    saveTowerLocalCache(payload.localCacheSnapshot);
  }
}

function attachLocalCacheCapture(res: Response): Response {
  const originalJson = res.json.bind(res);
  try {
    Object.defineProperty(res, 'json', {
      configurable: true,
      value: async () => {
        const data = await originalJson();
        captureLocalPvECachePayload(data);
        return data;
      },
    });
  } catch {
    void res
      .clone()
      .json()
      .then((data) => captureLocalPvECachePayload(data))
      .catch(() => {});
  }
  return res;
}

async function pveFetch(
  url: string,
  init: RequestInit = {}
): Promise<Response | null> {
  const token = await ensurePvEToken(false);
  if (!token) return null;

  const buildHeaders = (bearer: string): Record<string, string> => {
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> | undefined),
      Authorization: `Bearer ${bearer}`,
    };
    if (init.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  };

  let res = await fetch(url, {
    ...init,
    headers: buildHeaders(token),
  });

  if (res.status === 401 && useAuthStore.getState().session?.isGuest) {
    const refreshed = await ensurePvEToken(true);
    if (refreshed) {
      res = await fetch(url, {
        ...init,
        headers: buildHeaders(refreshed),
      });
    }
  }

  return attachLocalCacheCapture(res);
}

const PVE_ACTIVE_TAB_KEY = 'gls_pve_active_tab';
const PVE_DAILY_FORMAT_KEY = 'gls_pve_daily_format';

function readStoredPvETab(): PvEMode {
  try {
    const val = window.localStorage.getItem(PVE_ACTIVE_TAB_KEY);
    return val === 'tower' ? 'tower' : 'daily';
  } catch {
    return 'daily';
  }
}

function readStoredDailyFormat(): PvEFormat | null {
  try {
    const val = window.localStorage.getItem(PVE_DAILY_FORMAT_KEY);
    return val === 'singles' || val === 'doubles' ? val : null;
  } catch {
    return null;
  }
}

export const usePvEStore = create<PvEState>((set, get) => ({
  overview: null,
  loading: false,
  starting: false,
  mutatingRun: false,
  error: null,
  activeTab: readStoredPvETab(),
  dailyFormat: readStoredDailyFormat() ?? 'singles',
  activeSession: null,

  setActiveTab: (tab) => {
    try {
      window.localStorage.setItem(PVE_ACTIVE_TAB_KEY, tab);
    } catch {
      // ignora erro de armazenamento
    }
    set({ activeTab: tab, error: null });
  },

  setDailyFormat: (dailyFormat) => {
    try {
      window.localStorage.setItem(PVE_DAILY_FORMAT_KEY, dailyFormat);
    } catch {
      // ignora erro de armazenamento
    }
    set({ dailyFormat, error: null });
  },

  clearError: () => set({ error: null }),

  fetchOverview: async (silent = false) => {
    if (!silent) {
      set({ loading: true, error: null });
    }

    const authState = useAuthStore.getState();
    const useLocalCache = shouldUseLocalBrowserCache({
      dbAvailable: authState.dbAvailable,
      session: authState.session,
    });

    try {
      const cachedSnapshot = useLocalCache ? loadTowerLocalCache() : null;
      const res = cachedSnapshot
        ? await pveFetch('/api/pve/local-cache/restore', {
            method: 'POST',
            body: JSON.stringify({ snapshot: cachedSnapshot }),
          })
        : await pveFetch('/api/pve/overview');
      if (!res) {
        const fallbackOverview = useLocalCache ? loadTowerOverviewFallback() : null;
        if (fallbackOverview && !get().overview) {
          set({ overview: fallbackOverview, loading: false, error: null });
          return;
        }
        set({ error: 'Não foi possível iniciar a sessão da Arena PvE.', loading: false });
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        set({
          loading: false,
          error: data?.error || 'Não foi possível carregar o modo PvE.',
        });
        return;
      }

      const isInitialLoad = get().overview === null;
      const storedDailyFormat = readStoredDailyFormat();
      const nextDailyFormat: PvEFormat = isInitialLoad
        ? storedDailyFormat ??
          (data.dailyChallenge?.format === 'doubles' ? 'doubles' : 'singles')
        : get().dailyFormat;

      const nextOverview = data as PvEOverviewResponse;
      const latestAuth = useAuthStore.getState();
      if (
        shouldUseLocalBrowserCache({
          dbAvailable: latestAuth.dbAvailable,
          session: latestAuth.session,
        })
      ) {
        saveTowerOverviewFallback(nextOverview);
      }

      set({
        overview: nextOverview,
        dailyFormat: nextDailyFormat,
        loading: false,
        error: null,
      });
    } catch {
      const fallbackOverview = useLocalCache ? loadTowerOverviewFallback() : null;
      if (fallbackOverview && !get().overview) {
        set({
          overview: fallbackOverview,
          loading: false,
          error: null,
        });
        return;
      }
      set({
        loading: false,
        error: 'Erro de conexão ao carregar o modo PvE.',
      });
    }
  },

  startBattle: async (params) => {
    set({ starting: true, error: null });
    try {
      const res = await pveFetch('/api/pve/start', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ starting: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.session) {
        const msg = data?.error || 'Não foi possível iniciar a batalha PvE.';
        set({ starting: false, error: msg });
        return { ok: false, error: msg };
      }

      set({
        activeSession: data.session as PvEActiveSession,
        starting: false,
        error: null,
      });
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao iniciar a sala de batalha PvE.';
      set({ starting: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  startTowerRun: async (format, towerMode = 'classic') => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/start', {
        method: 'POST',
        body: JSON.stringify({ format, towerMode }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível iniciar a Torre.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao iniciar a Torre.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  pickTowerChoice: async (params) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/pick', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível registrar sua escolha.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao confirmar Pokémon escolhido.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  pickTowerAugment: async (augmentId) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/augment/pick', {
        method: 'POST',
        body: JSON.stringify({ augmentId }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível confirmar o Augment.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao confirmar o Augment.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  rerollTowerAugmentSlot: async (slotIndex) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/augment/reroll', {
        method: 'POST',
        body: JSON.stringify({ slotIndex }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível trocar a carta de Augment.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao trocar a carta de Augment.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  chooseTowerBranchEvolution: async (params) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/evolve-branch', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível confirmar a evolução escolhida.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao escolher evolução ramificada.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  claimTowerSignatureMove: async (params) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/signature-move', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível reivindicar o golpe assinatura.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true, learnedMove: data.learnedMove };
    } catch {
      const msg = 'Falha de rede ao reivindicar o golpe assinatura.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  buyTowerShop: async (params) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/shop/buy', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível concluir a compra na Loja da Torre.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return {
        ok: true,
        storedPreviousItem: data.storedPreviousItem ?? null,
        purchasedToBag: Boolean(data.purchasedToBag),
        purchasedItem: data.purchasedItem ?? null,
      };
    } catch {
      const msg = 'Falha de rede ao comprar na Loja da Torre.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  resolveTowerSpecialEvent: async (params) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/special-event', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível concluir o evento especial.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves:
                typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return {
        ok: true,
        summary: data.summary ?? undefined,
        eventType: data.eventType ?? undefined,
      };
    } catch {
      const msg = 'Falha de rede ao concluir o evento especial.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  skipTowerRewardStep: async (step) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/reward/skip-step', {
        method: 'POST',
        body: JSON.stringify({ step }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível pular esta etapa.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao pular etapa.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  swapTowerPartyItems: async (fromIndex, toIndex) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/party/swap-items', {
        method: 'POST',
        body: JSON.stringify({ fromIndex, toIndex }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível trocar os itens da equipe.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao trocar os itens da equipe.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  changeTowerMemberEvKit: async (partyIndex, evKitId) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/party/ev-kit', {
        method: 'POST',
        body: JSON.stringify({ partyIndex, evKitId }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível trocar o kit de EVs.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao trocar o kit de EVs.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  changeTowerMemberSp: async (partyIndex, spMap) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/party/sp', {
        method: 'POST',
        body: JSON.stringify({ partyIndex, spMap }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível ajustar os SPs.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao ajustar os SPs.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  changeTowerMemberNature: async (partyIndex, nature) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/party/nature', {
        method: 'POST',
        body: JSON.stringify({ partyIndex, nature }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível trocar a natureza.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao trocar a natureza.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  reorderTowerParty: async (fromIndex, toIndex) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/party/reorder', {
        method: 'POST',
        body: JSON.stringify({ fromIndex, toIndex }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível reordenar a equipe.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao reordenar a equipe.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  reorderTowerMoves: async (partyIndex, fromSlotIndex, toSlotIndex) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/party/reorder-moves', {
        method: 'POST',
        body: JSON.stringify({ partyIndex, fromSlotIndex, toSlotIndex }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível reordenar os golpes.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao reordenar os golpes.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  manageTowerInventory: async (params) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/inventory', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível gerenciar a Mochila de Itens.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return {
        ok: true,
        ...(typeof data.coinsEarned === 'number' ? { coinsEarned: data.coinsEarned } : {}),
        ...(typeof data.soldItem === 'string' ? { soldItem: data.soldItem } : {}),
      };
    } catch {
      const msg = 'Falha de rede ao gerenciar a Mochila de Itens.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  rerollTowerShop: async (target: 'items' | 'special' = 'items') => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/shop/reroll', {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível atualizar a vitrine da loja.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao atualizar a vitrine da loja.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  rerollTowerRecruit: async () => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/recruit/reroll', {
        method: 'POST',
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível atualizar o draft de recrutamento.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao atualizar o draft de recrutamento.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  rerollTowerStarters: async (choiceId) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/starter/reroll', {
        method: 'POST',
        body: JSON.stringify({ choiceId }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível sortear novos iniciais.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao sortear novos iniciais.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  selectTowerEnemy: async (selection) => {
    set({ mutatingRun: true, error: null });
    try {
      const payload =
        typeof selection === 'string'
          ? { tier: selection }
          : {
              laneIndex: selection.laneIndex,
              tier: selection.tier,
              division: selection.division,
            };
      const res = await pveFetch('/api/pve/tower/run/enemy/select', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível selecionar o oponente.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao selecionar o oponente.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  resolveTowerSpecialNode: async ({ laneIndex, eventOptionId }) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/resolve-node', {
        method: 'POST',
        body: JSON.stringify({ laneIndex, eventOptionId }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível resolver esta parada.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true, notice: typeof data.notice === 'string' ? data.notice : undefined };
    } catch {
      const msg = 'Falha de rede ao resolver esta parada.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  chooseTowerShopDivision: async (division) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/shop/division', {
        method: 'POST',
        body: JSON.stringify({ division }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível escolher a divisão da loja.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao escolher a divisão da loja.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  loadTowerSave: async (runId) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/saves/load', {
        method: 'POST',
        body: JSON.stringify({ runId }),
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.towerRun) {
        const msg = data?.error || 'Não foi possível carregar este save da Torre.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: data.towerRun as PvERoguelikeRun,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
        await get().fetchOverview(true);
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao carregar save da Torre.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  pauseTowerRun: async () => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/saves/pause', {
        method: 'POST',
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        const msg = data?.error || 'Não foi possível voltar para a lista de saves.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: null,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao pausar a escalada.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  deleteTowerSave: async (runId) => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch(`/api/pve/tower/saves/${encodeURIComponent(runId)}`, {
        method: 'DELETE',
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        const msg = data?.error || 'Não foi possível apagar este save.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: (data.towerRun as PvERoguelikeRun | null) ?? null,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao apagar o save.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  abandonTowerRun: async () => {
    set({ mutatingRun: true, error: null });
    try {
      const res = await pveFetch('/api/pve/tower/run/abandon', {
        method: 'POST',
      });
      if (!res) {
        const msg = 'Não foi possível iniciar a sessão da Arena PvE.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        const msg = data?.error || 'Não foi possível apagar a escalada.';
        set({ mutatingRun: false, error: msg });
        return { ok: false, error: msg };
      }

      const prevOverview = get().overview;
      if (prevOverview) {
        set({
          overview: {
            ...prevOverview,
            tower: {
              ...prevOverview.tower,
              activeRun: null,
              savedRuns: Array.isArray(data.savedRuns)
                ? (data.savedRuns as PvETowerSaveSummary[])
                : prevOverview.tower.savedRuns,
              maxSaves: typeof data.maxSaves === 'number' ? data.maxSaves : prevOverview.tower.maxSaves,
            },
          },
          mutatingRun: false,
          error: null,
        });
      } else {
        set({ mutatingRun: false, error: null });
      }
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao apagar a escalada.';
      set({ mutatingRun: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  syncTowerRun: (towerRun) => {
    const prevOverview = get().overview;
    if (!prevOverview || !towerRun) return;
    set({
      overview: {
        ...prevOverview,
        tower: {
          ...prevOverview.tower,
          activeRun: towerRun,
        },
      },
    });
  },

  closeArena: async (forfeitIfActive = false) => {
    const session = get().activeSession;

    if (session && forfeitIfActive) {
      try {
        await pveFetch(`/api/pve/sessions/${encodeURIComponent(session.sessionId)}/leave`, {
          method: 'POST',
        });
      } catch {
        // Ignora erro de saída ao fechar o modal
      }
    }

    set({ activeSession: null });
    await get().fetchOverview(true);
  },
}));
