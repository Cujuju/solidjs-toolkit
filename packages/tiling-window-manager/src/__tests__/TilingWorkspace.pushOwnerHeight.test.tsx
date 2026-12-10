import { cleanup, fireEvent, render } from '@solidjs/testing-library';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { computeTileLayout } from '../layout.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { TileNode } from '../tileTree.js';
import { defined, valueAt } from '../../../_shared/testing.js';

const WIDTH = 410;
const GAP = 10;
const BAR = 60;
const TILE_MIN = { width: 50, height: 10 };
/** The height the host gives the workspace: below the folded stack's 100px minimum (bar + two tiles + gaps). */
const OWNER_PX = 90;
const HELD_PX = BAR + 2 * TILE_MIN.height + 2 * GAP;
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
const layoutOptions = { gapPx: GAP, barPx: BAR, columnCollapseShrinks: true, minSizes: new Map(['a', 'b', 'c', 'n'].map((id) => [id, TILE_MIN])) };
const rectOf = (el: Element) => {
  const { top, height } = (el as HTMLElement).style;
  return { y: px(top), height: px(height) };
};

describe('TilingWorkspace push mode with an automatic height held open by its minimums', () => {
  it.each([
    ['growHeight', true],
    ['push minimum', false],
  ])('plans an edit lowering the minimums at the owner’s height (%s)', (_mode, growHeight) => {
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { container, getByLabelText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" growHeight={growHeight}
        minSize={() => TILE_MIN} collapse={{ barPx: BAR }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace} keyboardPlacement>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const box = container.querySelector('.twm') as HTMLElement;
    expect(box.clientHeight).toBe(HELD_PX);

    const target = getByLabelText('Place beside a');
    fireEvent.keyDown(target, { key: 'ArrowDown' });
    const preview = rectOf(defined(container.querySelector('.twm-preview') ?? undefined, 'preview'));
    // Reading the owner's height leaves the box's minimum in place.
    expect(box.clientHeight).toBe(HELD_PX);
    fireEvent.keyDown(target, { key: 'Enter' });

    const [id, next, heightPx] = valueAt(onPlace.mock.calls, 0);
    expect(id).toBe('n');
    expect(heightPx).toBeUndefined();
    // The height stays automatic: the box settles to the owner's height once the new tree's lower minimum applies.
    const placed = defined(computeTileLayout(next, { width: WIDTH, height: OWNER_PX }, layoutOptions).tiles.get('n'), 'placed n');
    expect(preview.y).toBeCloseTo(placed.y);
    expect(preview.height).toBeCloseTo(placed.height);
  });

  it('plans an edit raising the minimums at them, as a held reflow board with a floor did before', () => {
    const tall = { width: 50, height: 80 };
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
