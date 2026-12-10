import { cleanup, fireEvent, render } from '@solidjs/testing-library';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { computeTileLayout, minimumSize } from '../layout.js';
import type { PlacementMode } from '../plan.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { TileNode } from '../tileTree.js';
import { defined, valueAt } from '../../../_shared/testing.js';

const WIDTH = 410;
const GAP = 10;
const BAR = 60;
const TILE_WIDTH = 50;
/** The height the host gives the workspace: below every folded stack's minimum here. */
const OWNER_PX = 90;
const px = (value: string) => Number.parseFloat(value) || 0;

beforeAll(() => {
  // jsdom has no layout: a workspace box is the owner's height unless a min-height holds it open, as in CSS.
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => WIDTH });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return Math.max(OWNER_PX, px(this.style.getPropertyValue('min-height')), px(this.style.getPropertyValue('--twm-min-height')));
    },
  });
});
afterEach(cleanup);

const t = (id: string): TileNode => ({ kind: 'tile', id });
// a's 40px come-back is shorter than its bar, so reopening it for a placement lowers the minimums.
const stack: TileNode = {
  kind: 'split', dir: 'column', sizes: [40, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx: 40 } }, t('b'), t('c')],
};
const layoutOptions = (tileMinPx: number) => ({
  gapPx: GAP, barPx: BAR, columnCollapseShrinks: true, minSizes: new Map(['a', 'b', 'c', 'n'].map((id) => [id, { width: TILE_WIDTH, height: tileMinPx }])),
});
const rectOf = (el: Element) => {
  const { top, height } = (el as HTMLElement).style;
  return { y: px(top), height: px(height) };
};

describe('TilingWorkspace push mode with an automatic height held open by its minimums', () => {
  it.each<[string, boolean, PlacementMode, number]>([
    ['growHeight', true, 'preserve', 10],
    ['push minimum', false, 'preserve', 10],
    ['growHeight, reflow past the owner', true, 'reflow', 20],
  ])('plans an edit lowering the minimums at the height the box settles to (%s)', (_mode, growHeight, placement, tileMinPx) => {
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { container, getByLabelText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" growHeight={growHeight} placement={placement}
        minSize={() => ({ width: TILE_WIDTH, height: tileMinPx })} collapse={{ barPx: BAR }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace} keyboardPlacement>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const box = container.querySelector('.twm') as HTMLElement;
    const heldPx = BAR + 2 * tileMinPx + 2 * GAP;
    expect(box.clientHeight).toBe(heldPx);

    const target = getByLabelText('Place beside a');
    fireEvent.keyDown(target, { key: 'ArrowDown' });
    const preview = rectOf(defined(container.querySelector('.twm-preview') ?? undefined, 'preview'));
    // Reading the owner's height leaves the box's minimum in place.
    expect(box.clientHeight).toBe(heldPx);
    fireEvent.keyDown(target, { key: 'Enter' });

    const [id, next, heightPx] = valueAt(onPlace.mock.calls, 0);
    expect(id).toBe('n');
    // The height stays automatic: the box settles to the owner's height or the new tree's lower minimum.
    expect(heightPx).toBeUndefined();
    const options = layoutOptions(tileMinPx);
    const settledPx = Math.max(OWNER_PX, minimumSize(next, options).height);
    expect(settledPx).toBeLessThan(heldPx);
    const placed = defined(computeTileLayout(next, { width: WIDTH, height: settledPx }, options).tiles.get('n'), 'placed n');
    expect(preview.y).toBeCloseTo(placed.y);
    expect(preview.height).toBeCloseTo(placed.height);
  });

  it('refuses, without growHeight, a placement needing more than the owner’s height, though the old minimums held more', () => {
    // As for a box nothing holds open: the placed tree's 110px minimum exceeds the owner's 90px.
    const onPlace = vi.fn();
    const { container, getByLabelText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" placement="reflow"
        minSize={() => ({ width: TILE_WIDTH, height: 20 })} collapse={{ barPx: BAR }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace} keyboardPlacement>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const target = getByLabelText('Place beside a');
    fireEvent.keyDown(target, { key: 'ArrowDown' });
    expect(container.querySelector('.twm-preview')?.hasAttribute('data-blocked')).toBe(true);
    fireEvent.keyDown(target, { key: 'Enter' });
    expect(onPlace).not.toHaveBeenCalled();
  });

  it('plans an edit raising the minimums at them, as a held reflow board with a floor did before', () => {
    const tall = { width: TILE_WIDTH, height: 80 };
    // b is open, so the placement starts from the shown tree: bar + gap + b's 80px hold the box above the owner.
    const board: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx: 100 } }, t('b')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByLabelText } = render(() => (
      <TilingWorkspace layout={board} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" growHeight placement="reflow" minHeightPx={OWNER_PX}
        minSize={() => tall} collapse={{ barPx: BAR }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace} keyboardPlacement>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const target = getByLabelText('Place beside b');
    fireEvent.keyDown(target, { key: 'ArrowDown' });
    fireEvent.keyDown(target, { key: 'Enter' });
    // The placed tree needs bar + two 80px tiles + two gaps; the height grows to it.
    expect(valueAt(onPlace.mock.calls, 0)[2]).toBe(BAR + 2 * tall.height + 2 * GAP);
  });
});
