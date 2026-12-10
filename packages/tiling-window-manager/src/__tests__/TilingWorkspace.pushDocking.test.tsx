import { fireEvent, render } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TilingWorkspace } from '../TilingWorkspace.js';
import { type TileNode } from '../tileTree.js';
import { valueAt } from '../../../_shared/testing.js';
import { GAP, MIN, WIDTH, mockWorkspaceViewport, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();

describe('TilingWorkspace', () => {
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
      fireEvent.pointerMove(window, { buttons: 1, clientX: WIDTH - strip / 2, clientY: 50 });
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
        fireEvent.pointerMove(window, { ...onB, buttons: 1 });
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
    fireEvent.pointerMove(window, { ...centreB, buttons: 1 });
    fireEvent.pointerUp(window, centreB);
    fireEvent.click(getByRole('menuitem', { name: 'Tab' }));
    const [next, heightPx] = valueAt(onLayoutChange.mock.calls, 0);
    expect(next).toMatchObject({ children: [t('a'), { kind: 'tabs', children: [t('b'), t('c')] }] });
    expect(heightPx).toBeUndefined();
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
    fireEvent.pointerMove(window, { ...centre, buttons: 1 });
    fireEvent.pointerUp(window, centre);
    expect(getByRole('menu')).toBeTruthy();
  });
});
