/// <reference types="vite/client" />
import { cleanup, fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { computeTileLayout } from '../layout.js';
import { PUSH_KEY_STEP_PX, pushedCollapse } from '../push.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import { tileIds, type TileNode } from '../tileTree.js';
import { defined, valueAt } from '../../../_shared/testing.js';

const WIDTH = 410;
const HEIGHT = 300;
const GAP = 10;
const MIN = 50;
const t = (id: string): TileNode => ({ kind: 'tile', id });
const pair: TileNode = { kind: 'split', dir: 'row', sizes: [1, 1], children: [t('a'), t('b')] };

beforeAll(() => {
  // jsdom has no layout; the workspace measures its own client size.
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => WIDTH });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => HEIGHT });
});
afterEach(cleanup);

function setup(initial: TileNode | undefined, placing?: { id: string; label: string }, minHeight = MIN) {
  const [layout, setLayout] = createSignal<TileNode | undefined>(initial);
  const onLayoutChange = vi.fn((next: TileNode | undefined) => setLayout(next));
  const onPlace = vi.fn((_id: string, next: TileNode) => setLayout(next));
  const view = render(() => (
    <TilingWorkspace layout={layout()} onLayoutChange={onLayoutChange} gapPx={GAP} minSize={() => ({ width: MIN, height: minHeight })}
      placing={placing} onPlace={onPlace}>
      {(tile) => (
        <div data-testid={`tile-${tile.id}`}>
          <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>
          <button type="button" onClick={tile.remove}>Remove {tile.id}</button>
        </div>
      )}
    </TilingWorkspace>
  ));
  return { ...view, layout, setLayout, onLayoutChange, onPlace };
}

/** The pixels top-level fold `id` of `root` reopens at, from a content height of `heightPx`. */
function reopenedPx(root: TileNode, heightPx: number, id: string, barPx: number): number {
  const options = { gapPx: GAP, minSizes: new Map(), barPx, columnCollapseShrinks: true };
  const opened = pushedCollapse(root, { width: WIDTH, height: heightPx }, id, null, options);
  return defined(computeTileLayout(opened.root, { width: WIDTH, height: opened.heightPx }, options).tiles.get(id), id).height;
}

const tileBox = (container: HTMLElement, id: string) => (container.querySelector(`[data-tile-id="${id}"]`) as HTMLElement).style;

describe('TilingWorkspace', () => {
  it('positions tiles by share and renders one divider per gap', () => {
    const { container } = setup(pair);
    expect(tileBox(container, 'a').width).toBe('200px');
    expect(tileBox(container, 'b').left).toBe('210px');
    expect(container.querySelectorAll('[role="separator"]')).toHaveLength(1);
  });

  it('steps a divider with the arrow keys', () => {
    const { container, onLayoutChange } = setup(pair);
    fireEvent.keyDown(container.querySelector('[role="separator"]')!, { key: 'ArrowRight' });
    const next = valueAt(onLayoutChange.mock.calls, 0)[0] as Extract<TileNode, { kind: 'split' }>;
    expect(next.sizes[0]).toBeGreaterThan(valueAt(next.sizes, 1));
  });

  it('pushes in push mode: an arrow on the bottom edge grows the workspace and reports its height', () => {
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
    const onLayoutChange = vi.fn();
    const { container, getByLabelText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={HEIGHT}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    expect((container.firstElementChild as HTMLElement).style.height).toBe(`${HEIGHT}px`);
    fireEvent.keyDown(getByLabelText('Resize the bottom tiles'), { key: 'ArrowDown' });
    const [next, heightPx] = onLayoutChange.mock.calls[0] as [Extract<TileNode, { kind: 'split' }>, number];
    expect(heightPx).toBe(HEIGHT + PUSH_KEY_STEP_PX);
    // The top tile keeps its 145px; the bottom one takes the step.
    expect(next.sizes).toEqual([145, 145 + PUSH_KEY_STEP_PX]);
  });

  it('reports a shorter workspace when a column tile collapses in push mode', () => {
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={HEIGHT} collapse>
        {(tile) => <button type="button" onClick={() => tile.collapse.set('top')}>Fold {tile.id}</button>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByText('Fold a'));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(next).toMatchObject({ children: [{ id: 'a', collapsed: { edge: 'top' } }, t('b')] });
    expect(heightPx).toBeLessThan(HEIGHT);
  });

  it('leaves the workspace height unset when a row tile collapses in push mode', () => {
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByText } = render(() => (
      <TilingWorkspace layout={pair} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" collapse>
        {(tile) => <button type="button" onClick={() => tile.collapse.set('left')}>Fold {tile.id}</button>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByText('Fold a'));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(next).toMatchObject({ children: [{ id: 'a', collapsed: { edge: 'left' } }, t('b')] });
    expect(heightPx).toBeUndefined();
  });

  it('places against the push-mode layout, where a collapsed column tile frees its space', () => {
    const bar = 30;
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode) => void>();
    const { getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: bar }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    // c spans 150–250 px here; the share-mode layout would put this point in b.
    fireEvent.click(getByRole('dialog', { name: 'Place Chart' }), { clientX: 20, clientY: 160 });
    const next = valueAt(onPlace.mock.calls, 0)[1] as Extract<TileNode, { kind: 'split' }>;
    expect(tileIds(valueAt(next.children, 2))).toEqual(['n', 'c']);
  });

  it('adopts the rendered height when equalising while the content is below the floor', () => {
    const bar = 30;
    const floor = 320;
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 60, 140], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx: 100 } }, t('b'), t('c')],
    };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByLabelText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minHeightPx={floor} minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: bar }}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.dblClick(getByLabelText('Resize tiles (double-click to equalise)'));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(heightPx).toBe(floor);
    // Open tiles split the rendered space evenly; a keeps its 100px come-back size.
    const openPx = floor - bar - 2 * GAP;
    expect(next).toMatchObject({ sizes: [100, openPx / 2, openPx / 2] });
    expect(reopenedPx(next as TileNode, floor, 'a', bar)).toBeCloseTo(100);
  });

  it('reopens from the tiles’ minimum height when the owner’s height is below it', () => {
    const bar = 30;
    const fold = (id: string, comeBackPx: number): TileNode => ({ kind: 'tile', id, collapsed: { edge: 'top', comeBackPx } });
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [50, 40, 100], children: [fold('a', MIN), fold('b', 40), t('c')] };
    const minimumPx = 2 * bar + MIN + 2 * GAP;
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={2 * bar + 2 * GAP}
        minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: bar }}>
        {(tile) => <button type="button" onClick={() => tile.collapse.set(null)}>Open {tile.id}</button>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByText('Open a'));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(next).toMatchObject({ sizes: [MIN, 40, MIN] });
    expect(heightPx).toBe(minimumPx + MIN - bar);
  });

  it('reports nothing for a row-divider step that changes nothing while the content is below the floor', () => {
    const onLayoutChange = vi.fn();
    const half = (WIDTH - GAP) / 2;
    const { container } = render(() => (
      <TilingWorkspace layout={pair} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={100} minHeightPx={HEIGHT}
        minSize={() => ({ width: half, height: MIN })}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.keyDown(container.querySelector('[role="separator"]')!, { key: 'ArrowRight' });
    expect(onLayoutChange).not.toHaveBeenCalled();
  });

  it('gives a removed folded top-level tile’s space to its siblings in proportion in push mode', () => {
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c')],
    };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={242} collapse>
        {(tile) => <button type="button" onClick={tile.remove}>Remove {tile.id}</button>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByText('Remove a'));
    expect(valueAt(onLayoutChange.mock.calls, 0)[0]).toEqual({ kind: 'split', dir: 'column', sizes: [100, 100], children: [t('b'), t('c')] });
  });

  it('grows the workspace when removing the only open tile reopens its folded sibling', () => {
    const bar = 30;
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [200, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b')] };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={bar + 100 + GAP}
        minSize={(id) => ({ width: MIN, height: id === 'a' ? 200 : 100 })} collapse={{ barPx: bar }}>
        {(tile) => <button type="button" onClick={tile.remove}>Remove {tile.id}</button>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByText('Remove b'));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(next).toMatchObject(t('a'));
    expect(next).not.toHaveProperty('collapsed');
    expect(heightPx).toBeGreaterThanOrEqual(200);
  });

  it('keeps untouched tiles when placing beside a folded tile, which reopens first', () => {
    const bar = 60;
    const small = 20;
    const opts = { gapPx: GAP, barPx: bar, columnCollapseShrinks: true, minSizes: new Map(['a', 'b', 'c', 'n'].map((id) => [id, { width: MIN, height: small }])) };
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minSize={() => ({ width: MIN, height: small })} collapse={{ barPx: bar }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByRole('dialog', { name: 'Place Chart' }), { clientX: WIDTH / 2, clientY: 2 });
    const [, next, heightPx] = valueAt(onPlace.mock.calls, 0);
    const after = computeTileLayout(next, { width: WIDTH, height: defined(heightPx, 'height') }, opts);
    expect(after.tiles.get('b')?.height).toBeCloseTo(100);
    expect(after.tiles.get('c')?.height).toBeCloseTo(100);
  });

  it('places above a folded tile when its reopened size fits the split, though its bar does not', () => {
    const bar = 30;
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minSize={() => ({ width: MIN, height: 40 })} collapse={{ barPx: bar }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByRole('dialog', { name: 'Place Chart' }), { clientX: WIDTH / 2, clientY: 2 });
    expect(tileIds(valueAt(onPlace.mock.calls, 0)[1])).toEqual(['n', 'a', 'b', 'c']);
  });

  it('shows no tab target where only a swap fits: merging would reopen a folded row tile too wide', () => {
    const strip = 30;
    const widths: Record<string, number> = { a: 300, b: 100, c: 150 };
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100], children: [
        { kind: 'split', dir: 'row', sizes: [1, 1], children: [t('a'), { kind: 'tile', id: 'b', collapsed: { edge: 'right' } }] }, t('c'),
      ],
    };
    const { getByTestId, container } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={200 + GAP}
        minSize={(id) => ({ width: widths[id] ?? 0, height: MIN })} collapse={{ barPx: strip, stripPx: strip }} tabs>
        {(tile) => <header data-testid={`grip-${tile.id}`} data-twm-tab-target="" onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    // jsdom has no hit testing: the point resolves to b's header.
    document.elementsFromPoint = () => [getByTestId('grip-b')];
    try {
      fireEvent.pointerDown(getByTestId('grip-c'), { button: 0, clientX: WIDTH / 2, clientY: 160 });
      fireEvent.pointerMove(window, { clientX: WIDTH - strip / 2, clientY: 50 });
      expect(container.querySelector('.twm-preview[data-zone="tab"]')).toBeNull();
    } finally {
      delete (document as { elementsFromPoint?: unknown }).elementsFromPoint;
    }
  });

  describe('a folded tall tile, where swapping c in would not fit but merging c reopens it and fits', () => {
    const bar = 30;
    const tall = 200;
    const merged = { children: [t('a'), { kind: 'tabs', children: [t('b'), t('c')] }] };
    // b's bar, where c is dropped.
    const onB = { clientX: WIDTH / 2, clientY: 100 + GAP + bar / 2 };
    function setupFolded() {
      const stack: TileNode = {
        kind: 'split', dir: 'column', sizes: [100, tall, 100], children: [t('a'), { kind: 'tile', id: 'b', collapsed: { edge: 'top' } }, t('c')],
      };
      const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
      const view = render(() => (
        <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
          minSize={(id) => ({ width: MIN, height: id === 'b' ? tall : MIN })} collapse={{ barPx: bar }} tabs>
          {(tile) => <header data-testid={`grip-${tile.id}`} data-twm-tab-target="" onPointerDown={tile.startMove}>{tile.id}</header>}
        </TilingWorkspace>
      ));
      const dragCToB = (release: boolean) => {
        fireEvent.pointerDown(view.getByTestId('grip-c'), { button: 0, clientX: WIDTH / 2, clientY: 200 });
        fireEvent.pointerMove(window, onB);
        if (release) fireEvent.pointerUp(window, onB);
      };
      return { ...view, onLayoutChange, dragCToB };
    }
    // jsdom has no hit testing: with this set, the point resolves to b's header.
    const overHeaderB = (view: ReturnType<typeof setupFolded>) => { document.elementsFromPoint = () => [view.getByTestId('grip-b')]; };
    afterEach(() => { delete (document as { elementsFromPoint?: unknown }).elementsFromPoint; });

    it('merges a drop on the tab header', () => {
      const view = setupFolded();
      overHeaderB(view);
      view.dragCToB(true);
      expect(valueAt(view.onLayoutChange.mock.calls, 0)[0]).toMatchObject(merged);
    });

    it('previews the tab header as a drop target', () => {
      const view = setupFolded();
      overHeaderB(view);
      view.dragCToB(false);
      expect(view.container.querySelector('.twm-preview[data-zone="tab"]')).not.toBeNull();
    });

    it('offers only Tab in the centre-drop menu', () => {
      const view = setupFolded();
      view.dragCToB(true);
      expect((view.getByRole('menuitem', { name: 'Swap' }) as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(view.getByRole('menuitem', { name: 'Tab' }));
      expect(valueAt(view.onLayoutChange.mock.calls, 0)[0]).toMatchObject(merged);
    });
  });

  it('leaves an unset height to the owner after a tab merge', () => {
    const tileMin = 100;
    // Three 100px minimums and two gaps render 320px, above the 300px client height; the merged tree needs less.
    const rendered = 3 * tileMin + 2 * GAP;
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1, 1], children: [t('a'), t('b'), t('c')] };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByTestId, getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" growHeight
        minSize={() => ({ width: MIN, height: tileMin })} tabs>
        {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    const centreB = { clientX: WIDTH / 2, clientY: tileMin + GAP + tileMin / 2 };
    fireEvent.pointerDown(getByTestId('grip-c'), { button: 0, clientX: WIDTH / 2, clientY: rendered - tileMin / 2 });
    fireEvent.pointerMove(window, centreB);
    fireEvent.pointerUp(window, centreB);
    fireEvent.click(getByRole('menuitem', { name: 'Tab' }));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(next).toMatchObject({ children: [t('a'), { kind: 'tabs', children: [t('b'), t('c')] }] });
    expect(heightPx).toBeUndefined();
  });

  it.each([
    ['set', HEIGHT],
    ['automatic', undefined],
  ])('reports the placed tree’s minimum height when a reflow placement raises it above a %s height', (_mode, heightPx) => {
    const tallMin = 250;
    // n 250 + gap + a 100 needs 360px, above the 300px height.
    const needed = tallMin + GAP + 100;
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByLabelText } = render(() => (
      <TilingWorkspace layout={t('a')} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={heightPx} growHeight placement="reflow"
        minSize={(id) => ({ width: MIN, height: id === 'n' ? tallMin : 100 })} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace} keyboardPlacement>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const target = getByLabelText('Place beside a');
    fireEvent.keyDown(target, { key: 'ArrowUp' });
    fireEvent.keyDown(target, { key: 'Enter' });
    expect(valueAt(onPlace.mock.calls, 0)[2]).toBe(needed);
  });

  it('leaves an automatic height alone when reopening the placement target shrinks the content', () => {
    const bar = 60;
    // a's 40px come-back is shorter than its 60px bar.
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [40, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx: 40 } }, t('b'), t('c')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push"
        minSize={() => ({ width: MIN, height: 10 })} collapse={{ barPx: bar }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByRole('dialog', { name: 'Place Chart' }), { clientX: WIDTH / 2, clientY: 2 });
    const [id, , heightPx] = valueAt(onPlace.mock.calls, 0);
    expect(id).toBe('n');
    expect(heightPx).toBeUndefined();
  });

  it('keeps a folded tile’s come-back size when a placement adopts the floor height', () => {
    const bar = 30;
    const floor = 320;
    const comeBackPx = 100;
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [comeBackPx, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx } }, t('b'), t('c')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minHeightPx={floor} minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: bar }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByRole('dialog', { name: 'Place Chart' }), { clientX: 400, clientY: 100 });
    const [, next, heightPx] = valueAt(onPlace.mock.calls, 0) as [string, Extract<TileNode, { kind: 'split' }>, number];
    expect(heightPx).toBe(floor);
    expect(reopenedPx(next, heightPx, 'a', bar)).toBeCloseTo(comeBackPx);

  });

  it('keeps a folded tile’s come-back size when a divider push adopts the floor height', () => {
    const bar = 30;
    const comeBackPx = 100;
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [comeBackPx, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top', comeBackPx } }, t('b'), t('c')],
    };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getAllByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minHeightPx={320} minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: bar }}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    // The b–c divider: the last separator in the column before the bottom edge.
    const dividers = getAllByRole('separator').filter((el) => el.getAttribute('aria-orientation') === 'horizontal' && !el.getAttribute('aria-label')?.includes('bottom'));
    fireEvent.keyDown(dividers[dividers.length - 1]!, { key: 'ArrowDown' });
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0) as [Extract<TileNode, { kind: 'split' }>, number];
    expect(reopenedPx(next, heightPx, 'a', bar)).toBeCloseTo(comeBackPx);

  });

  it('leaves folded shares alone when an edit keeps the height automatic', () => {
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c')],
    };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { getByText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: 30 }}>
        {(tile) => <button type="button" onClick={tile.remove}>Remove {tile.id}</button>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByText('Remove c'));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0) as [Extract<TileNode, { kind: 'split' }>, number | undefined];
    expect(heightPx).toBeUndefined();
    // Share semantics: a's come-back scales with the host, like b.
    expect(next.sizes).toEqual([100, 100]);
  });

  it('opens the dock menu when a folded tile is dropped on the centre of another', () => {
    const bar = 60;
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b')] };
    const { getByTestId, getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={bar + 100 + GAP}
        minSize={() => ({ width: MIN, height: 100 })} collapse={{ barPx: bar }} tabs>
        {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    const centre = { clientX: WIDTH / 2, clientY: bar + GAP + 50 };
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: WIDTH / 2, clientY: bar / 2 });
    fireEvent.pointerMove(window, centre);
    fireEvent.pointerUp(window, centre);
    expect(getByRole('menu')).toBeTruthy();
  });

  it('reports the rendered height with a placement made while the content is below the floor', () => {
    const bar = 30;
    const floor = 320;
    const stack: TileNode = {
      kind: 'split', dir: 'column', sizes: [100, 100, 100], children: [{ kind: 'tile', id: 'a', collapsed: { edge: 'top' } }, t('b'), t('c')],
    };
    const onPlace = vi.fn<(id: string, next: TileNode, heightPx?: number) => void>();
    const { getByRole } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" heightPx={bar + 200 + 2 * GAP}
        minHeightPx={floor} minSize={() => ({ width: MIN, height: MIN })} collapse={{ barPx: bar }} placing={{ id: 'n', label: 'Chart' }} onPlace={onPlace}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    fireEvent.click(getByRole('dialog', { name: 'Place Chart' }), { clientX: 400, clientY: 100 });
    expect(valueAt(onPlace.mock.calls, 0)[2]).toBe(floor);
  });

  it('keeps a pushed workspace box after a shrink until it scrolls out of view, so nothing jumps', () => {
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
    const [heightPx, setHeightPx] = createSignal(HEIGHT);
    const { container, getByLabelText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={(_next, h) => h !== undefined && setHeightPx(h)} gapPx={GAP}
        verticalResize="push" heightPx={heightPx()}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const workspace = container.firstElementChild as HTMLElement;
    fireEvent.keyDown(getByLabelText('Resize the bottom tiles'), { key: 'ArrowUp' });
    expect(heightPx()).toBe(HEIGHT - PUSH_KEY_STEP_PX);
    expect(workspace.style.height).toBe(`${HEIGHT}px`);
    // Scrolled so the window ends above the new bottom: the held space is out of view and goes.
    const scrolledTop = window.innerHeight - HEIGHT / 2;
    workspace.getBoundingClientRect = () => ({ top: scrolledTop, left: 0, right: WIDTH, bottom: scrolledTop + HEIGHT, width: WIDTH, height: HEIGHT, x: 0, y: scrolledTop, toJSON: () => ({}) });
    window.dispatchEvent(new Event('scroll'));
    expect(workspace.style.height).toBe(`${HEIGHT - PUSH_KEY_STEP_PX}px`);
  });

  it('removes a tile', () => {
    const { getByText, layout } = setup(pair);
    fireEvent.click(getByText('Remove a'));
    expect(layout()).toEqual(t('b'));
  });

  it('places into an empty workspace without asking where', () => {
    const { onPlace } = setup(undefined, { id: 'c', label: 'Chart' });
    expect(onPlace).toHaveBeenCalledWith('c', t('c'), undefined);
  });

  it('places a new tile on the side that was clicked', () => {
    const { getByRole, onPlace, layout } = setup(pair, { id: 'c', label: 'Chart' });
    const layer = getByRole('dialog', { name: 'Place Chart' });
    fireEvent.click(layer, { clientX: 400, clientY: 150 });
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(tileIds(layout())).toEqual(['a', 'b', 'c']);
  });

  it('docks a dragged tile where it is released', () => {
    const { getByTestId, layout } = setup(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    const next = layout() as Extract<TileNode, { kind: 'split' }>;
    expect(next).toEqual({ kind: 'split', dir: 'column', sizes: [1, 1], children: [t('b'), t('a')] });
  });

  // Two 140px tiles and a gap fit the measured 300px; two 180px tiles don't.
  it.each([[140, true], [180, false]])('plans a share-mode dock at the measured height, not a retained heightPx: %ipx tiles dock: %s', (minPx, docks) => {
    const onLayoutChange = vi.fn();
    const { getByTestId } = render(() => (
      <TilingWorkspace layout={pair} onLayoutChange={onLayoutChange} gapPx={GAP} heightPx={500} minSize={() => ({ width: MIN, height: minPx })}>
        {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onLayoutChange).toHaveBeenCalledTimes(docks ? 1 : 0);
  });

  it.each([['a length', '400px'], ['a keyword', 'inherit']])('keeps the owner’s min-height as written in push mode: %s', (_, own) => {
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
    const { container } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" style={{ 'min-height': own }}
        minSize={() => ({ width: MIN, height: MIN })}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    expect((container.firstElementChild as HTMLElement).style.minHeight).toBe(own);
  });

  it('offers the tiles’ minimums as an overridable default min-height in push mode', () => {
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
    const { container } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} verticalResize="push" minSize={() => ({ width: MIN, height: MIN })}>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    const { style } = container.firstElementChild as HTMLElement;
    // No inline min-height, so a host class still wins over styles.css's `.twm` default.
    expect(style.minHeight).toBe('');
    expect(style.getPropertyValue('--twm-min-height')).toBe(`${2 * MIN + GAP}px`);
    // jsdom applies no stylesheet, so the `.twm` rule is checked in source.
    const css = import.meta.glob('../styles.css', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    // Each workspace resets the variable, so a nested one never inherits an outer push minimum.
    expect(css['../styles.css']).toMatch(/@layer cujuju-defaults \{\s*(?:\/\*[^*]*\*\/\s*)?\.twm \{\s*--twm-min-height: 0px;/);
    expect(css['../styles.css']).toMatch(/\.twm \{[^}]*min-height: var\(--twm-min-height\);/);
  });

  it('renders and folds at the tiles’ minimums when an automatic push height measures below them', () => {
    const tall = 180;
    const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
    const onLayoutChange = vi.fn<(next: TileNode | undefined, heightPx?: number) => void>();
    const { container, getByText } = render(() => (
      <TilingWorkspace layout={stack} onLayoutChange={onLayoutChange} gapPx={GAP} verticalResize="push" collapse
        minSize={() => ({ width: MIN, height: tall })}>
        {(tile) => <button type="button" onClick={() => tile.collapse.set('top')}>Fold {tile.id}</button>}
      </TilingWorkspace>
    ));
    expect(tileBox(container, 'a').height).toBe(`${tall}px`);
    fireEvent.click(getByText('Fold a'));
    expect(valueAt(onLayoutChange.mock.calls, 0)[0]).toMatchObject({ children: [{ collapsed: { comeBackPx: tall } }, t('b')] });
  });

  it('keeps five guides on the hovered tile even when the move will reflow the layout', () => {
    const { container, getByTestId, layout } = setup(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 400, clientY: 150 });
    const guides = container.querySelector<HTMLElement>('.twm-dock-guides')!;
    expect(guides.style.left).toBe(tileBox(container, 'b').left);
    expect(guides.style.width).toBe(tileBox(container, 'b').width);
    expect(guides.querySelectorAll('.twm-dock-label')).toHaveLength(5);
    expect(guides.querySelector('[data-active]')?.getAttribute('data-zone')).toBe('right');
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    expect(guides.querySelector('[data-active]')?.getAttribute('data-zone')).toBe('bottom');
    expect(layout()).toBe(pair);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('.twm-dock-guides')).toBeNull();
  });

  it('marks an undersized split unavailable and ignores a release there', () => {
    const { container, getByTestId, onLayoutChange } = setup(pair, undefined, HEIGHT / 2);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    expect(container.querySelector('[data-zone="bottom"][data-active][data-blocked]')).not.toBeNull();
    expect(container.querySelector('[data-zone="right"][data-blocked]')).toBeNull();
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onLayoutChange).not.toHaveBeenCalled();
    expect(container.querySelector('.twm-dock-guides')).toBeNull();
  });

  it('updates the guide and active zone when a tile resizes under a stationary pointer', () => {
    const { container, getByTestId, setLayout } = setup(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 230, clientY: 150 });
    const guides = container.querySelector<HTMLElement>('.twm-dock-guides')!;
    const active = () => guides.querySelector('[data-active]')?.getAttribute('data-zone');
    expect(guides.style.width).toBe('200px');
    expect(active()).toBe('left');
    setLayout({ ...pair, sizes: [1, 3] });
    expect(guides.style.width).toBe('300px');
    expect(active()).toBe('center');
  });

  it('grows to the minimum height of its tiles when allowed', () => {
    const tall = { kind: 'split', dir: 'column', sizes: [1, 1, 1, 1], children: ['a', 'b', 'c', 'd'].map(t) } as TileNode;
    const { container } = render(() => (
      <TilingWorkspace layout={tall} onLayoutChange={() => {}} gapPx={GAP} minSize={() => ({ width: MIN, height: 100 })} growHeight>
        {(tile) => <div>{tile.id}</div>}
      </TilingWorkspace>
    ));
    expect((container.firstElementChild as HTMLElement).style.minHeight).toBe('430px');
  });

  it('collapses a tile to a strip only when collapse is on', () => {
    const STRIP = 30;
    const run = (collapse: boolean) => {
      const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
      const view = render(() => (
        <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}
          collapse={collapse && { stripPx: STRIP }}>
          {(tile) => <button type="button" onClick={() => tile.collapse.set('left')}>Fold {tile.id}</button>}
        </TilingWorkspace>
      ));
      fireEvent.click(view.getByText('Fold a'));
      const box = view.container.querySelector('[data-tile-id="a"]') as HTMLElement;
      const result = { edge: box.dataset.collapsed, width: box.style.width };
      cleanup();
      return result;
    };
    expect(run(true)).toEqual({ edge: 'left', width: `${STRIP}px` });
    expect(run(false)).toEqual({ edge: undefined, width: '200px' });
  });

  it('ignores a press on a control inside the grip', () => {
    const { getByText, onLayoutChange } = setup(pair);
    fireEvent.pointerDown(getByText('Remove a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onLayoutChange).not.toHaveBeenCalled();
  });
});

describe('TilingWorkspace drop outside', () => {
  /** jsdom's viewport is 1024 × 768; a negative coordinate is beyond it. */
  const OUTSIDE_X = -20;

  function setupOutside(initial: TileNode, withHook = true) {
    const [layout, setLayout] = createSignal<TileNode | undefined>(initial);
    const onDropOutside = vi.fn();
    const phases: string[] = [];
    const view = render(() => (
      <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}
        onDropOutside={withHook ? onDropOutside : undefined} onDragPhase={(phase) => phases.push(phase)}>
        {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    return { ...view, layout, onDropOutside, phases };
  }

  it('hands a tile released outside the window to the host and keeps the layout', () => {
    const { getByTestId, layout, onDropOutside, phases } = setupOutside(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: OUTSIDE_X, clientY: 150 });
    expect(onDropOutside).toHaveBeenCalledWith('a', expect.any(PointerEvent));
    expect(layout()).toEqual(pair);
    expect(phases).toEqual(['start', 'outside', 'end']);
  });

  it('docks normally after the drag comes back inside', () => {
    const { getByTestId, layout, onDropOutside, phases } = setupOutside(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onDropOutside).not.toHaveBeenCalled();
    expect(layout()).toEqual({ kind: 'split', dir: 'column', sizes: [1, 1], children: [t('b'), t('a')] });
    expect(phases).toEqual(['start', 'outside', 'inside', 'end']);
  });

  it('lets a lone tile drag out only when the host takes drops outside', () => {
    const lone = setupOutside(t('a'));
    fireEvent.pointerDown(lone.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: OUTSIDE_X, clientY: 150 });
    expect(lone.onDropOutside).toHaveBeenCalledWith('a', expect.any(PointerEvent));
    cleanup();

    const fixed = setupOutside(t('a'), false);
    fireEvent.pointerDown(fixed.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: OUTSIDE_X, clientY: 150 });
    expect(fixed.phases).toEqual([]);
  });

  it('ends the phase when Escape cancels the drag', () => {
    const { getByTestId, onDropOutside, phases } = setupOutside(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.pointerUp(window, { clientX: OUTSIDE_X, clientY: 150 });
    expect(onDropOutside).not.toHaveBeenCalled();
    expect(phases).toEqual(['start', 'outside', 'end']);
  });
});

describe('TilingWorkspace mouse-down grips', () => {
  it('starts a move from a mousedown and tracks it with pointer events', () => {
    const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
    const { getByTestId } = render(() => (
      <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}>
        {(tile) => <header data-testid={`grip-${tile.id}`} onMouseDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    fireEvent.mouseDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(layout()).toEqual({ kind: 'split', dir: 'column', sizes: [1, 1], children: [t('b'), t('a')] });
  });
});
