import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'solid-js';
import { useHoldAction } from '../useHoldAction.js';
import { type Harness, installHarness } from './useHoldAction.fixtures.js';

describe('useHoldAction', () => {
  let h: Harness;
  beforeEach(() => { h = installHarness(); });
  afterEach(() => { h.restore(); });

  it('onComplete fires exactly once when hold duration elapses', () => {
    const onComplete = vi.fn();
    createRoot(() => {
      const hold = useHoldAction({ durationMs: 100, onComplete });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf(); // tick at t=0
      h.setTime(50);
      h.flushRaf();
      expect(onComplete).not.toHaveBeenCalled();
      h.setTime(100);
      h.flushRaf();
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  it('onComplete does NOT fire if hold is cancelled before duration', () => {
    const onComplete = vi.fn();
    createRoot(() => {
      const hold = useHoldAction({ durationMs: 100, onComplete });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf();
      h.setTime(50);
      h.flushRaf();
      hold.handlers.onPointerUp({} as PointerEvent);
      h.setTime(150);
      h.flushRaf();
      expect(onComplete).not.toHaveBeenCalled();
      expect(hold.holding()).toBe(false);
    });
  });

  it('a cancel() inside a stage stops that frame: no later stages, no onComplete', () => {
    const later = vi.fn();
    const onComplete = vi.fn();
    const onCancel = vi.fn();
    createRoot(() => {
      const hold = useHoldAction({
        durationMs: 100,
        onComplete,
        onCancel,
        stages: [
          { at: 50, onReach: () => hold.cancel() },
          { at: 80, onReach: later },
        ],
      });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf();
      // One frame crosses every threshold and the duration.
      h.setTime(100);
      h.flushRaf();
      h.flushRaf();
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(later).not.toHaveBeenCalled();
      expect(onComplete).not.toHaveBeenCalled();
      expect(hold.holding()).toBe(false);
    });
  });

  it('disposal inside onProgress stops that frame', () => {
    const onComplete = vi.fn();
    createRoot((dispose) => {
      const hold = useHoldAction({ durationMs: 100, onComplete, onProgress: (p) => { if (p >= 1) dispose(); } });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf();
      h.setTime(100);
      h.flushRaf();
      expect(onComplete).not.toHaveBeenCalled();
    });
  });

  it('stages fire in order as their at-thresholds are crossed', () => {
    const stageA = vi.fn();
    const stageB = vi.fn();
    const onComplete = vi.fn();
    createRoot(() => {
      const hold = useHoldAction({
        durationMs: 300,
        onComplete,
        stages: [
          { at: 100, onReach: stageA },
          { at: 200, onReach: stageB },
        ],
      });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf();
      expect(stageA).not.toHaveBeenCalled();
      h.setTime(100);
      h.flushRaf();
      expect(stageA).toHaveBeenCalledTimes(1);
      expect(stageB).not.toHaveBeenCalled();
      h.setTime(200);
      h.flushRaf();
      expect(stageB).toHaveBeenCalledTimes(1);
      h.setTime(300);
      h.flushRaf();
      expect(onComplete).toHaveBeenCalledTimes(1);
      // Each stage fires exactly once
      expect(stageA).toHaveBeenCalledTimes(1);
      expect(stageB).toHaveBeenCalledTimes(1);
    });
  });

  it('shouldSuppressClick returns true ONCE after a completed hold, then false', () => {
    const onComplete = vi.fn();
    createRoot(() => {
      const hold = useHoldAction({ durationMs: 100, onComplete });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf();
      h.setTime(100);
      h.flushRaf();
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(hold.shouldSuppressClick()).toBe(true);
      expect(hold.shouldSuppressClick()).toBe(false);
    });
  });

  it('shouldSuppressClick returns false when suppressClickAfterComplete=false', () => {
    createRoot(() => {
      const hold = useHoldAction({
        durationMs: 100,
        onComplete: () => {},
        suppressClickAfterComplete: false,
      });
      h.setTime(0);
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      h.flushRaf();
      h.setTime(100);
      h.flushRaf();
      expect(hold.shouldSuppressClick()).toBe(false);
    });
  });

  it('enabled=false prevents hold from starting', () => {
    const onComplete = vi.fn();
    createRoot(() => {
      const hold = useHoldAction({
        durationMs: 100,
        onComplete,
        enabled: () => false,
      });
      hold.handlers.onPointerDown({ button: 0 } as PointerEvent);
      expect(hold.holding()).toBe(false);
      h.setTime(200);
      h.flushRaf();
      expect(onComplete).not.toHaveBeenCalled();
    });
  });

  it('non-left button is ignored', () => {
    createRoot(() => {
      const hold = useHoldAction({ durationMs: 100, onComplete: () => {} });
      hold.handlers.onPointerDown({ button: 2 } as PointerEvent);
      expect(hold.holding()).toBe(false);
    });
  });
});
