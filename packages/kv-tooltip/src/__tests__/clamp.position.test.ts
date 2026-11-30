import { describe, it, expect } from 'vitest';
import { createClampedPosition, type AnchorRectLike } from '../clamp.js';
import { PANEL_W, PANEL_H, EDGE_PAD, GAP, rectAt } from './clamp.fixtures.js';

describe('createClampedPosition — anchored mode', () => {
  /** jsdom's window is 1024x768; anchored placement reads it via the shared signal. */
  const JSDOM_VH = 768;

  function anchored(getRect: () => AnchorRectLike | null): () => { x: number; y: number } {
    return createClampedPosition({
      getX: () => 0,
      getY: () => 0,
      getW: () => PANEL_W,
      getH: () => PANEL_H,
      // Absurdly large on purpose: if anchored mode consulted hysteresis at
      // all, the latch below could not release and the third assertion fails.
      hysteresisPx: 500,
      edgePadPx: EDGE_PAD,
      mouseOffsetX: 12,
      mouseOffsetY: 16,
      getAnchorRect: getRect,
      getPlacement: () => 'above-start',
    });
  }

  it('bypasses hysteresis — flips out and straight back with no latched state', () => {
    expect(JSDOM_VH).toBeGreaterThan(PANEL_H); // sanity: the roomy case is roomy
    let rect: AnchorRectLike = rectAt(400, 400);
    const pos = anchored(() => rect);

    expect(pos().y).toBe(rect.top - PANEL_H - GAP); // above, as requested

    rect = rectAt(400, 10); // flush to the top → must flip below
    expect(pos().y).toBe(rect.bottom + GAP);

    rect = rectAt(400, 400); // roomy again → must flip straight back
    expect(pos().y).toBe(rect.top - PANEL_H - GAP);
  });

  it('falls back to cursor placement when the anchor accessor returns null', () => {
    const pos = anchored(() => null);
    // Cursor mode at (0,0) with the default offsets.
    expect(pos()).toEqual({ x: 12, y: 16 });
  });
});

describe('createClampedPosition — viewport measurement', () => {
  it('clamps against the scrollbar-free viewport a fixed panel is placed into', () => {
    // `innerWidth/innerHeight` include classic scrollbars; the fixed-position
    // containing block (`documentElement.clientWidth/Height`) does not.
    const SCROLLBAR_PX = 17;
    const OFFSET_X = 12;
    const OFFSET_Y = 16;
    const root = document.documentElement;
    const mx = 790;
    const my = 640;
    const pos = createClampedPosition({
      getX: () => mx,
      getY: () => my,
      getW: () => PANEL_W,
      getH: () => PANEL_H,
      hysteresisPx: 0,
      edgePadPx: EDGE_PAD,
      mouseOffsetX: OFFSET_X,
      mouseOffsetY: OFFSET_Y,
    });
    // Sanity: measured with the scrollbars included, neither axis overflows.
    expect(mx + OFFSET_X + PANEL_W).toBeLessThanOrEqual(window.innerWidth - EDGE_PAD);
    expect(my + OFFSET_Y + PANEL_H).toBeLessThanOrEqual(window.innerHeight - EDGE_PAD);

    Object.defineProperty(root, 'clientWidth', { configurable: true, value: window.innerWidth - SCROLLBAR_PX });
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: window.innerHeight - SCROLLBAR_PX });
    window.dispatchEvent(new Event('resize'));
    try {
      expect(pos()).toEqual({ x: mx - PANEL_W - OFFSET_X, y: my - PANEL_H - OFFSET_Y / 2 });
    } finally {
      delete (root as { clientWidth?: number }).clientWidth;
      delete (root as { clientHeight?: number }).clientHeight;
      window.dispatchEvent(new Event('resize'));
    }
  });

  it('re-reads the viewport per show, with no resize event', () => {
    // A classic scrollbar appears when content grows past the fold; that fires
    // no resize, so a viewport read once at import stays stale for the app's life.
    const SCROLLBAR_PX = 17;
    const OFFSET_X = 12;
    const OFFSET_Y = 16;
    const root = document.documentElement;
    const mx = 790;
    const my = 640;
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: window.innerWidth - SCROLLBAR_PX });
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: window.innerHeight - SCROLLBAR_PX });
    try {
      const pos = createClampedPosition({
        getX: () => mx,
        getY: () => my,
        getW: () => PANEL_W,
        getH: () => PANEL_H,
        hysteresisPx: 0,
        edgePadPx: EDGE_PAD,
        mouseOffsetX: OFFSET_X,
        mouseOffsetY: OFFSET_Y,
      });
      expect(pos()).toEqual({ x: mx - PANEL_W - OFFSET_X, y: my - PANEL_H - OFFSET_Y / 2 });
    } finally {
      delete (root as { clientWidth?: number }).clientWidth;
      delete (root as { clientHeight?: number }).clientHeight;
      window.dispatchEvent(new Event('resize'));
    }
  });
});
