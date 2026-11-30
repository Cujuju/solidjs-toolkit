import { vi } from 'vitest';
import { createHoverIntent, type HoverIntentApi } from '../_internal/hoverIntent.js';

/** Hover-intent state machine tests; fake timers drive hideDelayMs deterministically. */

interface Harness {
  api: HoverIntentApi;
  setVisible: ReturnType<typeof vi.fn>;
  setInteractive: (v: boolean) => void;
  setHideDelay: (ms: number) => void;
  setShowDelay: (ms: number) => void;
  setShouldShow: (v: boolean) => void;
  setBlockShow: (v: boolean) => void;
}

export function createHarness(
  initial: {
    interactive?: boolean;
    hideDelayMs?: number;
    showDelayMs?: number;
    shouldShow?: boolean;
    hideOnPointerDown?: boolean;
    blockShow?: boolean;
  } = {},
): Harness {
  let interactive = initial.interactive ?? false;
  let hideDelayMs = initial.hideDelayMs ?? 100;
  let showDelayMs = initial.showDelayMs ?? 0;
  let shouldShow = initial.shouldShow ?? true;
  let blockShow = initial.blockShow ?? false;
  const hideOnPointerDown = initial.hideOnPointerDown ?? false;
  const setVisible = vi.fn();
  const api = createHoverIntent({
    setVisible,
    shouldShow: () => shouldShow,
    interactive: () => interactive,
    hideDelayMs: () => hideDelayMs,
    showDelayMs: () => showDelayMs,
    hideOnPointerDown: () => hideOnPointerDown,
    blockShow: () => blockShow,
  });
  return {
    api,
    setVisible,
    setInteractive: (v) => { interactive = v; },
    setHideDelay: (ms) => { hideDelayMs = ms; },
    setShowDelay: (ms) => { showDelayMs = ms; },
    setShouldShow: (v) => { shouldShow = v; },
    setBlockShow: (v) => { blockShow = v; },
  };
}
