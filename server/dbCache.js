import crypto from 'node:crypto';

const UNAVAILABLE_PG_CODES = new Set([
  '53000', // insufficient_resources (incl. Neon quota exceeded)
  '53100', // disk_full
  '53200', // out_of_memory
  '53300', // too_many_connections
  '53400', // configuration_limit_exceeded
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08003', // connection_does_not_exist
  '08004', // sqlserver_rejected_establishment_of_sqlconnection
  '08006', // connection_failure
  '08007', // transaction_resolution_unknown
]);

const UNAVAILABLE_MESSAGE_PATTERNS = [
  /exceeded the quota/i,
  /quota/i,
  /ECONNREFUSED/i,
  /ENOTFOUND/i,
  /ETIMEDOUT/i,
  /EHOSTUNREACH/i,
  /ECONNRESET/i,
  /connection terminated/i,
  /timeout expired/i,
  /the database system is starting up/i,
  /the database system is shutting down/i,
  /too many clients/i,
  /remaining connection slots are reserved/i,
  /endpoint is disabled/i,
  /compute time quota/i,
];

export function isDatabaseUnavailableError(err) {
  if (!err) return false;
  const code = typeof err.code === 'string' ? err.code : '';
  if (code && (UNAVAILABLE_PG_CODES.has(code) || code.startsWith('08'))) {
    return true;
  }
  const message = typeof err.message === 'string' ? err.message : String(err);
  return UNAVAILABLE_MESSAGE_PATTERNS.some((pattern) => pattern.test(message));
}

export class TtlCache {
  constructor({ maxEntries = 500, nowFn = () => Date.now() } = {}) {
    this.maxEntries = Math.max(16, maxEntries);
    this.nowFn = nowFn;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.nowFn()) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh recency for simple LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs) {
    const ttl = Number(ttlMs);
    if (!Number.isFinite(ttl) || ttl <= 0) {
      this.store.delete(key);
      return;
    }
    const expiresAt = this.nowFn() + ttl;
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    this.store.set(key, { value, expiresAt });
    while (this.store.size > this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  delete(key) {
    return this.store.delete(key);
  }

  deletePrefix(prefix) {
    let removed = 0;
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  clear() {
    this.store.clear();
  }

  get size() {
    return this.store.size;
  }
}

export class DbCircuitBreaker {
  constructor({
    hasPostgres = false,
    forceUnavailable = false,
    retryIntervalMs = 60_000,
    nowFn = () => Date.now(),
  } = {}) {
    this.hasPostgres = Boolean(hasPostgres);
    this.forceUnavailable = Boolean(forceUnavailable);
    this.retryIntervalMs = Math.max(1000, retryIntervalMs);
    this.nowFn = nowFn;
    this.postgresUnavailable = Boolean(forceUnavailable);
    this.lastFailureAt = forceUnavailable ? nowFn() : 0;
    this.lastProbeAt = 0;
  }

  isDbAvailable() {
    if (this.forceUnavailable) return false;
    if (!this.hasPostgres) return true;
    return !this.postgresUnavailable;
  }

  shouldUsePool(pool) {
    return Boolean(pool && this.hasPostgres && !this.forceUnavailable && !this.postgresUnavailable);
  }

  markUnavailable(err) {
    if (!this.hasPostgres && !this.forceUnavailable) return false;
    if (err && !isDatabaseUnavailableError(err)) return false;
    this.postgresUnavailable = true;
    this.lastFailureAt = this.nowFn();
    return true;
  }

  markAvailable() {
    if (this.forceUnavailable) return;
    this.postgresUnavailable = false;
    this.lastFailureAt = 0;
  }

  shouldAttemptRecoveryProbe() {
    if (this.forceUnavailable || !this.hasPostgres || !this.postgresUnavailable) {
      return false;
    }
    const now = this.nowFn();
    const reference = Math.max(this.lastFailureAt, this.lastProbeAt);
    if (now - reference < this.retryIntervalMs) return false;
    this.lastProbeAt = now;
    return true;
  }
}

export function isGuestUserId(userId) {
  return typeof userId === 'string' && /^guest-[a-zA-Z0-9_-]{4,64}$/.test(userId);
}

export function normalizeGuestId(candidate) {
  if (isGuestUserId(candidate)) return candidate;
  return `guest-${crypto.randomBytes(8).toString('hex')}`;
}

export function createGuestToken(guestId, secret, { ttlMs = 7 * 24 * 60 * 60 * 1000, nowMs = Date.now() } = {}) {
  const safeId = normalizeGuestId(guestId);
  const payload = {
    uid: safeId,
    name: 'Convidado',
    iat: nowMs,
    exp: nowMs + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('hex');
  return {
    guestId: safeId,
    token: `guest.${encoded}.${sig}`,
    expiresAt: payload.exp,
  };
}

export function verifyGuestToken(token, secret, nowMs = Date.now()) {
  if (typeof token !== 'string' || !token.startsWith('guest.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, providedSig] = parts;
  if (!encoded || !/^[a-f0-9]{64}$/.test(providedSig)) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('hex');
  const a = Buffer.from(providedSig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || !isGuestUserId(parsed.uid)) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowMs) return null;
    return {
      userId: parsed.uid,
      username: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Convidado',
      expiresAt: parsed.exp,
    };
  } catch {
    return null;
  }
}

export class BoundedMemoryStore {
  constructor(maxEntries = 500) {
    this.maxEntries = Math.max(16, maxEntries);
    this.map = new Map();
  }

  get(key) {
    return this.map.get(key) ?? null;
  }

  set(key, value) {
    if (this.map.has(key)) {
      this.map.delete(key);
    }
    this.map.set(key, value);
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }
}
