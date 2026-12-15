import { describe, it, expect, afterEach } from 'vitest';

// A DOM environment's `localStorage` is its own Storage on every Node version; Node 25+'s global must not shadow it.

const KEY = 'contract:domStorage';
// Packages whose dom project runs `environment: 'node'` (e.g. electron-updates) have no window to test.
const NO_DOM = typeof window === 'undefined';

describe.skipIf(NO_DOM)('dom environment storage', () => {
  afterEach(() => localStorage.removeItem(KEY));

  it('exposes the environment Storage, which round-trips a value', () => {
    expect(localStorage).toBeInstanceOf(window.Storage);
    localStorage.setItem(KEY, 'value');
    expect(localStorage.getItem(KEY)).toBe('value');
  });
});
