import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover, { useAnchoredPopoverShown } from '../AnchoredPopover.js';
import { findPopoverElement, makeAnchor, nextFrame, setupPopoverTest } from './AnchoredPopover.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('panel resize while open', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('re-clamps when the panel grows after it was positioned', async () => {
    const observerCallbacks: Array<(entries: ResizeObserverEntry[]) => void> = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entries: ResizeObserverEntry[]) => void) {
          observerCallbacks.push(cb);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const anchor = makeAnchor({ top: 670, bottom: 700 });
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    await nextFrame();
    const el = findPopoverElement();
    expect(el.style.top).toBe('704px');

    const grownHeight = 300;
    el.getBoundingClientRect = () =>
      ({ top: 704, left: 50, right: 250, bottom: 1004, width: 200, height: grownHeight, x: 50, y: 704, toJSON: () => ({}) }) as DOMRect;
    for (const cb of observerCallbacks) cb([{ target: el } as unknown as ResizeObserverEntry]);

    expect(el.style.top).toBe(`${768 - grownHeight - 8}px`);
  });
});

describe('AnchoredPopover — repositioning while open', () => {
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  it('a placement change repositions without a resize', async () => {
    const [placement, setPlacement] = createSignal<'below-start' | 'above-start'>('below-start');
    const anchor = makeAnchor({ top: 100, bottom: 130, left: 50, right: 150 });
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} placement={placement()} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );
    await frame();
    expect(findPopoverElement().style.top).toBe('134px');
    setPlacement('above-start');
    await frame();
    // above-start: anchor.top - panel height (0 in jsdom) - offset (4).
    expect(findPopoverElement().style.top).toBe('96px');
  });

  it('follows its anchor when an ancestor scroller scrolls', async () => {
    let anchorTop = 100;
    const anchor = document.createElement('div');
    anchor.getBoundingClientRect = () =>
      ({ top: anchorTop, bottom: anchorTop + 30, left: 50, right: 150, width: 100, height: 30 }) as DOMRect;
    const scroller = document.createElement('div');
    scroller.appendChild(anchor);
    document.body.appendChild(scroller);
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );
    await frame();
    expect(findPopoverElement().style.top).toBe('134px');
    anchorTop = 200;
    scroller.dispatchEvent(new Event('scroll')); // non-bubbling: only a capture listener sees it
    // Same task, no frame wait: a deferred move paints a frame behind the anchor.
    expect(findPopoverElement().style.top).toBe('234px');
  });
});

describe('anchor clipped out of view', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  type Report = (visible: boolean, target?: Element) => void;
  /** Stubs IntersectionObserver; `report` puts `target` (default: last observed) in or out of view. */
  function stubIntersection(): { report: Report; observed: () => number } {
    const callbacks = new Map<Element, (entries: IntersectionObserverEntry[]) => void>();
    let last: Element | undefined;
    let observed = 0;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private cb: (entries: IntersectionObserverEntry[]) => void) {}
        observe(el: Element): void { observed += 1; callbacks.set(el, this.cb); last = el; }
        disconnect(): void { observed -= 1; }
      },
    );
    return {
      report: (visible, target = last) =>
        callbacks.get(target!)?.([{ isIntersecting: visible } as IntersectionObserverEntry]),
      observed: () => observed,
    };
  }

  it('hides while the anchor is clipped away and shows again when it returns', async () => {
    const io = stubIntersection();
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );
    await nextFrame();
    const shell = findPopoverElement();
    expect(shell.style.visibility).toBe('');
    io.report(false);
    expect(shell.style.visibility).toBe('hidden');
    io.report(true);
    expect(shell.style.visibility).toBe('');
  });

  it('hides a popover opened inside it, and tells its content', async () => {
    const io = stubIntersection();
    const outerAnchor = makeAnchor();
    const innerAnchor = makeAnchor();
    let contentShown: (() => boolean) | undefined;
    function Probe() {
      contentShown = useAnchoredPopoverShown();
      return null;
    }
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => outerAnchor} onDismiss={() => {}}>
          <AnchoredPopover open={() => true} anchor={() => innerAnchor} onDismiss={() => {}}>
            <Probe />
          </AnchoredPopover>
        </AnchoredPopover>
      ),
      document.body,
    );
    await nextFrame();
    const inner = [...document.querySelectorAll<HTMLElement>('[popover]')].at(-1)!;
    expect(contentShown?.()).toBe(true);
    io.report(false, outerAnchor);
    expect(inner.style.visibility).toBe('hidden');
    expect(contentShown?.()).toBe(false);
    io.report(true, outerAnchor);
    expect(inner.style.visibility).toBe('');
    expect(contentShown?.()).toBe(true);
  });

  it('observes the anchor only while open, and reopens visible', async () => {
    const io = stubIntersection();
    const anchor = makeAnchor();
    const [open, setOpen] = createSignal(true);
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );
    await nextFrame();
    expect(io.observed()).toBe(1);
    io.report(false);
    setOpen(false);
    expect(io.observed()).toBe(0);
    setOpen(true);
    await nextFrame();
    expect(io.observed()).toBe(1);
    expect(findPopoverElement().style.visibility).toBe('');
  });
});
