import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover from '../AnchoredPopover.js';
import { valueAt } from '../../../_shared/testing.js';
import { type PopoverStub, findPopoverElement, makeAnchor, nextFrame, setupPopoverTest } from './AnchoredPopover.fixtures.js';

let stubs: PopoverStub;
let dispose: (() => void) | null = null;

setupPopoverTest(
  () => { dispose?.(); dispose = null; },
  (installedStubs) => { stubs = installedStubs; },
);

describe('AnchoredPopover', () => {

  describe('parent re-promote (parentPopoverRef)', () => {
    it('calls parent.hidePopover()+showPopover() after our showPopover when parent is :popover-open', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor();

      const parent = document.createElement('div');
      document.body.appendChild(parent);
      const parentHide = vi.fn();
      const parentShow = vi.fn();
      Object.defineProperty(parent, 'hidePopover', { value: parentHide, configurable: true });
      Object.defineProperty(parent, 'showPopover', { value: parentShow, configurable: true });
      const originalParentMatches = parent.matches.bind(parent);
      parent.matches = (selector: string): boolean =>
        selector === ':popover-open' ? true : originalParentMatches(selector);

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            parentPopoverRef={() => parent}
            onDismiss={() => {}}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(parentHide).toHaveBeenCalledTimes(1);
      expect(parentShow).toHaveBeenCalledTimes(1);
      const hideOrder = parentHide.mock.invocationCallOrder[0];
      const showOrder = valueAt(parentShow.mock.invocationCallOrder, 0);
      expect(hideOrder).toBeLessThan(showOrder);
    });

    it('skips parent re-promote silently when parent is NOT :popover-open', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor();

      const parent = document.createElement('div');
      document.body.appendChild(parent);
      const parentHide = vi.fn();
      const parentShow = vi.fn();
      Object.defineProperty(parent, 'hidePopover', { value: parentHide, configurable: true });
      Object.defineProperty(parent, 'showPopover', { value: parentShow, configurable: true });
      const originalParentMatches = parent.matches.bind(parent);
      parent.matches = (selector: string): boolean =>
        selector === ':popover-open' ? false : originalParentMatches(selector);

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            parentPopoverRef={() => parent}
            onDismiss={() => {}}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(parentHide).not.toHaveBeenCalled();
      expect(parentShow).not.toHaveBeenCalled();
    });

    it('skips parent re-promote when parentPopoverRef returns null', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor();

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            parentPopoverRef={() => null}
            onDismiss={() => {}}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(stubs.showPopover).toHaveBeenCalledTimes(1);
    });
  });
});

function makeOpenParent(): { parent: HTMLElement; parentHide: ReturnType<typeof vi.fn> } {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const parentHide = vi.fn();
  Object.defineProperty(parent, 'hidePopover', { value: parentHide, configurable: true });
  Object.defineProperty(parent, 'showPopover', { value: vi.fn(), configurable: true });
  const originalParentMatches = parent.matches.bind(parent);
  parent.matches = (selector: string): boolean =>
    selector === ':popover-open' ? true : originalParentMatches(selector);
  return { parent, parentHide };
}

describe('onShown / parent re-promote fire once per open transition', () => {
  it('does not re-fire onShown or re-promote the parent when the anchor is replaced while open', async () => {
    const onShown = vi.fn();
    const [anchor, setAnchor] = createSignal<HTMLElement>(makeAnchor());
    const { parent, parentHide } = makeOpenParent();
    dispose = render(
      () => (
        <AnchoredPopover
          open={() => true}
          anchor={anchor}
          parentPopoverRef={() => parent}
          onShown={onShown}
          onDismiss={() => {}}
        >
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    await nextFrame();
    expect(onShown).toHaveBeenCalledTimes(1);
    expect(parentHide).toHaveBeenCalledTimes(1);

    setAnchor(makeAnchor({ top: 300, bottom: 330 }));
    await nextFrame();

    expect(onShown).toHaveBeenCalledTimes(1);
    expect(parentHide).toHaveBeenCalledTimes(1);
    expect(findPopoverElement().style.top).toBe('334px');
  });

  it('still fires onShown when the anchor lands in the same frame as the open', async () => {
    const onShown = vi.fn();
    const [open, setOpen] = createSignal(false);
    const [anchor, setAnchor] = createSignal<HTMLElement | null>(null);
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={anchor} onShown={onShown} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    setOpen(true);
    setAnchor(makeAnchor());
    await nextFrame();

    expect(onShown).toHaveBeenCalledTimes(1);
  });

  it('defers onShown until an anchor that arrives frames after the open positions the panel', async () => {
    const onShown = vi.fn();
    const [open, setOpen] = createSignal(false);
    const [anchor, setAnchor] = createSignal<HTMLElement | null>(null);
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={anchor} onShown={onShown} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    setOpen(true);
    await nextFrame();
    expect(onShown).not.toHaveBeenCalled();

    setAnchor(makeAnchor());
    await nextFrame();
    expect(onShown).toHaveBeenCalledTimes(1);
  });

  it('fires onShown again on every reopen', async () => {
    const onShown = vi.fn();
    const [open, setOpen] = createSignal(true);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onShown={onShown} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    await nextFrame();
    setOpen(false);
    setOpen(true);
    await nextFrame();

    expect(onShown).toHaveBeenCalledTimes(2);
  });

  it('does not fire onShown or re-promote when open flips back to false before the frame', async () => {
    const onShown = vi.fn();
    const [open, setOpen] = createSignal(false);
    const anchor = makeAnchor();
    const { parent, parentHide } = makeOpenParent();
    dispose = render(
      () => (
        <AnchoredPopover
          open={open}
          anchor={() => anchor}
          parentPopoverRef={() => parent}
          onShown={onShown}
          onDismiss={() => {}}
        >
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    setOpen(true);
    setOpen(false);
    await nextFrame();

    expect(onShown).not.toHaveBeenCalled();
    expect(parentHide).not.toHaveBeenCalled();
  });
});
