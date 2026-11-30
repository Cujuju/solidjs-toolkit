import { describe, expect, it } from 'vitest';
import { computeTileLayout, equalisedShares, RESIZE_KEY_STEPS, resizedShares, type LayoutRect } from '../layout.js';
import { minimapSlotRects, resizeSplit, setSlotCollapsed } from '../model.js';
import { planInsertion, planMove, planReflow, planTab, tileHitAt, TOO_SMALL, WOULD_RESIZE } from '../plan.js';
import { insertTile } from '../tileEdits.js';
import type { TileNode, TileSplit } from '../tileTree.js';
import { defined, valueAt } from '../../../_shared/testing.js';

const t = (id: string): TileNode => ({ kind: 'tile', id });
const row = (sizes: number[], ...children: TileNode[]): TileSplit => ({ kind: 'split', dir: 'row', sizes, children });
const col = (sizes: number[], ...children: TileNode[]): TileSplit => ({ kind: 'split', dir: 'column', sizes, children });
const GAP = 10;
const PX_DIGITS = 6;
const expectRect = (actual: LayoutRect, expected: LayoutRect) =>
  (['x', 'y', 'width', 'height'] as const).forEach((k) => expect(actual[k]).toBeCloseTo(expected[k], PX_DIGITS));
const options = (mins: Record<string, number> = {}) => ({
  gapPx: GAP, minSizes: new Map(Object.entries(mins).map(([id, px]) => [id, { width: px, height: px }])),
});

describe('minimapSlotRects', () => {
  it('maps nested splits to unit rects using only the active tab in each group', () => {
    const root = row([1, 3], t('a'), col([1, 1], t('b'), {
      kind: 'tabs', active: 1, children: [{ kind: 'tile', id: 'c' }, { kind: 'tile', id: 'd' }],
    }));
    expect([...minimapSlotRects(root)]).toEqual([
      ['a', { x: 0, y: 0, width: 0.25, height: 1 }],
      ['b', { x: 0.25, y: 0, width: 0.75, height: 0.5 }],
      ['d', { x: 0.25, y: 0.5, width: 0.75, height: 0.5 }],
    ]);
    expect(minimapSlotRects(undefined).size).toBe(0);
  });

  it('funds a strip from the sibling holding its share', () => {
    const root = row([2, 3, 5], t('a'), { kind: 'tile', id: 'b', collapsed: { edge: 'left' } }, t('c'));
    const rects = minimapSlotRects(root);
    expectRect(defined(rects.get('a')), { x: 0, y: 0, width: 0.2, height: 1 });
    expectRect(defined(rects.get('b')), { x: 0.2, y: 0, width: 0.04, height: 1 });
    expectRect(defined(rects.get('c')), { x: 0.24, y: 0, width: 0.76, height: 1 });
  });

  it('keeps finite proportions after folding a split with very large shares', () => {
    const root = row([1, 1, 1], t('a'), t('b'), t('c'));
    const shares = [0.02, 0.05, 0.93].map((fraction) => fraction * Number.MAX_VALUE);
    const folded = setSlotCollapsed(resizeSplit(root, [], shares), 'c', 'right');
    const rects = minimapSlotRects(folded);
    expectRect(defined(rects.get('a')), { x: 0, y: 0, width: 0.02, height: 1 });
    expectRect(defined(rects.get('b')), { x: 0.02, y: 0, width: 0.94, height: 1 });
    expectRect(defined(rects.get('c')), { x: 0.96, y: 0, width: 0.04, height: 1 });
  });

  it('keeps all strips at the same width when one holder cannot pay for its strip', () => {
    const root = row([1, 1, 197, 1], { kind: 'tile', id: 'a', collapsed: { edge: 'left' } }, t('b'),
      t('c'), { kind: 'tile', id: 'd', collapsed: { edge: 'right' } });
    const rects = minimapSlotRects(root);
    expectRect(defined(rects.get('a')), { x: 0, y: 0, width: 0.04, height: 1 });
    expectRect(defined(rects.get('b')), { x: 0.04, y: 0, width: 0, height: 1 });
    expectRect(defined(rects.get('c')), { x: 0.04, y: 0, width: 0.92, height: 1 });
    expectRect(defined(rects.get('d')), { x: 0.96, y: 0, width: 0.04, height: 1 });
  });

  it('caps the strip budget for a large split', () => {
    const count = 40;
    const root = col(Array<number>(count).fill(1), ...Array.from({ length: count }, (_, i): TileNode =>
      i === count - 1 ? t('open') : { kind: 'tile', id: String(i), collapsed: { edge: 'top' } }));
    const bySlot = minimapSlotRects(root);
    const rects = [...bySlot.values()];
    expect(rects).toHaveLength(count);
    expect(rects.every(({ y, height }) => height > 0 && y >= 0 && y + height <= 1)).toBe(true);
    expect(defined(bySlot.get('open')).height).toBeGreaterThanOrEqual(0.5);
    expect(rects.reduce((sum, { height }) => sum + height, 0)).toBeCloseTo(1, PX_DIGITS);
  });
});

describe('layout', () => {
  it('divides by share after gaps and reports one divider per gap', () => {
    const layout = computeTileLayout(row([1, 3], t('a'), t('b')), { width: 410, height: 100 }, options());
    expect(layout.tiles.get('a')).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(layout.tiles.get('b')).toEqual({ x: 110, y: 0, width: 300, height: 100 });
    expect(layout.handles.map((h) => h.rect)).toEqual([{ x: 100, y: 0, width: GAP, height: 100 }]);
  });

  it('holds a tile at its minimum and syncs the drag shares to the pixels', () => {
    const layout = computeTileLayout(row([1, 9], t('a'), t('b')), { width: 410, height: 100 }, options({ a: 150 }));
    expect(layout.tiles.get('a')!.width).toBe(150);
    // 150px and 250px of a 400px space, in a 10-share split.
    expect(valueAt(layout.handles, 0).sizes).toEqual([3.75, 6.25]);
  });

  it('fits a collapsed column slot at bar height without lending its share', () => {
    const barPx = 32;
    const height = 242;
    const root = col([100, 200], { kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'));
    const layout = computeTileLayout(root, { width: 400, height }, { ...options(), barPx, columnCollapseShrinks: true });
    expect(layout.tiles.get('a')?.height).toBe(barPx);
    expect(layout.tiles.get('b')?.height).toBe(height - GAP - barPx);
    // Peeks toward the neighbour that would hold it in share mode.
    expect(valueAt(layout.slots, 0).peekEdge).toBe('top');
  });

  it('keeps a strip’s holder at its minimum when the folded slot is narrower than the strip', () => {
    const strip = 32;
    const narrow = row([12, 12, 200], { kind: 'tile', id: 'a', collapsed: { edge: 'left' } }, t('b'), t('c'));
    const { tiles } = computeTileLayout(narrow, { width: 224 + 2 * GAP, height: 100 }, { ...options({ a: 10, b: 10, c: 10 }), stripPx: strip });
    expect(tiles.get('a')?.width).toBeCloseTo(strip, PX_DIGITS);
    expect(tiles.get('b')?.width).toBeGreaterThanOrEqual(10);
    expect(tiles.get('c')?.width).toBeGreaterThanOrEqual(10);
  });

  it('refuses a new tab when the tree, with its target reopened, is squeezed below its minimums', () => {
    // The workspace plans a tab on a folded target with the target reopened; a 180 + gap + b 180 needs 370 px.
    const reopened = row([180, 180], t('a'), t('b'));
    const opts = { gapPx: GAP, minSizes: new Map([['a', { width: 180, height: 0 }], ['b', { width: 180, height: 0 }], ['n', { width: 120, height: 0 }]]) };
    expect(planTab(reopened, 'n', 'b', { width: 310, height: 100 }, opts)).toMatchObject({ valid: false, reason: TOO_SMALL });
  });

  it('plans a new tab on the tree with the tab added: the committed rect, and preserve keeps the others', () => {
    // b reopened beside a's strip renders 168px; its new 150px tab group holds its 100-share above that and squeezes c and d.
    const reopened = row([100, 100, 100, 200], { kind: 'tile', id: 'a', collapsed: { edge: 'left' } }, t('b'), t('c'), t('d'));
    const widths: Record<string, number> = { a: 50, b: 50, c: 50, d: 50, n: 150 };
    const opts = { gapPx: GAP, stripPx: 32, minSizes: new Map(Object.entries(widths).map(([id, width]) => [id, { width, height: 0 }])) };
    const size = { width: 530, height: 150 };
    expect(planTab(reopened, 'n', 'b', size, opts)).toMatchObject({ valid: false, reason: WOULD_RESIZE });
    const reflow = planTab(reopened, 'n', 'b', size, opts, 'reflow');
    if (!reflow.valid) throw new Error(reflow.reason);
    expectRect(reflow.rect, defined(computeTileLayout(insertTile(reopened, 'n', 'b', 'center'), size, opts).tiles.get('n'), 'placed tab'));
  });

  it('keeps the stored shares when a divider drag cannot move', () => {
    const narrow = row([12, 12, 200], { kind: 'tile', id: 'a', collapsed: { edge: 'left' } }, t('b'), t('c'));
    const { handles } = computeTileLayout(narrow, { width: 224 + 2 * GAP, height: 100 }, { ...options({ a: 10, b: 10, c: 10 }), stripPx: 32 });
    const betweenBC = defined(handles.find((handle) => handle.a === 1 && handle.b === 2), 'b/c divider');
    // b is already at its minimum, so it cannot give way.
    expect(resizedShares(betweenBC, -10)).toEqual([12, 12, 200]);
  });

  it.each([
    ['a snapped drag', -10, { kind: 'nearest' } as const],
    ['a keyboard step', 0, { kind: 'by', steps: -RESIZE_KEY_STEPS } as const],
  ])('never moves a blocked divider against %s', (_name, deltaPx, snap) => {
    const narrow = row([12, 12, 200], { kind: 'tile', id: 'a', collapsed: { edge: 'left' } }, t('b'), t('c'));
    const { handles } = computeTileLayout(narrow, { width: 236, height: 100 }, { gapPx: 6, minSizes: new Map(['a', 'b', 'c'].map((id) => [id, { width: 10, height: 10 }])), stripPx: 32 });
    const betweenBC = defined(handles.find((handle) => handle.a === 1 && handle.b === 2), 'b/c divider');
    expect(resizedShares(betweenBC, deltaPx, snap)).toEqual([12, 12, 200]);
  });

  it('keeps share collapse in a nested column when the top-level column shrinks', () => {
    const root = col([2, 1], row([1, 1], col([1, 1], { kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b')), t('c')), t('d'));
    const size = { width: 400, height: 310 };
    const opts = { ...options(), barPx: 32 };
    expect(computeTileLayout(root, size, { ...opts, columnCollapseShrinks: true }).slots)
      .toEqual(computeTileLayout(root, size, opts).slots);
  });

  it('resizes between the two sides only, stopping at a minimum', () => {
    const root = row([1, 1, 1], t('a'), t('b'), t('c'));
    const layout = computeTileLayout(root, { width: 320, height: 100 }, options({ b: 50 }));
    const first = valueAt(layout.handles, 0);
    const grown = resizedShares(first, 1000);
    expect(grown[2]).toBe(1);
    expect(valueAt(grown, 0) + valueAt(grown, 1)).toBeCloseTo(2);
    expect(valueAt(grown, 1) * 100).toBeCloseTo(50);
    expect(equalisedShares(first)).toEqual([1, 1, 1]);
  });

  it('plans an insertion that only splits the target', () => {
    const root = row([1, 1], t('a'), t('b'));
    const size = { width: 410, height: 200 };
    const plan = planInsertion(root, 'c', 'b', 'right', size, options());
    // b's 200px loses one gap and splits evenly; a keeps its 200px.
    if (!plan.valid) throw new Error(plan.reason);
    expect([plan.rect.x, plan.rect.width, plan.targetRect.x, plan.targetRect.width].map(Math.round)).toEqual([315, 95, 210, 95]);
    expect(planInsertion(root, 'c', 'b', 'right', size, options({ c: 200 }))).toMatchObject({ valid: false, reason: TOO_SMALL });
  });

  it('keeps every other tile in place for each valid plan', () => {
    const root = row([2, 1], col([1, 3], t('a'), t('b')), col([1, 1], t('c'), t('d')));
    const size = { width: 700, height: 500 };
    const opts = options({ a: 80, b: 60, c: 120, d: 40, e: 90 });
    const before = computeTileLayout(root, size, opts).tiles;
    const sides = ['left', 'right', 'top', 'bottom'] as const;
    let valid = 0;
    for (const target of ['a', 'b', 'c', 'd']) for (const side of sides) {
      const plan = planInsertion(root, 'e', target, side, size, opts);
      if (!plan.valid) continue;
      valid++;
      const after = computeTileLayout(insertTile(root, 'e', target, side, plan.shares), size, opts).tiles;
      for (const [id, rect] of before) if (id !== target) expectRect(after.get(id)!, rect);
      expectRect(after.get('e')!, plan.rect);
    }
    expect(valid).toBeGreaterThan(0);
  });

  it('reflows a placement the strict rule refuses, growing only when allowed', () => {
    const root = col([1, 1], t('a'), t('b'));
    const size = { width: 300, height: 210 };
    const opts = options({ a: 100, b: 100, c: 100 });
    expect(planInsertion(root, 'c', 'b', 'bottom', size, opts)).toMatchObject({ valid: false, reason: TOO_SMALL });
    expect(planReflow(root, 'c', 'b', 'bottom', size, opts, false)).toMatchObject({ valid: false, reason: TOO_SMALL });
    // Three 100px tiles and two gaps need 320px; the workspace grows to fit.
    expect(planReflow(root, 'c', 'b', 'bottom', size, opts, true)).toMatchObject({ valid: true, rect: { y: 220, height: 100 } });
  });

  it('refuses a move that would squeeze a tile below its minimum', () => {
    const root = row([1, 1], t('a'), t('b'));
    const opts = options({ a: 150, b: 150 });
    expect(planMove(root, 'a', 'b', 'top', { width: 400, height: 200 }, opts)).toBeNull();
    expect(planMove(root, 'a', 'b', 'top', { width: 400, height: 200 }, opts, true)?.targetRect.y).toBe(160);
  });

  it('plans moves and finds the tile and zone under a point', () => {
    const root = row([1, 1], t('a'), t('b'));
    const size = { width: 410, height: 200 };
    expect(planMove(root, 'a', 'b', 'center', size, options())?.rect.x).toBe(210);
    const tiles = computeTileLayout(root, size, options()).tiles;
    expect(tileHitAt(tiles, 400, 100, ['left', 'right', 'top', 'bottom', 'center'])).toMatchObject({ targetId: 'b', zone: 'right' });
    expect(tileHitAt(tiles, 205, 100, ['center'])).toBeNull();
    expect(tileHitAt(tiles, 300, 100, ['center'], 'b')).toBeNull();
  });
});
