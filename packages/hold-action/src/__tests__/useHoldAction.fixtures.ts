/**
 * Test harness: one shared clock drives both `performance.now()` and the
 * requestAnimationFrame callbacks. Advance time via `setTime()`; pending
 * RAF callbacks are drained immediately (as if we're at the next frame).
 */
export interface Harness {
  setTime: (ms: number) => void;
  flushRaf: () => void;
  restore: () => void;
}

export function installHarness(): Harness {
  let now = 0;
  let pending: Array<FrameRequestCallback> = [];

  const originalNow = performance.now.bind(performance);
  const originalRaf = globalThis.requestAnimationFrame;
  const originalCaf = globalThis.cancelAnimationFrame;
  const ids = new Map<number, FrameRequestCallback>();
  let nextId = 1;

  (performance.now as unknown as () => number) = () => now;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    const id = nextId++;
    ids.set(id, cb);
    pending.push(cb);
    return id;
  }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = ((id: number) => {
    const cb = ids.get(id);
    if (cb) {
      ids.delete(id);
      pending = pending.filter((x) => x !== cb);
    }
  }) as typeof cancelAnimationFrame;

  const flushRaf = (): void => {
    const batch = pending;
    pending = [];
    for (const cb of batch) cb(now);
  };

  return {
    setTime: (ms: number) => {
      now = ms;
    },
    flushRaf,
    restore: () => {
      (performance.now as unknown as () => number) = originalNow;
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCaf;
    },
  };
}
