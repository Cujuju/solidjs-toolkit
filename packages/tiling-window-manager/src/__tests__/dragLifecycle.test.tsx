import { fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import { GRIP_ATTR } from '../createDockGesture.js';
import { TabStrip } from '../TabStrip.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { TileLeaf, TileNode, TileSplit } from '../tileTree.js';
import { GAP, MIN, mockWorkspaceViewport, pair, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

/** A held primary button: every real move of a drag reports it. */
const HELD = { buttons: 1 };
/** A pointer click reports its click count; a key-raised click has detail 0. */
const POINTER_CLICK = { detail: 1 };
const PRESS_A = { button: 0, clientX: 100, clientY: 150 };
/** Pointer near tile b's right edge: a release docks a there. */
const EDGE_B = { clientX: 400, clientY: 150 };
const leaf = (id: string): TileLeaf => ({ kind: 'tile', id });
const escape = () => fireEvent.keyDown(document.body, { key: 'Escape' });

function setup(initial: TileNode = pair) {
  const [layout, setLayout] = createSignal<TileNode | undefined>(initial);
  const chipClicked = vi.fn();
  const bodyClicked = vi.fn();
  const view = render(() => (
    <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })} tabs>
      {(tile) => (
        <div data-testid={`body-${tile.id}`} onClick={() => bodyClicked(tile.id)}>
          <button type="button" data-testid={`chip-${tile.id}`} {...{ [GRIP_ATTR]: '' }}
            onPointerDown={tile.startMove} onClick={() => chipClicked(tile.id)}>{tile.id}</button>
          <TabStrip tile={tile} label={(id) => `Tab ${id}`} />
        </div>
      )}
    </TilingWorkspace>
  ));
  return { ...view, layout, chipClicked, bodyClicked };
}

describe('tile drag lifecycle', () => {
  it('Escape cancels the drag, and its release does not click the grip', () => {
    const view = setup();
    fireEvent.pointerDown(view.getByTestId('chip-a'), PRESS_A);
    fireEvent.pointerMove(window, { ...EDGE_B, ...HELD });
    escape();
    fireEvent.pointerUp(window, EDGE_B);
    fireEvent.click(view.getByTestId('chip-a'), POINTER_CLICK);
    expect(view.layout()).toEqual(pair);
    expect(view.chipClicked).not.toHaveBeenCalled();
  });

  it('Escape cancels the drag, and its release does not click the tile it lands on', () => {
    const view = setup();
    fireEvent.pointerDown(view.getByTestId('chip-a'), PRESS_A);
    fireEvent.pointerMove(window, { ...EDGE_B, ...HELD });
    escape();
    fireEvent.pointerUp(window, EDGE_B);
    fireEvent.click(view.getByTestId('body-a'), POINTER_CLICK);
    expect(view.bodyClicked).not.toHaveBeenCalled();
  });

  it('a dropped drag does not click the tile its release lands on', () => {
    const view = setup();
    fireEvent.pointerDown(view.getByTestId('chip-a'), PRESS_A);
    fireEvent.pointerMove(window, { ...EDGE_B, ...HELD });
    fireEvent.pointerUp(window, EDGE_B);
    fireEvent.click(view.getByTestId('body-a'), POINTER_CLICK);
    expect(view.layout()).not.toEqual(pair);
    expect(view.bodyClicked).not.toHaveBeenCalled();
  });

  it('a move with no button held ends the drag without dropping; the next click is ordinary', () => {
    const view = setup();
    fireEvent.pointerDown(view.getByTestId('chip-a'), PRESS_A);
    fireEvent.pointerMove(window, { ...EDGE_B, ...HELD });
    expect(view.container.querySelector('.twm-dock-guides')).not.toBeNull();
    // Released over an app-region drag area: the window never saw the pointerup.
    fireEvent.pointerMove(window, { ...EDGE_B, buttons: 0 });
    fireEvent.pointerDown(view.getByTestId('body-b'), { button: 0, ...EDGE_B });
    fireEvent.pointerUp(window, EDGE_B);
    fireEvent.click(view.getByTestId('body-b'), POINTER_CLICK);
    expect(view.layout()).toEqual(pair);
    expect(view.container.querySelector('.twm-dock-guides')).toBeNull();
    expect(view.bodyClicked).toHaveBeenCalledWith('b');
  });

  it('window blur ends the drag; a later release does not drop', () => {
    const view = setup();
    fireEvent.pointerDown(view.getByTestId('chip-a'), PRESS_A);
    fireEvent.pointerMove(window, { ...EDGE_B, ...HELD });
    fireEvent.blur(window);
    fireEvent.pointerUp(window, EDGE_B);
    expect(view.layout()).toEqual(pair);
  });

  it('a tab dragged with no button held stops reordering and does not commit', () => {
    const tabs: TileNode = { kind: 'tabs', active: 0, children: [leaf('a'), leaf('b'), leaf('c')] };
    const view = setup({ kind: 'split', dir: 'row', sizes: [1, 1], children: [tabs, t('d')] } as TileSplit);
    const tab = view.getAllByRole('tab', { name: 'Tab a' }).find((el) => !el.closest('[hidden]'))!;
    const box = tab.getBoundingClientRect();
    fireEvent.pointerDown(tab, { button: 0, clientX: box.left, clientY: box.top });
    fireEvent.pointerMove(window, { clientX: box.left + 1000, clientY: box.top, buttons: 0 });
    fireEvent.pointerUp(window, { clientX: box.left + 1000, clientY: box.top });
    expect(view.layout()).toEqual({ kind: 'split', dir: 'row', sizes: [1, 1], children: [tabs, t('d')] });
  });
});

describe('divider drag lifecycle', () => {
  const handleOf = (container: HTMLElement) => container.querySelector('[role="separator"]') as HTMLElement;

  it.each([
    ['Escape', () => escape()],
    ['a move with no button held', (handle: HTMLElement) => fireEvent.pointerMove(handle, { clientX: 300, pointerId: 1, buttons: 0 })],
    ['window blur', () => fireEvent.blur(window)],
  ] as const)('%s cancels a divider drag and restores the sizes', (_how, end) => {
    const view = setup();
    const handle = handleOf(view.container);
    fireEvent.pointerDown(handle, { button: 0, clientX: 205, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 150, pointerId: 1, ...HELD });
    end(handle);
    fireEvent.pointerUp(handle, { clientX: 300, pointerId: 1 });
    expect(view.layout()).toEqual(pair);
  });
});
