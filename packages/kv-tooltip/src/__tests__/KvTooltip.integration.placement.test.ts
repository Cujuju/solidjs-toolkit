import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { DEFAULT_ANCHOR_GAP_PX } from '../clamp.js';
import { useTooltipTimers, renderTooltip, getTrigger, getPanel, fire } from './KvTooltip.dom.fixtures.js';

/**
 * Mounts KvTooltip in jsdom to lock what hoverIntent unit tests can't: handler wiring, and
 * the `interactive` CSS attribute agreeing with JS hide behaviour.
 */

const GAP = DEFAULT_ANCHOR_GAP_PX;

describe('KvTooltip (integration)', () => {
  useTooltipTimers();

  it('applies a mouseOffsetX change while shown', () => {
    const [offset, setOffset] = createSignal(12);
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      get mouseOffsetX() { return offset(); },
    });
    const trigger = getTrigger(container);
    fire(trigger, 'mouseenter');
    fire(trigger, 'mousemove');
    expect(getPanel()!.style.left).toBe('112px');

    setOffset(50);
    expect(getPanel()!.style.left).toBe('150px');
    dispose();
  });

  // ─── Anchored placement: the rect wins over the cursor point ────────────

  it('anchor + placement position the panel from the rect, ignoring the cursor', () => {
    // jsdom reports offsetWidth/offsetHeight as 0, so the panel falls back to
    // its 150x100 assumed size — enough to prove which reference was used.
    const ASSUMED_H = 100;
    const rect = { top: 400, bottom: 424, left: 300, right: 420 } as DOMRect;

    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      anchor: rect,
      placement: 'above-start',
    });

    fire(getTrigger(container), 'mouseenter');   // fires at clientX/Y = 100
    fire(getTrigger(container), 'mousemove');
    const panel = getPanel();
    expect(panel).not.toBeNull();
    expect(panel!.style.top).toBe(`${rect.top - ASSUMED_H - GAP}px`);
    expect(panel!.style.left).toBe(`${rect.left}px`);

    dispose();
  });

  it('anchor near the top edge flips below the rect instead of onto it', () => {
    const rect = { top: 10, bottom: 34, left: 300, right: 420 } as DOMRect;

    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      anchor: rect,
      placement: 'above-start',
    });

    fire(getTrigger(container), 'mouseenter');
    const panel = getPanel();
    expect(panel!.style.top).toBe(`${rect.bottom + GAP}px`);

    dispose();
  });

  it('re-measures the panel when the viewport resizes', () => {
    // The natural size is viewport-dependent (width capped at the viewport,
    // content rewraps taller), so a stale height mis-decides the flip.
    const NARROW_VW = 250;
    const WIDE_H = 60;
    const NARROW_H = 200;
    const rect = { top: 576, bottom: 600, left: 10, right: 130 } as DOMRect;
    const originalInnerWidth = window.innerWidth;
    const heightSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(() => (window.innerWidth <= NARROW_VW ? NARROW_H : WIDE_H));
    const setInnerWidth = (value: number): void => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value });
      window.dispatchEvent(new Event('resize'));
    };

    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      anchor: rect,
      placement: 'below-start',
    });

    try {
      fire(getTrigger(container), 'mouseenter');
      expect(getPanel()!.style.top).toBe(`${rect.bottom + GAP}px`);

      setInnerWidth(NARROW_VW);   // re-wraps to NARROW_H: no longer fits below
      expect(getPanel()!.style.top).toBe(`${rect.top - NARROW_H - GAP}px`);
    } finally {
      dispose();
      heightSpy.mockRestore();
      setInnerWidth(originalInnerWidth);
    }
  });

  it('re-measures when extraContent reflows with no prop change', () => {
    // An image loading or a live row appearing inside `extraContent` changes the
    // panel's natural height without any tracked signal ticking.
    const SHORT_H = 60;
    const TALL_H = 200;
    const rect = { top: 576, bottom: 600, left: 10, right: 130 } as DOMRect;
    let panelHeight = SHORT_H;
    const heightSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(() => panelHeight);
    const reflow: Array<() => void> = [];
    class StubResizeObserver {
      constructor(private readonly cb: () => void) {}
      observe(): void { reflow.push(() => this.cb()); }
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', StubResizeObserver);

    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      extraContent: 'prose',
      children: 'trigger',
      anchor: rect,
      placement: 'below-start',
    });

    try {
      fire(getTrigger(container), 'mouseenter');
      expect(getPanel()!.style.top).toBe(`${rect.bottom + GAP}px`);

      panelHeight = TALL_H;             // grew in place: no longer fits below
      expect(reflow).toHaveLength(1);
      reflow.forEach((fireReflow) => fireReflow());
      expect(getPanel()!.style.top).toBe(`${rect.top - TALL_H - GAP}px`);
    } finally {
      dispose();
      heightSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  // ─── Measurement must not leave the panel parked at the origin ──────────

  it('the measure pass restores the panel position it borrowed', () => {
    // measureNaturalSize borrows left: 0; a failed restore pins every panel to the left edge.
    // jsdom has no layout, so only the restore is assertable.
    const OFFSET_X = 12;
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
    });

    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()!.style.left).toBe(`${100 + OFFSET_X}px`);
    expect(getPanel()!.style.left).not.toBe('0px');

    dispose();
  });
});
