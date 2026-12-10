import { fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import type { CenterDropAction, CenterDropDefaults } from '../centerDropActions.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { TileNode } from '../tileTree.js';
import { drag } from './tabStripFixture.js';
import { GAP, MIN, mockWorkspaceViewport, pair, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

/** Pointer over the centre of tile b, and over its left edge zone. */
const CENTER_B = { clientX: 310, clientY: 150 };
const EDGE_B = { clientX: 215, clientY: 150 };

function setup(actions: (defaults: CenterDropDefaults) => readonly CenterDropAction[], tabs = false) {
  const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
  const onOverlayChange = vi.fn();
  const view = render(() => (
    <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}
      tabs={tabs} centerDropActions={actions} onOverlayChange={onOverlayChange}>
      {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
    </TilingWorkspace>
  ));
  const hover = (to: { clientX: number; clientY: number }) => {
    fireEvent.pointerDown(view.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { ...to, buttons: 1 });
  };
  return { ...view, layout, onOverlayChange, hover };
}

describe('centerDropActions', () => {
  it('lists host actions with their icons; a choice runs with the dropped tiles and closes the menu', () => {
    const replace = vi.fn();
    const view = setup(({ swap }) => [
      { ...swap, label: 'Swap charts' },
      { label: 'Replace symbol', icon: () => <i data-testid="replace-icon" />, run: replace },
    ]);
    drag(view.getByTestId('grip-a'), CENTER_B);
    expect(view.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Swap charts', 'Replace symbol']);
    expect(view.getByTestId('replace-icon')).not.toBeNull();
    fireEvent.click(view.getByRole('menuitem', { name: 'Replace symbol' }));
    expect(replace).toHaveBeenCalledWith({ movedId: 'a', targetId: 'b' });
    expect(view.queryByRole('menu')).toBeNull();
    expect(view.onOverlayChange.mock.calls).toEqual([[true], [false]]);
    expect(view.layout()).toEqual(pair);
  });

  it('a relabelled default keeps its planning: Swap charts swaps', () => {
    const view = setup(({ swap }) => [{ ...swap, label: 'Swap charts' }, { label: 'Other', run: () => {} }]);
    drag(view.getByTestId('grip-a'), CENTER_B);
    fireEvent.click(view.getByRole('menuitem', { name: 'Swap charts' }));
    expect(view.layout()).toEqual({ ...pair, children: [t('b'), t('a')] });
  });

  it('disables an action with its reason, and clicking it does nothing', () => {
    const run = vi.fn();
    const view = setup(() => [
      { label: 'Replace symbol', disabledReason: ({ targetId }) => (targetId === 'b' ? 'Same symbol' : undefined), run },
      { label: 'Swap symbols', run: () => {} },
    ]);
    drag(view.getByTestId('grip-a'), CENTER_B);
    const item = view.getByRole('menuitem', { name: 'Replace symbol' }) as HTMLButtonElement;
    expect(item.disabled).toBe(true);
    expect(item.title).toBe('Same symbol');
    fireEvent.click(item);
    expect(run).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(view.getByRole('menuitem', { name: 'Swap symbols' }));
  });

  it('a lone action runs on the drop without a menu', () => {
    const run = vi.fn();
    const view = setup(() => [{ label: 'Replace symbol', run }]);
    drag(view.getByTestId('grip-a'), CENTER_B);
    expect(view.queryByRole('menu')).toBeNull();
    expect(run).toHaveBeenCalledWith({ movedId: 'a', targetId: 'b' });
  });

  it('labels the centre guide with the actions, and blocks it when none is enabled', () => {
    const view = setup(() => [
      { label: 'One', disabledReason: () => 'No', run: () => {} },
      { label: 'Two', disabledReason: () => 'No', run: () => {} },
    ]);
    view.hover(EDGE_B);
    const center = view.container.querySelector<HTMLElement>('.twm-dock-label[data-zone="center"]')!;
    expect(center.textContent).toBe('One / Two');
    expect(center.dataset.blocked).toBe('true');
    fireEvent.pointerUp(window, CENTER_B);
    expect(view.queryByRole('menu')).toBeNull();
  });

  it('an enabled action keeps the centre zone open', () => {
    const view = setup(() => [{ label: 'One', run: () => {} }, { label: 'Two', disabledReason: () => 'No', run: () => {} }]);
    view.hover(EDGE_B);
    expect(view.container.querySelector<HTMLElement>('.twm-dock-label[data-zone="center"]')!.dataset.blocked).toBeUndefined();
  });

  it('the default Tab is disabled while tabs are off', () => {
    const view = setup(({ swap, tab }) => [swap, tab]);
    drag(view.getByTestId('grip-a'), CENTER_B);
    const item = view.getByRole('menuitem', { name: 'Tab' }) as HTMLButtonElement;
    expect(item.disabled).toBe(true);
    expect(item.title).toBe('Tab groups are off');
  });

  it('defaults stay Swap / Tab with tabs on', () => {
    const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
    const view = render(() => (
      <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })} tabs>
        {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    fireEvent.pointerDown(view.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { ...EDGE_B, buttons: 1 });
    expect(view.container.querySelector('.twm-dock-label[data-zone="center"]')!.textContent).toBe('Swap / Tab');
    fireEvent.pointerUp(window, CENTER_B);
    expect(view.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Swap', 'Tab']);
  });
});
