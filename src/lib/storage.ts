import { normalizeShoot } from './shoot';
import type { Shoot } from './types';

export const STORAGE_KEY = 'callboard:shoot:v1';
/** The app was briefly called First Call; keep sheets saved under the old key. */
export const LEGACY_STORAGE_KEY = 'first-call:shoot:v1';

/** Returns the saved sheet, or null on first visit / unreadable storage. */
export function readStoredShoot(): Shoot | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeShoot(JSON.parse(raw));
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!legacy) return null;
    const shoot = normalizeShoot(JSON.parse(legacy));
    if (shoot) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(shoot));
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    return shoot;
  } catch {
    return null;
  }
}

export function writeStoredShoot(shoot: Shoot): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(shoot));
    return true;
  } catch {
    // Private browsing or a full quota: the app still works in memory.
    return false;
  }
}

export function clearStoredShoot(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing useful to do.
  }
}
