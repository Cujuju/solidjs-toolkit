import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'solid-js';
import {
  acquireViewportListeners,
  ensureViewportListeners,
  viewportScrollTick,
  viewportSize,
} from '../clamp.js';
import { trackWindowListeners } from './KvTooltip.dom.fixtures.js';

describe('viewport listeners contract', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('attaches zero window listeners and performs zero scroll updates while idle', () => {
    const tracker = trackWindowListeners();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame');
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);
    try {
      const tickBefore = viewportScrollTick();
      scroller.dispatchEvent(new Event('scroll'));
      vi.advanceTimersToNextFrame();

      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);
      expect(rafSpy).not.toHaveBeenCalled();
      expect(viewportScrollTick()).toBe(tickBefore);
    } finally {
      scroller.remove();
      rafSpy.mockRestore();
      tracker.restore();
    }
  });

  it('reference-counts leases, shares one listener pair, and guards double-release', () => {
    const tracker = trackWindowListeners();
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);
    try {
      const releaseA = acquireViewportListeners();
      expect(tracker.count('scroll')).toBe(1);
      expect(tracker.count('resize')).toBe(1);
      expect(tracker.addCalls('scroll')).toBe(1);

      const releaseB = acquireViewportListeners();
      expect(tracker.count('scroll')).toBe(1);
      expect(tracker.count('resize')).toBe(1);
      expect(tracker.addCalls('scroll')).toBe(1);

      // Releasing A (even twice) must not detach B's active listeners.
      releaseA();
      releaseA();
      expect(tracker.count('scroll')).toBe(1);
      expect(tracker.count('resize')).toBe(1);

      const tickBefore = viewportScrollTick();
      scroller.dispatchEvent(new Event('scroll'));
      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(tickBefore + 1);

      // Releasing the last active lease detaches both listeners.
      releaseB();
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);
      expect(tracker.removeCalls('scroll')).toBe(1);
      expect(tracker.removeCalls('resize')).toBe(1);

      // Post-detach scrolls are completely ignored.
      const tickAfterDetach = viewportScrollTick();
      scroller.dispatchEvent(new Event('scroll'));
      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(tickAfterDetach);
    } finally {
      scroller.remove();
      tracker.restore();
    }
  });

  it('coalesces a burst of nested scroll events to at most one tick per animation frame', () => {
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame');
    const scrollerA = document.createElement('div');
    const scrollerB = document.createElement('div');
    document.body.append(scrollerA, scrollerB);
    const release = acquireViewportListeners();
    try {
      const startTick = viewportScrollTick();

      for (let i = 0; i < 10; i++) {
        scrollerA.dispatchEvent(new Event('scroll'));
        scrollerB.dispatchEvent(new Event('scroll'));
      }

      // No synchronous tick propagation inside the burst; only one rAF scheduled.
      expect(viewportScrollTick()).toBe(startTick);
      expect(rafSpy).toHaveBeenCalledTimes(1);

      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(startTick + 1);

      // A burst in the next frame schedules one fresh rAF and bumps once more.
      scrollerA.dispatchEvent(new Event('scroll'));
      scrollerB.dispatchEvent(new Event('scroll'));
      expect(viewportScrollTick()).toBe(startTick + 1);
      expect(rafSpy).toHaveBeenCalledTimes(2);

      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(startTick + 2);
    } finally {
      release();
      scrollerA.remove();
      scrollerB.remove();
      rafSpy.mockRestore();
    }
  });

  it('cancels any pending scroll rAF when the last lease releases before next frame', () => {
    const cancelSpy = vi.spyOn(globalThis, 'cancelAnimationFrame');
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);
    const release = acquireViewportListeners();
    try {
      const startTick = viewportScrollTick();
      scroller.dispatchEvent(new Event('scroll'));
      expect(viewportScrollTick()).toBe(startTick);

      release();
      expect(cancelSpy).toHaveBeenCalledTimes(1);

      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(startTick);
    } finally {
      release();
      scroller.remove();
      cancelSpy.mockRestore();
    }
  });

  it('ensureViewportListeners auto-releases with its Solid owner and supports early release', () => {
    const tracker = trackWindowListeners();
    try {
      let earlyRelease!: () => void;
      const dispose = createRoot((d) => {
        ensureViewportListeners();
        earlyRelease = ensureViewportListeners();
        return d;
      });
      expect(tracker.count('scroll')).toBe(1);

      earlyRelease();
      expect(tracker.count('scroll')).toBe(1);

      dispose();
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);
    } finally {
      tracker.restore();
    }
  });

  it('refreshes viewportSize on attach after an idle resize', () => {
    const originalWidth = window.innerWidth;
    const tracker = trackWindowListeners();
    try {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 640,
      });
      window.dispatchEvent(new Event('resize'));
      expect(tracker.count('resize')).toBe(0);

      const release = acquireViewportListeners();
      try {
        expect(viewportSize().vw).toBe(640);
      } finally {
        release();
      }
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: originalWidth,
      });
      const reset = acquireViewportListeners();
      reset();
      tracker.restore();
    }
  });
});
