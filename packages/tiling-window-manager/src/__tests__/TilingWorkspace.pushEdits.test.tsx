import { fireEvent, render } from '@solidjs/testing-library';
import { describe, expect, it, vi } from 'vitest';
import { computeTileLayout } from '../layout.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import { tileIds, type TileNode } from '../tileTree.js';
import { defined, valueAt } from '../../../_shared/testing.js';
import { GAP, HEIGHT, MIN, WIDTH, mockWorkspaceViewport, reopenedPx, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

describe('TilingWorkspace', () => {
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
});
