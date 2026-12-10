import { cleanup, fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import { TilingWorkspace } from '../TilingWorkspace.js';
import { tileIds, type TileNode } from '../tileTree.js';
import { valueAt } from '../../../_shared/testing.js';
import { GAP, HEIGHT, MIN, mockWorkspaceViewport, pair, setup, t, tileBox } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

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
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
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
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onLayoutChange).toHaveBeenCalledTimes(docks ? 1 : 0);
  });

  it('keeps five guides on the hovered tile even when the move will reflow the layout', () => {
    const { container, getByTestId, layout } = setup(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 400, clientY: 150 });
    const guides = container.querySelector<HTMLElement>('.twm-dock-guides')!;
    expect(guides.style.left).toBe(tileBox(container, 'b').left);
    expect(guides.style.width).toBe(tileBox(container, 'b').width);
    expect(guides.querySelectorAll('.twm-dock-label')).toHaveLength(5);
    expect(guides.querySelector('[data-active]')?.getAttribute('data-zone')).toBe('right');
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
    expect(guides.querySelector('[data-active]')?.getAttribute('data-zone')).toBe('bottom');
    expect(layout()).toBe(pair);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('.twm-dock-guides')).toBeNull();
  });

  it('marks an undersized split unavailable and ignores a release there', () => {
    const { container, getByTestId, onLayoutChange } = setup(pair, undefined, HEIGHT / 2);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
    expect(container.querySelector('[data-zone="bottom"][data-active][data-blocked]')).not.toBeNull();
    expect(container.querySelector('[data-zone="right"][data-blocked]')).toBeNull();
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onLayoutChange).not.toHaveBeenCalled();
    expect(container.querySelector('.twm-dock-guides')).toBeNull();
  });

  it('updates the guide and active zone when a tile resizes under a stationary pointer', () => {
    const { container, getByTestId, setLayout } = setup(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 230, clientY: 150 });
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
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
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
    fireEvent.pointerMove(window, { buttons: 1, clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: OUTSIDE_X, clientY: 150 });
    expect(onDropOutside).toHaveBeenCalledWith('a', expect.any(PointerEvent));
    expect(layout()).toEqual(pair);
    expect(phases).toEqual(['start', 'outside', 'end']);
  });

  it('docks normally after the drag comes back inside', () => {
    const { getByTestId, layout, onDropOutside, phases } = setupOutside(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(onDropOutside).not.toHaveBeenCalled();
    expect(layout()).toEqual({ kind: 'split', dir: 'column', sizes: [1, 1], children: [t('b'), t('a')] });
    expect(phases).toEqual(['start', 'outside', 'inside', 'end']);
  });

  it('lets a lone tile drag out only when the host takes drops outside', () => {
    const lone = setupOutside(t('a'));
    fireEvent.pointerDown(lone.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: OUTSIDE_X, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: OUTSIDE_X, clientY: 150 });
    expect(lone.onDropOutside).toHaveBeenCalledWith('a', expect.any(PointerEvent));
    cleanup();

    const fixed = setupOutside(t('a'), false);
    fireEvent.pointerDown(fixed.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: OUTSIDE_X, clientY: 150 });
    expect(fixed.phases).toEqual([]);
  });

  it('ends the phase when Escape cancels the drag', () => {
    const { getByTestId, onDropOutside, phases } = setupOutside(pair);
    fireEvent.pointerDown(getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: OUTSIDE_X, clientY: 150 });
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
    fireEvent.pointerMove(window, { buttons: 1, clientX: 300, clientY: 290 });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 290 });
    expect(layout()).toEqual({ kind: 'split', dir: 'column', sizes: [1, 1], children: [t('b'), t('a')] });
  });
});
