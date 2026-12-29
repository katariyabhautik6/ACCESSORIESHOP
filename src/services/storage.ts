import { AuthUser, ERPDatabase, NavSection } from '../types/erp';
import { createSeedDatabase, DB_VERSION } from '../data/seedData';

const DB_KEY = 'ashop_india_erp_db_v1';
const AUTH_KEY = 'ashop_india_erp_session_v1';
const NAV_KEY = 'ashop_india_erp_active_section_v1';

export function loadDatabase(): ERPDatabase {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as ERPDatabase;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== DB_VERSION) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
}

export function saveDatabase(db: ERPDatabase): void {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist ERP database to LocalStorage:', err);
  }
}

export function resetDatabase(): ERPDatabase {
  const seed = createSeedDatabase();
  saveDatabase(seed);
  return seed;
}

export function loadSession(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    // Remove deprecated Production Operator session safely
    if (parsed?.role === 'production_operator') {
      window.localStorage.removeItem(AUTH_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(user: AuthUser | null): void {
  try {
    if (!user) {
      window.localStorage.removeItem(AUTH_KEY);
    } else {
      window.localStorage.setItem(AUTH_KEY, JSON.stringify(user));
    }
  } catch (err) {
    console.error('Failed to persist session to LocalStorage:', err);
  }
}

export function loadActiveSection(): NavSection | null {
  try {
    const raw = window.localStorage.getItem(NAV_KEY);
    return raw ? (raw as NavSection) : null;
  } catch {
    return null;
  }
}

export function saveActiveSection(section: NavSection): void {
  try {
    window.localStorage.setItem(NAV_KEY, section);
  } catch {
    // ignore storage errors
  }
}

export function getStorageUsageBytes(): { usedBytes: number; dbBytes: number } {
  try {
    let total = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k) {
        const v = window.localStorage.getItem(k) ?? '';
        total += (k.length + v.length) * 2;
      }
    }
    const dbStr = window.localStorage.getItem(DB_KEY) ?? '';
    return { usedBytes: total, dbBytes: dbStr.length * 2 };
  } catch {
    return { usedBytes: 0, dbBytes: 0 };
  }
}
