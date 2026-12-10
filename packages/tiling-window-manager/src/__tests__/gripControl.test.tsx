import { fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import { GRIP_ATTR } from '../createDockGesture.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { TileNode } from '../tileTree.js';
import { drag } from './tabStripFixture.js';
import { GAP, MIN, mockWorkspaceViewport, pair, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

/** Pointer over the centre of tile b: a swap. */
const CENTER_B = { clientX: 310, clientY: 150 };

function setup(gripAttr: boolean) {
  const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
  const clicked = vi.fn();
  const view = render(() => (
    <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}>
      {(tile) => (
        <button type="button" data-testid={`chip-${tile.id}`} {...(gripAttr ? { [GRIP_ATTR]: '' } : {})}
          onPointerDown={tile.startMove} onClick={() => clicked(tile.id)}>{tile.id}</button>
      )}
    </TilingWorkspace>
  ));
  return { ...view, layout, clicked };
}

describe('grip controls', () => {
  it('a plain button keeps its click and never drags', () => {
    const view = setup(false);
    drag(view.getByTestId('chip-a'), CENTER_B);
    expect(view.layout()).toEqual(pair);
  });

  it(`a button marked ${GRIP_ATTR} drags its tile`, () => {
    const view = setup(true);
    drag(view.getByTestId('chip-a'), CENTER_B);
    expect(view.layout()).toEqual({ ...pair, children: [t('b'), t('a')] });
  });

  it('a press without travel still clicks a grip button', () => {
    const view = setup(true);
    const chip = view.getByTestId('chip-a');
    fireEvent.pointerDown(chip, { button: 0, clientX: 100, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: 100, clientY: 150 });
    fireEvent.click(chip);
    expect(view.clicked).toHaveBeenCalledWith('a');
  });

  it('the release of a drag does not click the control under it', () => {
    const view = setup(true);
    drag(view.getByTestId('chip-a'), CENTER_B);
    // A pointer's click reports its click count; detail 0 is a key-raised click, which always passes.
    fireEvent.click(view.getByTestId('chip-a'), { detail: 1 });
    expect(view.clicked).not.toHaveBeenCalled();
  });
});
