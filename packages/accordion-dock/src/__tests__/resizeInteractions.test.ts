import { describe, it, expect, vi } from 'vitest';
import type { ResizeApi } from '../resize.js';
import { defined, valueAt } from '../../../_shared/testing.js';
import { COLLAPSE_OVERDRAG_PX, down, harness, move, up } from './resizeFixture.js';

describe('createResize — lifecycle', () => {
  it('reports resizing across the drag and clears it on release', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    expect(h.api.resizing()).toBe(false);
    down(h.api, 'a', 0);
    expect(h.api.resizing()).toBe(true);
    up();
    expect(h.api.resizing()).toBe(false);
    h.dispose();
  });

  it('stops listening after release — a stray pointermove must not resize', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    move(50);
    up();
    const settled = { ...h.sizes() };
    move(500);
    expect(h.sizes()).toEqual(settled);
    h.dispose();
  });

  it('treats pointercancel as a cancel', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    move(50);
    window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    expect(h.api.resizing()).toBe(false);
    h.dispose();
  });

  it('claims the pointer so the drag survives leaving the splitter', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    const el = document.createElement('div');
    const setPointerCapture = vi.fn();
    Object.assign(el, { setPointerCapture, releasePointerCapture: vi.fn() });
    const e = new PointerEvent('pointerdown', { clientX: 0, bubbles: true });
    Object.defineProperty(e, 'currentTarget', { value: el, configurable: true });
    h.api.begin('a', e);
    expect(setPointerCapture).toHaveBeenCalledTimes(1);
    up();
    h.dispose();
  });
});

describe('a gesture is one decision', () => {
  it('previews every move but commits exactly once', () => {
    // THE contract. Both writers used to be the same function, so a drag persisted sixty
        // layout revisions for one adjustment, of which one was wanted.
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    for (let x = 10; x <= 60; x += 10) move(x);
    expect(h.previews.length).toBeGreaterThan(1);
    expect(h.commits).toHaveLength(0);

    up();
    expect(h.commits).toHaveLength(1);
    h.dispose();
  });

  it('commits the settled sizes, not the seed', () => {
    // Guards the obvious wrong fix: committing `p.seeded` on release would restore
    // the pre-drag layout and make the whole gesture a no-op.
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    move(50);
    up();
    expect(valueAt(h.commits, 0).a).toBe(350);
    expect(valueAt(h.commits, 0).b).toBe(250);
    h.dispose();
  });

  it('commits once even when the drag ends in a collapse', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100 } });
    down(h.api, 'a', 0);
    move(-(300 - 100) - COLLAPSE_OVERDRAG_PX - 10);
    up();
    expect(h.collapsed).toEqual(['a']);
    expect(h.commits).toHaveLength(1);
    // The collapsed panel's explicit size is dropped, so reopening it uses the
    // mode's automatic size rather than the sliver it was squashed to.
    expect(valueAt(h.commits, 0).a).toBeUndefined();
    h.dispose();
  });

  it('stops listening when the owner is disposed mid-drag', () => {
    // A group unmounted with the pointer still down (a route change, an HMR
    // boundary) used to leave pointermove bound to window forever, writing into a
    // disposed signal on every move.
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    move(20);
    const afterFirstMove = h.previews.length;

    h.dispose();
    move(80);
    expect(h.previews.length).toBe(afterFirstMove);
  });
});

describe('the keyboard moves the same boundary as the pointer', () => {
  it('nudges by a fine step and commits immediately', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    h.api.nudge('a', 1, false);
    expect(h.commits).toHaveLength(1);
    const commit = valueAt(h.commits, 0);
    expect(commit.a).toBeGreaterThan(300);
    // Conservation, exactly as for a drag.
    expect(defined(commit.a) + defined(commit.b)).toBe(600);
    h.dispose();
  });

  it('uses a larger step when coarse', () => {
    const fine = harness({ boxes: { a: 300, b: 300 } });
    fine.api.nudge('a', 1, false);
    const coarse = harness({ boxes: { a: 300, b: 300 } });
    coarse.api.nudge('a', 1, true);
    expect(defined(valueAt(coarse.commits, 0).a) - 300).toBeGreaterThan(defined(valueAt(fine.commits, 0).a) - 300);
    fine.dispose();
    coarse.dispose();
  });

  it('respects BOTH floors, like a drag', () => {
    // The reason `nudge` shares `clampDelta` rather than doing its own arithmetic:
    // a second implementation is how the two paths come to disagree about a
    // minimum.
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { b: 250 } });
    h.api.nudge('a', 100, true); // asks for far more than b can give
    expect(valueAt(h.commits, 0).b).toBe(250);
    expect(valueAt(h.commits, 0).a).toBe(350);
    h.dispose();
  });

  it('follows the mirrored axis', () => {
    // Rail docked right: the same keypress must move the boundary the other way,
    // through the same `direction()` the pointer path uses.
    const normal = harness({ boxes: { a: 300, b: 300 } });
    normal.api.nudge('a', 1, false);
    const mirrored = harness({ boxes: { a: 300, b: 300 }, direction: -1 });
    mirrored.api.nudge('a', 1, false);
    expect(valueAt(normal.commits, 0).a).toBeGreaterThan(300);
    expect(valueAt(mirrored.commits, 0).a).toBeLessThan(300);
    normal.dispose();
    mirrored.dispose();
  });

  it('never collapses a panel', () => {
    // Overdrag is a gesture with a distance; a keypress has none. A key may clamp
    // at the minimum but must not close a panel out from under the user.
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100 } });
    for (let i = 0; i < 50; i++) h.api.nudge('a', -1, true);
    expect(h.collapsed).toEqual([]);
    expect(h.sizes().a).toBe(100);
    h.dispose();
  });

  it('does nothing at the floor rather than committing a no-op', () => {
    const h = harness({ boxes: { a: 100, b: 300 }, minSizes: { a: 100 } });
    h.api.nudge('a', -1, false);
    expect(h.commits).toHaveLength(0);
    h.dispose();
  });

  it('reports bounds for the separator to announce', () => {
    const h = harness({ boxes: { a: 300, b: 300 }, minSizes: { a: 100, b: 120 } });
    expect(h.api.boundsOf('a')).toEqual({ value: 300, min: 100, max: 480 });
    // The last panel has no neighbour, so there is nothing to resize against.
    expect(h.api.boundsOf('b')).toBeUndefined();
    h.dispose();
  });
});

describe('createResize — one pointer, one primary press, one gesture', () => {
  const SECONDARY_BUTTON = 2;
  const FIRST_POINTER = 1;
  const SECOND_POINTER = 2;

  function pointer(type: string, at: number, pointerId: number, button = 0): PointerEvent {
    return new PointerEvent(type, { clientX: at, bubbles: true, pointerId, button, buttons: type === 'pointermove' ? 1 : 0 });
  }

  function press(api: ResizeApi, id: string, at: number, pointerId: number, button = 0): void {
    const e = pointer('pointerdown', at, pointerId, button);
    Object.defineProperty(e, 'currentTarget', { value: document.createElement('div'), configurable: true });
    api.begin(id, e);
  }

  it('does not arm on a non-primary button', () => {
    const h = harness({ boxes: { a: 200, b: 200 } });
    press(h.api, 'a', 100, FIRST_POINTER, SECONDARY_BUTTON);
    expect(h.api.resizing()).toBe(false);

    window.dispatchEvent(pointer('pointermove', 160, FIRST_POINTER));
    expect(h.previews).toHaveLength(0);
    h.dispose();
  });

  it('ends WITHOUT committing, and restores the pre-drag sizes, when a context menu opens mid-drag', () => {
    const h = harness({ boxes: { a: 200, b: 200 } });
    const before = h.sizes();
    press(h.api, 'a', 100, FIRST_POINTER);
    window.dispatchEvent(pointer('pointermove', 150, FIRST_POINTER));

    document.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    expect(h.api.resizing()).toBe(false);
    expect(h.commits).toHaveLength(0);
    expect(h.sizes()).toEqual(before);

    // The platform menu eats the release; later moves must not chase the cursor.
    const previews = h.previews.length;
    window.dispatchEvent(pointer('pointermove', 190, FIRST_POINTER));
    expect(h.previews).toHaveLength(previews);
    h.dispose();
  });

  it('ignores moves and releases from a second pointer', () => {
    const h = harness({ boxes: { a: 200, b: 200 } });
    press(h.api, 'a', 100, FIRST_POINTER);
    const previews = h.previews.length;

    window.dispatchEvent(pointer('pointermove', 500, SECOND_POINTER));
    expect(h.previews).toHaveLength(previews);
    window.dispatchEvent(pointer('pointerup', 500, SECOND_POINTER));
    expect(h.commits).toHaveLength(0);
    expect(h.api.resizing()).toBe(true);

    window.dispatchEvent(pointer('pointermove', 120, FIRST_POINTER));
    window.dispatchEvent(pointer('pointerup', 120, FIRST_POINTER));
    expect(h.commits).toEqual([{ a: 220, b: 180 }]);
    h.dispose();
  });

  it('does not let a second press take over a drag in flight', () => {
    const h = harness({ boxes: { a: 200, b: 200 } });
    press(h.api, 'a', 100, FIRST_POINTER);
    press(h.api, 'a', 0, SECOND_POINTER);
    const previews = h.previews.length;

    window.dispatchEvent(pointer('pointermove', 300, SECOND_POINTER));
    expect(h.previews).toHaveLength(previews);

    window.dispatchEvent(pointer('pointerup', 100, FIRST_POINTER));
    expect(h.commits).toHaveLength(1);
    expect(h.api.resizing()).toBe(false);
    h.dispose();
  });
});

describe('createResize — pointercancel abandons the drag', () => {
  it('restores the pre-drag sizes and commits nothing', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    const before = h.sizes();
    down(h.api, 'a', 0);
    move(50);
    window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    expect(h.commits).toHaveLength(0);
    expect(h.sizes()).toEqual(before);
    h.dispose();
  });

  it('ignores a pointercancel from another pointer', () => {
    const OTHER_POINTER = 2;
    const h = harness({ boxes: { a: 300, b: 300 } });
    down(h.api, 'a', 0);
    window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: OTHER_POINTER }));
    expect(h.api.resizing()).toBe(true);
    up();
    expect(h.commits).toHaveLength(1);
    h.dispose();
  });
});

describe('createResize — a release the window never saw', () => {
  it('a move with no button held abandons the drag: sizes restored, nothing committed', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    const before = h.sizes();
    down(h.api, 'a', 0);
    move(50);
    // Released over an app-region drag area: the next move reports no buttons.
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 80, bubbles: true, buttons: 0 }));
    expect(h.api.resizing()).toBe(false);
    expect(h.commits).toHaveLength(0);
    expect(h.sizes()).toEqual(before);
    h.dispose();
  });

  it('a drag that moved swallows the click its release lands on', () => {
    const h = harness({ boxes: { a: 300, b: 300 } });
    const clicked = vi.fn();
    document.body.addEventListener('click', clicked);
    down(h.api, 'a', 0);
    move(50);
    up();
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    document.body.removeEventListener('click', clicked);
    expect(clicked).not.toHaveBeenCalled();
    h.dispose();
  });
});
