import { describe, expect, it } from 'vitest';
import { computeTileLayout, type TileLayoutOptions, type TileSize } from '../layout.js';
import { canPushCollapse, equalisedPush, keepComeBacks, pushEditStart, pushedCollapse, pushedLayout, type PushedLayout, type PushTarget } from '../push.js';
import { setSlotCollapsed } from '../tileCollapse.js';
import { removeTile } from '../tileEdits.js';
import { normalize } from '../tileRepair.js';
import type { CollapseEdge, TileNode, TileSplit } from '../tileTree.js';
import { defined } from '../../../_shared/testing.js';

const t = (id: string): TileNode => ({ kind: 'tile', id });
const row = (sizes: number[], ...children: TileNode[]): TileSplit => ({ kind: 'split', dir: 'row', sizes, children });
const col = (sizes: number[], ...children: TileNode[]): TileSplit => ({ kind: 'split', dir: 'column', sizes, children });
const GAP = 10;
const WIDTH = 400;
const BAR = 32;
const PX_DIGITS = 6;
const options = (mins: Record<string, number> = {}) => ({
  gapPx: GAP, minSizes: new Map(Object.entries(mins).map(([id, px]) => [id, { width: 0, height: px }])),
});
const collapseOptions = { ...options(), barPx: BAR, columnCollapseShrinks: true };

function rectsAt(root: TileNode, height: number, opts: TileLayoutOptions) {
  const { tiles } = computeTileLayout(root, { width: WIDTH, height }, opts);
  return Object.fromEntries([...tiles].map(([id, rect]) => [id, { y: rect.y, height: rect.height }]));
}

/** Pushes `target` by `delta`, then lays the result out at its new height and returns every tile's height and top. */
function push(root: TileNode, heightPx: number, target: PushTarget, delta: number, mins: Record<string, number> = {}, floorPx = 0) {
  const size: TileSize = { width: WIDTH, height: heightPx };
  const before = computeTileLayout(root, size, options(mins));
  const next = pushedLayout(root, before, heightPx, target, delta, options(mins), floorPx);
  return { heightPx: next.heightPx, rects: rectsAt(next.root, next.heightPx, options(mins)) };
}
const expectRects = (actual: Record<string, { y: number; height: number }>, expected: Record<string, [y: number, height: number]>) =>
  Object.entries(expected).forEach(([id, [y, height]]) => {
    const rect = defined(actual[id], `rect ${id}`);
    expect(rect.y).toBeCloseTo(y, PX_DIGITS);
    expect(rect.height).toBeCloseTo(height, PX_DIGITS);
  });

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

describe('pushedCollapse', () => {
  const stack = col([100, 200], t('a'), t('b'));
  const height = 310;
  const size = { width: WIDTH, height };

  it('shortens a column and restores the collapsed tile to its original height on reopen', () => {
    const closed = pushedCollapse(stack, size, 'a', 'top', collapseOptions);
    expect(closed.heightPx).toBe(242);
    expectRects(rectsAt(closed.root, closed.heightPx, collapseOptions), { a: [0, BAR], b: [42, 200] });

    const opened = pushedCollapse(closed.root, { width: WIDTH, height: closed.heightPx }, 'a', null, collapseOptions);
    expect(opened.heightPx).toBe(height);
    expectRects(rectsAt(opened.root, opened.heightPx, collapseOptions), { a: [0, 100], b: [110, 200] });
  });

  it.each([0, 40])('restores the original tile height after normalization and a bottom push of %i px', (delta) => {
    const closed = pushedCollapse(stack, size, 'a', 'top', collapseOptions);
    const root = defined(normalize(closed.root), 'normalized column');
    const closedLayout = computeTileLayout(root, { width: WIDTH, height: closed.heightPx }, collapseOptions);
    const resized = delta ? pushedLayout(root, closedLayout, closed.heightPx, 'bottom', delta, collapseOptions)
      : { root, heightPx: closed.heightPx };
    const opened = pushedCollapse(resized.root, { width: WIDTH, height: resized.heightPx }, 'a', null, collapseOptions);
    expect(opened.heightPx).toBe(height + delta);
    expectRects(rectsAt(opened.root, opened.heightPx, collapseOptions), { a: [0, 100], b: [110, 200 + delta] });
  });

  it('restores tiles reopened in fold order while rendering at the floor', () => {
    const floor = 320;
    const root = col([100, 100, 100], t('a'), t('b'), t('c'));
    const toggle = ({ root, heightPx }: PushedLayout, id: string, edge: CollapseEdge | null) =>
      pushedCollapse(root, { width: WIDTH, height: heightPx }, id, edge, collapseOptions);
    const closedA = toggle({ root, heightPx: floor }, 'a', 'top');
    const closedC = toggle(closedA, 'c', 'bottom');
    const openedA = toggle(closedC, 'a', null);
    const openedC = toggle(openedA, 'c', null);
    expect([closedA.heightPx, closedC.heightPx, openedA.heightPx, openedC.heightPx]).toEqual([252, 184, 252, 320]);
    expectRects(rectsAt(closedC.root, Math.max(closedC.heightPx, floor), collapseOptions), { a: [0, BAR], b: [42, 236], c: [288, BAR] });
    expectRects(rectsAt(openedC.root, Math.max(openedC.heightPx, floor), collapseOptions), { a: [0, 100], b: [110, 100], c: [220, 100] });
  });

  it('collapses a row slot without changing the workspace height', () => {
    const pair = row([1, 1], t('a'), t('b'));
    expect(pushedCollapse(pair, size, 'a', 'left', collapseOptions))
      .toEqual({ root: setSlotCollapsed(pair, 'a', 'left'), heightPx: height });
  });

  it('refuses to fold a column with no share space', () => {
    const empty = col([1, 1], t('a'), t('b'));
    expect(pushedCollapse(empty, { width: WIDTH, height: GAP }, 'a', 'top', collapseOptions)).toEqual({ root: empty, heightPx: GAP });
  });

  it('keeps a zero-minimum tile at one pixel, so its share stays positive for a later reopen', () => {
    const root = col([100, 100], t('a'), t('b'));
    const heightPx = 200 + GAP;
    const shrunk = pushedLayout(root, computeTileLayout(root, { width: WIDTH, height: heightPx }, collapseOptions), heightPx, 'bottom', -200, collapseOptions);
    expect(shrunk.heightPx).toBe(heightPx - 99);
    const closed = pushedCollapse(shrunk.root, { width: WIDTH, height: shrunk.heightPx }, 'a', 'top', collapseOptions);
    const opened = pushedCollapse(closed.root, { width: WIDTH, height: closed.heightPx }, 'a', null, collapseOptions);
    expect(opened.heightPx).toBe(shrunk.heightPx);
    expectRects(rectsAt(opened.root, opened.heightPx, collapseOptions), { a: [0, 100], b: [100 + GAP, 1] });
  });

  it('never rounds a push past a tile’s minimum', () => {
    const root = col([100, 1.75], t('a'), t('b'));
    const heightPx = 101.75 + GAP;
    const layout = computeTileLayout(root, { width: WIDTH, height: heightPx }, collapseOptions);
    expect(pushedLayout(root, layout, heightPx, 'bottom', -10, collapseOptions)).toEqual({ root, heightPx });
  });

  it('starts an edit with a folded target reopened and a moved folded tile opened in place', () => {
    const folded = col([400, 100, 100], { kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c'));
    const content = BAR + 200 + 2 * GAP;
    const target = pushEditStart(folded, { width: WIDTH, height: content }, collapseOptions, undefined, 'a');
    expect(target.heightPx).toBe(content + 400 - BAR);
    expect(target.root).toMatchObject({ children: [t('a'), t('b'), t('c')] });
    const moved = pushEditStart(folded, { width: WIDTH, height: content }, collapseOptions, 'a');
    expect(moved.heightPx).toBe(content);
    expect(removeTile(moved.root, 'a')).toMatchObject({ sizes: [100, 100] });
  });

  it('reopens a slot at least at its minimum when a swap put a taller tile in it', () => {
    const opts = { ...collapseOptions, ...options({ a: 200, b: 200, c: 200 }) };
    const swapped = col([100, 200], { kind: 'tile', id: 'b', collapsed: { edge: 'top' } }, { kind: 'tabs', active: 0, children: [{ kind: 'tile', id: 'a' }, { kind: 'tile', id: 'c' }] });
    const content = BAR + 200 + GAP;
    const opened = pushedCollapse(swapped, { width: WIDTH, height: content }, 'b', null, opts);
    expect(opened.heightPx).toBe(content + 200 - BAR);
    expect(opened.root).toMatchObject({ sizes: [200, 200] });
  });

  it('reopens a fold the edit would leave without an open neighbour, growing the content', () => {
    const opts = { ...collapseOptions, ...options({ a: 200, b: 100 }) };
    const folded = col([200, 100], { kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'));
    const content = BAR + 100 + GAP;
    const start = pushEditStart(folded, { width: WIDTH, height: content }, opts, 'b');
    expect(start.heightPx).toBe(content + 200 - BAR);
    expect(start.root).toMatchObject({ sizes: [200, 100], children: [t('a'), t('b')] });
  });

  it('keeps a folded tab group folded when its active tab is removed', () => {
    const folded = col([100, 100], { kind: 'tabs', active: 0, collapsed: { edge: 'top' }, children: [{ kind: 'tile', id: 'a' }, { kind: 'tile', id: 'b' }] }, t('c'));
    const content = BAR + 100 + GAP;
    const start = pushEditStart(folded, { width: WIDTH, height: content }, collapseOptions, 'a');
    expect(start).toEqual({ root: folded, heightPx: content });
  });

  it('leaves a moved fold in a root row folded, so its share goes to its holder', () => {
    const folded = row([100, 100, 100], { kind: 'tile', id: 'a', collapsed: { edge: 'left' } }, t('b'), t('c'));
    const start = pushEditStart(folded, { width: WIDTH, height: 100 }, collapseOptions, 'a');
    expect(start).toEqual({ root: folded, heightPx: 100 });
  });

  it('grows the bottom tile of a nested column whose open tile holds a collapsed strip', () => {
    const nested = col([100, 200, 300], t('a'), { kind: 'tile', id: 'b', collapsed: { edge: 'top' } }, t('c'));
    const root = row([1, 1], nested, t('d'));
    const heightPx = 600 + 2 * GAP;
    const opts = { ...options(), barPx: BAR };
    const before = rectsAt(root, heightPx, opts);
    const result = pushedLayout(root, computeTileLayout(root, { width: WIDTH, height: heightPx }, opts), heightPx, 'bottom', 60, opts);
    const after = rectsAt(result.root, result.heightPx, opts);
    expect(after.a).toEqual(before.a);
    expect(after.c?.height).toBeCloseTo((before.c?.height ?? 0) + 60, PX_DIGITS);
  });

  it('refuses to collapse a slot in a nested column', () => {
    const root = col([2, 1], row([1, 1], col([1, 1], t('a'), t('b')), t('c')), t('d'));
    expect(canPushCollapse(root, 'a', 'top').allowed).toBe(false);
    const result = pushedCollapse(root, size, 'a', 'top', collapseOptions);
    expect(result.root).toBe(root);
    expect(result.heightPx).toBe(height);
  });
});

describe('keepComeBacks', () => {
  const fold = (id: string): TileNode => ({ kind: 'tile', id, collapsed: { edge: 'top' } });
  /** Come-back pixels of each top-level fold at `height`; open slots read undefined. */
  function comeBacks(root: TileSplit, height: number) {
    const space = defined(computeTileLayout(root, { width: WIDTH, height }, collapseOptions).splitSpaces.get(root), 'column space');
    return root.children.map((child, i) => (child.kind !== 'split' && child.collapsed ? root.sizes[i]! * space.shareSpacePx / space.totalShare : undefined));
  }
  // Two bars, two gaps and 100px of open share: one pixel per share, then a 70px taller floor stretches the open share.
  const content = 2 * BAR + 2 * GAP + 100;
  const stretched = content + 70;
  const keep = (prev: TileSplit, next: TileSplit, prevHeight = content) =>
    keepComeBacks(prev, { width: WIDTH, height: prevHeight }, next, { width: WIDTH, height: stretched }, collapseOptions) as TileSplit;

  it('keeps come-backs with their places across a swap of two folds', () => {
    const prev = col([100, 200, 100], fold('a'), fold('b'), t('c'));
    const swapped = col([100, 200, 100], fold('b'), fold('a'), t('c'));
    const kept = comeBacks(keep(prev, swapped), stretched);
    expect(kept[0]).toBeCloseTo(100, PX_DIGITS);
    expect(kept[1]).toBeCloseTo(200, PX_DIGITS);
  });

  it('keeps a folded tab group’s come-back when its active tab is removed', () => {
    const prev = col([100, 100], { kind: 'tabs', active: 0, collapsed: { edge: 'top' }, children: [{ kind: 'tile', id: 'a' }, { kind: 'tile', id: 'b' }] }, t('c'));
    const next = removeTile(prev, 'a') as TileSplit;
    expect(comeBacks(keep(prev, next, BAR + GAP + 100), stretched)[0]).toBeCloseTo(100, PX_DIGITS);
  });

  it('follows a fold to its new place when an edit shifts the column', () => {
    const prev = col([100, 100, 100], t('x'), fold('a'), t('c'));
    const next = col([100, 100], fold('a'), t('c'));
    expect(comeBacks(keep(prev, next, BAR + 2 * GAP + 200), stretched)[0]).toBeCloseTo(100, PX_DIGITS);
  });

  it('leaves a fold with no previous pixels alone instead of zeroing its share', () => {
    const prev = col([100, 100], fold('a'), t('b'));
    const next = col([100, 100, 50], fold('a'), t('b'), t('n'));
    expect(keep(prev, next, BAR + GAP)).toBe(next);
  });
});
