import { afterEach } from 'vitest';
import { createRoot } from 'solid-js';

export function createRootFixture() {
  const disposers: Array<() => void> = [];

  function trackDispose(dispose: () => void): void {
    disposers.push(dispose);
  }

  function root<T>(fn: () => T): T {
    return createRoot((dispose) => {
      trackDispose(dispose);
      return fn();
    });
  }
  afterEach(() => {
    while (disposers.length) disposers.pop()!();
  });
  return { root, trackDispose };
}
