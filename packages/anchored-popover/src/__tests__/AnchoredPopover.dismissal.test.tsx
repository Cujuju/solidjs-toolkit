import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover from '../AnchoredPopover.js';
import { makeAnchor, setupPopoverTest } from './AnchoredPopover.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('AnchoredPopover', () => {

  it('fires onDismiss on outside pointerdown when open', () => {
    const onDismiss = vi.fn();
    const [open] = createSignal(true);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={onDismiss}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    const outside = document.createElement('div');
    document.body.appendChild(outside);

    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does NOT fire onDismiss when pointerdown is on the anchor (toggle path)', () => {
    const onDismiss = vi.fn();
    const [open] = createSignal(true);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={onDismiss}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    anchor.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does NOT fire onDismiss when pointerdown is inside the popover panel', () => {
    const onDismiss = vi.fn();
    const [open] = createSignal(true);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={onDismiss}>
          <div data-inside>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    const inside = document.querySelector('[data-inside]') as HTMLElement;
    inside.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does NOT fire onDismiss on outside pointerdown when closed', () => {
    const onDismiss = vi.fn();
    const [open] = createSignal(false);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={onDismiss}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    const outside = document.createElement('div');
    document.body.appendChild(outside);

    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  describe('shouldSuppressDismiss predicate', () => {
    it('does NOT dismiss when predicate returns true for click target', () => {
      const onDismiss = vi.fn();
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      // Predicate accepting anything inside a `data-popover-stack` ancestor.
      const shouldSuppressDismiss = (t: Element): boolean =>
        !!t.closest('[data-popover-stack]');

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={onDismiss}
            shouldSuppressDismiss={shouldSuppressDismiss}
          >
            <div>my content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      // Simulate a Portal'd submenu marked with the convention.
      const submenu = document.createElement('div');
      submenu.setAttribute('data-popover-stack', '');
      document.body.appendChild(submenu);

      const inSubmenu = document.createElement('button');
      submenu.appendChild(inSubmenu);

      inSubmenu.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('DOES dismiss when predicate returns false for click target', () => {
      const onDismiss = vi.fn();
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const shouldSuppressDismiss = (t: Element): boolean =>
        !!t.closest('[data-popover-stack]');

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={onDismiss}
            shouldSuppressDismiss={shouldSuppressDismiss}
          >
            <div>my content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      // Outside any opted-in surface.
      const outside = document.createElement('button');
      document.body.appendChild(outside);

      outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('dismisses normally when no predicate is provided', () => {
      const onDismiss = vi.fn();
      const [open] = createSignal(true);
      const anchor = makeAnchor();

      dispose = render(
        () => (
          <AnchoredPopover open={open} anchor={() => anchor} onDismiss={onDismiss}>
            <div>my content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      const outside = document.createElement('div');
      document.body.appendChild(outside);

      outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });
});
