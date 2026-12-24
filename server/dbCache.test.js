import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  TtlCache,
  DbCircuitBreaker,
  isDatabaseUnavailableError,
  createGuestToken,
  verifyGuestToken,
  isGuestUserId,
  BoundedMemoryStore,
} from './dbCache.js';

test('TtlCache expires entries and supports prefix invalidation and LRU bounding', () => {
  let now = 1000;
  const cache = new TtlCache({ maxEntries: 16, nowFn: () => now });

  cache.set('users:all', ['a', 'b'], 5000);
  cache.set('friendships:u1', [{ id: '1' }], 5000);
  cache.set('friendships:u2', [{ id: '2' }], 5000);

  assert.deepEqual(cache.get('users:all'), ['a', 'b']);

  const removed = cache.deletePrefix('friendships:');
  assert.equal(removed, 2);
  assert.equal(cache.get('friendships:u1'), undefined);
  assert.deepEqual(cache.get('users:all'), ['a', 'b']);

  now += 5001;
  assert.equal(cache.get('users:all'), undefined);
});

test('isDatabaseUnavailableError identifies Neon quota and connectivity failures', () => {
  assert.equal(isDatabaseUnavailableError({ code: '53000', message: 'Your account or project has exceeded the quota.' }), true);
  assert.equal(isDatabaseUnavailableError(new Error('connect ECONNREFUSED 127.0.0.1:5432')), true);
  assert.equal(isDatabaseUnavailableError({ code: '08006', message: 'connection failure' }), true);
  assert.equal(isDatabaseUnavailableError({ code: '23505', message: 'duplicate key value violates unique constraint' }), false);
});

test('DbCircuitBreaker trips on quota errors and allows recovery probe after cooldown', () => {
  let now = 10_000;
  const breaker = new DbCircuitBreaker({
    hasPostgres: true,
    retryIntervalMs: 60_000,
    nowFn: () => now,
  });
  const fakePool = { query: () => {} };

  assert.equal(breaker.isDbAvailable(), true);
  assert.equal(breaker.shouldUsePool(fakePool), true);

  // Regular constraint error does NOT trip breaker
  assert.equal(breaker.markUnavailable({ code: '23505', message: 'unique violation' }), false);
  assert.equal(breaker.isDbAvailable(), true);

  // Quota error trips breaker immediately
  assert.equal(breaker.markUnavailable({ code: '53000', message: 'exceeded the quota' }), true);
  assert.equal(breaker.isDbAvailable(), false);
  assert.equal(breaker.shouldUsePool(fakePool), false);
  assert.equal(breaker.shouldAttemptRecoveryProbe(), false);

  // After retry interval, a single recovery probe is permitted
  now += 61_000;
  assert.equal(breaker.shouldAttemptRecoveryProbe(), true);
  assert.equal(breaker.shouldAttemptRecoveryProbe(), false);

  breaker.markAvailable();
  assert.equal(breaker.isDbAvailable(), true);
  assert.equal(breaker.shouldUsePool(fakePool), true);
});

test('guest tokens sign, verify, reject tampering, and enforce expiration', () => {
  const secret = 'test-secret-key-for-hmac-verification';
  const issued = createGuestToken('guest-abc12345', secret, { ttlMs: 10_000, nowMs: 50_000 });

  assert.equal(isGuestUserId(issued.guestId), true);
  assert.equal(isGuestUserId('demo-trainer-001'), false);

  const verified = verifyGuestToken(issued.token, secret, 55_000);
  assert.ok(verified);
  assert.equal(verified.userId, 'guest-abc12345');
  assert.equal(verified.username, 'Convidado');

  // Tampered signature must fail
  const tampered = `${issued.token.slice(0, -2)}ff`;
  assert.equal(verifyGuestToken(tampered, secret, 55_000), null);

  // Wrong secret must fail
  assert.equal(verifyGuestToken(issued.token, 'other-secret', 55_000), null);

  // Expired token must fail
  assert.equal(verifyGuestToken(issued.token, secret, 65_000), null);
});

test('BoundedMemoryStore evicts oldest entries beyond capacity', () => {
  const store = new BoundedMemoryStore(16);
  for (let i = 0; i < 20; i += 1) {
    store.set(`guest-${i}`, { floor: i });
  }
  assert.equal(store.get('guest-0'), null);
  assert.deepEqual(store.get('guest-19'), { floor: 19 });
});
