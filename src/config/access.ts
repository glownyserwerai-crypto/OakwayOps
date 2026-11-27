import {
  DEFAULT_FIELD_ENGINEER,
  MANAGING_DIRECTOR,
  RoleView,
  SystemActor,
} from '../types';

export const SESSION_STORAGE_KEY = 'oakway_opshub_session_v2';
export const LEGACY_SESSION_STORAGE_KEYS = ['oakway_opshub_session_v1'];

export interface AccessProfile {
  pin: string;
  actor: SystemActor;
  roleView: RoleView;
  roleTitle: string;
}

export interface AccessSession {
  actor: SystemActor;
  roleView: RoleView;
  roleTitle: string;
  authenticatedAt: string; // ISO-8601 timestamp
}

/**
 * Authorised 4-digit PIN access directory for Oakway OpsHub.
 * Edit these PINs prior to production deployment if required.
 */
export const AUTHORISED_ACCESS_PROFILES: readonly AccessProfile[] = [
  {
    pin: '2026',
    actor: MANAGING_DIRECTOR,
    roleView: 'md',
    roleTitle: 'Managing Director',
  },
  {
    pin: '4820',
    actor: DEFAULT_FIELD_ENGINEER,
    roleView: 'ops',
    roleTitle: 'Field Engineering & Automation',
  },
] as const;

export interface SessionStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function authenticatePin(pin: string): AccessSession | null {
  const cleaned = pin.trim();
  if (!/^\d{4}$/.test(cleaned)) return null;

  const matched = AUTHORISED_ACCESS_PROFILES.find((profile) => profile.pin === cleaned);
  if (!matched) return null;

  return {
    actor: matched.actor,
    roleView: matched.roleView,
    roleTitle: matched.roleTitle,
    authenticatedAt: new Date().toISOString(),
  };
}

function getBrowserStorage(storage?: SessionStorageAdapter): SessionStorageAdapter | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function isValidAccessSession(input: unknown): input is AccessSession {
  if (!input || typeof input !== 'object') return false;
  const candidate = input as Partial<AccessSession>;
  const validActor =
    candidate.actor === MANAGING_DIRECTOR || candidate.actor === DEFAULT_FIELD_ENGINEER;
  const validRole = candidate.roleView === 'md' || candidate.roleView === 'ops';
  return (
    validActor &&
    validRole &&
    typeof candidate.roleTitle === 'string' &&
    typeof candidate.authenticatedAt === 'string'
  );
}

export function loadStoredSession(storage?: SessionStorageAdapter): AccessSession | null {
  const adapter = getBrowserStorage(storage);
  if (!adapter) return null;
  for (const legacyKey of LEGACY_SESSION_STORAGE_KEYS) {
    try {
      adapter.removeItem(legacyKey);
    } catch {
      // Ignore storage errors cleanly
    }
  }
  try {
    const raw = adapter.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isValidAccessSession(parsed)) {
      return parsed;
    }
    adapter.removeItem(SESSION_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function saveStoredSession(
  session: AccessSession,
  storage?: SessionStorageAdapter
): void {
  const adapter = getBrowserStorage(storage);
  if (!adapter) return;
  try {
    adapter.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearStoredSession(storage?: SessionStorageAdapter): void {
  const adapter = getBrowserStorage(storage);
  if (!adapter) return;
  for (const legacyKey of LEGACY_SESSION_STORAGE_KEYS) {
    try {
      adapter.removeItem(legacyKey);
    } catch {
      // Ignore storage errors cleanly
    }
  }
  try {
    adapter.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}
