import { describe, expect, it } from 'vitest';
import { computeTileLayout } from '../layout.js';
import { canPushCollapse, pushEditStart, pushedCollapse, pushedLayout, type PushedLayout } from '../push.js';
import { setSlotCollapsed } from '../tileCollapse.js';
import { removeTile } from '../tileEdits.js';
import { normalize } from '../tileRepair.js';
import type { CollapseEdge, TileNode, TileSplit } from '../tileTree.js';
import { defined } from '../../../_shared/testing.js';
import { BAR, GAP, PX_DIGITS, WIDTH, col, collapseLayoutOptions, expectRects, options, rectsAt, row, t } from './pushFixture.js';

const collapseOptions = collapseLayoutOptions();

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

describe('a top-level fold’s come-back size', () => {
  const fold = (id: string, comeBackPx: number): TileNode => ({ kind: 'tile', id, collapsed: { edge: 'top', comeBackPx } });
  // One bar, one gap and 100px of open share, then 70px more from a floor an edit adopted.
  const stretched = BAR + GAP + 100 + 70;

  it('is recorded in pixels when the slot folds', () => {
    const closed = pushedCollapse(col([100, 200], t('a'), t('b')), { width: WIDTH, height: 300 + GAP }, 'a', 'top', collapseOptions);
    expect((closed.root as TileSplit).children[0]).toEqual({ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx: 100 } });
  });

  it('survives normalize, which rescales shares', () => {
    const root = col([100, 200], fold('a', 100), t('b'));
    expect((normalize(root) as TileSplit).children[0]).toEqual(fold('a', 100));
  });

  it('reopens at its pixels whatever the content height or its share', () => {
    const root = col([7, 100], fold('a', 100), t('b'));
    const result = pushedCollapse(root, { width: WIDTH, height: stretched }, 'a', null, collapseOptions);
    expect(result.heightPx).toBe(stretched + 100 - BAR);
    expect(rectsAt(result.root, result.heightPx, collapseOptions).a?.height).toBeCloseTo(100, PX_DIGITS);
  });

  it('survives an edge change', () => {
    const root = col([100, 100, 100], t('a'), fold('b', 100), t('c'));
    const turned = pushedCollapse(root, { width: WIDTH, height: stretched }, 'b', 'bottom', collapseOptions);
    expect((turned.root as TileSplit).children[1]).toEqual({ kind: 'tile', id: 'b', collapsed: { edge: 'bottom', comeBackPx: 100 } });
  });
});
