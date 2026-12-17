import { describe, expect, it } from 'vitest';
import { sampleShoot } from './shoot';
import { LEGACY_STORAGE_KEY, STORAGE_KEY, clearStoredShoot, readStoredShoot, writeStoredShoot } from './storage';

describe('local storage', () => {
  it('round-trips a shoot', () => {
    const shoot = sampleShoot(new Date(2026, 11, 17));
    expect(writeStoredShoot(shoot)).toBe(true);
    const read = readStoredShoot();
    expect(read?.title).toBe('The Long Way Home');
    expect(read?.scenes).toHaveLength(4);

    clearStoredShoot();
    expect(readStoredShoot()).toBeNull();
  });

  it('migrates a sheet saved under the old First Call key', () => {
    const shoot = sampleShoot(new Date(2026, 11, 17));
    shoot.title = 'Saved Before Rename';
    window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(shoot));

    const read = readStoredShoot();
    expect(read?.title).toBe('Saved Before Rename');
    expect(window.localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('Saved Before Rename');
  });

  it('ignores unreadable data instead of throwing', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken');
    expect(readStoredShoot()).toBeNull();
    window.localStorage.setItem(STORAGE_KEY, 'null');
    expect(readStoredShoot()).toBeNull();
  });
});
