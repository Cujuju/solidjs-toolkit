import { describe, it, expect } from 'vitest';
import { DEFAULT_MIN_SIZE_PX } from '../resize.js';
import { defined } from '../../../_shared/testing.js';
import { COLLAPSE_OVERDRAG_PX, down, harness, move, up } from './resizeFixture.js';

/** The splitter engine, driven through pointer events. See DESIGN_NOTES.md § src/__tests__/resize.test.ts:5. */

describe('createResize — the conservation property', () => {
  it('moves the boundary: one panel grows by exactly what the other loses', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    move(50);
    expect(h.sizes()).toMatchObject({ a: 350, b: 250 });
    up();
    h.dispose();
  });

  it('seeds EVERY open panel, not just the dragged pair', () => {
    // Panels left on automatic sizing would re-flow to absorb the delta, and the
    // boundary the user grabbed would appear not to move.
    const h = harness({ boxes: { a: 200, b: 200, c: 200 } });
    down(h.api, 'a', 0);
    expect(h.sizes()).toMatchObject({ a: 200, b: 200, c: 200 });
    up();
    h.dispose();
  });

  it('conserves the pair total at every step of a long drag', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    for (const x of [10, 90, -120, 400, -400, 0]) {
      move(x);
      const s = h.sizes();
      expect(defined(s.a) + defined(s.b)).toBe(600);
    }
    up();
    h.dispose();
  });

  it('drags on the y axis when the group is vertical', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, axis: 'y' });
    down(h.api, 'a', 0, 'y');
    move(-40, 'y');
    expect(h.sizes()).toMatchObject({ a: 260, b: 340 });
    up();
    h.dispose();
  });

  it('mirrors the delta when direction is -1 (rail docked right)', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, direction: -1 });
    down(h.api, 'a', 0);
    move(50);
    // Pointer moved right, but the axis is mirrored, so the dragged panel shrinks.
    expect(h.sizes()).toMatchObject({ a: 250, b: 350 });
    up();
    h.dispose();
  });
});

describe('createResize — clamping', () => {
  it('stops the dragged panel at its own floor', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(-1000);
    expect(h.sizes()).toMatchObject({ a: 100, b: 500 });
    up();
    h.dispose();
  });

  it('stops the NEIGHBOUR at its floor — the bug that clamping-after-the-fact causes', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(1000);
    expect(h.sizes()).toMatchObject({ a: 500, b: 100 });
    up();
    h.dispose();
  });

  it('uses DEFAULT_MIN_SIZE_PX when a panel declares no minimum', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    move(1000);
    expect(h.sizes().b).toBe(DEFAULT_MIN_SIZE_PX);
    up();
    h.dispose();
  });

  it('is a no-op on the LAST panel — there is no neighbour to take from', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'b', 0);
    expect(h.api.resizing()).toBe(false);
    expect(h.sizes()).toEqual({});
    h.dispose();
  });
});

describe('createResize — overdrag collapse', () => {
  it('does not flag a collapse merely for reaching the floor', () => {
    // A panel clamped at its minimum still sits under a moving pointer; a 1px
    // trigger would collapse panels every time someone dragged firmly to the edge.
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(-200 - (COLLAPSE_OVERDRAG_PX - 10));
    expect(h.api.collapseCandidate()).toBeNull();
    up();
    expect(h.collapsed).toEqual([]);
    h.dispose();
  });

  it('flags the dragged panel once the pointer travels past the floor by the overdrag', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(-200 - (COLLAPSE_OVERDRAG_PX + 10));
    expect(h.api.collapseCandidate()).toBe('a');
    h.dispose();
  });

  it('flags the NEIGHBOUR when dragged the other way', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(200 + COLLAPSE_OVERDRAG_PX + 10);
    expect(h.api.collapseCandidate()).toBe('b');
    h.dispose();
  });

  it('commits on RELEASE, not mid-drag', () => {
    // Collapsing mid-drag would yank the boundary out from under the pointer.
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(-400);
    expect(h.collapsed).toEqual([]);
    up();
    expect(h.collapsed).toEqual(['a']);
    expect(h.api.collapseCandidate()).toBeNull();
    h.dispose();
  });

  it('is retractable — dragging back before release cancels it', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(-400);
    expect(h.api.collapseCandidate()).toBe('a');
    move(0);
    expect(h.api.collapseCandidate()).toBeNull();
    up();
    expect(h.collapsed).toEqual([]);
    h.dispose();
  });

  it('drops the collapsed panel’s explicit size, so it reopens at the mode’s size', () => {
    // Not the 1px sliver the user squashed it to.
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 100 } });
    down(h.api, 'a', 0);
    move(-400);
    up();
    expect(h.sizes()).not.toHaveProperty('a');
    expect(h.sizes()).toHaveProperty('b');
    h.dispose();
  });

  it('never flags a panel that refuses to collapse — the drag just clamps', () => {
    const h = harness({
      boxes: { a: 300, b: 300 },
      minSizes: { a: 100, b: 100 },
      uncollapsible: ['a'],
    });
    down(h.api, 'a', 0);
    move(-400);
    expect(h.api.collapseCandidate()).toBeNull();
    up();
    expect(h.collapsed).toEqual([]);
    expect(h.sizes()).toMatchObject({ a: 100, b: 500 });
    h.dispose();
  });
});

describe('createResize — layout box under a CSS transform', () => {
  it('seeds layout sizes and converts pointer travel to layout px under scale(0.5)', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, scale: 0.5 });
    down(h.api, 'a', 0);
    // Seeding from the visual box would preview 150px panels before any movement.
    expect(h.sizes()).toMatchObject({ a: 300, b: 300 });
    move(50); // 50 visual px is 100 layout px
    expect(h.sizes()).toMatchObject({ a: 400, b: 200 });
    up();
    h.dispose();
  });

  it('keeps the fractional rect when untransformed (offset* only rounds)', () => {
    const h = harness({ boxes: { a: 300.4, b: 299.6 }, scale: 1 });
    down(h.api, 'a', 0);
    expect(h.sizes()).toMatchObject({ a: 300.4, b: 299.6 });
    up();
    h.dispose();
  });
});
