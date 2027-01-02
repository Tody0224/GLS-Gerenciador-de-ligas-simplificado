import { create } from 'zustand';
import { AuthSession, UserAccount } from '../domain/models/auth';
import { generateSalt, hashPassword } from '../services/auth/passwordHash';

const USERS_STORAGE_KEY = 'poke-builder-users-v1';
const SESSION_STORAGE_KEY = 'poke-builder-session-v1';
const GUEST_ID_STORAGE_KEY = 'gls-guest-id-v1';

export const DEMO_USER_ID = 'demo-trainer-001';
export const DEMO_USERNAME = 'treinador';
const DEMO_PASSWORD = '1234';

export const DEMO_RIVAL_CYNTHIA_ID = 'demo-trainer-cynthia';
export const DEMO_RIVAL_RED_ID = 'demo-trainer-red';

const SEED_ACCOUNTS: Array<{ id: string; username: string; password: string }> = [
  { id: DEMO_USER_ID, username: DEMO_USERNAME, password: DEMO_PASSWORD },
  { id: DEMO_RIVAL_CYNTHIA_ID, username: 'cynthia', password: DEMO_PASSWORD },
  { id: DEMO_RIVAL_RED_ID, username: 'red', password: DEMO_PASSWORD },
];

function getOrCreateLocalGuestId(): string {
  try {
    const existing = localStorage.getItem(GUEST_ID_STORAGE_KEY);
    if (existing && /^guest-[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const generated = `guest-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    localStorage.setItem(GUEST_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `guest-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function loadStoredUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    let users: UserAccount[] = [];
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        users = parsed;
      }
    }

    let changed = false;
    for (const seed of SEED_ACCOUNTS) {
      const normalized = seed.username.toLowerCase();
      const exists = users.some(
        (u) => (u.normalizedUsername || u.username.toLowerCase()) === normalized || u.id === seed.id
      );
      if (!exists) {
        users.push({
          id: seed.id,
          username: seed.username,
          normalizedUsername: normalized,
          passwordHash: 'seed-hash-1234',
          salt: 'seed-salt',
          createdAt: new Date().toISOString(),
        });
        changed = true;
      }
    }

    if (changed || !raw) {
      saveStoredUsers(users);
    }

    return users;
  } catch {
    return [];
  }
}

function saveStoredUsers(users: UserAccount[]): void {
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch (err) {
    console.warn('Falha ao salvar usuários:', err);
  }
}

function loadStoredSession(): AuthSession | null {
  try {
    const fromLocal = localStorage.getItem(SESSION_STORAGE_KEY);
    if (fromLocal) return JSON.parse(fromLocal) as AuthSession;
    const fromSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (fromSession) return JSON.parse(fromSession) as AuthSession;
    return null;
  } catch {
    return null;
  }
}

function persistSession(session: AuthSession | null, rememberMe = true): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (err) {
    console.warn('Falha ao persistir sessão:', err);
  }
}

async function ensureDemoAccountsExist(currentUsers: UserAccount[]): Promise<UserAccount[]> {
  let next = [...currentUsers];
  let changed = false;

  for (const seed of SEED_ACCOUNTS) {
    const normalized = seed.username.toLowerCase();
    const exists = next.some((u) => u.normalizedUsername === normalized || u.id === seed.id);
    if (!exists) {
      const salt = generateSalt();
      const passwordHash = await hashPassword(seed.password, salt);
      next.push({
        id: seed.id,
        username: seed.username,
        normalizedUsername: normalized,
        passwordHash,
        salt,
        createdAt: new Date().toISOString(),
      });
      changed = true;
    }
  }

  if (changed) {
    saveStoredUsers(next);
  }
  return next;
}

interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface AuthState {
  users: UserAccount[];
  onlineUserIds: string[];
  session: AuthSession | null;
  isReady: boolean;
  dbAvailable: boolean;
  dbStatusChecked: boolean;
  isUserOnline: (userId: string) => boolean;
  checkSystemStatus: () => Promise<boolean>;
  markDbUnavailable: () => void;
  enterGuestMode: (forceRefreshToken?: boolean) => Promise<AuthSession>;
  sendPresenceHeartbeat: () => Promise<void>;
  initAuth: () => Promise<void>;
  syncUsersFromStorage: () => Promise<void>;
  login: (username: string, password: string, rememberMe?: boolean) => Promise<AuthActionResult>;
  register: (
    username: string,
    password: string,
    confirmPassword: string,
    rememberMe?: boolean
  ) => Promise<AuthActionResult>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string
  ) => Promise<AuthActionResult>;
  logout: () => void;
}

const initialSession = loadStoredSession();
let guestSessionInFlight: Promise<AuthSession> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  users: loadStoredUsers(),
  onlineUserIds: initialSession?.userId && !initialSession.isGuest ? [initialSession.userId] : [],
  session: initialSession,
  isReady: false,
  dbAvailable: true,
  dbStatusChecked: false,

  isUserOnline: (userId) => {
    if (!userId) return false;
    const state = get();
    if (state.session?.userId === userId && !state.session.isGuest) return true;
    if (state.onlineUserIds.includes(userId)) return true;
    const matched = state.users.find((u) => u.id === userId);
    return matched?.isOnline === true;
  },

  checkSystemStatus: async () => {
    try {
      const res = await fetch('/api/system/status', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; dbAvailable?: boolean };
        const available = data.dbAvailable !== false;
        set({ dbAvailable: available, dbStatusChecked: true });
        return available;
      }
      if (res.status === 503) {
        set({ dbAvailable: false, dbStatusChecked: true });
        return false;
      }
    } catch {
      // Mantém estado anterior em falhas transitórias de rede
    }
    set((state) => ({ dbStatusChecked: true, dbAvailable: state.dbAvailable }));
    return get().dbAvailable;
  },

  markDbUnavailable: () => {
    const current = get().session;
    set({ dbAvailable: false, dbStatusChecked: true });
    if (!current || !current.isGuest) {
      void get().enterGuestMode();
    }
  },

  enterGuestMode: async (forceRefreshToken = false) => {
    const existing = get().session;
    if (!forceRefreshToken && existing?.isGuest && existing.token?.startsWith('guest.')) {
      return existing;
    }
    if (guestSessionInFlight) {
      return guestSessionInFlight;
    }

    guestSessionInFlight = (async () => {
      const localGuestId =
        existing?.isGuest && existing.userId.startsWith('guest-')
          ? existing.userId
          : getOrCreateLocalGuestId();

      let guestSession: AuthSession = {
        userId: localGuestId,
        username: 'Convidado',
        isGuest: true,
        loggedInAt: new Date().toISOString(),
        token: existing?.isGuest ? existing.token : undefined,
      };

      try {
        const res = await fetch('/api/auth/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guestId: localGuestId }),
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            session?: { userId?: string; username?: string; token?: string };
          };
          if (data.ok && data.session?.userId && data.session?.token) {
            try {
              localStorage.setItem(GUEST_ID_STORAGE_KEY, data.session.userId);
            } catch {
              // ignore storage quota errors
            }
            guestSession = {
              userId: data.session.userId,
              username: data.session.username || 'Convidado',
              isGuest: true,
              loggedInAt: new Date().toISOString(),
              token: data.session.token,
            };
          }
        }
      } catch {
        // Permite modo convidado local mesmo se offline
      }

      persistSession(guestSession, true);
      set({ session: guestSession, onlineUserIds: [] });
      return guestSession;
    })().finally(() => {
      guestSessionInFlight = null;
    });

    return guestSessionInFlight;
  },

  sendPresenceHeartbeat: async () => {
    const { session, dbAvailable } = get();
    if (!dbAvailable || !session?.token || !session?.userId || session.isGuest) return;
    try {
      const res = await fetch('/api/presence/heartbeat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
        cache: 'no-store',
      });
      if (res.status === 503) {
        get().markDbUnavailable();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; onlineUserIds?: unknown };
      if (data.ok && Array.isArray(data.onlineUserIds)) {
        const nextOnlineIds = data.onlineUserIds.filter((id): id is string => typeof id === 'string');
        const nextSet = new Set(nextOnlineIds);
        const currentIds = get().onlineUserIds;
        const idsChanged =
          currentIds.length !== nextOnlineIds.length ||
          nextOnlineIds.some((id, idx) => currentIds[idx] !== id);
        if (idsChanged) {
          set((state) => ({
            onlineUserIds: nextOnlineIds,
            users: state.users.map((u) => ({ ...u, isOnline: nextSet.has(u.id) })),
          }));
        }
      }
    } catch {
      // ignora erro temporário de rede
    }
  },

  initAuth: async () => {
    const existing = loadStoredUsers();
    const updated = await ensureDemoAccountsExist(existing);
    const storedSession = loadStoredSession();
    set({
      users: updated,
      session: storedSession,
      isReady: true,
    });

    const dbAvailable = await get().checkSystemStatus();
    if (!dbAvailable) {
      await get().enterGuestMode();
      return;
    }

    if (storedSession && !storedSession.isGuest) {
      await get().syncUsersFromStorage();
    } else if (storedSession?.isGuest && !storedSession.token?.startsWith('guest.')) {
      await get().enterGuestMode(true);
    }
  },

  syncUsersFromStorage: async () => {
    const { session, dbAvailable } = get();
    if (!dbAvailable || !session || session.isGuest) return;
    const token = session.token;
    try {
      const res = await fetch('/api/users', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.status === 503) {
        get().markDbUnavailable();
        return;
      }
      const data = await res.json();
      if (data.ok && Array.isArray(data.users)) {
        const nextOnlineIds: string[] = Array.isArray(data.onlineUserIds)
          ? data.onlineUserIds.filter((id: unknown): id is string => typeof id === 'string')
          : (data.users as UserAccount[])
              .filter((u) => u.isOnline === true)
              .map((u) => u.id);
        const usersChanged = JSON.stringify(get().users) !== JSON.stringify(data.users);
        const onlineChanged =
          JSON.stringify(get().onlineUserIds) !== JSON.stringify(nextOnlineIds);
        if (usersChanged || onlineChanged) {
          set({ users: data.users, onlineUserIds: nextOnlineIds });
        }
        return;
      }
    } catch {
      // fallback silencioso se offline
    }
  },

  login: async (usernameInput, password, rememberMe = true) => {
    const trimmed = usernameInput.trim();

    if (!trimmed || !password) {
      return { ok: false, error: 'Preencha o nome de usuário e a senha.' };
    }

    if (!get().dbAvailable) {
      return { ok: false, error: 'Este recurso não está disponível no momento.' };
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed, password }),
      });
      const data = await res.json();
      if (res.status === 503 || data?.code === 'DB_UNAVAILABLE') {
        get().markDbUnavailable();
        return { ok: false, error: 'Este recurso não está disponível no momento.' };
      }
      if (data.ok && data.session) {
        const session: AuthSession = {
          userId: data.session.userId,
          username: data.session.username,
          loggedInAt: new Date().toISOString(),
          token: data.session.token,
          isGuest: false,
        };
        persistSession(session, rememberMe);
        set((state) => ({
          session,
          dbAvailable: true,
          dbStatusChecked: true,
          onlineUserIds: Array.from(new Set([...state.onlineUserIds, session.userId])),
        }));
        await get().syncUsersFromStorage();
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Não foi possível autenticar.' };
    } catch {
      return { ok: false, error: 'Não foi possível conectar ao servidor no momento.' };
    }
  },

  register: async (usernameInput, password, confirmPassword, rememberMe = true) => {
    const trimmed = usernameInput.trim();

    if (trimmed.length < 3) {
      return { ok: false, error: 'O nome de usuário deve ter pelo menos 3 caracteres.' };
    }

    if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
      return {
        ok: false,
        error: 'Use apenas letras, números, ponto, hífen ou underline no nome de usuário.',
      };
    }

    if (password.length < 4) {
      return { ok: false, error: 'A senha deve ter pelo menos 4 caracteres.' };
    }

    if (password !== confirmPassword) {
      return { ok: false, error: 'A confirmação de senha não confere.' };
    }

    if (!get().dbAvailable) {
      return { ok: false, error: 'Este recurso não está disponível no momento.' };
    }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed, password }),
      });
      const data = await res.json();
      if (res.status === 503 || data?.code === 'DB_UNAVAILABLE') {
        get().markDbUnavailable();
        return { ok: false, error: 'Este recurso não está disponível no momento.' };
      }
      if (data.ok && data.session) {
        const session: AuthSession = {
          userId: data.session.userId,
          username: data.session.username,
          loggedInAt: new Date().toISOString(),
          token: data.session.token,
          isGuest: false,
        };
        persistSession(session, rememberMe);
        set((state) => ({
          session,
          dbAvailable: true,
          dbStatusChecked: true,
          onlineUserIds: Array.from(new Set([...state.onlineUserIds, session.userId])),
        }));
        await get().syncUsersFromStorage();
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Não foi possível criar a conta.' };
    } catch {
      return { ok: false, error: 'Não foi possível conectar ao servidor no momento.' };
    }
  },

  changePassword: async (currentPassword, newPassword, confirmNewPassword) => {
    const session = get().session;
    if (!session || session.isGuest) {
      return { ok: false, error: 'Nenhuma conta autenticada ativa.' };
    }

    if (!get().dbAvailable) {
      return { ok: false, error: 'Este recurso não está disponível no momento.' };
    }

    if (newPassword.length < 4) {
      return { ok: false, error: 'A nova senha deve ter pelo menos 4 caracteres.' };
    }

    if (newPassword !== confirmNewPassword) {
      return { ok: false, error: 'A confirmação da nova senha não confere.' };
    }

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          userId: session.userId,
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (res.status === 503 || data?.code === 'DB_UNAVAILABLE') {
        get().markDbUnavailable();
        return { ok: false, error: 'Este recurso não está disponível no momento.' };
      }
      if (data.ok) {
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Não foi possível alterar a senha.' };
    } catch {
      return { ok: false, error: 'Não foi possível conectar ao servidor no momento.' };
    }
  },

  logout: () => {
    const session = get().session;
    if (session && !session.isGuest && session.token) {
      void fetch('/api/account-session', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
        keepalive: true,
      }).catch(() => {});
    }
    persistSession(null);
    set((state) => ({
      session: null,
      onlineUserIds: [],
      users: state.users.map((u) => ({ ...u, isOnline: false })),
    }));
  },
}));
