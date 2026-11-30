import { cleanup, fireEvent, render, within } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DOCK_THRESHOLD_PX } from '../createDockGesture.js';
import { TabStrip, type TabStripProps } from '../TabStrip.js';
import { TilingWorkspace, type TilingWorkspaceProps } from '../TilingWorkspace.js';
import type { TileLeaf, TileNode } from '../tileTree.js';
import { defined, valueAt } from '../../../_shared/testing.js';

const WIDTH = 410;
const HEIGHT = 300;
const GAP = 10;
const MIN = 50;
const t = (id: string): TileLeaf => ({ kind: 'tile', id });
const pair: TileNode = { kind: 'split', dir: 'row', sizes: [1, 1], children: [t('a'), t('b')] };
const tabGroup: TileNode = { kind: 'tabs', active: 0, children: [t('a'), t('b')] };

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => WIDTH });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => HEIGHT });
});
afterEach(cleanup);

function setup(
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

const drag = (grip: HTMLElement, to: { clientX: number; clientY: number }) => {
  fireEvent.pointerDown(grip, { button: 0, clientX: 100, clientY: 150 });
  fireEvent.pointerMove(window, to);
  fireEvent.pointerUp(window, to);
};

describe('TilingWorkspace tab groups', () => {
  it('asks Swap or Tab on a centre drop, and Tab joins the target', () => {
    const { getByTestId, getByRole, layout } = setup(pair);
    drag(getByTestId('grip-a'), { clientX: 310, clientY: 150 });
    fireEvent.click(getByRole('menuitem', { name: 'Tab' }));
    expect(layout()).toEqual({ kind: 'tabs', active: 1, children: [t('b'), t('a')] });
  });

  it('Swap exchanges the two tiles', () => {
    const { getByTestId, getByRole, layout } = setup(pair);
    drag(getByTestId('grip-a'), { clientX: 310, clientY: 150 });
    fireEvent.click(getByRole('menuitem', { name: 'Swap' }));
    expect(layout()).toEqual({ ...pair, children: [t('b'), t('a')] });
  });

  it('shows only the active tab; its strip selects another', () => {
    const { getByTestId, getAllByRole, layout } = setup({ kind: 'tabs', active: 0, children: [t('a'), t('b')] });
    expect(getByTestId('tile-b').parentElement!.hidden).toBe(true);
    const tabs = getAllByRole('tab').filter((tab) => !tab.closest('[hidden]'));
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Tab a', 'Tab b']);
    fireEvent.click(valueAt(tabs, 1));
    expect(layout()).toEqual({ kind: 'tabs', active: 1, children: [t('a'), t('b')] });
    expect(getByTestId('tile-a').parentElement!.hidden).toBe(true);
  });

  it('arrow keys move between tabs', () => {
    const { getAllByRole, layout } = setup({ kind: 'tabs', active: 0, children: [t('a'), t('b')] });
    fireEvent.keyDown(valueAt(getAllByRole('tab'), 0), { key: 'ArrowLeft' });
    expect(layout()).toEqual({ kind: 'tabs', active: 1, children: [t('a'), t('b')] });
  });
});

describe('TilingWorkspace tab groups — review regressions', () => {
  it('without `tabs`, a centre drop swaps instead of doing nothing', () => {
    const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
    const { getByTestId } = render(() => (
      <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}>
        {(tile) => <header data-testid={`grip-${tile.id}`} onPointerDown={tile.startMove}>{tile.id}</header>}
      </TilingWorkspace>
    ));
    drag(getByTestId('grip-a'), { clientX: 310, clientY: 150 });
    expect(layout()).toEqual({ ...pair, children: [t('b'), t('a')] });
  });

  it('keyboard selection moves focus to the strip of the tile now shown', () => {
    const { getAllByRole } = setup({ kind: 'tabs', active: 0, children: [t('a'), t('b')] });
    const visibleTabs = () => getAllByRole('tab').filter((tab) => !tab.closest('[hidden]'));
    valueAt(visibleTabs(), 0).focus();
    fireEvent.keyDown(valueAt(visibleTabs(), 0), { key: 'ArrowRight' });
    expect(document.activeElement?.closest('[hidden]')).toBeNull();
    expect(document.activeElement?.textContent).toBe('Tab b');
  });

  it('unmounting mid-press removes the press listeners from window', () => {
    const removed: string[] = [];
    const original = window.removeEventListener.bind(window);
    window.removeEventListener = ((type: string, ...rest: unknown[]) => {
      removed.push(type);
      return (original as (...a: unknown[]) => void)(type, ...rest);
    }) as typeof window.removeEventListener;
    try {
      const { getAllByRole, unmount } = setup({ kind: 'tabs', active: 0, children: [t('a'), t('b')] });
      fireEvent.pointerDown(valueAt(getAllByRole('tab'), 0), { button: 0, clientX: 10, clientY: 10 });
      unmount();
      expect(removed).toEqual(expect.arrayContaining(['pointermove', 'pointerup', 'pointercancel']));
    } finally {
      window.removeEventListener = original;
    }
  });
});

describe('TilingWorkspace tab targets', () => {
  function setupTarget(tabs: true | { target: string }) {
    const [layout, setLayout] = createSignal<TileNode | undefined>(pair);
    const view = render(() => (
      <TilingWorkspace layout={layout()} onLayoutChange={setLayout} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })} tabs={tabs}>
        {(tile) => (
          <header data-testid={`grip-${tile.id}`} class="bar" data-twm-tab-target={tabs === true ? '' : undefined}
            onPointerDown={tile.startMove}>{tile.id}</header>
        )}
      </TilingWorkspace>
    ));
    return { ...view, layout };
  }
  // jsdom has no hit testing: the point resolves to tile b's header.
  const overHeader = (header: HTMLElement) => {
    document.elementsFromPoint = () => [header];
  };
  afterEach(() => { delete (document as { elementsFromPoint?: unknown }).elementsFromPoint; });

  it.each([
    ['the default attribute', true as const],
    ['a host selector', { target: '.bar' }],
  ])('joins as a tab when dropped on %s', (_name, tabs) => {
    const { getByTestId, layout } = setupTarget(tabs);
    overHeader(getByTestId('grip-b'));
    drag(getByTestId('grip-a'), { clientX: 310, clientY: 150 });
    expect(layout()).toEqual({ kind: 'tabs', active: 1, children: [t('b'), t('a')] });
  });
});

describe('TabStrip host options', () => {
  const icon = (id: string) => <span aria-hidden="true">{id}</span>;
  const compactTabWidth = 24;
  const nameWidth = 40;
  const tabName = (tab: HTMLElement) => defined(tab.querySelector<HTMLElement>('.twm-tab-name') ?? undefined);
  const showsName = (tab: HTMLElement) => parseFloat(tabName(tab).style.maxWidth) !== 0;

  function mockTabWidths(list: HTMLElement) {
    for (const tab of list.querySelectorAll<HTMLElement>('[role="tab"]')) {
      const name = tabName(tab);
      Object.defineProperties(name, {
        offsetWidth: { get: () => showsName(tab) ? nameWidth : 0 },
        scrollWidth: { value: nameWidth },
      });
      Object.defineProperty(tab, 'offsetWidth', {
        get: () => compactTabWidth + name.offsetWidth + (parseFloat(name.style.marginInlineStart) || 0),
      });
    }
  }

  it.each([compactTabWidth, WIDTH])('uses reactive room over a measured width of %i', async (measuredRoom) => {
    const [room, setRoom] = createSignal<number | null>(null);
    const { getByRole } = setup(tabGroup, {
      icon, room,
      wrapTab: (id, showName, content) => <span data-testid={`wrap-${id}`} data-show-name={String(showName())}>{content}</span>,
    });
    const list = getByRole('tablist');
    mockTabWidths(list);
    Object.defineProperty(defined(list.parentElement ?? undefined), 'clientWidth', { value: measuredRoom });
    await Promise.resolve();

    const tab = getByRole('tab', { name: 'Tab a' });
    const wrapper = within(tab).getByTestId('wrap-a');
    expect(tab).toBeInstanceOf(HTMLButtonElement);
    expect(wrapper.parentElement).toBe(tab);
    expect(wrapper.contains(tabName(tab))).toBe(true);
    expect(wrapper.querySelector('[aria-hidden="true"]')?.textContent).toBe('a');
    expect(wrapper.dataset.showName).toBe('true');

    setRoom(0);
    expect(wrapper.dataset.showName).toBe('false');
    expect(showsName(tab)).toBe(false);
    expect(getByRole('tab', { name: 'Tab a' })).toBe(tab);
  });

  it('folds against the measured strip width when room is omitted', async () => {
    const { getByRole, getAllByRole } = setup(tabGroup, { icon });
    const list = getByRole('tablist');
    mockTabWidths(list);
    Object.defineProperty(defined(list.parentElement ?? undefined), 'clientWidth', { value: compactTabWidth });
    await Promise.resolve();
    expect(getAllByRole('tab').map(showsName)).toEqual([false, false]);
  });

  it('counts trailing layout width and list end padding at both fold thresholds', async () => {
    const [room, setRoom] = createSignal(WIDTH);
    const { getByRole, getAllByRole, queryByRole } = setup(tabGroup, { icon, room, trailing: () => <button>Add tab</button> });
    const list = getByRole('tablist');
    const trailing = defined(getByRole('button', { name: 'Add tab' }).parentElement ?? undefined);
    expect(trailing.classList.contains('twm-tab-trailing')).toBe(true);
    expect(list.nextElementSibling).toBe(trailing);
    Object.defineProperty(trailing, 'offsetWidth', { value: 20 });
    list.style.paddingInlineEnd = '12px';
    mockTabWidths(list);
    await Promise.resolve();

    const tabs = getAllByRole('tab');
    expect(tabs.map(showsName)).toEqual([true, true]);
    expect(queryByRole('button', { name: 'More tabs' })).toBeNull();
    const roomForOneName = 164;
    const roomForIcons = 144;
    setRoom(roomForOneName);
    expect(tabs.map(showsName)).toEqual([true, false]);
    setRoom(roomForIcons);
    expect(tabs.map(showsName)).toEqual([false, false]);
    fireEvent.click(getByRole('button', { name: 'More tabs' }));
    expect(getByRole('menuitemradio', { name: 'Tab a', checked: true })).toBeTruthy();
  });

  it.each(['folds', 'scrolls'])('hands More rendering to the host when the tablist %s', async (reason) => {
    const onOverlayChange = vi.fn();
    const roomForDefaultMore = 130;
    const hostMoreWidth = 40;
    const width = vi.fn(() => hostMoreWidth);
    const { getByRole, getAllByRole, queryByRole, layout } = setup(tabGroup, {
      icon, room: () => reason === 'folds' ? roomForDefaultMore : null,
      more: {
        width,
        render: (controls) => <>
          <button aria-expanded={controls.open()} onClick={controls.toggle} data-anchor={controls.anchor()?.left}>Other tabs</button>
          <Show when={controls.open()}>
            <button onClick={controls.close}>Close tabs</button>
            <button onClick={() => controls.select('b')}>{controls.ids().join(', ')} ({controls.activeId()})</button>
          </Show>
        </>,
      },
    }, { onOverlayChange }, true);
    const list = getByRole('tablist');
    const bounds = new DOMRect(80, 130, WIDTH, 40);
    list.getBoundingClientRect = () => bounds;
    mockTabWidths(list);
    if (reason === 'scrolls') Object.defineProperty(list, 'scrollWidth', { value: WIDTH + 1 });
    expect(queryByRole('button', { name: 'Other tabs' })).toBeNull();
    await Promise.resolve();

    expect(width).toHaveBeenCalledWith(list.parentElement);
    expect(getAllByRole('tab').map(showsName)).toEqual(reason === 'folds' ? [false, false] : [true, true]);
    const trigger = getByRole('button', { name: 'Other tabs', expanded: false });
    expect(trigger.dataset.anchor).toBe(String(bounds.left));
    fireEvent.click(trigger);
    const select = getByRole('button', { name: 'a, b (a)' });
    fireEvent.pointerDown(document.body);
    expect(select.isConnected).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(getByRole('button', { name: 'Close tabs' }));
    expect(select.isConnected).toBe(false);
    fireEvent.click(trigger);
    fireEvent.click(getByRole('button', { name: 'a, b (a)' }));
    expect(layout()).toEqual({ ...tabGroup, active: 1 });
    expect(document.activeElement).toBe(getByRole('tab', { name: 'Tab b', selected: true }));
    expect(onOverlayChange.mock.calls).toEqual([[true], [false], [true], [false]]);
  });

  it.each([
    ['inside bounds', 'bounds', true, false, 'reorder'],
    ['outside default bounds', undefined, true, true, 'reorder'],
    ['outside configured bounds', 'bounds', true, true, 'dock'],
    ['with a veto', 'bounds', false, true, 'ignore'],
  ] as const)('handles a horizontal drag %s', (_case, dockBoundary, allowed, outside, outcome) => {
    const onDragPhase = vi.fn();
    const canStart = vi.fn(() => allowed);
    const dragOptions = dockBoundary ? { dockBoundary, canStart } : undefined;
    const { getByRole, layout } = setup(tabGroup, { drag: dragOptions }, { onDragPhase });
    const listBounds = new DOMRect(80, 130, 120, 40);
    getByRole('tablist').getBoundingClientRect = () => listBounds;
    getByRole('tab', { name: 'Tab b' }).getBoundingClientRect = () => new DOMRect(135, 130, 40, 40);
    drag(getByRole('tab', { name: 'Tab a' }), {
      clientX: listBounds.right + (outside ? DOCK_THRESHOLD_PX * 2 : -DOCK_THRESHOLD_PX),
      clientY: listBounds.top + listBounds.height / 2,
    });
    if (dockBoundary) expect(canStart).toHaveBeenCalledWith(expect.objectContaining({ type: 'pointerdown' }));
    expect(layout()).toEqual(outcome === 'reorder' ? { ...tabGroup, active: 1, children: [t('b'), t('a')] } : tabGroup);
    expect(onDragPhase.mock.calls).toEqual(outcome === 'dock' ? [['start'], ['end']] : []);
  });

  it.each(['click after vertical drift', 'swap at edge overlap', 'cancel with Escape'] as const)('supports %s with edge-overlap drag', (gesture) => {
    const tabWidth = 100;
    const tabHeight = 40;
    const tabTop = 130;
    const centerY = tabTop + tabHeight / 2;
    const { getByRole, layout } = setup(tabGroup, { drag: { dockBoundary: 'bounds', reorder: 'edge-overlap' } });
    getByRole('tablist').getBoundingClientRect = () => new DOMRect(0, tabTop, tabWidth * 2, tabHeight);
    const firstTab = getByRole('tab', { name: 'Tab a' });
    const otherTab = getByRole('tab', { name: 'Tab b' });
    firstTab.getBoundingClientRect = () => new DOMRect(0, tabTop, tabWidth, tabHeight);
    otherTab.getBoundingClientRect = () => new DOMRect(tabWidth, tabTop, tabWidth, tabHeight);

    if (gesture === 'click after vertical drift') {
      const clientX = tabWidth * 1.5;
      fireEvent.pointerDown(otherTab, { button: 0, clientX, clientY: centerY });
      fireEvent.pointerMove(window, { clientX, clientY: centerY + DOCK_THRESHOLD_PX + 1 });
      fireEvent.pointerUp(window);
      fireEvent.click(otherTab, { detail: 1 });
      expect(layout()).toEqual({ ...tabGroup, active: 1 });
      return;
    }

    const clientX = tabWidth / 2;
    fireEvent.pointerDown(firstTab, { button: 0, clientX, clientY: centerY });
    fireEvent.pointerMove(window, { clientX: clientX + DOCK_THRESHOLD_PX, clientY: centerY });
    const cancel = gesture === 'cancel with Escape';
    const moveX = cancel ? tabWidth * 1.75 : tabWidth * 1.05;
    fireEvent.pointerMove(window, { clientX: moveX, clientY: centerY });
    expect(getByRole('tablist').firstElementChild).toBe(otherTab);
    if (cancel) {
      firstTab.addEventListener('keydown', (event) => event.stopPropagation(), { once: true });
      fireEvent.keyDown(firstTab, { key: 'Escape' });
    }
    fireEvent.pointerUp(window);
    expect(layout()).toEqual(cancel ? tabGroup : { ...tabGroup, active: 1, children: [t('b'), t('a')] });
  });
});
