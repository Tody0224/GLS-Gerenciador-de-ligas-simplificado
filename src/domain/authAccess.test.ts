import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  isAuthenticatedAccount,
  isDatabaseRequiredPath,
  resolveFeatureAccess,
  resolveGuestDestination,
  shouldRunCloudSync,
  shouldShowLoginControls,
} from './authAccess';

const realSession = {
  userId: 'user-1',
  username: 'red',
  loggedInAt: '2026-01-01T00:00:00.000Z',
  token: 'a'.repeat(64),
};

const guestSession = {
  userId: 'guest-12345678',
  username: 'Convidado',
  isGuest: true,
  loggedInAt: '2026-01-01T00:00:00.000Z',
  token: 'guest.payload.sig',
};

test('resolveFeatureAccess allows non-DB features in all states', () => {
  assert.equal(resolveFeatureAccess({ dbAvailable: true, session: null, requiresDb: false }), 'allow');
  assert.equal(resolveFeatureAccess({ dbAvailable: false, session: null, requiresDb: false }), 'allow');
  assert.equal(resolveFeatureAccess({ dbAvailable: false, session: guestSession, requiresDb: false }), 'allow');
});

test('resolveFeatureAccess prompts login when DB is available and user is guest or logged out', () => {
  assert.equal(resolveFeatureAccess({ dbAvailable: true, session: null, requiresDb: true }), 'prompt-login');
  assert.equal(resolveFeatureAccess({ dbAvailable: true, session: guestSession, requiresDb: true }), 'prompt-login');
  assert.equal(resolveFeatureAccess({ dbAvailable: true, session: realSession, requiresDb: true }), 'allow');
});

test('resolveFeatureAccess returns unavailable for DB features when DB is unavailable', () => {
  assert.equal(resolveFeatureAccess({ dbAvailable: false, session: null, requiresDb: true }), 'unavailable');
  assert.equal(resolveFeatureAccess({ dbAvailable: false, session: guestSession, requiresDb: true }), 'unavailable');
  assert.equal(resolveFeatureAccess({ dbAvailable: false, session: realSession, requiresDb: true }), 'unavailable');
});

test('shouldShowLoginControls hides login when DB is unavailable or user is logged in', () => {
  assert.equal(shouldShowLoginControls({ dbAvailable: true, session: null }), true);
  assert.equal(shouldShowLoginControls({ dbAvailable: true, session: guestSession }), true);
  assert.equal(shouldShowLoginControls({ dbAvailable: true, session: realSession }), false);
  assert.equal(shouldShowLoginControls({ dbAvailable: false, session: null }), false);
  assert.equal(shouldShowLoginControls({ dbAvailable: false, session: guestSession }), false);
});

test('shouldRunCloudSync only activates for real authenticated users with available DB', () => {
  assert.equal(shouldRunCloudSync({ dbAvailable: true, session: realSession }), true);
  assert.equal(shouldRunCloudSync({ dbAvailable: false, session: realSession }), false);
  assert.equal(shouldRunCloudSync({ dbAvailable: true, session: guestSession }), false);
  assert.equal(shouldRunCloudSync({ dbAvailable: true, session: null }), false);
  assert.equal(isAuthenticatedAccount(guestSession), false);
  assert.equal(isAuthenticatedAccount(realSession), true);
});

test('resolveGuestDestination redirects away from DB-only routes when continuing as guest', () => {
  assert.equal(isDatabaseRequiredPath('/campeonatos'), true);
  assert.equal(isDatabaseRequiredPath('/campeonatos/123'), true);
  assert.equal(isDatabaseRequiredPath('/amigos'), true);
  assert.equal(isDatabaseRequiredPath('/pve'), false);
  assert.equal(resolveGuestDestination('/campeonatos'), '/regulacoes');
  assert.equal(resolveGuestDestination('/amigos'), '/regulacoes');
  assert.equal(resolveGuestDestination('/pve'), '/pve');
  assert.equal(resolveGuestDestination('/team-builder'), '/team-builder');
  assert.equal(resolveGuestDestination(null), '/regulacoes');
});
