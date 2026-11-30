import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillDatePicker } from '../PillDatePicker.js';
import { POPOUT_VIEWPORT_MARGIN_PX } from '../_internal/popout.js';
import { valueAt } from '../../../_shared/testing.js';
import { SELECTED, keyOn, restoreLayout } from './auditRegressions.fixtures.js';
import { createMount, NOW, LADDER, pills, panel, activeRow, click } from './picker.fixtures.js';

const { mount } = createMount(restoreLayout);

interface Layout {
  viewport: { width: number; height: number; clientWidth?: number; clientHeight?: number };
  anchor: { top: number; left: number; width: number; height: number };
  panel: { width: number; height: number };
}
/** Stubs the viewport and the pill/panel rects; mutate the returned object to move them. */
function stubLayout(layout: Layout): Layout {
  vi.stubGlobal('innerWidth', layout.viewport.width);
  vi.stubGlobal('innerHeight', layout.viewport.height);
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    get: () => layout.viewport.clientWidth ?? layout.viewport.width,
  });
  Object.defineProperty(document.documentElement, 'clientHeight', {
    configurable: true,
    get: () => layout.viewport.clientHeight ?? layout.viewport.height,
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const r = this.classList.contains('cpdp-pill')
      ? layout.anchor
      : this.classList.contains('cpdp-popout')
        ? { top: 0, left: 0, ...layout.panel }
        : { top: 0, left: 0, width: 0, height: 0 };
    return { ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top, toJSON() {} } as DOMRect;
  });
  return layout;
}

describe('F006 — placement props are not open-effect dependencies', () => {
  it('flipping preferPlacement while open keeps the cursor and re-places the panel', () => {
    stubLayout({
      viewport: { width: 1000, height: 800 },
      anchor: { top: 300, left: 100, width: 60, height: 22 },
      panel: { width: 140, height: 100 },
    });
    const [prefer, setPrefer] = createSignal<'top' | 'bottom'>('bottom');
    mount(() => (
      <PillDatePicker items={LADDER} value={SELECTED} onChange={() => {}} now={NOW} preferPlacement={prefer()} />
    ));
    click(valueAt(pills(), 0));
    keyOn(document, 'Home');
    expect(activeRow()!.textContent).toContain('Jun 19');
    expect(panel()!.dataset.placement).toBe('bottom');
    setPrefer('top');
    expect(activeRow()!.textContent).toContain('Jun 19'); // NOT re-seeded to the selection
    expect(panel()!.dataset.placement).toBe('top');
  });

  it('a changing popoutGap on the picker underneath does not steal the keyboard', () => {
    const a = vi.fn();
    const b = vi.fn();
    const [gap, setGap] = createSignal(4);
    mount(() => (
      <>
        <PillDatePicker items={LADDER} value={null} onChange={a} now={NOW} open popoutGap={gap()} />
        <PillDatePicker items={LADDER} value={null} onChange={b} now={NOW} open />
      </>
    ));
    setGap(8);
    keyOn(document, 'ArrowDown');
    keyOn(document, 'Enter');
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe('F029 — the panel is re-placed when its own size changes', () => {
  it('flips above when rows arriving make it too tall for the space below', () => {
    let resized: (() => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          resized = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const layout = stubLayout({
      viewport: { width: 1000, height: 800 },
      anchor: { top: 700, left: 100, width: 60, height: 22 },
      panel: { width: 140, height: 44 },
    });
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    expect(panel()!.dataset.placement).toBe('bottom');
    layout.panel.height = 260;
    resized?.();
    expect(panel()!.dataset.placement).toBe('top');
  });
});

describe('F033 — a ladder whose pill has scrolled out of view is put away', () => {
  it('closes instead of clamping an orphaned panel to the viewport edge', () => {
    const layout = stubLayout({
      viewport: { width: 1000, height: 800 },
      anchor: { top: 300, left: 100, width: 60, height: 22 },
      panel: { width: 140, height: 200 },
    });
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    expect(panel()).not.toBeNull();
    layout.anchor.top = -500;
    window.dispatchEvent(new Event('scroll'));
    expect(panel()).toBeNull();
  });
});

describe('F030 — placement uses the layout viewport, not window.inner*', () => {
  it('clamps against clientWidth, so a classic scrollbar does not cover the panel', () => {
    const SCROLLBAR_PX = 15;
    const layout = stubLayout({
      viewport: { width: 1000, height: 800, clientWidth: 1000 - SCROLLBAR_PX },
      anchor: { top: 300, left: 960, width: 30, height: 22 },
      panel: { width: 140, height: 100 },
    });
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    const expectedLeft = layout.viewport.clientWidth! - layout.panel.width - POPOUT_VIEWPORT_MARGIN_PX;
    expect(panel()!.style.left).toBe(`${expectedLeft}px`);
  });
});

describe('F033 — an off-screen anchor hides the panel; only leaving the viewport closes it, once', () => {
  const REPEATED_SCROLLS = 3;
  const IN_VIEW = { top: 300, left: 100, width: 60, height: 22 };
  const OUT_OF_VIEW_TOP = -500;

  it('opening while the anchor is out of view reports only the open, and keeps a hidden ladder', () => {
    stubLayout({
      viewport: { width: 1000, height: 800 },
      anchor: { ...IN_VIEW, top: OUT_OF_VIEW_TOP },
      panel: { width: 140, height: 200 },
    });
    const seen: boolean[] = [];
    mount(() => (
      <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} onOpenChange={(o) => seen.push(o)} />
    ));
    click(valueAt(pills(), 0));
    expect(seen).toEqual([true]);
    expect(panel()!.style.visibility).toBe('hidden');
  });

  it('stays open when only the anchor rect is mocked (jsdom reports a zero layout viewport)', () => {
    stubLayout({
      viewport: { width: 1024, height: 768, clientWidth: 0, clientHeight: 0 },
      anchor: IN_VIEW,
      panel: { width: 140, height: 200 },
    });
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    expect(panel()).not.toBeNull();
  });

  it('hides on a non-reflow placement, and still closes exactly once on the next scroll', () => {
    let resized: (() => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          resized = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const layout = stubLayout({
      viewport: { width: 1000, height: 800 },
      anchor: { ...IN_VIEW },
      panel: { width: 140, height: 200 },
    });
    const seen: boolean[] = [];
    mount(() => (
      <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} onOpenChange={(o) => seen.push(o)} />
    ));
    click(valueAt(pills(), 0));
    layout.anchor.top = OUT_OF_VIEW_TOP;
    // A placement nobody asked a dismissal of: it hides the panel and leaves the edge for `onReflow`.
    resized?.();
    expect(panel(), 'a ResizeObserver placement closed the ladder instead of hiding it').not.toBeNull();
    expect(panel()!.style.visibility).toBe('hidden');
    expect(seen).toEqual([true]);
    for (let i = 0; i < REPEATED_SCROLLS; i++) window.dispatchEvent(new Event('scroll'));
    expect(panel(), 'the ResizeObserver placement ate the close').toBeNull();
    expect(seen).toEqual([true, false]);
  });

  it('a controlled parent that ignores onOpenChange is asked once and left with no visible stale panel', () => {
    const layout = stubLayout({
      viewport: { width: 1000, height: 800 },
      anchor: { ...IN_VIEW },
      panel: { width: 140, height: 200 },
    });
    const onOpenChange = vi.fn();
    mount(() => (
      <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} open onOpenChange={onOpenChange} />
    ));
    layout.anchor.top = OUT_OF_VIEW_TOP;
    for (let i = 0; i < REPEATED_SCROLLS; i++) window.dispatchEvent(new Event('scroll'));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(panel()!.style.visibility).toBe('hidden');
  });
});
