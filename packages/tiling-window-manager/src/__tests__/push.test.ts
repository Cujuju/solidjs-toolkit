import { describe, expect, it } from 'vitest';
import { computeTileLayout, type TileSize } from '../layout.js';
import { equalisedPush, pushedLayout, type PushTarget } from '../push.js';
import type { TileNode } from '../tileTree.js';
import { defined } from '../../../_shared/testing.js';
import { BAR, GAP, WIDTH, col, collapseLayoutOptions, expectRects, options, rectsAt, row, t } from './pushFixture.js';

const collapseOptions = collapseLayoutOptions();

/** Pushes `target` by `delta`, then lays the result out at its new height and returns every tile's height and top. */
function push(root: TileNode, heightPx: number, target: PushTarget, delta: number, mins: Record<string, number> = {}, floorPx = 0) {
  const size: TileSize = { width: WIDTH, height: heightPx };
  const before = computeTileLayout(root, size, options(mins));
  const next = pushedLayout(root, before, heightPx, target, delta, options(mins), floorPx);
  return { heightPx: next.heightPx, rects: rectsAt(next.root, next.heightPx, options(mins)) };
}

describe('pushedLayout', () => {
  // a 100px, b 200px: 100 + 10 + 200.
  const stack = col([1, 2], t('a'), t('b'));

  it('grows the tile above a divider and moves the one below without resizing it', () => {
    const result = push(stack, 310, { path: [], gap: 0 }, 40);
    expect(result.heightPx).toBe(350);
    expectRects(result.rects, { a: [0, 140], b: [150, 200] });
  });

  it('stops shrinking at the tile above it’s minimum and leaves the tile below alone', () => {
    const result = push(stack, 310, { path: [], gap: 0 }, -90, { a: 60 });
    expect(result.heightPx).toBe(270);
    expectRects(result.rects, { a: [0, 60], b: [70, 200] });
  });

  it('makes row neighbours follow at their bottom edge, so tiles below keep their size', () => {
    // Top row 210px: a beside b (100) over c (100); d 100px below.
    const root = col([210, 100], row([1, 1], t('a'), col([1, 1], t('b'), t('c'))), t('d'));
    const result = push(root, 320, { path: [0, 1], gap: 0 }, 30);
    expect(result.heightPx).toBe(350);
    expectRects(result.rects, { a: [0, 240], b: [0, 130], c: [140, 100], d: [250, 100] });
  });

  it('limits a shrink by a row neighbour’s minimum too', () => {
    const root = col([210, 100], row([1, 1], t('a'), col([1, 1], t('b'), t('c'))), t('d'));
    const result = push(root, 320, { path: [0, 1], gap: 0 }, -80, { a: 180 });
    expect(result.heightPx).toBe(290);
    expectRects(result.rects, { a: [0, 180], b: [0, 70], c: [80, 100] });
  });

  it('resizes only the tiles touching the bottom edge', () => {
    // a 100px over a 210px row: b beside c (100) over d (100).
    const root = col([100, 210], t('a'), row([1, 1], t('b'), col([1, 1], t('c'), t('d'))));
    const result = push(root, 320, 'bottom', 40);
    expect(result.heightPx).toBe(360);
    expectRects(result.rects, { a: [0, 100], b: [110, 250], c: [110, 100], d: [220, 140] });
  });

  it('at the floor, a shrinking divider trades with the bottom tiles instead of shortening the workspace', () => {
    const result = push(stack, 310, { path: [], gap: 0 }, -40, {}, 310);
    expect(result.heightPx).toBe(310);
    expectRects(result.rects, { a: [0, 60], b: [70, 240] });
  });

  it('gives a row neighbour back what it followed, so only the dragged pair trades at the floor', () => {
    // Top row 210px: a beside b (100) over c (100); a shrink of b would also shrink a, then the bottom edge restores it.
    const root = row([1, 1], t('a'), col([1, 1], t('b'), t('c')));
    const result = push(root, 210, { path: [1], gap: 0 }, -30, {}, 210);
    expect(result.heightPx).toBe(210);
    expectRects(result.rects, { a: [0, 210], b: [0, 70], c: [80, 130] });
  });

  it('lets a row neighbour at its minimum stay put while the pair beside it trades at the floor', () => {
    const root = row([1, 1], t('a'), col([1, 1], t('b'), t('c')));
    const result = push(root, 210, { path: [1], gap: 0 }, -30, { a: 210, b: 60, c: 60 }, 210);
    expect(result.heightPx).toBe(210);
    expectRects(result.rects, { a: [0, 210], b: [0, 70], c: [80, 130] });
  });

  it('stops the bottom edge at the floor and still grows past it', () => {
    expect(push(stack, 310, 'bottom', -50, {}, 290).heightPx).toBe(290);
    expect(push(stack, 310, 'bottom', 50, {}, 290).heightPx).toBe(360);
  });

  it('rounds to whole pixels and leaves the tree alone for no movement', () => {
    const before = computeTileLayout(stack, { width: WIDTH, height: 310 }, options());
    expect(pushedLayout(stack, before, 310, 'bottom', 0.3, options())).toEqual({ root: stack, heightPx: 310 });
    expect(push(t('only'), 200, 'bottom', 25.6).heightPx).toBe(226);
  });

  it('grows the last open child and keeps a collapsed bottom slot’s come-back size', () => {
    const saved = 150;
    const root = col([100, 200, saved], t('a'), t('b'), { kind: 'tile', id: 'c', collapsed: { edge: 'bottom' } });
    const heightPx = 100 + 200 + BAR + 2 * GAP;
    const layout = computeTileLayout(root, { width: WIDTH, height: heightPx }, collapseOptions);
    const result = pushedLayout(root, layout, heightPx, 'bottom', 40, collapseOptions);
    expect(result.heightPx).toBe(heightPx + 40);
    expect(result.root).toMatchObject({ sizes: [100, 240, saved] });
    expectRects(rectsAt(result.root, result.heightPx, collapseOptions), { a: [0, 100], b: [110, 240], c: [360, BAR] });
  });
});

it('equalises open column heights without changing a collapsed slot’s come-back size', () => {
  const saved = 200;
  const root = col([150, saved, 350], t('a'), { kind: 'tile', id: 'b', collapsed: { edge: 'bottom' } }, t('c'));
  const height = 150 + 350 + BAR + 2 * GAP;
  const layout = computeTileLayout(root, { width: WIDTH, height }, collapseOptions);
  const handle = defined(layout.handles[0], 'column divider');
  const next = equalisedPush(root, layout, handle);
  expectRects(rectsAt(next, height, collapseOptions), { a: [0, 250], b: [250 + GAP, BAR], c: [height - 250, 250] });
  expect(next).toMatchObject({ sizes: [250, saved, 250] });
});

it('leaves the tree alone when equalising a divider that is already even', () => {
  const folded = col([100, 100, 100], { kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c'));
  // Rendered at a 320 px floor, the open tiles stretch evenly past their stored heights.
  const layout = computeTileLayout(folded, { width: WIDTH, height: 320 }, collapseOptions);
  const handle = defined(layout.handles.find((entry) => entry.a === 1 && entry.b === 2), 'b/c divider');
  expect(equalisedPush(folded, layout, handle)).toBe(folded);
});

it('keeps both divider neighbours above their minimums without resizing a third tile', () => {
  const strip = { kind: 'tile', id: 'strip', collapsed: { edge: 'bottom' } } as const;
  const root = col([200, 150, 100, 300], t('a'), strip, t('b'), t('c'));
  const height = 200 + 100 + 300 + BAR + 3 * GAP;
  const opts = { ...collapseOptions, ...options({ a: 200 }) };
  const layout = computeTileLayout(root, { width: WIDTH, height }, opts);
  const next = equalisedPush(root, layout, defined(layout.handles[0], 'column divider'));
  expectRects(rectsAt(next, height, opts), { a: [0, 200], b: [200 + BAR + 2 * GAP, 100], c: [height - 300, 300] });
});
