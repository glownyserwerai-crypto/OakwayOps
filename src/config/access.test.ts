import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  authenticatePin,
  clearStoredSession,
  loadStoredSession,
  saveStoredSession,
  SESSION_STORAGE_KEY,
  SessionStorageAdapter,
} from './access';

function createMemoryStorage(): SessionStorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('PIN Access Gate Authentication & Session Persistence', () => {
  it('authenticates Alvin Clarke with PIN 2026 and routes to MD View', () => {
    const session = authenticatePin('2026');
    assert.ok(session);
    assert.equal(session.actor, 'Alvin Clarke');
    assert.equal(session.roleView, 'md');
    assert.equal(session.roleTitle, 'Managing Director');
  });

  it('authenticates Kamil Kopec with PIN 4820 and routes to Field Ops', () => {
    const session = authenticatePin('4820');
    assert.ok(session);
    assert.equal(session.actor, 'Kamil Kopec');
    assert.equal(session.roleView, 'ops');
    assert.equal(session.roleTitle, 'Field Engineering & Automation');
  });

  it('rejects unauthorised or malformed PINs cleanly', () => {
    assert.equal(authenticatePin('0000'), null);
    assert.equal(authenticatePin('9999'), null);
    assert.equal(authenticatePin('202'), null);
    assert.equal(authenticatePin('20260'), null);
    assert.equal(authenticatePin('abcd'), null);
  });

  it('clears legacy v1 session on load and persists/clears session under oakway_opshub_session_v2', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      'oakway_opshub_session_v1',
      JSON.stringify({
        actor: 'Kamil Kopec',
        roleView: 'ops',
        roleTitle: 'Field Engineering & Automation',
        authenticatedAt: '2026-11-27T00:00:00.000Z',
      })
    );

    assert.equal(loadStoredSession(storage), null);
    assert.equal(storage.getItem('oakway_opshub_session_v1'), null);

    const session = authenticatePin('2026');
    assert.ok(session);

    saveStoredSession(session, storage);
    assert.equal(SESSION_STORAGE_KEY, 'oakway_opshub_session_v2');
    assert.ok(storage.getItem(SESSION_STORAGE_KEY));

    const reloaded = loadStoredSession(storage);
    assert.deepEqual(reloaded, session);

    clearStoredSession(storage);
    assert.equal(loadStoredSession(storage), null);
  });

  it('discards corrupted or invalid stored sessions cleanly', () => {
    const storage = createMemoryStorage();
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ actor: 'Unknown', roleView: 'md' }));
    assert.equal(loadStoredSession(storage), null);
    assert.equal(storage.getItem(SESSION_STORAGE_KEY), null);
  });
});
