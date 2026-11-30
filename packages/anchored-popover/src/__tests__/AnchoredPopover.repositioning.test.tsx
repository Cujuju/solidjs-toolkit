import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover from '../AnchoredPopover.js';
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
    await frame();
    expect(findPopoverElement().style.top).toBe('234px');
  });
});
