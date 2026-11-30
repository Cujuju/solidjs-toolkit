import { vi, type MockInstance } from 'vitest';
import { createRoot } from 'solid-js';
import { createTearOff, type TearOffController } from '../tearOff.js';

export const STORAGE_KEY = 'accTest:tearOff';

export interface FakeWindow {
  document: Document;
  closed: boolean;
  close: () => void;
  focus: ReturnType<typeof vi.fn>;
  addEventListener: (type: string, fn: () => void) => void;
  removeEventListener: (type: string, fn: () => void) => void;
  /** Fire a listener the controller registered on the popup. */
  emit: (type: string) => void;
  screenX: number;
  screenY: number;
  outerWidth: number;
  outerHeight: number;
}

function fakeWindow(): FakeWindow {
  // A REAL document, not a mock: `prepareDocument` appends a `<base>`, clones stylesheets
    // and installs a script. A stub with fake head/body would pass while telling us nothing.
  const doc = document.implementation.createHTMLDocument('');
  const listeners = new Map<string, Set<() => void>>();
  return {
    document: doc,
    closed: false,
    close(): void {
      this.closed = true;
    },
    focus: vi.fn(),
    addEventListener: (type, fn) => {
      const set = listeners.get(type) ?? new Set();
      set.add(fn);
      listeners.set(type, set);
    },
    removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
    emit: (type) => {
      for (const fn of listeners.get(type) ?? []) fn();
    },
    screenX: 100,
    screenY: 120,
    outerWidth: 640,
    outerHeight: 480,
  };
}

export function mountController(
  overrides: Partial<Parameters<typeof createTearOff>[0]> = {},
): { api: TearOffController; dispose: () => void } {
  let api!: TearOffController;
  let dispose = (): void => {};
  createRoot((d) => {
    dispose = d;
    api = createTearOff({
      titleOf: (id) => `Panel ${id}`,
      storageKey: STORAGE_KEY,
      ...overrides,
    });
  });
  return { api, dispose };
}

export function stubWindowOpen() {
  const opened: FakeWindow[] = [];
  const features: string[] = [];
  localStorage.clear();
  const openSpy = vi.spyOn(window, 'open').mockImplementation((_url, _name, feat) => {
    features.push(feat ?? '');
    const w = fakeWindow();
    opened.push(w);
    return w as unknown as Window;
  });
  return { opened, features, openSpy };
}

export function restoreWindowOpen(openSpy: MockInstance<typeof window.open>): void {
  openSpy.mockRestore();
  vi.restoreAllMocks();
  localStorage.clear();
}
