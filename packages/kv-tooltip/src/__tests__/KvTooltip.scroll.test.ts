import { describe, it, expect, vi } from 'vitest';
import { createComponent, createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { DEFAULT_ANCHOR_GAP_PX, viewportScrollTick } from '../clamp.js';
import { KvTooltipPanel } from '../KvTooltipPanel.js';
import {
  useTooltipTimers,
  renderTooltip,
  getTrigger,
  getPanel,
  fire,
  trackWindowListeners,
} from './KvTooltip.dom.fixtures.js';

const GAP = DEFAULT_ANCHOR_GAP_PX;

describe('KvTooltip scroll listener lifecycle (integration)', () => {
  useTooltipTimers();

  it('mounts many closed tooltips with zero scroll/resize listeners and zero scroll work', () => {
    const tracker = trackWindowListeners();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame');
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);

    const mounted = Array.from({ length: 10 }, (_, idx) =>
      renderTooltip({
        entries: { Row: String(idx) },
        hideOnScroll: idx % 2 === 0,
        children: `trigger-${idx}`,
      }),
    );

    try {
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);

      const tickBefore = viewportScrollTick();
      for (let i = 0; i < 5; i++) scroller.dispatchEvent(new Event('scroll'));
      vi.advanceTimersToNextFrame();

      expect(rafSpy).not.toHaveBeenCalled();
      expect(viewportScrollTick()).toBe(tickBefore);
    } finally {
      mounted.forEach((m) => m.dispose());
      scroller.remove();
      rafSpy.mockRestore();
      tracker.restore();
    }
  });

  it('attaches on open, coalesces scroll repositioning to one rAF, and detaches on close', () => {
    const tracker = trackWindowListeners();
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);

    let rect = { top: 200, bottom: 224, left: 100, right: 200 } as DOMRect;
    const readAnchor = vi.fn(() => rect);

    const { dispose, container } = renderTooltip({
      entries: { Bid: '1.00' },
      anchor: readAnchor,
      placement: 'below-start',
      children: 'trigger',
    });

    try {
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);

      const trigger = getTrigger(container);
      fire(trigger, 'mouseenter');
      expect(tracker.count('scroll')).toBe(1);
      expect(tracker.count('resize')).toBe(1);
      expect(getPanel()!.style.top).toBe(`${224 + GAP}px`);

      const callsAfterOpen = readAnchor.mock.calls.length;

      // Burst of nested scrolls within a single animation frame.
      for (let step = 1; step <= 8; step++) {
        rect = { top: 200 - step * 10, bottom: 224 - step * 10, left: 100, right: 200 } as DOMRect;
        scroller.dispatchEvent(new Event('scroll'));
      }

      // No synchronous repositioning during the burst.
      expect(readAnchor.mock.calls.length).toBe(callsAfterOpen);
      expect(getPanel()!.style.top).toBe(`${224 + GAP}px`);

      // Exactly one rAF-coalesced reposition reads the latest rect.
      vi.advanceTimersToNextFrame();
      expect(readAnchor.mock.calls.length).toBe(callsAfterOpen + 1);
      expect(getPanel()!.style.top).toBe(`${144 + GAP}px`);

      // Closing detaches the global listeners completely.
      fire(trigger, 'mouseleave');
      expect(getPanel()).toBeNull();
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);

      const tickAfterClose = viewportScrollTick();
      scroller.dispatchEvent(new Event('scroll'));
      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(tickAfterClose);
      expect(readAnchor.mock.calls.length).toBe(callsAfterOpen + 1);
    } finally {
      dispose();
      scroller.remove();
      tracker.restore();
    }
  });

  it('hideOnScroll attaches only while open, dismisses immediately, and detaches with zero rAF', () => {
    const tracker = trackWindowListeners();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame');
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);

    const { dispose, container } = renderTooltip({
      entries: { Bid: '1.00' },
      hideOnScroll: true,
      children: 'trigger',
    });

    try {
      expect(tracker.count('scroll')).toBe(0);

      fire(getTrigger(container), 'mouseenter');
      expect(getPanel()).not.toBeNull();
      expect(tracker.count('scroll')).toBe(1);

      const tickBefore = viewportScrollTick();
      scroller.dispatchEvent(new Event('scroll'));

      // Panel hides immediately, listeners detach immediately, and no rAF tick is scheduled.
      expect(getPanel()).toBeNull();
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);
      expect(rafSpy).not.toHaveBeenCalled();

      vi.advanceTimersToNextFrame();
      expect(viewportScrollTick()).toBe(tickBefore);
    } finally {
      dispose();
      scroller.remove();
      rafSpy.mockRestore();
      tracker.restore();
    }
  });

  it('keeps the shared listener attached across overlapping open tooltips until the last closes', () => {
    const tracker = trackWindowListeners();
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);

    let panelRect = { top: 300, bottom: 324, left: 50, right: 150 } as DOMRect;
    const [panelEntries, setPanelEntries] = createSignal<Record<string, string>>({});
    const panelContainer = document.createElement('div');
    document.body.appendChild(panelContainer);

    const disposePanel = render(
      () =>
        createComponent(KvTooltipPanel, {
          get entries() { return panelEntries(); },
          x: 0,
          y: 0,
          anchor: () => panelRect,
          placement: 'below-start',
        }),
      panelContainer,
    );

    const tooltip = renderTooltip({
      entries: { Tip: 'One' },
      hideOnScroll: true,
      children: 'trigger',
    });

    try {
      // Both closed (empty KvTooltipPanel + unhovered KvTooltip): zero listeners.
      expect(tracker.count('scroll')).toBe(0);

      // Open both: still only 1 shared scroll listener.
      setPanelEntries({ Controlled: 'Live' });
      fire(getTrigger(tooltip.container), 'mouseenter');
      expect(document.querySelectorAll('.ckv-panel')).toHaveLength(2);
      expect(tracker.count('scroll')).toBe(1);

      // Scroll dismisses the hideOnScroll tooltip, while the controlled panel stays open and
      // repositions on the next frame.
      panelRect = { top: 240, bottom: 264, left: 50, right: 150 } as DOMRect;
      scroller.dispatchEvent(new Event('scroll'));
      expect(document.querySelectorAll('.ckv-panel')).toHaveLength(1);
      expect(tracker.count('scroll')).toBe(1);

      vi.advanceTimersToNextFrame();
      expect(getPanel()!.style.top).toBe(`${264 + GAP}px`);

      // Closing the last open panel detaches the shared listeners.
      setPanelEntries({});
      expect(getPanel()).toBeNull();
      expect(tracker.count('scroll')).toBe(0);
      expect(tracker.count('resize')).toBe(0);
    } finally {
      tooltip.dispose();
      disposePanel();
      panelContainer.remove();
      scroller.remove();
      tracker.restore();
    }
  });
});
