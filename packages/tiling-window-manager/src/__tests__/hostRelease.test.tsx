import { fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { DockRelease } from '../createDockGesture.js';
import type { TileNode } from '../tileTree.js';
import { GAP, MIN, mockWorkspaceViewport, pair, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

/** Inside b's bottom dock zone, and inside its centre. */
const B_BOTTOM = { clientX: 300, clientY: 290 };
const B_CENTRE = { clientX: 310, clientY: 150 };
/** In the window, past the workspace's right edge. */
const BESIDE = { clientX: 600, clientY: 150 };

function setup(initial: TileNode, handled: boolean) {
  const [layout, setLayout] = createSignal<TileNode | undefined>(initial);
  const onRelease = vi.fn((_id: string, _drop: DockRelease | null, _event: PointerEvent) => handled);
  const onDragMove = vi.fn();
  const onDropOutside = vi.fn();
  const view = render(() => (
    <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}
      onRelease={onRelease} onDragMove={onDragMove} onDropOutside={onDropOutside}>
      {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
    </TilingWorkspace>
  ));
  const drag = (to: { clientX: number; clientY: number }, id = 'a') => {
    fireEvent.pointerDown(view.getByTestId(`grip-${id}`), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerMove(window, { ...to, buttons: 1 });
    fireEvent.pointerUp(window, to);
  };
  return { ...view, layout, onRelease, onDragMove, onDropOutside, drag };
}

describe('TilingWorkspace host-handled releases', () => {
  it('offers the drop first and docks as usual when the host declines', () => {
    const { layout, onRelease, onDragMove, drag } = setup(pair, false);
    drag(B_BOTTOM);
    expect(onDragMove).toHaveBeenCalledWith('a', expect.objectContaining(B_BOTTOM));
    expect(onRelease).toHaveBeenCalledWith('a', { targetId: 'b', zone: 'bottom', tab: false }, expect.any(PointerEvent));
    expect(layout()).toEqual({ kind: 'split', dir: 'column', sizes: [1, 1], children: [t('b'), t('a')] });
  });

  it('applies nothing when the host handles the release, centre actions included', () => {
    const docked = setup(pair, true);
    docked.drag(B_BOTTOM);
    expect(docked.layout()).toEqual(pair);
    docked.unmount();

    const centre = setup(pair, true);
    centre.drag(B_CENTRE);
    expect(centre.onRelease).toHaveBeenCalledWith('a', expect.objectContaining({ targetId: 'b', zone: 'center' }), expect.any(PointerEvent));
    expect(centre.layout()).toEqual(pair);
  });

  it('reports a release off every tile as no drop, and a handled release outside skips onDropOutside', () => {
    const { onRelease, onDropOutside, drag } = setup(pair, true);
    drag(BESIDE);
    expect(onRelease).toHaveBeenLastCalledWith('a', null, expect.any(PointerEvent));
    drag({ clientX: -20, clientY: 150 });
    expect(onRelease).toHaveBeenCalledTimes(2);
    expect(onDropOutside).not.toHaveBeenCalled();
  });

  it('lets a lone tile drag when the host takes releases, and a plain click reports nothing', () => {
    const lone = setup(t('a'), true);
    fireEvent.pointerDown(lone.getByTestId('grip-a'), { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: 100, clientY: 150 });
    expect(lone.onRelease).not.toHaveBeenCalled();
    lone.drag(BESIDE);
    expect(lone.onRelease).toHaveBeenCalledWith('a', null, expect.any(PointerEvent));
  });
});
