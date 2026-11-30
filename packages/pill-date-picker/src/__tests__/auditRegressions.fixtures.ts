import { vi } from 'vitest';

export const SELECTED = '2026-07-17';

/** Dispatches a cancelable keydown and returns it, so `defaultPrevented` can be asserted. */
export const keyOn = (target: EventTarget, k: string): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  return e;
};

export function restoreLayout(): void {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (document.documentElement as unknown as Record<string, unknown>).clientWidth;
  delete (document.documentElement as unknown as Record<string, unknown>).clientHeight;
}
