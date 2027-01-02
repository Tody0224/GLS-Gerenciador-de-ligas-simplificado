import express from 'express';
import cors from 'cors';
import compression from 'compression';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  applyOrganizerRegulationUpdate,
  cancelOpenPokemonVotes,
  cancelPokemonVote,
  castPokemonVote,
  clearPokemonVoteHistory,
  deletePokemonVote,
  hasInvalidPokemonVoteTeams,
  mergeTournamentVotes,
  proposePokemonVote,
} from './tournamentPokemonVotes.js';
import {
  propagateTopCutBracket,
  serializeTeamSnapshotToPokePaste,
  ShowdownBridge,
} from './showdownBridge.js';
import { createShowdownLocalServer } from './showdownLocalServer.js';
import { kickTournamentParticipant } from './tournamentKick.js';
import {
  mergePreservedAuctionLineups,
  nominateTournamentAuctionPokemon,
  resolveTournamentAuctionLot,
  resolveTournamentDraftPick,
  startTournamentPokemonAuction,
  startTournamentSnakeDraft,
  submitTournamentAuctionBid,
  submitTournamentAuctionLineup,
  toPublicTournament,
} from './tournamentModes.js';
import {
  startTournamentRandomDoubles,
  updateRandomDoublesParticipantTeam,
} from './randomDoublesTeams.js';
import { UserPresenceTracker } from './userPresence.js';
import { sendJsonWithEtag } from './httpCache.js';
import { PvEManager } from './pve/pveManager.js';
import { getTodayDateKey } from './pve/pveCatalog.js';
import {
  BoundedMemoryStore,
  createGuestToken,
  DbCircuitBreaker,
  isDatabaseUnavailableError,
  isGuestUserId,
  TtlCache,
  verifyGuestToken,
} from './dbCache.js';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const FORCE_DB_UNAVAILABLE = process.env.FORCE_DB_UNAVAILABLE === '1';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const DIST_DIR = path.join(__dirname, '..', 'dist');
const GUEST_TOKEN_SECRET =
  (process.env.GUEST_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const DEMO_USER_ID = 'demo-trainer-001';
const DEMO_USERNAME = 'treinador';
const DEMO_PASSWORD = '1234';
const DEMO_RIVAL_CYNTHIA_ID = 'demo-trainer-cynthia';
const DEMO_RIVAL_RED_ID = 'demo-trainer-red';

process.on('uncaughtException', (err) => {
  console.error('[Process] Exceção não capturada (mantendo servidor ativo):', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Process] Promise rejeitada sem tratamento:', reason);
});

let pool = null;
let pgSchemaInitialized = false;
let recoveryProbeInFlight = false;

const dbCache = new TtlCache({ maxEntries: 250 });
const guestPveProfiles = new BoundedMemoryStore(150);
const guestPveDailyEntries = new BoundedMemoryStore(300);

const dbBreaker = new DbCircuitBreaker({
  hasPostgres: Boolean(DATABASE_URL),
  forceUnavailable: FORCE_DB_UNAVAILABLE,
  retryIntervalMs: 60_000,
});

if (DATABASE_URL && !FORCE_DB_UNAVAILABLE) {
  try {
    const isLocal =
      DATABASE_URL.includes('localhost') ||
      DATABASE_URL.includes('127.0.0.1') ||
      DATABASE_URL.includes('sslmode=disable');

    pool = new Pool({
      connectionString: DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 4,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
    });

    pool.on('error', (err) => {
      console.error('Erro inesperado no pool PostgreSQL:', err);
      if (isDatabaseUnavailableError(err)) {
        dbBreaker.markUnavailable(err);
        dbCache.clear();
      }
    });
  } catch (err) {
    console.warn('[GLS] PostgreSQL não inicializado:', err.message);
    pool = null;
    dbBreaker.markUnavailable(err);
  }
}

function isDbAvailable() {
  return dbBreaker.isDbAvailable();
}

function shouldUsePool() {
  return dbBreaker.shouldUsePool(pool);
}

function triggerBackgroundDbProbe() {
  if (!pool || recoveryProbeInFlight || !dbBreaker.shouldAttemptRecoveryProbe()) {
    return;
  }
  recoveryProbeInFlight = true;
  pool
    .query('SELECT 1')
    .then(async () => {
      dbBreaker.markAvailable();
      if (!pgSchemaInitialized) {
        await initPostgresDatabase();
      }
      dbCache.clear();
      console.log('[GLS] Conexão PostgreSQL restabelecida.');
    })
    .catch((err) => {
      dbBreaker.markUnavailable(err);
    })
    .finally(() => {
      recoveryProbeInFlight = false;
    });
}

function requireDbAvailable(res) {
  if (!isDbAvailable()) {
    triggerBackgroundDbProbe();
    res.status(503).json({
      ok: false,
      code: 'DB_UNAVAILABLE',
      error: 'Este recurso não está disponível no momento.',
    });
    return false;
  }
  return true;
}

function handleDbRouteError(err, res, fallbackMessage, logLabel) {
  if (isDatabaseUnavailableError(err)) {
    dbBreaker.markUnavailable(err);
    dbCache.clear();
    return res.status(503).json({
      ok: false,
      code: 'DB_UNAVAILABLE',
      error: 'Este recurso não está disponível no momento.',
    });
  }
  if (logLabel) {
    console.error(logLabel, err);
  }
  return res.status(500).json({ ok: false, error: fallbackMessage });
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || a.length !== b.length) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordServer(password, salt) {
  const derived = crypto.scryptSync(String(password), String(salt), 64).toString('hex');
  return `scrypt:${derived}`;
}

function verifyPasswordServer(password, salt, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string' || !storedHash) {
    return { valid: false, needsRehash: false };
  }
  if (storedHash.startsWith('scrypt:')) {
    const expectedHex = storedHash.slice('scrypt:'.length);
    const derivedHex = crypto.scryptSync(password, String(salt || ''), 64).toString('hex');
    return { valid: timingSafeHexEqual(derivedHex, expectedHex), needsRehash: false };
  }
  if (storedHash === 'seed-hash-1234') {
    return { valid: timingSafeHexEqual(password, '1234'), needsRehash: true };
  }
  const legacyHash = crypto
    .createHash('sha256')
    .update(`${String(salt || '')}:${password}`, 'utf8')
    .digest('hex');
  return { valid: timingSafeHexEqual(legacyHash, storedHash), needsRehash: true };
}

function generateSaltServer() {
  return crypto.randomBytes(16).toString('hex');
}

function buildConversationId(userAId, userBId) {
  return [userAId, userBId].sort().join('__');
}

function createInitialSeedData() {
  const now = new Date().toISOString();
  const seeds = [
    { id: DEMO_USER_ID, username: DEMO_USERNAME, password: DEMO_PASSWORD },
    { id: DEMO_RIVAL_CYNTHIA_ID, username: 'cynthia', password: DEMO_PASSWORD },
    { id: DEMO_RIVAL_RED_ID, username: 'red', password: DEMO_PASSWORD },
  ];

  const users = seeds.map((s) => {
    const salt = generateSaltServer();
    return {
      id: s.id,
      username: s.username,
      normalizedUsername: s.username.toLowerCase(),
      passwordHash: hashPasswordServer(s.password, salt),
      salt,
      createdAt: now,
    };
  });

  const friendships = [
    {
      id: 'seed-friend-cynthia',
      requesterId: DEMO_RIVAL_CYNTHIA_ID,
      requesterUsername: 'cynthia',
      addresseeId: DEMO_USER_ID,
      addresseeUsername: DEMO_USERNAME,
      status: 'accepted',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-friend-red',
      requesterId: DEMO_RIVAL_RED_ID,
      requesterUsername: 'red',
      addresseeId: DEMO_USER_ID,
      addresseeUsername: DEMO_USERNAME,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const messages = [
    {
      id: 'seed-msg-1',
      conversationId: buildConversationId(DEMO_USER_ID, DEMO_RIVAL_CYNTHIA_ID),
      senderId: DEMO_RIVAL_CYNTHIA_ID,
      senderUsername: 'cynthia',
      recipientId: DEMO_USER_ID,
      text: 'Olá! Bem-vindo ao chat de treinadores. Você pode me enviar mensagens, compartilhar regulações ou convites de campeonato por aqui!',
      createdAt: now,
      readAt: null,
    },
  ];

  const todayKey = getTodayDateKey();
  const pveProfiles = {
    [DEMO_RIVAL_CYNTHIA_ID]: {
      userId: DEMO_RIVAL_CYNTHIA_ID,
      currentStreak: 3,
      bestStreak: 5,
      lastDailyWinDate: todayKey,
      unlockedTowerFloor: 7,
      bestTowerFloor: 6,
      totalWins: 11,
      totalBattles: 14,
      updatedAt: now,
    },
  };
  const pveDailyEntries = {
    [`${DEMO_RIVAL_CYNTHIA_ID}__${todayKey}`]: {
      userId: DEMO_RIVAL_CYNTHIA_ID,
      dateKey: todayKey,
      attemptsUsed: 1,
      completed: true,
      bestScore: 2140,
      bestBreakdown: {
        total: 2140,
        baseWinPoints: 1000,
        remainingBonus: 450,
        turnEfficiencyBonus: 288,
        ownTeamBonus: 261,
        difficultyBonus: 81,
        streakBonus: 60,
      },
      bestTeamSource: 'own',
      bestTurns: 9,
      bestRemainingPokemon: 3,
      updatedAt: now,
    },
  };

  return {
    users,
    friendships,
    messages,
    tournaments: [],
    deletedTournamentIds: [],
    accountSessions: [],
    accountData: {},
    pveProfiles,
    pveDailyEntries,
    bugReports: [],
  };
}

function toPublicUser(u, isOnline = false) {
  return {
    id: u.id,
    username: u.username,
    normalizedUsername: u.normalizedUsername || u.username.toLowerCase(),
    passwordHash: '',
    salt: '',
    createdAt: u.createdAt,
    isOnline: Boolean(isOnline),
  };
}

// ==========================================
// CAMADA DE ARMAZENAMENTO LOCAL (FALLBACK JSON)
// ==========================================
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadLocalDatabase() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialSeedData();
    saveLocalDatabase(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      friendships: Array.isArray(parsed.friendships) ? parsed.friendships : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
      deletedTournamentIds: Array.isArray(parsed.deletedTournamentIds) ? parsed.deletedTournamentIds : [],
      accountSessions: Array.isArray(parsed.accountSessions) ? parsed.accountSessions : [],
      accountData: parsed.accountData && typeof parsed.accountData === 'object' ? parsed.accountData : {},
      pveProfiles: parsed.pveProfiles && typeof parsed.pveProfiles === 'object' ? parsed.pveProfiles : {},
      pveDailyEntries: parsed.pveDailyEntries && typeof parsed.pveDailyEntries === 'object' ? parsed.pveDailyEntries : {},
      bugReports: Array.isArray(parsed.bugReports) ? parsed.bugReports : [],
    };
  } catch (err) {
    console.error('Erro ao ler db.json, recriando banco local:', err);
    const initial = createInitialSeedData();
    saveLocalDatabase(initial);
    return initial;
  }
}

function saveLocalDatabase(db) {
  ensureDataDir();
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

// ==========================================
// INICIALIZAÇÃO POSTGRESQL (NEON / SUPABASE)
// ==========================================
async function initPostgresDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS gls_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      normalized_username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gls_friendships (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,
      requester_username TEXT NOT NULL,
      addressee_id TEXT NOT NULL,
      addressee_username TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gls_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      sender_username TEXT NOT NULL,
      recipient_id TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      attachment JSONB NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      read_at TIMESTAMPTZ NULL
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gls_tournaments (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS gls_deleted_tournaments (
      id TEXT PRIMARY KEY,
      deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gls_account_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE TABLE IF NOT EXISTS gls_account_data (
      user_id TEXT PRIMARY KEY,
      revision INTEGER NOT NULL,
      data JSONB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS gls_pve_profiles (
      user_id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS gls_pve_daily_entries (
      user_id TEXT NOT NULL,
      date_key TEXT NOT NULL,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, date_key)
    );
    CREATE TABLE IF NOT EXISTS gls_bug_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NULL,
      username TEXT NOT NULL,
      category TEXT NOT NULL,
      area TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      images JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'recebido',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_gls_account_sessions_expires_at ON gls_account_sessions (expires_at);
    CREATE INDEX IF NOT EXISTS idx_gls_account_sessions_user_id ON gls_account_sessions (user_id);
    CREATE INDEX IF NOT EXISTS idx_gls_friendships_requester ON gls_friendships (requester_id);
    CREATE INDEX IF NOT EXISTS idx_gls_friendships_addressee ON gls_friendships (addressee_id);
    CREATE INDEX IF NOT EXISTS idx_gls_friendships_requester_status ON gls_friendships (requester_id, status);
    CREATE INDEX IF NOT EXISTS idx_gls_friendships_addressee_status ON gls_friendships (addressee_id, status);
    CREATE INDEX IF NOT EXISTS idx_gls_messages_sender ON gls_messages (sender_id);
    CREATE INDEX IF NOT EXISTS idx_gls_messages_conv_created ON gls_messages (conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_gls_messages_recipient_unread ON gls_messages (recipient_id) WHERE read_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_gls_tournaments_updated_at ON gls_tournaments (updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gls_pve_daily_date_key ON gls_pve_daily_entries (date_key);
    CREATE INDEX IF NOT EXISTS idx_gls_bug_reports_created_at ON gls_bug_reports (created_at DESC);
  `);

  await pool.query('DELETE FROM gls_account_sessions WHERE expires_at < NOW()');
  pgSchemaInitialized = true;

  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM gls_users');
  if (rows[0].total === 0) {
    const seed = createInitialSeedData();

    for (const u of seed.users) {
      await pool.query(
        `INSERT INTO gls_users (id, username, normalized_username, password_hash, salt, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO NOTHING`,
        [u.id, u.username, u.normalizedUsername, u.passwordHash, u.salt, u.createdAt]
      );
    }

    for (const f of seed.friendships) {
      await pool.query(
        `INSERT INTO gls_friendships (id, requester_id, requester_username, addressee_id, addressee_username, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          f.id,
          f.requesterId,
          f.requesterUsername,
          f.addresseeId,
          f.addresseeUsername,
          f.status,
          f.createdAt,
          f.updatedAt,
        ]
      );
    }

    for (const m of seed.messages) {
      await pool.query(
        `INSERT INTO gls_messages (id, conversation_id, sender_id, sender_username, recipient_id, text, attachment, created_at, read_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          m.id,
          m.conversationId,
          m.senderId,
          m.senderUsername,
          m.recipientId,
          m.text,
          m.attachment ? JSON.stringify(m.attachment) : null,
          m.createdAt,
          m.readAt,
        ]
      );
    }
  }
}

function mapPgFriendship(row) {
  return {
    id: row.id,
    requesterId: row.requester_id,
    requesterUsername: row.requester_username,
    addresseeId: row.addressee_id,
    addresseeUsername: row.addressee_username,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapPgMessage(row) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderUsername: row.sender_username,
    recipientId: row.recipient_id,
    text: row.text || '',
    ...(row.attachment ? { attachment: row.attachment } : {}),
    createdAt: new Date(row.created_at).toISOString(),
    readAt: row.read_at ? new Date(row.read_at).toISOString() : null,
  };
}

const app = express();
app.set('trust proxy', 1);
const presenceTracker = new UserPresenceTracker();

const rateLimitBuckets = new Map();
function checkRateLimit(req, bucketKey, maxRequests, windowMs) {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const key = `${bucketKey}:${clientIp}`;
  const now = Date.now();
  const existing = rateLimitBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    if (rateLimitBuckets.size > 1000) {
      for (const [k, v] of rateLimitBuckets.entries()) {
        if (now >= v.resetAt) rateLimitBuckets.delete(k);
      }
    }
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

app.use(
  cors((req, callback) => {
    const origin = req.get('Origin');
    if (!origin) {
      return callback(null, { origin: false });
    }
    try {
      const originUrl = new URL(origin);
      const hostHeader = (req.get('X-Forwarded-Host') || req.get('Host') || '')
        .split(',')[0]
        .trim();
      const sameHost = Boolean(hostHeader) && originUrl.host === hostHeader;
      const isLocal = originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1';
      const rawAppUrl = (process.env.APP_URL || '').trim();
      let matchesAppUrl = false;
      if (rawAppUrl) {
        try {
          matchesAppUrl = originUrl.origin === new URL(rawAppUrl).origin;
        } catch {
          matchesAppUrl = false;
        }
      }
      if (sameHost || isLocal || matchesAppUrl) {
        return callback(null, { origin: true });
      }
    } catch {
      // Origin inválida
    }
    return callback(null, { origin: false });
  })
);
app.use(compression({ threshold: 1024 }));

app.get(['/healthz', '/api/health'], (_req, res) => {
  const mem = process.memoryUsage();
  const dbAvailable = isDbAvailable();
  if (!dbAvailable) {
    triggerBackgroundDbProbe();
  }
  res.status(200).json({
    ok: true,
    status: 'up',
    dbAvailable,
    storage: shouldUsePool() ? 'postgres' : DATABASE_URL ? 'unavailable' : 'local-json',
    rssMB: Math.round(mem.rss / 1024 / 1024),
    heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
    showdownMode: 'official-smogon (sim3.psim.us)',
    showdownBridgeConnected: Boolean(showdownBridge?.connected),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/system/status', (_req, res) => {
  const dbAvailable = isDbAvailable();
  if (!dbAvailable) {
    triggerBackgroundDbProbe();
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ ok: true, dbAvailable });
});

const itemSpriteCache = new BoundedMemoryStore(80);

app.get('/api/item-sprite/:filename', async (req, res) => {
  const rawName = String(req.params.filename || '').trim().toLowerCase();
  const slug = rawName.endsWith('.png') ? rawName.slice(0, -4) : rawName;
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) {
    return res.status(400).end();
  }
  const cached = itemSpriteCache.get(slug);
  if (cached) {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.send(cached);
  }
  const upstreamUrls = [
    `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/items/${slug}.png`,
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`,
  ];
  for (const url of upstreamUrls) {
    try {
      const upstream = await fetch(url);
      if (!upstream.ok) continue;
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length < 32) continue;
      itemSpriteCache.set(slug, buf);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      return res.send(buf);
    } catch {
      // tenta próximo espelho
    }
  }
  return res.status(404).end();
});

app.use(express.json({ limit: '10mb' }));

app.post('/api/auth/guest', (req, res) => {
  const requestedId = typeof req.body?.guestId === 'string' ? req.body.guestId.trim() : '';
  const issued = createGuestToken(requestedId, GUEST_TOKEN_SECRET);
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    ok: true,
    session: {
      userId: issued.guestId,
      username: 'Convidado',
      isGuest: true,
      token: issued.token,
    },
  });
});

async function createAccountToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  if (shouldUsePool()) {
    await pool.query('INSERT INTO gls_account_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, userId, expiresAt]);
  } else {
    const db = loadLocalDatabase();
    db.accountSessions = db.accountSessions.filter((session) => session.expiresAt > new Date().toISOString());
    db.accountSessions.push({ tokenHash, userId, expiresAt });
    saveLocalDatabase(db);
  }
  dbCache.set(`session:${tokenHash}`, userId, 60_000);
  return token;
}

async function accountUser(req, { allowGuest = false } = {}) {
  const rawAuth = req.get('Authorization') || '';
  if (rawAuth.startsWith('Bearer guest.')) {
    if (!allowGuest) return null;
    const guest = verifyGuestToken(rawAuth.slice('Bearer '.length).trim(), GUEST_TOKEN_SECRET);
    return guest?.userId ?? null;
  }

  const match = /^Bearer ([a-f0-9]{64})$/.exec(rawAuth);
  if (!match) return null;
  if (!isDbAvailable()) return null;

  const hash = crypto.createHash('sha256').update(match[1]).digest('hex');
  const cacheKey = `session:${hash}`;
  const cachedUserId = dbCache.get(cacheKey);
  if (cachedUserId !== undefined) {
    return cachedUserId;
  }

  if (shouldUsePool()) {
    try {
      const { rows } = await pool.query(
        'SELECT user_id FROM gls_account_sessions WHERE token_hash = $1 AND expires_at > NOW()',
        [hash]
      );
      const userId = rows[0]?.user_id ?? null;
      dbCache.set(cacheKey, userId, userId ? 60_000 : 10_000);
      return userId;
    } catch (err) {
      if (isDatabaseUnavailableError(err)) {
        dbBreaker.markUnavailable(err);
        dbCache.clear();
        return null;
      }
      throw err;
    }
  }
  const session = loadLocalDatabase().accountSessions.find((item) => item.tokenHash === hash && item.expiresAt > new Date().toISOString());
  const userId = session?.userId ?? null;
  dbCache.set(cacheKey, userId, userId ? 30_000 : 5_000);
  return userId;
}

app.delete('/api/account-session', async (req, res) => {
  try {
    if (!isDbAvailable()) {
      return res.json({ ok: true });
    }
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Sessão inválida ou expirada.' });
    const token = req.get('Authorization').slice('Bearer '.length);
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    dbCache.delete(`session:${hash}`);
    if (shouldUsePool()) {
      await pool.query('DELETE FROM gls_account_sessions WHERE token_hash = $1', [hash]);
    } else {
      const db = loadLocalDatabase();
      db.accountSessions = db.accountSessions.filter((session) => session.tokenHash !== hash);
      saveLocalDatabase(db);
    }
    presenceTracker.markOffline(userId);
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao encerrar sessão da conta.', 'Erro ao encerrar sessão da conta:');
  }
});

app.post('/api/presence/heartbeat', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Sessão inválida ou expirada.' });
    presenceTracker.markOnline(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, userId, onlineUserIds: presenceTracker.getOnlineUserIds() });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao atualizar presença.', 'Erro em POST /api/presence/heartbeat:');
  }
});

app.post('/api/presence/offline', async (req, res) => {
  try {
    if (!isDbAvailable()) return res.json({ ok: true });
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Sessão inválida ou expirada.' });
    presenceTracker.markOffline(userId);
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao encerrar presença.', 'Erro em POST /api/presence/offline:');
  }
});

app.get('/api/account-data', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para sincronizar seus dados.' });
    presenceTracker.markOnline(userId);
    const cacheKey = `account_data:${userId}`;
    const cached = dbCache.get(cacheKey);
    if (cached !== undefined) {
      return res.json({ ok: true, revision: cached.revision, data: cached.data });
    }
    if (shouldUsePool()) {
      const { rows } = await pool.query('SELECT revision, data FROM gls_account_data WHERE user_id = $1', [userId]);
      const payload = { revision: rows[0]?.revision ?? 0, data: rows[0]?.data ?? { teams: {}, regulations: {} } };
      dbCache.set(cacheKey, payload, 30_000);
      return res.json({ ok: true, ...payload });
    }
    const saved = loadLocalDatabase().accountData[userId];
    const payload = { revision: saved?.revision ?? 0, data: saved?.data ?? { teams: {}, regulations: {} } };
    dbCache.set(cacheKey, payload, 30_000);
    return res.json({ ok: true, ...payload });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao carregar dados da conta.', 'Erro ao carregar dados da conta:');
  }
});

app.put('/api/account-data', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para sincronizar seus dados.' });
    presenceTracker.markOnline(userId);
    const { revision, data } = req.body ?? {};
    if (!Number.isSafeInteger(revision) || revision < 0 || !data || typeof data !== 'object' ||
        !data.teams || typeof data.teams !== 'object' || Array.isArray(data.teams) ||
        !data.regulations || typeof data.regulations !== 'object' || Array.isArray(data.regulations)) {
      return res.status(400).json({ ok: false, error: 'Dados da conta inválidos.' });
    }
    for (const entries of [data.teams, data.regulations]) {
      for (const [id, value] of Object.entries(entries)) {
        if (value !== null && (!value || typeof value !== 'object' || Array.isArray(value) || value.id !== id || value.ownerUserId !== userId)) {
          return res.status(400).json({ ok: false, error: 'Dados da conta inválidos.' });
        }
      }
    }
    const cacheKey = `account_data:${userId}`;
    if (shouldUsePool()) {
      if (revision !== 0) {
        const updated = await pool.query(
          'UPDATE gls_account_data SET revision = revision + 1, data = $3::jsonb WHERE user_id = $1 AND revision = $2 RETURNING revision',
          [userId, revision, JSON.stringify(data)]
        );
        if (!updated.rows.length) {
          dbCache.delete(cacheKey);
          return res.status(409).json({ ok: false, error: 'Dados alterados em outro dispositivo.' });
        }
        const nextRev = updated.rows[0].revision;
        dbCache.set(cacheKey, { revision: nextRev, data }, 30_000);
        return res.json({ ok: true, revision: nextRev });
      }
      const { rows } = await pool.query(
        `INSERT INTO gls_account_data (user_id, revision, data)
         SELECT $1, 1, $3::jsonb WHERE $2 = 0
         ON CONFLICT (user_id) DO UPDATE SET revision = gls_account_data.revision + 1, data = EXCLUDED.data
         WHERE gls_account_data.revision = $2
         RETURNING revision`,
        [userId, revision, JSON.stringify(data)]
      );
      if (!rows.length) {
        dbCache.delete(cacheKey);
        return res.status(409).json({ ok: false, error: 'Dados alterados em outro dispositivo.' });
      }
      const nextRev = rows[0].revision;
      dbCache.set(cacheKey, { revision: nextRev, data }, 30_000);
      return res.json({ ok: true, revision: nextRev });
    }
    const db = loadLocalDatabase();
    const current = db.accountData[userId];
    if ((current?.revision ?? 0) !== revision) {
      dbCache.delete(cacheKey);
      return res.status(409).json({ ok: false, error: 'Dados alterados em outro dispositivo.' });
    }
    const nextRev = revision + 1;
    db.accountData[userId] = { revision: nextRev, data };
    saveLocalDatabase(db);
    dbCache.set(cacheKey, { revision: nextRev, data }, 30_000);
    return res.json({ ok: true, revision: nextRev });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao salvar dados da conta.', 'Erro ao salvar dados da conta:');
  }
});

// ==========================================
// USUÁRIOS & AUTENTICAÇÃO
// ==========================================
app.get('/api/users', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (callerId) {
      presenceTracker.markOnline(callerId);
    }
    res.setHeader('Cache-Control', 'no-store');
    const onlineUserIds = presenceTracker.getOnlineUserIds();
    const onlineSet = new Set(onlineUserIds);

    let baseUsers = dbCache.get('users:all');
    if (baseUsers === undefined) {
      if (shouldUsePool()) {
        const { rows } = await pool.query(
          'SELECT id, username, normalized_username, created_at FROM gls_users ORDER BY username ASC'
        );
        baseUsers = rows.map((r) => ({
          id: r.id,
          username: r.username,
          normalizedUsername: r.normalized_username,
          passwordHash: '',
          salt: '',
          createdAt: new Date(r.created_at).toISOString(),
        }));
      } else {
        const db = loadLocalDatabase();
        baseUsers = db.users
          .map((u) => toPublicUser(u, false))
          .sort((a, b) => a.username.localeCompare(b.username));
      }
      dbCache.set('users:all', baseUsers, 15_000);
    }

    const users = baseUsers.map((u) => ({
      ...u,
      isOnline: onlineSet.has(u.id),
    }));
    return sendJsonWithEtag(req, res, { ok: true, users, onlineUserIds });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro interno ao buscar usuários.', 'Erro em GET /api/users:');
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    if (!checkRateLimit(req, 'auth:register', 20, 10 * 60 * 1000)) {
      return res.status(429).json({ ok: false, error: 'Muitas tentativas em sequência. Aguarde alguns minutos.' });
    }
    const { username, password } = req.body ?? {};
    const trimmed = typeof username === 'string' ? username.trim() : '';
    const normalized = trimmed.toLowerCase();

    if (trimmed.length < 3) {
      return res.status(400).json({
        ok: false,
        error: 'O nome de usuário deve ter pelo menos 3 caracteres.',
      });
    }

    if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
      return res.status(400).json({
        ok: false,
        error: 'Use apenas letras, números, ponto, hífen ou underline no nome de usuário.',
      });
    }

    if (typeof password !== 'string' || password.length < 4) {
      return res.status(400).json({
        ok: false,
        error: 'A senha deve ter pelo menos 4 caracteres.',
      });
    }

    const salt = generateSaltServer();
    const passwordHash = hashPasswordServer(password, salt);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    if (shouldUsePool()) {
      const existing = await pool.query(
        'SELECT id FROM gls_users WHERE normalized_username = $1 LIMIT 1',
        [normalized]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({
          ok: false,
          error: 'Este nome de usuário já está em uso.',
        });
      }

      await pool.query(
        `INSERT INTO gls_users (id, username, normalized_username, password_hash, salt, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, trimmed, normalized, passwordHash, salt, createdAt]
      );

      dbCache.delete('users:all');
      const token = await createAccountToken(id);
      presenceTracker.markOnline(id);

      return res.status(201).json({
        ok: true,
        session: { userId: id, username: trimmed, token },
        user: {
          id,
          username: trimmed,
          normalizedUsername: normalized,
          passwordHash: '',
          salt: '',
          createdAt,
          isOnline: true,
        },
      });
    }

    const db = loadLocalDatabase();
    if (db.users.some((u) => (u.normalizedUsername || u.username.toLowerCase()) === normalized)) {
      return res.status(409).json({
        ok: false,
        error: 'Este nome de usuário já está em uso.',
      });
    }

    const newUser = {
      id,
      username: trimmed,
      normalizedUsername: normalized,
      passwordHash,
      salt,
      createdAt,
    };

    db.users.unshift(newUser);
    saveLocalDatabase(db);
    dbCache.delete('users:all');

    const token = await createAccountToken(newUser.id);
    presenceTracker.markOnline(newUser.id);

    return res.status(201).json({
      ok: true,
      session: { userId: newUser.id, username: newUser.username, token },
      user: toPublicUser(newUser, true),
    });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro interno ao criar conta.', 'Erro em POST /api/auth/register:');
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    if (!checkRateLimit(req, 'auth:login', 30, 5 * 60 * 1000)) {
      return res.status(429).json({ ok: false, error: 'Muitas tentativas de entrada. Aguarde alguns minutos.' });
    }
    const { username, password } = req.body ?? {};
    const trimmed = typeof username === 'string' ? username.trim() : '';
    const normalized = trimmed.toLowerCase();

    if (!trimmed || typeof password !== 'string' || !password) {
      return res.status(400).json({
        ok: false,
        error: 'Preencha o nome de usuário e a senha.',
      });
    }

    let user = null;

    if (shouldUsePool()) {
      const { rows } = await pool.query(
        'SELECT id, username, password_hash, salt FROM gls_users WHERE normalized_username = $1 LIMIT 1',
        [normalized]
      );
      if (rows.length > 0) {
        user = {
          id: rows[0].id,
          username: rows[0].username,
          passwordHash: rows[0].password_hash,
          salt: rows[0].salt,
        };
      }
    } else {
      const db = loadLocalDatabase();
      user =
        db.users.find(
          (u) => (u.normalizedUsername || u.username.toLowerCase()) === normalized
        ) || null;
    }

    if (!user) {
      return res.status(404).json({
        ok: false,
        error: 'Usuário não encontrado. Verifique o nome ou crie uma conta.',
      });
    }

    const verified = verifyPasswordServer(password, user.salt, user.passwordHash);
    if (!verified.valid) {
      return res.status(401).json({
        ok: false,
        error: 'Senha incorreta. Tente novamente.',
      });
    }

    if (verified.needsRehash) {
      const upgradedSalt = generateSaltServer();
      const upgradedHash = hashPasswordServer(password, upgradedSalt);
      if (shouldUsePool()) {
        await pool.query(
          'UPDATE gls_users SET salt = $1, password_hash = $2 WHERE id = $3',
          [upgradedSalt, upgradedHash, user.id]
        );
      } else {
        const db = loadLocalDatabase();
        const idx = db.users.findIndex((u) => u.id === user.id);
        if (idx !== -1) {
          db.users[idx] = { ...db.users[idx], salt: upgradedSalt, passwordHash: upgradedHash };
          saveLocalDatabase(db);
        }
      }
    }

    const token = await createAccountToken(user.id);
    presenceTracker.markOnline(user.id);

    return res.json({
      ok: true,
      session: { userId: user.id, username: user.username, token },
    });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro interno ao autenticar.', 'Erro em POST /api/auth/login:');
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    if (!checkRateLimit(req, 'auth:change-password', 15, 10 * 60 * 1000)) {
      return res.status(429).json({ ok: false, error: 'Muitas tentativas em sequência. Aguarde alguns minutos.' });
    }
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre novamente para alterar sua senha.' });
    }
    const { userId, currentPassword, newPassword } = req.body ?? {};
    if (userId && userId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado para alterar senha de outra conta.' });
    }

    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({ ok: false, error: 'Dados incompletos para alterar senha.' });
    }

    if (newPassword.length < 4) {
      return res.status(400).json({
        ok: false,
        error: 'A nova senha deve ter pelo menos 4 caracteres.',
      });
    }

    if (shouldUsePool()) {
      const { rows } = await pool.query(
        'SELECT id, password_hash, salt FROM gls_users WHERE id = $1 LIMIT 1',
        [callerId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'Conta de usuário não encontrada.' });
      }

      const user = rows[0];
      const verified = verifyPasswordServer(currentPassword, user.salt, user.password_hash);
      if (!verified.valid) {
        return res.status(401).json({ ok: false, error: 'A senha atual está incorreta.' });
      }

      const newSalt = generateSaltServer();
      const newHash = hashPasswordServer(newPassword, newSalt);
      await pool.query(
        'UPDATE gls_users SET salt = $1, password_hash = $2 WHERE id = $3',
        [newSalt, newHash, callerId]
      );

      return res.json({ ok: true });
    }

    const db = loadLocalDatabase();
    const userIndex = db.users.findIndex((u) => u.id === callerId);
    if (userIndex === -1) {
      return res.status(404).json({ ok: false, error: 'Conta de usuário não encontrada.' });
    }

    const user = db.users[userIndex];
    const verified = verifyPasswordServer(currentPassword, user.salt, user.passwordHash);
    if (!verified.valid) {
      return res.status(401).json({ ok: false, error: 'A senha atual está incorreta.' });
    }

    const newSalt = generateSaltServer();
    const newHash = hashPasswordServer(newPassword, newSalt);
    db.users[userIndex] = { ...user, salt: newSalt, passwordHash: newHash };
    saveLocalDatabase(db);

    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro interno ao alterar senha.', 'Erro em POST /api/auth/change-password:');
  }
});

// ==========================================
// AMIZADES & SOLICITAÇÕES
// ==========================================
function invalidateFriendshipCaches() {
  dbCache.deletePrefix('friendships:');
  dbCache.deletePrefix('friendIds:');
}

app.get('/api/friendships/:userId', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para ver amizades.' });
    }
    const { userId } = req.params;
    if (callerId !== userId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado às amizades de outro treinador.' });
    }
    const cacheKey = `friendships:${userId}`;
    const cached = dbCache.get(cacheKey);
    if (cached !== undefined) {
      return res.json({ ok: true, friendships: cached });
    }

    if (shouldUsePool()) {
      const { rows } = await pool.query(
        `SELECT * FROM gls_friendships
         WHERE requester_id = $1 OR addressee_id = $1
         ORDER BY updated_at DESC`,
        [userId]
      );
      const friendships = rows.map(mapPgFriendship);
      dbCache.set(cacheKey, friendships, 10_000);
      return res.json({ ok: true, friendships });
    }

    const db = loadLocalDatabase();
    const friendships = db.friendships.filter(
      (f) => f.requesterId === userId || f.addresseeId === userId
    );
    dbCache.set(cacheKey, friendships, 10_000);
    return res.json({ ok: true, friendships });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao carregar amizades.', 'Erro em GET /api/friendships:');
  }
});

app.post('/api/friendships/request', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para adicionar amigos.' });
    }
    presenceTracker.markOnline(callerId);
    const { requesterId: bodyRequesterId, targetUsername } = req.body ?? {};
    if (bodyRequesterId && bodyRequesterId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Solicitação de amizade inválida.' });
    }
    const requesterId = callerId;
    const trimmed = typeof targetUsername === 'string' ? targetUsername.trim() : '';

    if (!trimmed) {
      return res.status(400).json({ ok: false, error: 'Digite o nome de usuário do treinador.' });
    }

    const normalizedTarget = trimmed.toLowerCase();
    const now = new Date().toISOString();

    if (shouldUsePool()) {
      const reqRes = await pool.query(
        'SELECT id, username, normalized_username FROM gls_users WHERE id = $1 LIMIT 1',
        [requesterId]
      );
      if (reqRes.rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'Sua sessão é inválida. Faça login novamente.' });
      }
      const requester = reqRes.rows[0];

      if (normalizedTarget === requester.normalized_username) {
        return res.status(400).json({ ok: false, error: 'Você não pode adicionar a si mesmo.' });
      }

      const targetRes = await pool.query(
        'SELECT id, username FROM gls_users WHERE normalized_username = $1 LIMIT 1',
        [normalizedTarget]
      );
      if (targetRes.rows.length === 0) {
        return res.status(404).json({
          ok: false,
          error: `Treinador "${trimmed}" não encontrado. Confira se ele já criou uma conta.`,
        });
      }
      const targetUser = targetRes.rows[0];

      const existingRes = await pool.query(
        `SELECT * FROM gls_friendships
         WHERE (requester_id = $1 AND addressee_id = $2)
            OR (requester_id = $2 AND addressee_id = $1)
         LIMIT 1`,
        [requester.id, targetUser.id]
      );

      if (existingRes.rows.length > 0) {
        const existing = existingRes.rows[0];

        if (existing.status === 'accepted') {
          return res.status(400).json({
            ok: false,
            error: `Você e ${targetUser.username} já são amigos!`,
          });
        }

        if (existing.status === 'pending') {
          if (existing.requester_id === requester.id) {
            return res.status(400).json({
              ok: false,
              error: `Você já enviou uma solicitação pendente para ${targetUser.username}.`,
            });
          }

          await pool.query(
            `UPDATE gls_friendships SET status = 'accepted', updated_at = $1 WHERE id = $2`,
            [now, existing.id]
          );
          invalidateFriendshipCaches();
          return res.json({
            ok: true,
            message: `Solicitação de ${targetUser.username} aceita! Vocês agora são amigos.`,
          });
        }

        await pool.query(
          `UPDATE gls_friendships
           SET requester_id = $1, requester_username = $2,
               addressee_id = $3, addressee_username = $4,
               status = 'pending', updated_at = $5
           WHERE id = $6`,
          [requester.id, requester.username, targetUser.id, targetUser.username, now, existing.id]
        );
        invalidateFriendshipCaches();
        return res.json({
          ok: true,
          message: `Solicitação de amizade enviada para ${targetUser.username}!`,
        });
      }

      await pool.query(
        `INSERT INTO gls_friendships (id, requester_id, requester_username, addressee_id, addressee_username, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)`,
        [
          crypto.randomUUID(),
          requester.id,
          requester.username,
          targetUser.id,
          targetUser.username,
          now,
          now,
        ]
      );
      invalidateFriendshipCaches();

      return res.status(201).json({
        ok: true,
        message: `Solicitação de amizade enviada para ${targetUser.username}!`,
      });
    }

    const db = loadLocalDatabase();
    const requester = db.users.find((u) => u.id === requesterId);
    if (!requester) {
      return res.status(404).json({ ok: false, error: 'Sua sessão é inválida. Faça login novamente.' });
    }

    if (normalizedTarget === (requester.normalizedUsername || requester.username.toLowerCase())) {
      return res.status(400).json({ ok: false, error: 'Você não pode adicionar a si mesmo.' });
    }

    const targetUser = db.users.find(
      (u) => (u.normalizedUsername || u.username.toLowerCase()) === normalizedTarget
    );

    if (!targetUser) {
      return res.status(404).json({
        ok: false,
        error: `Treinador "${trimmed}" não encontrado. Confira se ele já criou uma conta.`,
      });
    }

    const existingIndex = db.friendships.findIndex(
      (f) =>
        (f.requesterId === requester.id && f.addresseeId === targetUser.id) ||
        (f.requesterId === targetUser.id && f.addresseeId === requester.id)
    );

    if (existingIndex !== -1) {
      const existing = db.friendships[existingIndex];

      if (existing.status === 'accepted') {
        return res.status(400).json({
          ok: false,
          error: `Você e ${targetUser.username} já são amigos!`,
        });
      }

      if (existing.status === 'pending') {
        if (existing.requesterId === requester.id) {
          return res.status(400).json({
            ok: false,
            error: `Você já enviou uma solicitação pendente para ${targetUser.username}.`,
          });
        }

        db.friendships[existingIndex] = { ...existing, status: 'accepted', updatedAt: now };
        saveLocalDatabase(db);
        invalidateFriendshipCaches();
        return res.json({
          ok: true,
          message: `Solicitação de ${targetUser.username} aceita! Vocês agora são amigos.`,
        });
      }

      db.friendships[existingIndex] = {
        ...existing,
        requesterId: requester.id,
        requesterUsername: requester.username,
        addresseeId: targetUser.id,
        addresseeUsername: targetUser.username,
        status: 'pending',
        updatedAt: now,
      };
      saveLocalDatabase(db);
      invalidateFriendshipCaches();
      return res.json({
        ok: true,
        message: `Solicitação de amizade enviada para ${targetUser.username}!`,
      });
    }

    db.friendships.unshift({
      id: crypto.randomUUID(),
      requesterId: requester.id,
      requesterUsername: requester.username,
      addresseeId: targetUser.id,
      addresseeUsername: targetUser.username,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    saveLocalDatabase(db);
    invalidateFriendshipCaches();

    return res.status(201).json({
      ok: true,
      message: `Solicitação de amizade enviada para ${targetUser.username}!`,
    });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao enviar solicitação.', 'Erro em POST /api/friendships/request:');
  }
});

app.post('/api/friendships/:id/accept', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para aceitar solicitações.' });
    }
    const { id } = req.params;
    const now = new Date().toISOString();

    if (shouldUsePool()) {
      const { rows } = await pool.query(
        'SELECT addressee_id FROM gls_friendships WHERE id = $1 LIMIT 1',
        [id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'Solicitação não encontrada.' });
      }
      if (rows[0].addressee_id !== callerId) {
        return res.status(403).json({ ok: false, error: 'Apenas quem recebeu o convite pode aceitar.' });
      }
      await pool.query(
        `UPDATE gls_friendships SET status = 'accepted', updated_at = $1 WHERE id = $2`,
        [now, id]
      );
      invalidateFriendshipCaches();
      return res.json({ ok: true });
    }

    const db = loadLocalDatabase();
    const idx = db.friendships.findIndex((f) => f.id === id);
    if (idx === -1) {
      return res.status(404).json({ ok: false, error: 'Solicitação não encontrada.' });
    }
    if (db.friendships[idx].addresseeId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Apenas quem recebeu o convite pode aceitar.' });
    }

    db.friendships[idx] = { ...db.friendships[idx], status: 'accepted', updatedAt: now };
    saveLocalDatabase(db);
    invalidateFriendshipCaches();
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao aceitar solicitação.', 'Erro em accept friendship:');
  }
});

app.post('/api/friendships/:id/decline', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para recusar solicitações.' });
    }
    if (shouldUsePool()) {
      const { rows } = await pool.query(
        'SELECT requester_id, addressee_id FROM gls_friendships WHERE id = $1 LIMIT 1',
        [req.params.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'Solicitação não encontrada.' });
      }
      if (rows[0].addressee_id !== callerId && rows[0].requester_id !== callerId) {
        return res.status(403).json({ ok: false, error: 'Acesso negado a esta solicitação.' });
      }
      await pool.query('DELETE FROM gls_friendships WHERE id = $1', [req.params.id]);
      invalidateFriendshipCaches();
      return res.json({ ok: true });
    }
    const db = loadLocalDatabase();
    const existing = db.friendships.find((f) => f.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Solicitação não encontrada.' });
    }
    if (existing.addresseeId !== callerId && existing.requesterId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado a esta solicitação.' });
    }
    db.friendships = db.friendships.filter((f) => f.id !== req.params.id);
    saveLocalDatabase(db);
    invalidateFriendshipCaches();
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao recusar solicitação.', 'Erro em decline friendship:');
  }
});

app.post('/api/friendships/:id/cancel', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para cancelar solicitações.' });
    }
    if (shouldUsePool()) {
      const { rows } = await pool.query(
        'SELECT requester_id, addressee_id FROM gls_friendships WHERE id = $1 LIMIT 1',
        [req.params.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'Solicitação não encontrada.' });
      }
      if (rows[0].requester_id !== callerId && rows[0].addressee_id !== callerId) {
        return res.status(403).json({ ok: false, error: 'Acesso negado a esta solicitação.' });
      }
      await pool.query('DELETE FROM gls_friendships WHERE id = $1', [req.params.id]);
      invalidateFriendshipCaches();
      return res.json({ ok: true });
    }
    const db = loadLocalDatabase();
    const existing = db.friendships.find((f) => f.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Solicitação não encontrada.' });
    }
    if (existing.requesterId !== callerId && existing.addresseeId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado a esta solicitação.' });
    }
    db.friendships = db.friendships.filter((f) => f.id !== req.params.id);
    saveLocalDatabase(db);
    invalidateFriendshipCaches();
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao cancelar solicitação.', 'Erro em cancel friendship:');
  }
});

app.delete('/api/friendships/:id', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para gerenciar amizades.' });
    }
    if (shouldUsePool()) {
      const { rows } = await pool.query(
        'SELECT requester_id, addressee_id FROM gls_friendships WHERE id = $1 LIMIT 1',
        [req.params.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'Amizade não encontrada.' });
      }
      if (rows[0].requester_id !== callerId && rows[0].addressee_id !== callerId) {
        return res.status(403).json({ ok: false, error: 'Acesso negado a esta amizade.' });
      }
      await pool.query('DELETE FROM gls_friendships WHERE id = $1', [req.params.id]);
      invalidateFriendshipCaches();
      return res.json({ ok: true });
    }
    const db = loadLocalDatabase();
    const existing = db.friendships.find((f) => f.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Amizade não encontrada.' });
    }
    if (existing.requesterId !== callerId && existing.addresseeId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado a esta amizade.' });
    }
    db.friendships = db.friendships.filter((f) => f.id !== req.params.id);
    saveLocalDatabase(db);
    invalidateFriendshipCaches();
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao remover amigo.', 'Erro em delete friendship:');
  }
});

// ==========================================
// MENSAGENS & CHAT
// ==========================================
app.get('/api/messages/:userId', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para ver mensagens.' });
    }
    const { userId } = req.params;
    if (callerId !== userId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado às mensagens de outro treinador.' });
    }
    const cacheKey = `messages:${userId}`;
    const cached = dbCache.get(cacheKey);
    if (cached !== undefined) {
      return res.json({ ok: true, messages: cached });
    }

    if (shouldUsePool()) {
      const { rows } = await pool.query(
        `SELECT * FROM gls_messages
         WHERE sender_id = $1 OR recipient_id = $1
         ORDER BY created_at ASC`,
        [userId]
      );
      const messages = rows.map(mapPgMessage);
      dbCache.set(cacheKey, messages, 6_000);
      return res.json({ ok: true, messages });
    }

    const db = loadLocalDatabase();
    const messages = db.messages
      .filter((m) => m.senderId === userId || m.recipientId === userId)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    dbCache.set(cacheKey, messages, 6_000);
    return res.json({ ok: true, messages });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao carregar mensagens.', 'Erro em GET /api/messages:');
  }
});

app.post('/api/messages', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para enviar mensagens.' });
    }
    presenceTracker.markOnline(callerId);
    const { senderId: bodySenderId, senderUsername, recipientId, text, attachment } = req.body ?? {};
    if (bodySenderId && bodySenderId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Remetente inválido para esta sessão.' });
    }
    const senderId = callerId;
    const trimmed = typeof text === 'string' ? text.trim().slice(0, 4000) : '';

    if (!recipientId || typeof recipientId !== 'string') {
      return res.status(400).json({ ok: false, error: 'Destinatário inválido.' });
    }

    if (!trimmed && !attachment) {
      return res.status(400).json({ ok: false, error: 'Digite uma mensagem antes de enviar.' });
    }

    const id = crypto.randomUUID();
    const conversationId = buildConversationId(senderId, recipientId);
    const createdAt = new Date().toISOString();

    if (shouldUsePool()) {
      const friendCheck = await pool.query(
        `SELECT id FROM gls_friendships
         WHERE status = 'accepted'
           AND ((requester_id = $1 AND addressee_id = $2)
             OR (requester_id = $2 AND addressee_id = $1))
         LIMIT 1`,
        [senderId, recipientId]
      );

      if (friendCheck.rows.length === 0) {
        return res.status(403).json({
          ok: false,
          error: 'Vocês precisam ser amigos para trocar mensagens.',
        });
      }

      const senderRes = await pool.query('SELECT username FROM gls_users WHERE id = $1 LIMIT 1', [
        senderId,
      ]);
      const resolvedUsername = senderRes.rows[0]?.username || senderUsername || 'Treinador';

      await pool.query(
        `INSERT INTO gls_messages (id, conversation_id, sender_id, sender_username, recipient_id, text, attachment, created_at, read_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL)`,
        [
          id,
          conversationId,
          senderId,
          resolvedUsername,
          recipientId,
          trimmed,
          attachment ? JSON.stringify(attachment) : null,
          createdAt,
        ]
      );

      dbCache.delete(`messages:${senderId}`);
      dbCache.delete(`messages:${recipientId}`);
      return res.status(201).json({
        ok: true,
        message: {
          id,
          conversationId,
          senderId,
          senderUsername: resolvedUsername,
          recipientId,
          text: trimmed,
          ...(attachment ? { attachment } : {}),
          createdAt,
          readAt: null,
        },
      });
    }

    const db = loadLocalDatabase();
    const isFriend = db.friendships.some(
      (f) =>
        f.status === 'accepted' &&
        ((f.requesterId === senderId && f.addresseeId === recipientId) ||
          (f.requesterId === recipientId && f.addresseeId === senderId))
    );

    if (!isFriend) {
      return res.status(403).json({
        ok: false,
        error: 'Vocês precisam ser amigos para trocar mensagens.',
      });
    }

    const sender = db.users.find((u) => u.id === senderId);
    const newMsg = {
      id,
      conversationId,
      senderId,
      senderUsername: sender?.username || senderUsername || 'Treinador',
      recipientId,
      text: trimmed,
      ...(attachment ? { attachment } : {}),
      createdAt,
      readAt: null,
    };

    db.messages.push(newMsg);
    saveLocalDatabase(db);
    dbCache.delete(`messages:${senderId}`);
    dbCache.delete(`messages:${recipientId}`);

    return res.status(201).json({ ok: true, message: newMsg });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao enviar mensagem.', 'Erro em POST /api/messages:');
  }
});

app.post('/api/messages/read', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para atualizar mensagens.' });
    }
    const { userId: bodyUserId, friendUserId } = req.body ?? {};
    if (bodyUserId && bodyUserId !== callerId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado.' });
    }
    const userId = callerId;
    if (!friendUserId || typeof friendUserId !== 'string') {
      return res.status(400).json({ ok: false, error: 'Parâmetros inválidos.' });
    }

    const convId = buildConversationId(userId, friendUserId);
    const now = new Date().toISOString();

    if (shouldUsePool()) {
      await pool.query(
        `UPDATE gls_messages SET read_at = $1
         WHERE conversation_id = $2 AND recipient_id = $3 AND read_at IS NULL`,
        [now, convId, userId]
      );
      dbCache.delete(`messages:${userId}`);
      dbCache.delete(`messages:${friendUserId}`);
      return res.json({ ok: true });
    }

    const db = loadLocalDatabase();
    let changed = false;
    db.messages = db.messages.map((m) => {
      if (m.conversationId === convId && m.recipientId === userId && !m.readAt) {
        changed = true;
        return { ...m, readAt: now };
      }
      return m;
    });

    if (changed) saveLocalDatabase(db);
    dbCache.delete(`messages:${userId}`);
    dbCache.delete(`messages:${friendUserId}`);
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao marcar mensagens como lidas.', 'Erro em POST /api/messages/read:');
  }
});

app.delete('/api/messages/:userId/:friendUserId', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para limpar conversas.' });
    }
    if (callerId !== req.params.userId) {
      return res.status(403).json({ ok: false, error: 'Acesso negado à conversa de outro treinador.' });
    }
    const convId = buildConversationId(callerId, req.params.friendUserId);

    if (shouldUsePool()) {
      await pool.query('DELETE FROM gls_messages WHERE conversation_id = $1', [convId]);
      dbCache.delete(`messages:${callerId}`);
      dbCache.delete(`messages:${req.params.friendUserId}`);
      return res.json({ ok: true });
    }

    const db = loadLocalDatabase();
    db.messages = db.messages.filter((m) => m.conversationId !== convId);
    saveLocalDatabase(db);
    dbCache.delete(`messages:${callerId}`);
    dbCache.delete(`messages:${req.params.friendUserId}`);
    return res.json({ ok: true });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao limpar conversa.', 'Erro em DELETE /api/messages:');
  }
});

// ==========================================
// CAMPEONATOS (SINCRONIZAÇÃO DE CONVITES E PARTIDAS)
// ==========================================
async function updateTournamentAtomically(tournamentId, update) {
  tournamentReadCache.delete(tournamentId);
  dbCache.delete('tournaments:list');
  if (shouldUsePool()) {
    const client = await pool.connect();
    let transactionStarted = false;
    try {
      await client.query('BEGIN');
      transactionStarted = true;
      const { rows } = await client.query(
        'SELECT data FROM gls_tournaments WHERE id = $1 FOR UPDATE',
        [tournamentId]
      );
      if (!rows.length) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return { ok: false, status: 404, error: 'Campeonato não encontrado.' };
      }

      const tournament = rows[0].data;
      const result = update(tournament);
      if (!result.ok) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return result;
      }
      await client.query(
        'UPDATE gls_tournaments SET data = $2::jsonb, updated_at = NOW() WHERE id = $1',
        [tournamentId, JSON.stringify(tournament)]
      );
      await client.query('COMMIT');
      transactionStarted = false;
      return result;
    } catch (err) {
      if (transactionStarted) await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  const db = loadLocalDatabase();
  const tournament = db.tournaments.find((item) => item.id === tournamentId);
  if (!tournament) {
    return { ok: false, status: 404, error: 'Campeonato não encontrado.' };
  }
  const result = update(tournament);
  if (!result.ok) return result;
  saveLocalDatabase(db);
  return result;
}

app.get('/api/tournaments', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    res.setHeader('Cache-Control', 'no-store');
    const callerId = await accountUser(req);
    const viewerUserId = callerId || null;

    let rawTournaments = dbCache.get('tournaments:list');
    if (rawTournaments === undefined) {
      if (shouldUsePool()) {
        const { rows } = await pool.query(
          `SELECT t.data
           FROM gls_tournaments t
           WHERE NOT EXISTS (
             SELECT 1 FROM gls_deleted_tournaments d WHERE d.id = t.id
           )
           ORDER BY t.updated_at DESC`
        );
        rawTournaments = rows.map((r) => r.data).filter(Boolean);
      } else {
        const db = loadLocalDatabase();
        const deletedSet = new Set(
          Array.isArray(db.deletedTournamentIds) ? db.deletedTournamentIds : []
        );
        rawTournaments = db.tournaments.filter(
          (tournament) => tournament && !deletedSet.has(tournament.id)
        );
      }
      dbCache.set('tournaments:list', rawTournaments, 8_000);
    }

    return sendJsonWithEtag(req, res, {
      ok: true,
      tournaments: rawTournaments.map((tournament) =>
        toPublicTournament(
          tournament,
          viewerUserId,
          showdownBridge.getLiveTournamentMatchRoomMap(tournament.id)
        )
      ),
    });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao carregar campeonatos.', 'Erro em GET /api/tournaments:');
  }
});

app.post('/api/tournaments/:id/pokemon-proposals', async (req, res) => {
  try {
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para criar propostas.' });
    const { pokemonId, action } = req.body ?? {};
    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      proposePokemonVote(tournament, userId, pokemonId, action)
    );
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, userId) });
  } catch (err) {
    console.error('Erro ao criar proposta de Pokémon:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao criar proposta de Pokémon.' });
  }
});

app.post('/api/tournaments/:id/pokemon-proposals/:proposalId/vote', async (req, res) => {
  try {
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para votar.' });
    const { choice } = req.body ?? {};
    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      castPokemonVote(tournament, userId, req.params.proposalId, choice)
    );
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, userId) });
  } catch (err) {
    console.error('Erro ao registrar voto de Pokémon:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao registrar voto de Pokémon.' });
  }
});

app.post('/api/tournaments/:id/pokemon-proposals/clear-history', async (req, res) => {
  try {
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para apagar o histórico.' });
    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      clearPokemonVoteHistory(tournament, userId)
    );
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, userId) });
  } catch (err) {
    console.error('Erro ao apagar histórico de propostas de Pokémon:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao apagar histórico de propostas.' });
  }
});

app.post('/api/tournaments/:id/pokemon-proposals/:proposalId/delete', async (req, res) => {
  try {
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para excluir propostas.' });
    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      deletePokemonVote(tournament, userId, req.params.proposalId)
    );
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, userId) });
  } catch (err) {
    console.error('Erro ao excluir proposta de Pokémon:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao excluir proposta.' });
  }
});

app.post('/api/tournaments/:id/pokemon-proposals/:proposalId/cancel', async (req, res) => {
  try {
    const userId = await accountUser(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Entre novamente para cancelar propostas.' });
    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      cancelPokemonVote(tournament, userId, req.params.proposalId)
    );
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, userId) });
  } catch (err) {
    console.error('Erro ao cancelar proposta de Pokémon:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao cancelar proposta.' });
  }
});

app.post('/api/tournaments/:id/draft-pick', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para enviar um pick.' });
  }
  const { id } = req.params;
  const { userId: bodyUserId, pokemonId } = req.body ?? {};
  if (bodyUserId && bodyUserId !== callerId) {
    return res.status(403).json({ ok: false, error: 'Identidade inválida para enviar o pick.' });
  }
  if (!Number.isInteger(pokemonId)) {
    return res.status(400).json({ ok: false, error: 'Dados do pick inválidos.' });
  }

  try {
    const result = await updateTournamentAtomically(id, (tournament) =>
      resolveTournamentDraftPick(tournament, callerId, pokemonId)
    );
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível registrar o pick.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/draft-pick:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao registrar pick do draft.' });
  }
});

app.post('/api/tournaments/:id/start-draft', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para iniciar o draft.' });
  }
  const { id } = req.params;
  const { organizerUserId: bodyOrganizerId, eligiblePokemonIds } = req.body ?? {};
  if (bodyOrganizerId && bodyOrganizerId !== callerId) {
    return res.status(403).json({ ok: false, error: 'Apenas o organizador autenticado pode iniciar o draft.' });
  }

  try {
    const result = await updateTournamentAtomically(id, (tournament) => {
      const started = startTournamentSnakeDraft(tournament, callerId, eligiblePokemonIds);
      if (started.ok) cancelOpenPokemonVotes(tournament);
      return started;
    });
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível iniciar o Draft Snake.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/start-draft:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao iniciar o Draft Snake.' });
  }
});

app.post('/api/tournaments/:id/start-auction', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para iniciar o leilão.' });
  }
  const { id } = req.params;
  const { organizerUserId: bodyOrganizerId, eligiblePokemonIds } = req.body ?? {};
  if (bodyOrganizerId && bodyOrganizerId !== callerId) {
    return res.status(403).json({ ok: false, error: 'Apenas o organizador autenticado pode iniciar o leilão.' });
  }

  try {
    const result = await updateTournamentAtomically(id, (tournament) => {
      const started = startTournamentPokemonAuction(tournament, callerId, eligiblePokemonIds);
      if (started.ok) cancelOpenPokemonVotes(tournament);
      return started;
    });
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível iniciar o leilão.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/start-auction:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao iniciar o leilão.' });
  }
});

app.post('/api/tournaments/:id/start-random-doubles', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({
        ok: false,
        error: 'Entre na sua conta para iniciar o campeonato.',
      });
    }

    const { id } = req.params;
    const rawCatalog = Array.isArray(req.body?.catalogEntries) ? req.body.catalogEntries : [];
    const catalogEntries = rawCatalog
      .slice(0, 2000)
      .map((entry) => ({
        id: Number(entry?.id),
        name: typeof entry?.name === 'string' ? entry.name.slice(0, 80) : '',
      }))
      .filter((entry) => Number.isInteger(entry.id) && entry.id > 0 && entry.name);

    const result = await updateTournamentAtomically(id, (tournament) => {
      const started = startTournamentRandomDoubles(tournament, callerId, { catalogEntries });
      if (started.ok) cancelOpenPokemonVotes(tournament);
      return started;
    });

    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível iniciar o Random Doubles.',
      });
    }

    return res.json({
      ok: true,
      tournament: toPublicTournament(
        result.tournament,
        callerId,
        showdownBridge.getLiveTournamentMatchRoomMap(id)
      ),
    });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/start-random-doubles:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao iniciar o Random Doubles.' });
  }
});

app.post('/api/tournaments/:id/random-doubles-team', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({
        ok: false,
        error: 'Entre na sua conta para editar sua equipe.',
      });
    }

    const { id } = req.params;
    const incomingTeam = req.body?.teamSnapshot;

    const result = await updateTournamentAtomically(id, (tournament) =>
      updateRandomDoublesParticipantTeam({
        tournament,
        userId: callerId,
        teamSnapshot: incomingTeam,
        serializeTeamSnapshot: serializeTeamSnapshotToPokePaste,
      })
    );

    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível salvar os ajustes da equipe.',
      });
    }

    return res.json({
      ok: true,
      tournament: toPublicTournament(
        result.tournament,
        callerId,
        showdownBridge.getLiveTournamentMatchRoomMap(id)
      ),
    });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/random-doubles-team:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao salvar a equipe do Random Doubles.' });
  }
});

app.post('/api/tournaments/:id/auction-nomination', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para indicar um Pokémon.' });
  }
  const { id } = req.params;
  const { userId: bodyUserId, pokemonId, openingBid } = req.body ?? {};
  if (bodyUserId && bodyUserId !== callerId) {
    return res.status(403).json({ ok: false, error: 'Identidade inválida para indicação.' });
  }
  if (!Number.isInteger(pokemonId) || !Number.isInteger(openingBid)) {
    return res.status(400).json({ ok: false, error: 'Dados da indicação inválidos.' });
  }

  try {
    const result = await updateTournamentAtomically(id, (tournament) =>
      nominateTournamentAuctionPokemon(tournament, callerId, pokemonId, openingBid)
    );
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível registrar a indicação.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/auction-nomination:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao registrar a indicação.' });
  }
});

app.post('/api/tournaments/:id/auction-bid', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para dar um lance.' });
  }
  const { id } = req.params;
  const { userId: bodyUserId, amount } = req.body ?? {};
  if (bodyUserId && bodyUserId !== callerId) {
    return res.status(403).json({ ok: false, error: 'Identidade inválida para lance.' });
  }
  if (!Number.isInteger(amount)) {
    return res.status(400).json({ ok: false, error: 'Dados do lance inválidos.' });
  }

  try {
    const result = await updateTournamentAtomically(id, (tournament) =>
      submitTournamentAuctionBid(tournament, callerId, amount)
    );
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível registrar o lance.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/auction-bid:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao registrar o lance.' });
  }
});

app.post('/api/tournaments/:id/resolve-auction', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para atualizar o leilão.' });
  }
  try {
    const result = await updateTournamentAtomically(req.params.id, (tournament) => {
      const isAllowed =
        tournament.organizerUserId === callerId ||
        (Array.isArray(tournament.participants) &&
          tournament.participants.some((p) => p.userId === callerId));
      if (!isAllowed) {
        return { ok: false, status: 403, error: 'Apenas participantes podem resolver o lote do leilão.' };
      }
      return resolveTournamentAuctionLot(tournament);
    });
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível encerrar o lote.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/resolve-auction:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao encerrar o lote.' });
  }
});

app.post('/api/tournaments/:id/auction-lineup', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para salvar a seleção.' });
  }
  const { id } = req.params;
  const { userId: bodyUserId, matchId, selectedPokemonIds, activePokemonIds } = req.body ?? {};
  if (bodyUserId && bodyUserId !== callerId) {
    return res.status(403).json({ ok: false, error: 'Identidade inválida para seleção.' });
  }
  if (typeof matchId !== 'string' || !matchId) {
    return res.status(400).json({ ok: false, error: 'Dados da seleção inválidos.' });
  }

  try {
    const result = await updateTournamentAtomically(id, (tournament) =>
      submitTournamentAuctionLineup(
        tournament,
        callerId,
        matchId,
        selectedPokemonIds,
        activePokemonIds
      )
    );
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível salvar a seleção da partida.',
      });
    }
    return res.json({ ok: true, tournament: toPublicTournament(result.tournament, callerId) });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/auction-lineup:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao salvar a seleção da partida.' });
  }
});

app.post('/api/tournaments/:id/kick', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para gerenciar participantes.' });
    }
    const { targetUserId } = req.body ?? {};
    if (typeof targetUserId !== 'string' || !targetUserId.trim()) {
      return res.status(400).json({ ok: false, error: 'Participante inválido.' });
    }

    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      kickTournamentParticipant(tournament, callerId, targetUserId.trim(), {
        propagateTopCutBracket,
      })
    );

    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível expulsar o participante.',
      });
    }

    return res.json({
      ok: true,
      mode: result.mode,
      tournament: toPublicTournament(result.tournament, callerId),
    });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/kick:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao expulsar participante.' });
  }
});

app.post('/api/tournaments/:id/regulation', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({
        ok: false,
        error: 'Entre na sua conta para editar a regulação do campeonato.',
      });
    }
    const { regulation } = req.body ?? {};
    const result = await updateTournamentAtomically(req.params.id, (tournament) =>
      applyOrganizerRegulationUpdate(tournament, callerId, regulation)
    );
    if (!result.ok) {
      return res.status(result.status ?? 400).json({
        ok: false,
        error: result.error ?? 'Não foi possível atualizar a regulação do campeonato.',
      });
    }
    return res.json({
      ok: true,
      tournament: toPublicTournament(result.tournament, callerId),
    });
  } catch (err) {
    console.error('Erro em POST /api/tournaments/:id/regulation:', err);
    return res.status(500).json({
      ok: false,
      error: 'Erro ao atualizar a regulação do campeonato.',
    });
  }
});

function canUserMutateTournament(existing, incoming, callerId) {
  if (!existing) {
    return incoming?.organizerUserId === callerId;
  }
  if (existing.organizerUserId === callerId) return true;
  const inExisting =
    Array.isArray(existing.participants) &&
    existing.participants.some((p) => p?.userId === callerId);
  const joiningViaInvite =
    existing.status === 'inscricoes_abertas' &&
    Array.isArray(incoming?.participants) &&
    incoming.participants.some((p) => p?.userId === callerId);
  return inExisting || joiningViaInvite;
}

app.put('/api/tournaments/:id', async (req, res) => {
  if (!requireDbAvailable(res)) return;
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para salvar campeonatos.' });
  }
  tournamentReadCache.delete(req.params.id);
  dbCache.delete('tournaments:list');
  try {
    const { id } = req.params;
    const { tournament } = req.body ?? {};
    if (!tournament || tournament.id !== id) {
      return res.status(400).json({ ok: false, error: 'Dados do campeonato inválidos.' });
    }

    if (shouldUsePool()) {
      const client = await pool.connect();
      let transactionStarted = false;
      let savedTournament = tournament;
      try {
        await client.query('BEGIN');
        transactionStarted = true;
        const deletedCheck = await client.query(
          'SELECT id FROM gls_deleted_tournaments WHERE id = $1',
          [id]
        );
        if (deletedCheck.rows.length > 0) {
          await client.query('ROLLBACK');
          transactionStarted = false;
          return res.status(410).json({
            ok: false,
            deleted: true,
            error: 'Este campeonato foi excluído permanentemente.',
          });
        }
        const { rows } = await client.query(
          'SELECT data FROM gls_tournaments WHERE id = $1 FOR UPDATE',
          [id]
        );
        const existing = rows.length ? rows[0].data : null;
        if (!canUserMutateTournament(existing, tournament, callerId)) {
          await client.query('ROLLBACK');
          transactionStarted = false;
          return res.status(403).json({
            ok: false,
            error: 'Sem permissão para modificar este campeonato.',
          });
        }
        if (
          existing &&
          ((existing.format === 'snake_draft' &&
            existing.draft?.status === 'in_progress') ||
            (existing.format === 'pokemon_auction' &&
              existing.pokemonAuction?.status === 'in_progress'))
        ) {
          savedTournament = existing;
        } else {
          const safeIncoming = existing
            ? { ...tournament, organizerUserId: existing.organizerUserId }
            : { ...tournament, organizerUserId: callerId };
          savedTournament = mergeTournamentVotes(mergePreservedAuctionLineups(
            safeIncoming,
            existing
          ), existing);
          if (existing && existing.status === 'inscricoes_abertas' &&
              savedTournament.status === 'suico_em_andamento' &&
              hasInvalidPokemonVoteTeams(savedTournament)) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return res.status(409).json({ ok: false, error: 'Há equipes incompatíveis com os Pokémon banidos por votação.' });
          }
          await client.query(
            `INSERT INTO gls_tournaments (id, data, updated_at)
             VALUES ($1, $2::jsonb, NOW())
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
            [id, JSON.stringify(savedTournament)]
          );
        }
        await client.query('COMMIT');
        transactionStarted = false;
      } catch (err) {
        if (transactionStarted) await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
      return res.json({
        ok: true,
        tournament: toPublicTournament(
          savedTournament,
          callerId,
          showdownBridge.getLiveTournamentMatchRoomMap(id)
        ),
      });
    }

    const db = loadLocalDatabase();
    if (Array.isArray(db.deletedTournamentIds) && db.deletedTournamentIds.includes(id)) {
      return res.status(410).json({
        ok: false,
        deleted: true,
        error: 'Este campeonato foi excluído permanentemente.',
      });
    }
    const idx = db.tournaments.findIndex((t) => t.id === id);
    const existing = idx !== -1 ? db.tournaments[idx] : null;
    if (!canUserMutateTournament(existing, tournament, callerId)) {
      return res.status(403).json({
        ok: false,
        error: 'Sem permissão para modificar este campeonato.',
      });
    }
    if (
      existing &&
      ((existing.format === 'snake_draft' &&
        existing.draft?.status === 'in_progress') ||
        (existing.format === 'pokemon_auction' &&
          existing.pokemonAuction?.status === 'in_progress'))
    ) {
      return res.json({
        ok: true,
        tournament: toPublicTournament(
          existing,
          callerId,
          showdownBridge.getLiveTournamentMatchRoomMap(id)
        ),
      });
    } else if (!existing) {
      db.tournaments.unshift(mergeTournamentVotes({ ...tournament, organizerUserId: callerId }, null));
    } else {
      const safeIncoming = { ...tournament, organizerUserId: existing.organizerUserId };
      const merged = mergeTournamentVotes(
        mergePreservedAuctionLineups(safeIncoming, existing),
        existing
      );
      if (existing.status === 'inscricoes_abertas' &&
          merged.status === 'suico_em_andamento' && hasInvalidPokemonVoteTeams(merged)) {
        return res.status(409).json({ ok: false, error: 'Há equipes incompatíveis com os Pokémon banidos por votação.' });
      }
      db.tournaments[idx] = merged;
    }
    saveLocalDatabase(db);
    return res.json({
      ok: true,
      tournament: toPublicTournament(
        idx === -1 ? db.tournaments[0] : db.tournaments[idx],
        callerId,
        showdownBridge.getLiveTournamentMatchRoomMap(id)
      ),
    });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao salvar campeonato.', 'Erro em PUT /api/tournaments:');
  }
});

// ==========================================
// INTEGRAÇÃO POKÉMON SHOWDOWN (ARENA EM MODAL)
// ==========================================
const showdownBridge = new ShowdownBridge({
  updateTournamentAtomically,
});

const showdownLocalServer = createShowdownLocalServer({
  onBattleCreated: (info) => {
    tournamentReadCache.clear();
    showdownBridge.handleLocalBattleCreated(info);
  },
  onBattleWin: async (info) => {
    await showdownBridge.handleLocalBattleWin(info);
    tournamentReadCache.clear();
  },
  getFallbackTeamForNick: (userid) => showdownBridge.getFallbackTeamForNick(userid),
});

showdownBridge.showdownLocalServer = showdownLocalServer;

showdownLocalServer.registerExpressRoutes(app);

const tournamentReadCache = new Map();
const TOURNAMENT_READ_CACHE_TTL_MS = 1500;

async function loadTournamentAndMatch(tournamentId, matchId) {
  const now = Date.now();
  const cached = tournamentReadCache.get(tournamentId);
  let tournament = null;

  if (cached && now - cached.cachedAt < TOURNAMENT_READ_CACHE_TTL_MS) {
    tournament = cached.tournament;
  } else {
    if (shouldUsePool()) {
      const { rows } = await pool.query('SELECT data FROM gls_tournaments WHERE id = $1', [
        tournamentId,
      ]);
      tournament = rows[0]?.data ?? null;
    } else {
      const db = loadLocalDatabase();
      tournament = db.tournaments.find((t) => t.id === tournamentId) ?? null;
    }
    if (tournament) {
      tournamentReadCache.set(tournamentId, { tournament, cachedAt: now });
      if (tournamentReadCache.size > 32) {
        const oldestKey = tournamentReadCache.keys().next().value;
        if (oldestKey) tournamentReadCache.delete(oldestKey);
      }
    }
  }

  if (!tournament) return { tournament: null, match: null };
  const match = (tournament.matches || []).find((m) => m.id === matchId) ?? null;
  return { tournament, match };
}

app.post('/api/tournaments/:id/matches/:matchId/battle/prepare', async (req, res) => {
  try {
    const { id, matchId } = req.params;
    const authUserId = await accountUser(req);
    const bodyUserId = typeof req.body?.userId === 'string' ? req.body.userId : '';
    const userId = authUserId || bodyUserId;
    const mode = req.body?.mode === 'spectate' ? 'spectate' : 'player';

    if (!userId && mode !== 'spectate') {
      return res.status(401).json({ ok: false, error: 'Sessão inválida para iniciar batalha.' });
    }

    const { tournament, match } = await loadTournamentAndMatch(id, matchId);
    if (!tournament) {
      return res.status(404).json({ ok: false, error: 'Campeonato não encontrado.' });
    }
    if (!match) {
      return res.status(404).json({ ok: false, error: 'Partida não encontrada.' });
    }

    const isMatchParticipant =
      Boolean(userId) && (match.playerAId === userId || match.playerBId === userId);
    const effectiveSpectate = mode === 'spectate' || !isMatchParticipant;

    const session = effectiveSpectate
      ? showdownBridge.prepareSpectatorSession({
          tournament,
          match,
          userId,
          username: req.body?.username || 'Espectador',
        })
      : showdownBridge.preparePlayerSession({
          tournament,
          match,
          userId,
          fallbackTeamSnapshot: req.body?.teamSnapshot ?? null,
        });

    const clientBaseUrl = resolveShowdownClientBaseUrl();
    const roomParam = session.battleRoomId
      ? `&room=${encodeURIComponent(session.battleRoomId)}`
      : '';
    const battleUrl = `${clientBaseUrl}/index.html?embed=1&token=${encodeURIComponent(
      session.token
    )}${roomParam}`;

    return res.json({
      ok: true,
      battleUrl,
      status: session.status,
      battleRoomId: session.battleRoomId,
      gameNumber: session.gameNumber,
      role: session.role,
      playerAReady: session.playerAReady,
      playerBReady: session.playerBReady,
      bothPlayersReady: session.bothPlayersReady,
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível preparar a arena.',
    });
  }
});

app.post('/api/tournaments/:id/matches/:matchId/battle/leave', async (req, res) => {
  const callerId = await accountUser(req);
  if (!callerId) {
    return res.status(401).json({ ok: false, error: 'Sessão inválida para sair da batalha.' });
  }
  const { id, matchId } = req.params;
  const { gameNumber } = req.body ?? {};
  showdownBridge.markPlayerLeave(id, matchId, callerId, Number(gameNumber) || 1);
  return res.json({ ok: true });
});

app.post('/api/tournaments/:id/matches/:matchId/battle/room', async (req, res) => {
  const { id, matchId } = req.params;
  const { battleRoomId, gameNumber, token } = req.body ?? {};
  const callerId = await accountUser(req);
  const signedPayload = typeof token === 'string' ? showdownBridge.verifySignedToken(token) : null;
  const hasValidMatchToken = Boolean(
    signedPayload &&
      signedPayload.kind !== 'friendly' &&
      signedPayload.tournamentId === id &&
      signedPayload.matchId === matchId &&
      signedPayload.role !== 'spectator'
  );
  if (!callerId && !hasValidMatchToken) {
    return res.status(401).json({ ok: false, error: 'Acesso não autorizado para registrar sala.' });
  }
  if (typeof battleRoomId === 'string' && battleRoomId.startsWith('battle-')) {
    tournamentReadCache.delete(id);
    showdownBridge.registerBattleRoom(id, matchId, battleRoomId, Number(gameNumber) || 1);
  }
  return res.json({ ok: true });
});

app.get('/api/showdown/assertion', async (req, res) => {
  try {
    const rawUserid = typeof req.query?.userid === 'string' ? req.query.userid : '';
    const rawChallstr = typeof req.query?.challstr === 'string' ? req.query.challstr : '';
    const userid = rawUserid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18);
    const challstr = rawChallstr.trim();

    if (!userid || !challstr || challstr.length > 512) {
      return res.status(400).json({ ok: false, error: 'Parâmetros de autenticação inválidos.' });
    }

    const upstreamUrl =
      `https://play.pokemonshowdown.com/api/getassertion?userid=${encodeURIComponent(userid)}` +
      `&challstr=${encodeURIComponent(challstr)}`;
    const upstreamRes = await fetch(upstreamUrl, {
      headers: { 'User-Agent': 'GLS-Tournament-Bridge/1.0' },
    });

    if (!upstreamRes.ok) {
      return res.status(502).json({
        ok: false,
        error: `Falha ao autenticar no loginserver do Showdown (HTTP ${upstreamRes.status}).`,
      });
    }

    const assertion = (await upstreamRes.text()).trim();
    if (!assertion || assertion.startsWith(';')) {
      return res.status(409).json({
        ok: false,
        error: 'Este apelido requer senha ou foi recusado pelo Showdown.',
        assertion,
      });
    }

    return res.json({ ok: true, assertion });
  } catch (err) {
    console.error('[ShowdownAssertion] Erro ao obter assertion:', err);
    return res.status(502).json({
      ok: false,
      error: 'Erro ao contatar o loginserver oficial do Pokémon Showdown.',
    });
  }
});

app.get('/api/tournaments/:id/matches/:matchId/battle/status', async (req, res) => {
  try {
    const { id, matchId } = req.params;
    const viewerUserId = typeof req.query?.userId === 'string' ? req.query.userId : '';

    const { tournament, match } = await loadTournamentAndMatch(id, matchId);
    if (!tournament) {
      return res.status(404).json({ ok: false, error: 'Campeonato não encontrado.' });
    }
    if (!match) {
      return res.status(404).json({ ok: false, error: 'Partida não encontrada.' });
    }

    const runtime = showdownBridge.getMatchBattleRuntimeStatus(
      tournament,
      match,
      viewerUserId
    );
    const activeBattleRoomId =
      runtime.battleRoomId || match.showdownBattleRoomId || null;

    return res.json({
      ok: true,
      isCompleted: Boolean(match.isCompleted),
      scoreA: match.scoreA ?? 0,
      scoreB: match.scoreB ?? 0,
      winnerId: match.winnerId ?? null,
      lastGameWinnerId: match.lastGameWinnerId ?? null,
      showdownBattleRoomId: activeBattleRoomId,
      battleRoomId: activeBattleRoomId,
      gameNumber: runtime.gameNumber,
      status: runtime.status,
      playerAReady: runtime.playerAReady,
      playerBReady: runtime.playerBReady,
      bothPlayersReady: runtime.bothPlayersReady,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Erro ao consultar status da batalha.' });
  }
});

app.delete('/api/tournaments/:id', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const { id } = req.params;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Entre novamente para excluir o campeonato.' });
    }
    tournamentReadCache.delete(id);
    dbCache.delete('tournaments:list');

    if (shouldUsePool()) {
      const client = await pool.connect();
      let transactionStarted = false;
      try {
        await client.query('BEGIN');
        transactionStarted = true;
        const { rows } = await client.query(
          'SELECT data FROM gls_tournaments WHERE id = $1 FOR UPDATE',
          [id]
        );
        const existing = rows[0]?.data;
        if (
          existing &&
          existing.organizerUserId &&
          existing.organizerUserId !== 'unknown' &&
          existing.organizerUserId !== callerId
        ) {
          await client.query('ROLLBACK');
          transactionStarted = false;
          return res.status(403).json({
            ok: false,
            error: 'Apenas o criador do campeonato pode excluí-lo.',
          });
        }
        await client.query('DELETE FROM gls_tournaments WHERE id = $1', [id]);
        await client.query(
          `INSERT INTO gls_deleted_tournaments (id, deleted_at)
           VALUES ($1, NOW())
           ON CONFLICT (id) DO UPDATE SET deleted_at = NOW()`,
          [id]
        );
        await client.query('COMMIT');
        transactionStarted = false;
      } catch (err) {
        if (transactionStarted) await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
      return res.json({ ok: true });
    }

    const db = loadLocalDatabase();
    const existing = db.tournaments.find((t) => t.id === id);
    if (
      existing &&
      existing.organizerUserId &&
      existing.organizerUserId !== 'unknown' &&
      existing.organizerUserId !== callerId
    ) {
      return res.status(403).json({
        ok: false,
        error: 'Apenas o criador do campeonato pode excluí-lo.',
      });
    }
    db.tournaments = db.tournaments.filter((t) => t.id !== id);
    db.deletedTournamentIds = Array.from(new Set([...(db.deletedTournamentIds || []), id]));
    saveLocalDatabase(db);
    return res.json({ ok: true });
  } catch (err) {
    console.error('Erro em DELETE /api/tournaments:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao excluir campeonato.' });
  }
});

// ==========================================
// BATALHAS AMISTOSAS (AMIGOS OU POR NICK)
// ==========================================
async function lookupRegisteredUser({ userId = '', username = '' }) {
  const cleanId = typeof userId === 'string' ? userId.trim() : '';
  const cleanName = typeof username === 'string' ? username.trim().toLowerCase() : '';
  if (!cleanId && !cleanName) return null;

  if (shouldUsePool()) {
    if (cleanId) {
      const { rows } = await pool.query(
        'SELECT id, username, normalized_username FROM gls_users WHERE id = $1 LIMIT 1',
        [cleanId]
      );
      if (rows[0]) return rows[0];
    }
    if (cleanName) {
      const { rows } = await pool.query(
        'SELECT id, username, normalized_username FROM gls_users WHERE normalized_username = $1 LIMIT 1',
        [cleanName]
      );
      return rows[0] || null;
    }
    return null;
  }

  const db = loadLocalDatabase();
  const users = Array.isArray(db.users) ? db.users : [];
  if (cleanId) {
    const byId = users.find((u) => u.id === cleanId);
    if (byId) return byId;
  }
  if (cleanName) {
    return (
      users.find(
        (u) => (u.normalizedUsername || String(u.username || '').toLowerCase()) === cleanName
      ) || null
    );
  }
  return null;
}

async function getAcceptedFriendIdsForUser(userId) {
  if (!userId || isGuestUserId(userId) || !isDbAvailable()) return new Set();
  const cacheKey = `friendIds:${userId}`;
  const cached = dbCache.get(cacheKey);
  if (cached !== undefined) return new Set(cached);

  if (shouldUsePool()) {
    const { rows } = await pool.query(
      `SELECT requester_id, addressee_id
       FROM gls_friendships
       WHERE status = 'accepted' AND (requester_id = $1 OR addressee_id = $1)`,
      [userId]
    );
    const ids = new Set();
    for (const r of rows) {
      ids.add(r.requester_id === userId ? r.addressee_id : r.requester_id);
    }
    dbCache.set(cacheKey, Array.from(ids), 10_000);
    return ids;
  }

  const db = loadLocalDatabase();
  const ids = new Set();
  for (const f of db.friendships || []) {
    if (f.status !== 'accepted') continue;
    if (f.requesterId === userId) ids.add(f.addresseeId);
    else if (f.addresseeId === userId) ids.add(f.requesterId);
  }
  dbCache.set(cacheKey, Array.from(ids), 10_000);
  return ids;
}

function resolveShowdownClientBaseUrl(rawValue = process.env.SHOWDOWN_CLIENT_URL) {
  const raw = String(rawValue || '').trim().replace(/\/+$/, '');
  if (!raw) return '/showdown-client';
  if (raw.startsWith('/')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw;
    }
  } catch {
    // Valor inválido (ex.: placeholder no ambiente) — mantém o cliente embutido local
  }
  return '/showdown-client';
}

function buildShowdownBattleUrl(token, battleRoomId = null) {
  const clientBaseUrl = resolveShowdownClientBaseUrl();
  const roomParam = battleRoomId ? `&room=${encodeURIComponent(battleRoomId)}` : '';
  return `${clientBaseUrl}/index.html?embed=1&token=${encodeURIComponent(token)}${roomParam}`;
}

app.get('/api/friendly-battles', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para ver batalhas amistosas.' });
    }
    presenceTracker.markOnline(callerId);
    res.setHeader('Cache-Control', 'no-store');
    const invites = showdownBridge.listFriendlyBattlesForUser(callerId);
    const friendIds = await getAcceptedFriendIdsForUser(callerId);
    const spectatableBattles = showdownBridge.listSpectatableFriendlyBattles(callerId, friendIds);
    return sendJsonWithEtag(req, res, { ok: true, invites, spectatableBattles });
  } catch (err) {
    return handleDbRouteError(err, res, 'Erro ao listar batalhas amistosas.', 'Erro em GET /api/friendly-battles:');
  }
});

app.post('/api/friendly-battles/invite', async (req, res) => {
  try {
    if (!requireDbAvailable(res)) return;
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para convidar para uma batalha.' });
    }
    presenceTracker.markOnline(callerId);

    const {
      targetUserId,
      targetUsername,
      battleFormat,
      generation,
      customRules,
      statSystem,
      regulationSnapshot,
      teamSnapshot,
    } = req.body ?? {};
    const trimmedTargetName = typeof targetUsername === 'string' ? targetUsername.trim() : '';
    const trimmedTargetId = typeof targetUserId === 'string' ? targetUserId.trim() : '';

    if (!trimmedTargetId && !trimmedTargetName) {
      return res.status(400).json({ ok: false, error: 'Informe o nick ou selecione um amigo para desafiar.' });
    }

    const challenger = await lookupRegisteredUser({ userId: callerId });
    if (!challenger) {
      return res.status(401).json({ ok: false, error: 'Sua sessão não foi encontrada. Faça login novamente.' });
    }

    const target = await lookupRegisteredUser({
      userId: trimmedTargetId,
      username: trimmedTargetName,
    });
    if (!target) {
      return res.status(404).json({
        ok: false,
        error: `Treinador "${trimmedTargetName || trimmedTargetId}" não encontrado. Confira se o nick está correto.`,
      });
    }

    if (!presenceTracker.isOnline(target.id)) {
      return res.status(409).json({
        ok: false,
        error: `${target.username} está offline no momento. Só é possível desafiar treinadores online.`,
      });
    }

    const safeFormat = battleFormat === 'singles' ? 'singles' : 'doubles';
    const parsedGen = Number(generation);
    const safeGen = Number.isInteger(parsedGen) && parsedGen >= 1 && parsedGen <= 9 ? parsedGen : 9;
    const safeStatSystem =
      statSystem === 'champions_sp'
        ? 'champions_sp'
        : statSystem === 'ev'
        ? 'ev'
        : undefined;

    const session = showdownBridge.createFriendlyBattle({
      challenger: { id: challenger.id, username: challenger.username },
      target: { id: target.id, username: target.username },
      battleFormat: safeFormat,
      generation: safeGen,
      customRules,
      statSystem: safeStatSystem,
      regulationSnapshot: regulationSnapshot ?? null,
      teamSnapshot,
    });

    const battleUrl = buildShowdownBattleUrl(session.token, session.battleRoomId);
    return res.json({ ok: true, battleUrl, invite: session });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível criar o convite amistoso.',
    });
  }
});

app.post('/api/friendly-battles/:inviteId/accept', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para aceitar a batalha.' });
    }
    presenceTracker.markOnline(callerId);

    const { inviteId } = req.params;
    const { teamSnapshot } = req.body ?? {};
    const session = showdownBridge.acceptFriendlyBattle({
      inviteId,
      userId: callerId,
      teamSnapshot,
    });

    const battleUrl = buildShowdownBattleUrl(session.token, session.battleRoomId);
    return res.json({ ok: true, battleUrl, invite: session });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível aceitar a batalha amistosa.',
    });
  }
});

app.post('/api/friendly-battles/:inviteId/join', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para entrar na arena.' });
    }
    presenceTracker.markOnline(callerId);

    const { inviteId } = req.params;
    const { teamSnapshot } = req.body ?? {};
    const session = showdownBridge.joinFriendlyBattle({
      inviteId,
      userId: callerId,
      teamSnapshot: teamSnapshot ?? null,
    });

    const battleUrl = buildShowdownBattleUrl(session.token, session.battleRoomId);
    return res.json({ ok: true, battleUrl, invite: session });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível abrir a arena amistosa.',
    });
  }
});

app.post('/api/friendly-battles/:inviteId/decline', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para recusar ou cancelar o convite.' });
    }

    const { inviteId } = req.params;
    const invite = showdownBridge.declineFriendlyBattle({ inviteId, userId: callerId });
    return res.json({ ok: true, invite });
  } catch (err) {
    return res.status(403).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível recusar o convite.',
    });
  }
});

app.post('/api/friendly-battles/:inviteId/leave', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }

    const forfeit = Boolean(req.body?.forfeit);
    const summary = showdownBridge.leaveFriendlyBattle({
      inviteId: req.params.inviteId,
      userId: callerId,
      forfeit,
    });
    return res.json({ ok: true, battle: summary });
  } catch {
    return res.status(500).json({ ok: false, error: 'Erro ao sair da arena.' });
  }
});

app.post('/api/friendly-battles/:inviteId/forfeit', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }

    const summary = showdownBridge.forfeitFriendlyBattle({
      inviteId: req.params.inviteId,
      userId: callerId,
    });
    if (!summary) {
      return res.status(400).json({ ok: false, error: 'Batalha não encontrada ou usuário inválido.' });
    }
    return res.json({ ok: true, battle: summary });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erro ao processar desistência.',
    });
  }
});

app.post('/api/friendly-battles/:inviteId/spectate', async (req, res) => {
  try {
    const callerId = await accountUser(req);
    if (!callerId) {
      return res.status(401).json({ ok: false, error: 'Faça login para assistir batalhas de amigos.' });
    }
    presenceTracker.markOnline(callerId);

    const { inviteId } = req.params;
    const friendIds = await getAcceptedFriendIdsForUser(callerId);
    const session = showdownBridge.prepareFriendlySpectatorSession({
      inviteId,
      userId: callerId,
      friendUserIds: friendIds,
    });

    const battleUrl = buildShowdownBattleUrl(session.token, session.battleRoomId);
    return res.json({ ok: true, battleUrl, invite: session, role: 'spectator' });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Não foi possível abrir o modo espectador.';
    const status = /amigos/i.test(message) ? 403 : 400;
    return res.status(status).json({ ok: false, error: message });
  }
});

app.get('/api/friendly-battles/:inviteId/status', async (req, res) => {
  try {
    const { inviteId } = req.params;
    let viewerId = await accountUser(req);
    let allowSpectator = false;

    if (typeof req.query?.token === 'string') {
      const payload = showdownBridge.verifySignedToken(req.query.token);
      if (payload && payload.kind === 'friendly' && payload.inviteId === inviteId && payload.userId) {
        if (!viewerId) viewerId = payload.userId;
        if (payload.role === 'spectator') allowSpectator = true;
      }
    }

    if (!viewerId) {
      return res.status(401).json({ ok: false, error: 'Acesso não autorizado a esta batalha.' });
    }

    const friendIds = await getAcceptedFriendIdsForUser(viewerId);
    res.setHeader('Cache-Control', 'no-store');
    const status = showdownBridge.getFriendlyBattleStatus({
      inviteId,
      userId: viewerId,
      allowSpectator,
      friendUserIds: friendIds,
    });
    if (!status) {
      return res.status(404).json({ ok: false, error: 'Batalha amistosa não encontrada.' });
    }

    return res.json({
      ok: true,
      ...status,
      gameNumber: status.gameNumber || 1,
      lastGameWinnerId: status.winnerId,
      showdownBattleRoomId: status.battleRoomId,
    });
  } catch (err) {
    console.error('Erro em GET /api/friendly-battles/:inviteId/status:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao consultar status da batalha amistosa.' });
  }
});

app.post('/api/friendly-battles/:inviteId/room', async (req, res) => {
  try {
    const { inviteId } = req.params;
    const { battleRoomId, token } = req.body ?? {};
    let viewerId = await accountUser(req);

    if (!viewerId && typeof token === 'string') {
      const payload = showdownBridge.verifySignedToken(token);
      if (payload && payload.kind === 'friendly' && payload.inviteId === inviteId && payload.userId) {
        viewerId = payload.userId;
      }
    }

    if (!viewerId) {
      return res.status(401).json({ ok: false, error: 'Acesso não autorizado.' });
    }

    if (typeof battleRoomId === 'string' && battleRoomId.startsWith('battle-')) {
      const updated = showdownBridge.registerFriendlyBattleRoom(inviteId, battleRoomId, viewerId);
      if (!updated) {
        return res.status(403).json({ ok: false, error: 'Você não participa desta batalha amistosa.' });
      }
    }
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, error: 'Erro ao registrar sala da batalha.' });
  }
});

// ==========================================
// MODO PVE (DESAFIO DIÁRIO & TORRE DE CHEFES)
// ==========================================
async function pveAccountUser(req) {
  const userId = await accountUser(req, { allowGuest: true });
  if (userId) {
    req._pveUserId = userId;
  }
  return userId;
}

async function getUserRecordById(userId) {
  if (!userId) return null;
  if (isGuestUserId(userId)) {
    return { id: userId, username: 'Convidado' };
  }
  if (!isDbAvailable()) {
    return { id: userId, username: 'Convidado' };
  }
  const cacheKey = `user_record:${userId}`;
  const cached = dbCache.get(cacheKey);
  if (cached !== undefined) return cached;

  if (shouldUsePool()) {
    try {
      const { rows } = await pool.query(
        'SELECT id, username FROM gls_users WHERE id = $1 LIMIT 1',
        [userId]
      );
      const record = rows[0] ? { id: rows[0].id, username: rows[0].username } : null;
      dbCache.set(cacheKey, record, 60_000);
      return record;
    } catch (err) {
      if (isDatabaseUnavailableError(err)) {
        dbBreaker.markUnavailable(err);
        dbCache.clear();
        return { id: userId, username: 'Treinador' };
      }
      throw err;
    }
  }
  const db = loadLocalDatabase();
  const user = db.users.find((u) => u.id === userId);
  const record = user ? { id: user.id, username: user.username } : null;
  dbCache.set(cacheKey, record, 30_000);
  return record;
}

const pveStorageAdapter = {
  async getPvEProfile(userId) {
    if (!userId) return null;
    if (isGuestUserId(userId) || !isDbAvailable()) {
      return guestPveProfiles.get(userId);
    }
    const cacheKey = `pve_profile:${userId}`;
    const cached = dbCache.get(cacheKey);
    if (cached !== undefined) return cached;

    if (shouldUsePool()) {
      try {
        const { rows } = await pool.query(
          'SELECT data FROM gls_pve_profiles WHERE user_id = $1',
          [userId]
        );
        const profile = rows[0]?.data ?? null;
        dbCache.set(cacheKey, profile, 15_000);
        return profile;
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          return guestPveProfiles.get(userId);
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    const profile = db.pveProfiles?.[userId] ?? null;
    dbCache.set(cacheKey, profile, 15_000);
    return profile;
  },

  async getPvEProfilesForUsers(userIds) {
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    if (ids.length === 0) return [];
    if (!isDbAvailable() || ids.every((id) => isGuestUserId(id))) {
      return ids.map((id) => guestPveProfiles.get(id)).filter(Boolean);
    }
    if (shouldUsePool()) {
      try {
        const { rows } = await pool.query(
          'SELECT data FROM gls_pve_profiles WHERE user_id = ANY($1::text[])',
          [ids]
        );
        return rows.map((r) => r.data).filter(Boolean);
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          return ids.map((id) => guestPveProfiles.get(id)).filter(Boolean);
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    return ids.map((id) => db.pveProfiles?.[id]).filter(Boolean);
  },

  async savePvEProfile(profile) {
    if (!profile?.userId) return;
    if (isGuestUserId(profile.userId) || !isDbAvailable()) {
      guestPveProfiles.set(profile.userId, profile);
      return;
    }
    dbCache.set(`pve_profile:${profile.userId}`, profile, 15_000);
    if (shouldUsePool()) {
      try {
        await pool.query(
          `INSERT INTO gls_pve_profiles (user_id, data, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (user_id)
           DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          [profile.userId, JSON.stringify(profile)]
        );
        return;
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          guestPveProfiles.set(profile.userId, profile);
          return;
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    db.pveProfiles = db.pveProfiles || {};
    db.pveProfiles[profile.userId] = profile;
    saveLocalDatabase(db);
  },

  async getPvEDailyEntry(userId, dateKey) {
    if (!userId || !dateKey) return null;
    const compositeKey = `${userId}__${dateKey}`;
    if (isGuestUserId(userId) || !isDbAvailable()) {
      return guestPveDailyEntries.get(compositeKey);
    }
    const cacheKey = `pve_daily:${compositeKey}`;
    const cached = dbCache.get(cacheKey);
    if (cached !== undefined) return cached;

    if (shouldUsePool()) {
      try {
        const { rows } = await pool.query(
          'SELECT data FROM gls_pve_daily_entries WHERE user_id = $1 AND date_key = $2',
          [userId, dateKey]
        );
        const entry = rows[0]?.data ?? null;
        dbCache.set(cacheKey, entry, 15_000);
        return entry;
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          return guestPveDailyEntries.get(compositeKey);
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    const entry = db.pveDailyEntries?.[compositeKey] ?? null;
    dbCache.set(cacheKey, entry, 15_000);
    return entry;
  },

  async getPvEDailyEntriesForUsers(userIds, dateKey) {
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    if (ids.length === 0 || !dateKey) return [];
    if (!isDbAvailable() || ids.every((id) => isGuestUserId(id))) {
      return ids.map((id) => guestPveDailyEntries.get(`${id}__${dateKey}`)).filter(Boolean);
    }
    if (shouldUsePool()) {
      try {
        const { rows } = await pool.query(
          'SELECT data FROM gls_pve_daily_entries WHERE date_key = $1 AND user_id = ANY($2::text[])',
          [dateKey, ids]
        );
        return rows.map((r) => r.data).filter(Boolean);
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          return ids.map((id) => guestPveDailyEntries.get(`${id}__${dateKey}`)).filter(Boolean);
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    return ids
      .map((id) => db.pveDailyEntries?.[`${id}__${dateKey}`])
      .filter(Boolean);
  },

  async savePvEDailyEntry(entry) {
    if (!entry?.userId || !entry?.dateKey) return;
    const compositeKey = `${entry.userId}__${entry.dateKey}`;
    if (isGuestUserId(entry.userId) || !isDbAvailable()) {
      guestPveDailyEntries.set(compositeKey, entry);
      return;
    }
    dbCache.set(`pve_daily:${compositeKey}`, entry, 15_000);
    if (shouldUsePool()) {
      try {
        await pool.query(
          `INSERT INTO gls_pve_daily_entries (user_id, date_key, data, updated_at)
           VALUES ($1, $2, $3::jsonb, NOW())
           ON CONFLICT (user_id, date_key)
           DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          [entry.userId, entry.dateKey, JSON.stringify(entry)]
        );
        return;
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          guestPveDailyEntries.set(compositeKey, entry);
          return;
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    db.pveDailyEntries = db.pveDailyEntries || {};
    db.pveDailyEntries[compositeKey] = entry;
    saveLocalDatabase(db);
  },

  async getAcceptedFriendsForUser(userId) {
    if (!userId || isGuestUserId(userId) || !isDbAvailable()) return [];
    if (shouldUsePool()) {
      try {
        const { rows } = await pool.query(
          `SELECT requester_id, requester_username, addressee_id, addressee_username
           FROM gls_friendships
           WHERE status = 'accepted' AND (requester_id = $1 OR addressee_id = $1)`,
          [userId]
        );
        return rows.map((row) =>
          row.requester_id === userId
            ? { userId: row.addressee_id, username: row.addressee_username }
            : { userId: row.requester_id, username: row.requester_username }
        );
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          dbBreaker.markUnavailable(err);
          dbCache.clear();
          return [];
        }
        throw err;
      }
    }
    const db = loadLocalDatabase();
    return (db.friendships || [])
      .filter(
        (f) => f.status === 'accepted' && (f.requesterId === userId || f.addresseeId === userId)
      )
      .map((f) =>
        f.requesterId === userId
          ? { userId: f.addresseeId, username: f.addresseeUsername }
          : { userId: f.requesterId, username: f.requesterUsername }
      );
  },
};

const pveManager = new PvEManager({
  showdownLocalServer,
  storage: pveStorageAdapter,
  aiDecisionDelayMs: 550,
});

app.use('/api/pve', (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (
      body &&
      typeof body === 'object' &&
      body.ok === true &&
      body.localCacheSnapshot === undefined &&
      req._pveUserId &&
      (isGuestUserId(req._pveUserId) || !isDbAvailable())
    ) {
      const profile = guestPveProfiles.get(req._pveUserId);
      if (profile) {
        return originalJson({
          ...body,
          localCacheSnapshot: pveManager.buildLocalCacheSnapshotFromProfile(profile),
        });
      }
    }
    return originalJson(body);
  };
  next();
});

app.post('/api/pve/local-cache/restore', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida para restaurar o modo PvE.' });
    }
    presenceTracker.markOnline(userId);
    const user = await getUserRecordById(userId);
    let restored = false;
    let restoredProfile = null;
    if (isGuestUserId(userId) || !isDbAvailable()) {
      const result = await pveManager.restoreLocalCacheSnapshot(userId, req.body?.snapshot);
      restored = result.restored;
      restoredProfile = result.profile;
    }
    const overview = await pveManager.getOverviewForUser(userId, user?.username || 'Treinador');
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      restored,
      ...overview,
      ...(restoredProfile && (isGuestUserId(userId) || !isDbAvailable())
        ? { localCacheSnapshot: pveManager.buildLocalCacheSnapshotFromProfile(restoredProfile) }
        : {}),
    });
  } catch (err) {
    console.error('Erro em POST /api/pve/local-cache/restore:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao restaurar progresso local da Torre.' });
  }
});

app.get('/api/pve/overview', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida para acessar o modo PvE.' });
    }
    presenceTracker.markOnline(userId);
    const user = await getUserRecordById(userId);
    const overview = await pveManager.getOverviewForUser(userId, user?.username || 'Treinador');
    res.setHeader('Cache-Control', 'no-store');
    return sendJsonWithEtag(req, res, { ok: true, ...overview });
  } catch (err) {
    console.error('Erro em GET /api/pve/overview:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao carregar dados do modo PvE.' });
  }
});

app.post('/api/pve/start', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida para iniciar batalha PvE.' });
    }
    presenceTracker.markOnline(userId);
    const user = await getUserRecordById(userId);
    const { mode, format, rentalOptionIndex } = req.body ?? {};
    const clientBaseUrl = resolveShowdownClientBaseUrl();

    const sessionInfo = await pveManager.startSession({
      userId,
      username: user?.username || 'Treinador',
      mode,
      format,
      rentalOptionIndex,
      clientBaseUrl,
    });

    return res.json({ ok: true, session: sessionInfo });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível iniciar a batalha PvE.',
    });
  }
});

app.post('/api/pve/tower/run/start', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida para iniciar a Torre.' });
    }
    presenceTracker.markOnline(userId);
    const { format, towerMode } = req.body ?? {};
    const result = await pveManager.startTowerRun({ userId, format, towerMode });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível iniciar a escalada Roguelike.',
    });
  }
});

app.post('/api/pve/tower/run/pick', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { choiceId, choiceIds, replaceIndex, skip, proceed } = req.body ?? {};
    const result = await pveManager.pickTowerChoice({
      userId,
      choiceId,
      choiceIds: Array.isArray(choiceIds) ? choiceIds : null,
      replaceIndex,
      skip: Boolean(skip),
      proceed: Boolean(proceed),
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível registrar a escolha.',
    });
  }
});

app.post('/api/pve/tower/run/starter/reroll', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { choiceId } = req.body ?? {};
    const result = await pveManager.rerollTowerStarters({ userId, choiceId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível sortear novos Pokémon iniciais.',
    });
  }
});

app.post('/api/pve/tower/run/augment/pick', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { augmentId } = req.body ?? {};
    const result = await pveManager.chooseTowerAugment({ userId, augmentId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível confirmar o Augment.',
    });
  }
});

app.post('/api/pve/tower/run/augment/reroll', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { slotIndex } = req.body ?? {};
    const result = await pveManager.rerollTowerAugmentSlot({ userId, slotIndex });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível trocar esta carta de Augment.',
    });
  }
});

app.post('/api/pve/tower/run/evolve-branch', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, branchId, skip } = req.body ?? {};
    const result = await pveManager.chooseTowerBranchEvolution({
      userId,
      partyIndex,
      branchId,
      skip: Boolean(skip),
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível confirmar a evolução.',
    });
  }
});

app.post('/api/pve/tower/run/signature-move', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, moveName, moveSlotIndex, skip } = req.body ?? {};
    const result = await pveManager.claimTowerSignatureMove({
      userId,
      partyIndex,
      moveName,
      moveSlotIndex,
      skip: Boolean(skip),
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Não foi possível reivindicar o golpe assinatura.',
    });
  }
});

app.post('/api/pve/tower/run/shop/buy', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const {
      kind,
      partyIndex,
      itemName,
      moveSlotIndex,
      moveName,
      abilityName,
      replaceInventoryIndex,
      targetBag,
    } = req.body ?? {};
    const result = await pveManager.buyTowerShop({
      userId,
      kind,
      partyIndex,
      itemName,
      moveSlotIndex,
      moveName,
      abilityName,
      replaceInventoryIndex,
      targetBag: Boolean(targetBag),
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível concluir a compra na loja.',
    });
  }
});

app.post('/api/pve/tower/run/special-event', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, pactId, forgeSourceIds, targetItemName } = req.body ?? {};
    const result = await pveManager.resolveTowerSpecialEvent({
      userId,
      partyIndex,
      pactId,
      forgeSourceIds,
      targetItemName,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível concluir o evento especial.',
    });
  }
});

app.post('/api/pve/tower/run/reward/skip-step', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { step } = req.body ?? {};
    const result = await pveManager.skipTowerRewardStep({
      userId,
      step,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível pular esta etapa.',
    });
  }
});

app.post('/api/pve/tower/run/party/swap-items', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { fromIndex, toIndex } = req.body ?? {};
    const result = await pveManager.swapTowerPartyItems({
      userId,
      fromIndex,
      toIndex,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível trocar os itens da equipe.',
    });
  }
});

app.post('/api/pve/tower/run/party/ev-kit', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, evKitId } = req.body ?? {};
    const result = await pveManager.changeTowerMemberEvKit({
      userId,
      partyIndex,
      evKitId,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível trocar o kit de SP.',
    });
  }
});

app.post('/api/pve/tower/run/party/sp', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, spMap } = req.body ?? {};
    const result = await pveManager.changeTowerMemberSp({
      userId,
      partyIndex,
      spMap,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível ajustar os SPs.',
    });
  }
});

app.post('/api/pve/tower/run/party/nature', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, nature } = req.body ?? {};
    const result = await pveManager.changeTowerMemberNature({
      userId,
      partyIndex,
      nature,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível trocar a natureza.',
    });
  }
});

app.post('/api/pve/tower/run/party/reorder', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { fromIndex, toIndex } = req.body ?? {};
    const result = await pveManager.reorderTowerParty({
      userId,
      fromIndex,
      toIndex,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível reordenar a equipe.',
    });
  }
});

app.post('/api/pve/tower/run/party/reorder-moves', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { partyIndex, fromSlotIndex, toSlotIndex } = req.body ?? {};
    const result = await pveManager.reorderTowerMoves({
      userId,
      partyIndex,
      fromSlotIndex,
      toSlotIndex,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível reordenar os golpes.',
    });
  }
});

app.post('/api/pve/tower/run/inventory', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { action, inventoryIndex, partyIndex } = req.body ?? {};
    const result = await pveManager.manageTowerInventory({
      userId,
      action,
      inventoryIndex,
      partyIndex,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível atualizar a Mochila de Itens.',
    });
  }
});

app.post('/api/pve/tower/run/shop/reroll', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const target = req.body?.target === 'special' ? 'special' : 'items';
    const result = await pveManager.rerollTowerShopStock({ userId, target });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível atualizar a vitrine da loja.',
    });
  }
});

app.post('/api/pve/tower/run/enemy/select', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { laneIndex, tier, division } = req.body ?? {};
    const result = await pveManager.selectTowerEnemy({ userId, laneIndex, tier, division });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível selecionar o oponente.',
    });
  }
});

app.post('/api/pve/tower/run/resolve-node', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { laneIndex, eventOptionId } = req.body ?? {};
    const result = await pveManager.resolveTowerSpecialNode({
      userId,
      laneIndex,
      eventOptionId,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível resolver esta parada.',
    });
  }
});

app.post('/api/pve/tower/run/shop/division', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { division } = req.body ?? {};
    const result = await pveManager.chooseTowerShopDivision({ userId, division });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível escolher a divisão da loja.',
    });
  }
});

app.post('/api/pve/tower/run/recruit/reroll', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const result = await pveManager.rerollTowerRecruitChoices({ userId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível atualizar as opções de recrutamento.',
    });
  }
});

app.post('/api/pve/tower/run/abandon', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { runId } = req.body ?? {};
    const result = await pveManager.abandonTowerRun({ userId, runId: runId || null });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível apagar o save.',
    });
  }
});

app.post('/api/pve/tower/saves/load', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { runId } = req.body ?? {};
    const result = await pveManager.loadTowerSave({ userId, runId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível carregar o save da Torre.',
    });
  }
});

app.post('/api/pve/tower/saves/pause', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const result = await pveManager.pauseTowerRun({ userId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível voltar para a lista de saves.',
    });
  }
});

app.delete('/api/pve/tower/saves/:runId', async (req, res) => {
  try {
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    presenceTracker.markOnline(userId);
    const { runId } = req.params;
    const result = await pveManager.deleteTowerSave({ userId, runId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Não foi possível apagar o save da Torre.',
    });
  }
});

app.get('/api/pve/sessions/:sessionId/status', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = await pveAccountUser(req);
    const token = typeof req.query?.token === 'string' ? req.query.token : '';

    const status = pveManager.getSessionStatus(sessionId, { userId, token });
    if (!status) {
      return res.status(404).json({ ok: false, error: 'Sessão PvE não encontrada.' });
    }
    if (status.forbidden) {
      return res.status(403).json({ ok: false, error: 'Acesso negado a esta sessão PvE.' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json(status);
  } catch (err) {
    console.error('Erro em GET /api/pve/sessions/:sessionId/status:', err);
    return res.status(500).json({ ok: false, error: 'Erro ao consultar status da batalha PvE.' });
  }
});

app.post('/api/pve/sessions/:sessionId/leave', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = await pveAccountUser(req);
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Sessão inválida.' });
    }
    pveManager.leaveSession(sessionId, userId);
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, error: 'Erro ao encerrar sessão PvE.' });
  }
});

app.post('/api/pve/sessions/:sessionId/room', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = await pveAccountUser(req);
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const status = pveManager.getSessionStatus(sessionId, { userId, token });
    if (!status || status.forbidden) {
      return res.status(403).json({ ok: false, error: 'Acesso negado.' });
    }
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, error: 'Erro ao confirmar sala PvE.' });
  }
});

// ==========================================
// SERVIR CLIENTE WEB DO POKÉMON SHOWDOWN (CONECTADO AO SERVIDOR OFICIAL SMOGON)
// ==========================================
const SHOWDOWN_CLIENT_ROOT = path.join(__dirname, '..', 'showdown', 'client-web');
const EMBED_SNIPPET_PATH = path.join(__dirname, '..', 'showdown', 'embed-snippet.html');

function isClassicShowdownClientHtml(filePath) {
  if (!fs.existsSync(filePath)) return false;
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return /new\s+App\s*\(/.test(content) && /client\.js/.test(content);
  } catch {
    return false;
  }
}

function resolveShowdownClientEntry() {
  const baseDirs = [
    path.join(SHOWDOWN_CLIENT_ROOT, 'play.pokemonshowdown.com'),
    path.join(SHOWDOWN_CLIENT_ROOT, 'dist', 'play.pokemonshowdown.com'),
    path.join(SHOWDOWN_CLIENT_ROOT, 'dist'),
    SHOWDOWN_CLIENT_ROOT,
  ];

  // smogon/pokemon-showdown-client renomeou index.html para caches/index-old.html e index-old.html.
  // Priorizamos o cliente clássico (que instancia window.app = new App()) e evitamos teams.pokemonshowdown.com/index.html.
  const entryCandidates = [
    path.join('caches', 'index-old.html'),
    'index-old.html',
    'index.html',
  ];

  for (const dir of baseDirs) {
    for (const relEntry of entryCandidates) {
      const candidate = path.join(dir, relEntry);
      if (isClassicShowdownClientHtml(candidate)) {
        return { clientDir: dir, entryFile: candidate };
      }
    }
  }

  return null;
}

function resolveShowdownClientDir() {
  const entry = resolveShowdownClientEntry();
  if (entry) return entry.clientDir;
  const playDir = path.join(SHOWDOWN_CLIENT_ROOT, 'play.pokemonshowdown.com');
  return fs.existsSync(playDir) ? playDir : null;
}

setInterval(() => {
  const now = Date.now();
  // Limpa salas pendentes antigas (> 2h) para evitar acúmulo em memória
  if (showdownBridge.pendingRooms) {
    for (const [key, state] of showdownBridge.pendingRooms.entries()) {
      const lastActivity = Math.max(state.playerA?.lastSeenAt || 0, state.playerB?.lastSeenAt || 0);
      if (lastActivity > 0 && now - lastActivity > 2 * 60 * 60 * 1000) {
        showdownBridge.pendingRooms.delete(key);
      }
    }
  }
}, 60 * 1000).unref();

const LOCAL_SHOWDOWN_SERVER_EXPR = `var _isHttps=location.protocol==='https:';var _port=location.port?Number(location.port):(_isHttps?443:80);var srv={id:'gls',host:location.hostname||'localhost',port:_port,httpport:_port,altport:_port,https:_isHttps,registered:true};`;

const OFFICIAL_SHOWDOWN_SERVER_BOOTSTRAP = `(function(){window.Config=window.Config||{};${LOCAL_SHOWDOWN_SERVER_EXPR}window.Config.defaultserver=srv;window.Config.server=srv;window.Config.sockjsprefix='/showdown';window.Config.roomsFirstOpenScript=function(){};})();`;

const PRE_APP_BOOTSTRAP_JS = `(function(){window.Config=window.Config||{};${LOCAL_SHOWDOWN_SERVER_EXPR}window.Config.defaultserver=srv;window.Config.server=srv;window.Config.sockjsprefix='/showdown';window.Config.roomsFirstOpenScript=function(){};if(window.Storage){window.Storage.origin=location.protocol+'//'+location.hostname;}})();`;

const SHOWDOWN_ASSET_CACHE = new Map();
const SHOWDOWN_ASSET_CACHE_MAX_ENTRIES = 60;
const SHOWDOWN_ASSET_CACHE_MAX_BYTES = 8 * 1024 * 1024;
const SHOWDOWN_ASSET_CACHE_MAX_FILE_BYTES = 512 * 1024;
let showdownAssetCacheBytes = 0;

function shouldCacheShowdownAssetInMemory(relPath, byteLength) {
  if (byteLength > SHOWDOWN_ASSET_CACHE_MAX_FILE_BYTES) return false;
  if (
    relPath.startsWith('sprites/') ||
    relPath.startsWith('audio/') ||
    relPath.startsWith('fx/')
  ) {
    return false;
  }
  return true;
}

function setShowdownAssetCache(relPath, entry) {
  const size = entry?.buf?.byteLength || 0;
  if (!shouldCacheShowdownAssetInMemory(relPath, size)) return;

  const existing = SHOWDOWN_ASSET_CACHE.get(relPath);
  if (existing) {
    showdownAssetCacheBytes = Math.max(0, showdownAssetCacheBytes - (existing.buf?.byteLength || 0));
    SHOWDOWN_ASSET_CACHE.delete(relPath);
  }

  while (
    SHOWDOWN_ASSET_CACHE.size >= SHOWDOWN_ASSET_CACHE_MAX_ENTRIES ||
    (showdownAssetCacheBytes + size > SHOWDOWN_ASSET_CACHE_MAX_BYTES && SHOWDOWN_ASSET_CACHE.size > 0)
  ) {
    const oldestKey = SHOWDOWN_ASSET_CACHE.keys().next().value;
    if (!oldestKey) break;
    const oldest = SHOWDOWN_ASSET_CACHE.get(oldestKey);
    showdownAssetCacheBytes = Math.max(0, showdownAssetCacheBytes - (oldest?.buf?.byteLength || 0));
    SHOWDOWN_ASSET_CACHE.delete(oldestKey);
  }

  SHOWDOWN_ASSET_CACHE.set(relPath, entry);
  showdownAssetCacheBytes += size;
}

const SHOWDOWN_MIME_BY_EXT = {
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

function isValidShowdownAssetPath(relPath) {
  if (!relPath || relPath.includes('..') || relPath.startsWith('/')) return false;
  if (relPath === 'favicon.ico' || relPath === 'pokemonshowdownbeta.png') return true;
  return /^(?:js|style|data|config|fonts|sprites|fx|audio)\/[a-zA-Z0-9._/@-]+$/.test(relPath);
}

async function fetchShowdownAssetBuffer(relPath) {
  const cached = SHOWDOWN_ASSET_CACHE.get(relPath);
  if (cached) return cached;

  const ghPath = relPath.replace(/^js\/oldclient\//, 'src/oldclient/');
  const ghUrl = `https://raw.githubusercontent.com/smogon/pokemon-showdown-client/master/play.pokemonshowdown.com/${ghPath}`;
  const psUrl = `https://play.pokemonshowdown.com/${relPath}`;

  // Arquivos estáticos de oldclient/lib/style sofrem HTTP 521 no Cloudflare da Smogon sem cachebuster;
  // priorizamos raw.githubusercontent.com para esses arquivos e play.pokemonshowdown.com para data/compilados.
  const preferGithub =
    relPath.startsWith('js/oldclient/') ||
    relPath.startsWith('js/lib/') ||
    relPath.startsWith('style/') ||
    relPath.startsWith('fonts/');

  const candidates = preferGithub ? [ghUrl, psUrl] : [psUrl, ghUrl];
  const ext = path.extname(relPath).toLowerCase();
  const contentType = SHOWDOWN_MIME_BY_EXT[ext] || 'application/octet-stream';

  for (const url of candidates) {
    try {
      const upstream = await fetch(url, {
        headers: { 'User-Agent': 'GLS-Tournament-Bridge/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) continue;

      let buf = Buffer.from(await upstream.arrayBuffer());
      if (relPath === 'config/config.js') {
        buf = Buffer.concat([buf, Buffer.from(`\n;${OFFICIAL_SHOWDOWN_SERVER_BOOTSTRAP}\n`, 'utf-8')]);
      }

      const entry = { buf, contentType };
      setShowdownAssetCache(relPath, entry);
      return entry;
    } catch {
      // Tenta próximo upstream
    }
  }

  return null;
}

function buildHostedShowdownClientHtml() {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta id="viewport" name="viewport" content="width=device-width" />
  <title>Showdown!</title>
  <meta http-equiv="X-UA-Compatible" content="IE=Edge" />
  <link rel="shortcut icon" href="/showdown-client/ps/favicon.ico" id="dynamic-favicon" />
  <link rel="stylesheet" href="/showdown-client/ps/style/battle.css" />
  <link rel="stylesheet" href="/showdown-client/ps/style/oldclient.css" />
  <link rel="stylesheet" href="/showdown-client/ps/style/sim-types.css" />
  <link rel="stylesheet" href="/showdown-client/ps/style/utilichart.css" />
  <link rel="stylesheet" href="/showdown-client/ps/style/font-awesome.css" />
</head>
<body>
  <div id="header" class="header">
    <img class="logo" src="/showdown-client/ps/pokemonshowdownbeta.png" alt="Pokémon Showdown!" width="146" height="44" />
    <div class="maintabbarbottom"></div>
  </div>
  <div class="ps-room scrollable" id="mainmenu">
    <div class="mainmenuwrapper">
      <div class="leftmenu">
        <div class="mainmenu">
          <div id="loading-message" class="mainmessage">Initializing...</div>
        </div>
      </div>
      <div class="rightmenu"></div>
    </div>
  </div>
  <script>var LM = document.getElementById('loading-message'); if (LM) LM.innerHTML += ' DONE<br />Loading libraries...';</script>
  <script nomodule src="/showdown-client/ps/js/lib/ps-polyfill.js"></script>
  <script src="/showdown-client/ps/config/config.js"></script>
  <script src="/showdown-client/ps/js/lib/jquery-2.2.4.min.js"></script>
  <script src="/showdown-client/ps/js/lib/jquery-cookie.js"></script>
  <script src="/showdown-client/ps/js/lib/autoresize.jquery.min.js"></script>
  <script src="/showdown-client/ps/js/battle-sound.js"></script>
  <script src="/showdown-client/ps/js/lib/html-css-sanitizer-minified.js"></script>
  <script src="/showdown-client/ps/js/lib/lodash.core.js"></script>
  <script src="/showdown-client/ps/js/lib/backbone.js"></script>
  <script src="/showdown-client/ps/js/lib/d3.v3.min.js"></script>
  <script src="/showdown-client/ps/js/battledata.js"></script>
  <script src="/showdown-client/ps/js/oldclient/storage.js"></script>
  <script src="/showdown-client/ps/data/pokedex-mini.js"></script>
  <script src="/showdown-client/ps/data/typechart.js"></script>
  <script src="/showdown-client/ps/js/battle.js"></script>
  <script src="/showdown-client/ps/js/lib/sockjs-1.4.0-nwjsfix.min.js"></script>
  <script src="/showdown-client/ps/js/lib/color-thief.min.js"></script>
  <script src="/showdown-client/ps/data/commands.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-topbar.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-mainmenu.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-teambuilder.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-ladder.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-chat.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-chat-tournament.js"></script>
  <script src="/showdown-client/ps/js/battle-tooltips.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-battle.js"></script>
  <script src="/showdown-client/ps/js/oldclient/client-rooms.js"></script>
  <script src="/showdown-client/ps/data/graphics.js"></script>
  <script>
    var app;
    if (self === top) {
      app = new App();
    }
  </script>
  <script src="/showdown-client/ps/data/pokedex.js"></script>
  <script src="/showdown-client/ps/data/moves.js"></script>
  <script src="/showdown-client/ps/data/items.js"></script>
  <script src="/showdown-client/ps/data/abilities.js"></script>
  <script src="/showdown-client/ps/data/search-index.js"></script>
  <script src="/showdown-client/ps/data/teambuilder-tables.js"></script>
  <script src="/showdown-client/ps/js/battle-dex-search.js"></script>
  <script src="/showdown-client/ps/js/oldclient/search.js"></script>
  <script src="/showdown-client/ps/data/aliases.js" async></script>
</body>
</html>`;
}

const PRE_STORAGE_BOOTSTRAP_JS = `<script>(function(){window.Config=window.Config||{};${LOCAL_SHOWDOWN_SERVER_EXPR}window.Config.defaultserver=srv;window.Config.server=srv;window.Config.sockjsprefix='/showdown';window.Config.roomsFirstOpenScript=function(){};window.__glsOrigClientRoute=window.Config.routes&&window.Config.routes.client;if(window.Config.routes&&location.protocol==='https:'){window.Config.routes.client=location.hostname;}})();</script>`;

const POST_STORAGE_BOOTSTRAP_JS = `<script>(function(){if(window.Config&&window.Config.routes&&window.__glsOrigClientRoute){window.Config.routes.client=window.__glsOrigClientRoute;}if(window.Storage){window.Storage.origin=location.protocol+'//'+location.hostname;if(window.Storage.whenPrefsLoaded&&!window.Storage.whenPrefsLoaded.isLoaded){window.Storage.whenPrefsLoaded.load();}if(window.Storage.whenTeamsLoaded&&!window.Storage.whenTeamsLoaded.isLoaded){window.Storage.whenTeamsLoaded.load();}}document.querySelectorAll('iframe[src*="crossdomain.php"],iframe[src*="crossprotocol.html"]').forEach(function(el){el.remove();});})();</script>`;

function buildInjectedShowdownHtml(entryFile) {
  let html = entryFile ? fs.readFileSync(entryFile, 'utf-8') : buildHostedShowdownClientHtml();

  // Remove <base href="//play.pokemonshowdown.com/"> para evitar quebra de URLs relativas do embed
  html = html.replace(/<base\b[^>]*>/gi, '');

  // Remove o bloco inline do cliente desktop NW.js (nw.gui) e clean-cookies.php
  html = html.replace(/<script\b[^>]*>[\s\S]*?nw\.gui[\s\S]*?<\/script>/gi, '');
  html = html.replace(/<script\b[^>]*clean-cookies\.php[^>]*><\/script>/gi, '');

  // Redireciona assets JS/CSS/data/config do Showdown para o proxy same-origin (/showdown-client/ps/)
  // evitando bloqueio OpaqueResponseBlocking (Firefox) e HTTP 521 intermitente do Cloudflare.
  html = html.replace(
    /((?:src|href)=["'])(?:https?:)?\/\/play\.pokemonshowdown\.com\/(js|style|data|config|fonts)\//gi,
    '$1/showdown-client/ps/$2/'
  );

  // Permite execução dentro do iframe do modal do GLS sem redirecionar a janela principal
  html = html.replace(/if\s*\(\s*(?:window\.)?self\s*===\s*(?:window\.)?top\s*\)/g, 'if (true)');
  html = html.replace(/if\s*\(\s*(?:window\.)?self\s*!==?\s*(?:window\.)?top\s*\)/g, 'if (false)');
  html = html.replace(/if\s*\(\s*(?:window\.)?top\s*!==?\s*(?:window\.)?self\s*\)/g, 'if (false)');
  html = html.replace(/top\.location(?:\.href)?\s*=\s*[^;]+/g, 'void 0');
  html = html.replace(/top\.location\.replace\([^)]*\)/g, 'void 0');

  // storage.js executa Storage.initialize() imediatamente ao carregar; ajusta Config.routes.client
  // antes e restaura logo depois para evitar o iframe crossdomain.php e liberar whenPrefsLoaded.
  html = html.replace(
    /(<script\b[^>]*storage\.js[^>]*><\/script>)/i,
    `${PRE_STORAGE_BOOTSTRAP_JS}\n$1\n${POST_STORAGE_BOOTSTRAP_JS}`
  );

  // Garante Config.server (HTTPS porta 443) e window.app antes de new App()
  html = html.replace(
    /(?<![.\w$])(?:window\.)?app\s*=\s*new\s+App\s*\(\s*\)\s*;?/,
    `${PRE_APP_BOOTSTRAP_JS}\nwindow.app = app = new App();`
  );

  const headCfg =
    `<script>(function(){window.__glsInitialSearch=window.location.search||'';window.Config=window.Config||{};${LOCAL_SHOWDOWN_SERVER_EXPR}window.Config.defaultserver=srv;window.Config.server=srv;window.Config.sockjsprefix='/showdown';window.Config.roomsFirstOpenScript=function(){};var isEmbed=/(?:\\?|&)embed=1(?:&|$)/.test(window.__glsInitialSearch);if(isEmbed){try{var _origReplaceState=window.history&&window.history.replaceState;if(typeof _origReplaceState==='function'){window.history.replaceState=function(state,title,url){if(typeof url==='string'&&url===window.location.pathname&&window.__glsInitialSearch){return _origReplaceState.call(this,state,title,url+window.__glsInitialSearch);}return _origReplaceState.apply(this,arguments);};}}catch(_){}document.documentElement.classList.add('dark','gls-embed-root');document.documentElement.style.colorScheme='dark';try{var raw=localStorage.getItem('showdown_prefs');var prefs=raw?JSON.parse(raw):{};if(!prefs||typeof prefs!=='object')prefs={};prefs.dark=true;prefs.theme='dark';prefs.mute=true;prefs.effectvolume=0;prefs.musicvolume=0;prefs.notifvolume=0;localStorage.setItem('showdown_prefs',JSON.stringify(prefs));localStorage.setItem('showdown_dark','1');}catch(_){}window.__glsAllowAudio=false;try{var origPlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(!window.__glsAllowAudio){this.muted=true;this.volume=0;}return origPlay.apply(this,arguments);};}catch(_){}}})();</script>`;
  if (!html.includes('gls-embed-root')) {
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${headCfg}`);
    } else if (/<!doctype[^>]*>/i.test(html)) {
      html = html.replace(/<!doctype[^>]*>/i, (m) => `${m}\n${headCfg}`);
    } else {
      html = `${headCfg}\n${html}`;
    }
  }

  if (fs.existsSync(EMBED_SNIPPET_PATH) && !html.includes('initTournamentEmbed')) {
    const snippet = fs.readFileSync(EMBED_SNIPPET_PATH, 'utf-8');
    const idx = html.toLowerCase().lastIndexOf('</body>');
    html =
      idx >= 0
        ? html.slice(0, idx) + snippet + '\n' + html.slice(idx)
        : html + '\n' + snippet;
  }

  return html;
}

app.get(['/showdown-client', '/showdown-client/', '/showdown-client/index.html'], (req, res) => {
  const entry = resolveShowdownClientEntry();

  try {
    const html = buildInjectedShowdownHtml(entry?.entryFile || null);
    return res.type('html').send(html);
  } catch (err) {
    console.error('[ShowdownClient] Erro ao montar HTML da arena:', err);
    return res.status(500).send('Erro ao carregar cliente do Pokémon Showdown.');
  }
});

app.get('/showdown-client/ps/*', async (req, res) => {
  const relPath = String(req.params[0] || '').replace(/^\/+/, '');
  if (!isValidShowdownAssetPath(relPath)) {
    return res.status(400).send('Asset inválido.');
  }

  const asset = await fetchShowdownAssetBuffer(relPath);
  if (!asset) {
    return res.status(502).send('Não foi possível obter asset do Pokémon Showdown.');
  }

  res.setHeader('Content-Type', asset.contentType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.send(asset.buf);
});

app.get('/showdown-client/config/config.js', (req, res, next) => {
  const clientDir = resolveShowdownClientDir();
  if (!clientDir) return next();
  const cfgPath = path.join(clientDir, 'config', 'config.js');
  if (!fs.existsSync(cfgPath)) return next();
  try {
    const rawCfg = fs.readFileSync(cfgPath, 'utf-8');
    const override = `\n;${OFFICIAL_SHOWDOWN_SERVER_BOOTSTRAP}\n`;
    return res.type('application/javascript').send(rawCfg + override);
  } catch {
    return next();
  }
});

app.use('/showdown-client', (req, res, next) => {
  const clientDir = resolveShowdownClientDir();
  if (!clientDir) return next();
  return express.static(clientDir, { index: false })(req, res, next);
});

// Evita que JS/CSS ausentes de /showdown-client caiam no fallback HTML do React
app.use('/showdown-client', (_req, res) => {
  return res.status(404).send('Asset do Pokémon Showdown não encontrado.');
});

// ==========================================
// REPORTES DE BUGS (TEXTO + IMAGENS)
// ==========================================
const BUG_REPORT_CATEGORIES = new Set([
  'visual',
  'batalha',
  'pve',
  'campeonatos',
  'equipes',
  'outro',
]);
const SAFE_BUG_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const memoryBugReports = [];

function normalizeBugReportImages(rawImages) {
  if (!Array.isArray(rawImages)) return { ok: true, images: [] };
  if (rawImages.length > 4) {
    return { ok: false, error: 'Envie no máximo 4 imagens por relato.' };
  }
  const normalized = [];
  for (const img of rawImages) {
    if (typeof img !== 'string') {
      return { ok: false, error: 'Formato de imagem inválido.' };
    }
    const trimmed = img.trim();
    if (!trimmed) continue;
    if (trimmed.length > 1_900_000) {
      return { ok: false, error: 'Uma das imagens excede o tamanho máximo permitido.' };
    }
    if (!SAFE_BUG_IMAGE_DATA_URL_RE.test(trimmed)) {
      return {
        ok: false,
        error: 'Apenas imagens PNG, JPG, WEBP ou GIF são aceitas.',
      };
    }
    normalized.push(trimmed);
  }
  return { ok: true, images: normalized };
}

function toPublicBugReport(row) {
  return {
    id: row.id,
    username: row.username || 'Convidado',
    category: row.category || 'outro',
    area: row.area || '',
    description: row.description || '',
    images: Array.isArray(row.images) ? row.images : [],
    status: row.status || 'recebido',
    createdAt: row.createdAt || new Date().toISOString(),
  };
}

app.get('/api/bug-reports', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    if (shouldUsePool()) {
      const { rows } = await pool.query(
        `SELECT id, username, category, area, description, images, status, created_at
         FROM gls_bug_reports
         ORDER BY created_at DESC
         LIMIT 50`
      );
      return res.json({
        ok: true,
        reports: rows.map((r) =>
          toPublicBugReport({
            id: r.id,
            username: r.username,
            category: r.category,
            area: r.area,
            description: r.description,
            images: Array.isArray(r.images) ? r.images : [],
            status: r.status,
            createdAt: new Date(r.created_at).toISOString(),
          })
        ),
      });
    }

    if (!DATABASE_URL && !FORCE_DB_UNAVAILABLE) {
      const db = loadLocalDatabase();
      const reports = (Array.isArray(db.bugReports) ? db.bugReports : [])
        .slice(0, 50)
        .map(toPublicBugReport);
      return res.json({ ok: true, reports });
    }

    return res.json({ ok: true, reports: memoryBugReports.slice(0, 50).map(toPublicBugReport) });
  } catch (err) {
    return handleDbRouteError(
      err,
      res,
      'Não foi possível carregar os relatos.',
      'Erro em GET /api/bug-reports:'
    );
  }
});

app.post('/api/bug-reports', async (req, res) => {
  try {
    if (!checkRateLimit(req, 'bug-reports:create', 10, 10 * 60 * 1000)) {
      return res.status(429).json({
        ok: false,
        error: 'Muitos relatos enviados em sequência. Aguarde alguns minutos.',
      });
    }

    const callerId = await accountUser(req, { allowGuest: true });
    let resolvedUsername = 'Convidado';
    if (callerId && !isGuestUserId(callerId)) {
      const userRec = await getUserRecordById(callerId);
      if (userRec?.username) {
        resolvedUsername = userRec.username;
      }
    }

    const { category, area, description, images } = req.body ?? {};
    const safeCategory =
      typeof category === 'string' && BUG_REPORT_CATEGORIES.has(category.trim())
        ? category.trim()
        : 'outro';
    const safeArea = typeof area === 'string' ? area.trim().slice(0, 80) : '';
    const safeDescription = typeof description === 'string' ? description.trim() : '';

    if (safeDescription.length < 8) {
      return res.status(400).json({
        ok: false,
        error: 'Descreva o problema com pelo menos 8 caracteres.',
      });
    }
    if (safeDescription.length > 3000) {
      return res.status(400).json({
        ok: false,
        error: 'A descrição pode ter no máximo 3000 caracteres.',
      });
    }

    const imageCheck = normalizeBugReportImages(images);
    if (!imageCheck.ok) {
      return res.status(400).json({ ok: false, error: imageCheck.error });
    }

    const report = {
      id: `bug-${crypto.randomUUID()}`,
      userId: callerId || null,
      username: resolvedUsername,
      category: safeCategory,
      area: safeArea,
      description: safeDescription,
      images: imageCheck.images,
      status: 'recebido',
      createdAt: new Date().toISOString(),
    };

    if (shouldUsePool()) {
      await pool.query(
        `INSERT INTO gls_bug_reports (id, user_id, username, category, area, description, images, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
        [
          report.id,
          report.userId,
          report.username,
          report.category,
          report.area,
          report.description,
          JSON.stringify(report.images),
          report.status,
          report.createdAt,
        ]
      );
      return res.status(201).json({ ok: true, report: toPublicBugReport(report) });
    }

    if (!DATABASE_URL && !FORCE_DB_UNAVAILABLE) {
      const db = loadLocalDatabase();
      const prev = Array.isArray(db.bugReports) ? db.bugReports : [];
      db.bugReports = [report, ...prev].slice(0, 200);
      saveLocalDatabase(db);
      return res.status(201).json({ ok: true, report: toPublicBugReport(report) });
    }

    memoryBugReports.unshift(report);
    if (memoryBugReports.length > 100) memoryBugReports.length = 100;
    return res.status(201).json({ ok: true, report: toPublicBugReport(report) });
  } catch (err) {
    return handleDbRouteError(
      err,
      res,
      'Não foi possível registrar o relato.',
      'Erro em POST /api/bug-reports:'
    );
  }
});

app.all('/api/*', (_req, res) => {
  return res.status(404).json({ ok: false, error: 'Rota de API não encontrada.' });
});

const NO_HMR_VITE_CLIENT_JS = `const sheetsMap = new Map();
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`;

async function mountFrontendHandlers() {
  const indexPath = path.join(DIST_DIR, 'index.html');
  const shouldUseViteMiddleware =
    process.env.GLS_VITE_MIDDLEWARE === '1' ||
    (process.env.NODE_ENV !== 'production' && !fs.existsSync(indexPath));

  if (shouldUseViteMiddleware) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          ws: false,
          hmr: false,
          allowedHosts: true,
        },
        appType: 'spa',
      });

      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        return res.type('application/javascript; charset=utf-8').send(NO_HMR_VITE_CLIENT_JS);
      });
      app.use((req, res, next) => {
        const clientDir = resolveShowdownClientDir();
        if (!clientDir) return next();
        return express.static(clientDir, { index: false })(req, res, next);
      });
      app.use(vite.middlewares);
      console.log('[0/3] Vite dev middleware montado no Express.');
      return;
    } catch (viteErr) {
      console.warn(
        '[0/3] Não foi possível montar o Vite dev middleware; usando dist/ estático:',
        viteErr?.message || viteErr
      );
    }
  }

  // ==========================================
  // SERVIR FRONT-END BUILDADO (VITE DIST)
  // ==========================================
  app.use(express.static(DIST_DIR));

  app.use((req, res, next) => {
    const clientDir = resolveShowdownClientDir();
    if (!clientDir) return next();
    return express.static(clientDir, { index: false })(req, res, next);
  });

  app.get('*', (_req, res) => {
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }

    return res.status(503).send(
      'Build do front-end não encontrado. Execute "npm run build" antes de iniciar o servidor.'
    );
  });
}

async function startServer() {
  await mountFrontendHandlers();

  const httpServer = http.createServer(app);
  showdownLocalServer.attachToHttpServer(httpServer);

  await new Promise((resolve) => {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`[1/3] Porta HTTP ${PORT} aberta para o Render.`);
      resolve();
    });
  });

  if (shouldUsePool()) {
    try {
      await initPostgresDatabase();
      console.log('[2/3] Banco PostgreSQL inicializado com sucesso.');
    } catch (pgErr) {
      console.error('[2/3] Falha ao conectar no PostgreSQL (modo convidado ativo até reconexão):', pgErr.message);
      dbBreaker.markUnavailable(pgErr);
      dbCache.clear();
    }
  } else if (!DATABASE_URL && !FORCE_DB_UNAVAILABLE) {
    ensureDataDir();
    loadLocalDatabase();
    console.log('[2/3] Banco local JSON carregado.');
  } else {
    console.log('[2/3] Banco de dados indisponível — executando em modo convidado.');
  }

  // Limpeza periódica de sessões expiradas (reduz carga e armazenamento no PostgreSQL)
  const sessionCleanupTimer = setInterval(() => {
    if (!shouldUsePool()) return;
    pool.query('DELETE FROM gls_account_sessions WHERE expires_at < NOW()').catch((err) => {
      if (isDatabaseUnavailableError(err)) {
        dbBreaker.markUnavailable(err);
        dbCache.clear();
      }
    });
  }, 30 * 60 * 1000);
  if (typeof sessionCleanupTimer.unref === 'function') {
    sessionCleanupTimer.unref();
  }

  showdownBridge.connect();

  const bootRss = Math.round(process.memoryUsage().rss / 1024 / 1024);
  console.log(`[3/3] Servidor GLS online! (RAM: ${bootRss} MB | Simulador Pokémon Showdown integrado)`);
  console.log(`\n  >>> Acesse: http://localhost:${PORT} <<<\n`);
}

startServer().catch((err) => {
  console.error('Erro na rotina de inicialização:', err);
});
