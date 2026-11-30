import { cleanup, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeAll, vi } from 'vitest';
import { computeTileLayout } from '../layout.js';
import { pushedCollapse } from '../push.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import type { TileNode } from '../tileTree.js';
import { defined } from '../../../_shared/testing.js';

export const WIDTH = 410;
export const HEIGHT = 300;
export const GAP = 10;
export const MIN = 50;
export const t = (id: string): TileNode => ({ kind: 'tile', id });
export const pair: TileNode = { kind: 'split', dir: 'row', sizes: [1, 1], children: [t('a'), t('b')] };

export function mockWorkspaceViewport() {
  beforeAll(() => {
    // jsdom has no layout; the workspace measures its own client size.
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => WIDTH });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => HEIGHT });
  });
  afterEach(cleanup);
}

export function setup(initial: TileNode | undefined, placing?: { id: string; label: string }, minHeight = MIN) {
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
export function reopenedPx(root: TileNode, heightPx: number, id: string, barPx: number): number {
  const options = { gapPx: GAP, minSizes: new Map(), barPx, columnCollapseShrinks: true };
  const opened = pushedCollapse(root, { width: WIDTH, height: heightPx }, id, null, options);
  return defined(computeTileLayout(opened.root, { width: WIDTH, height: opened.heightPx }, options).tiles.get(id), id).height;
}

export const tileBox = (container: HTMLElement, id: string) => (container.querySelector(`[data-tile-id="${id}"]`) as HTMLElement).style;
