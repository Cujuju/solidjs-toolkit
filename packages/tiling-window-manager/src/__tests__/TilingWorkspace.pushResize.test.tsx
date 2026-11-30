/// <reference types="vite/client" />
import { fireEvent, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import { PUSH_KEY_STEP_PX } from '../push.js';
import { TilingWorkspace } from '../TilingWorkspace.js';
import { type TileNode } from '../tileTree.js';
import { valueAt } from '../../../_shared/testing.js';
import { GAP, HEIGHT, MIN, WIDTH, mockWorkspaceViewport, pair, reopenedPx, t, tileBox } from './tilingWorkspaceFixture.js';
import { workspaceStylesheetCss as css } from './workspaceStylesheet.js';

mockWorkspaceViewport();

describe('TilingWorkspace', () => {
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
    // Each workspace resets the variable, so a nested one never inherits an outer push minimum.
    expect(css).toMatch(/@layer cujuju-defaults \{\s*(?:\/\*[^*]*\*\/\s*)?\.twm \{\s*--twm-min-height: 0px;/);
    expect(css).toMatch(/\.twm \{[^}]*min-height: var\(--twm-min-height\);/);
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
});
