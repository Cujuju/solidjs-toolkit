import { fireEvent, render } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { TabStrip, type TabStripProps } from '../TabStrip.js';
import { TilingWorkspace, type TilingWorkspaceProps } from '../TilingWorkspace.js';
import type { TileLeaf, TileNode } from '../tileTree.js';
import { GAP, MIN } from './tilingWorkspaceFixture.js';

export const t = (id: string): TileLeaf => ({ kind: 'tile', id });

export function setup(
  initial: TileNode,
  stripProps: Omit<TabStripProps, 'tile' | 'label'> = {},
  workspaceProps: Pick<TilingWorkspaceProps, 'onOverlayChange' | 'onDragPhase'> = {},
  visibleStripOnly = false,
) {
  const [layout, setLayout] = createSignal<TileNode | undefined>(initial);
  const view = render(() => (
    <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })} tabs {...workspaceProps}>
      {(tile) => (
        <div data-testid={`tile-${tile.id}`}>
          <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>
            <Show when={!visibleStripOnly || tile.visible()}>
              <TabStrip tile={tile} label={(id) => `Tab ${id}`} {...stripProps} />
            </Show>
          </header>
        </div>
      )}
    </TilingWorkspace>
  ));
  return { ...view, layout };
}

export const drag = (grip: HTMLElement, to: { clientX: number; clientY: number }) => {
  fireEvent.pointerDown(grip, { button: 0, clientX: 100, clientY: 150 });
  fireEvent.pointerMove(window, { ...to, buttons: 1 });
  fireEvent.pointerUp(window, to);
};
