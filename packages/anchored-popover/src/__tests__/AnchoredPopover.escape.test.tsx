import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover from '../AnchoredPopover.js';
import { makeAnchor, setupPopoverTest } from './AnchoredPopover.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('AnchoredPopover', () => {

  it('fires onDismiss on Escape when open', () => {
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

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does NOT fire onDismiss on Escape when closed', () => {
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

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('honors event.defaultPrevented on Escape (lets internal handlers cancel dismiss)', () => {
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

    const evt = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    evt.preventDefault();
    document.dispatchEvent(evt);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('lets an anchor input keep its own Escape, and dismisses when it does not claim it', () => {
    const onDismiss = vi.fn();
    const [claims, setClaims] = createSignal(true);
    let input!: HTMLInputElement;
    dispose = render(
      () => (
        <>
          <input
            ref={input}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && claims()) e.preventDefault();
            }}
          />
          <AnchoredPopover open={() => true} anchor={() => input} onDismiss={onDismiss}>
            <div>content</div>
          </AnchoredPopover>
        </>
      ),
      document.body,
    );

    const press = (): KeyboardEvent => {
      const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      input.dispatchEvent(e);
      return e;
    };
    press();
    expect(onDismiss, 'the combobox anchor lost its Escape').not.toHaveBeenCalled();

    setClaims(false);
    expect(press().defaultPrevented).toBe(true);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses on an unclaimed Escape raised inside the panel', () => {
    const onDismiss = vi.fn();
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={onDismiss}>
          <button class="inside">content</button>
        </AnchoredPopover>
      ),
      document.body,
    );

    const evt = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.querySelector('.inside')!.dispatchEvent(evt);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(evt.defaultPrevented).toBe(true);
  });
});

describe('Escape dismisses only the topmost open popover', () => {
  function pressEscape(): void {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }

  it('dismisses the most recently opened popover first, regardless of mount order', () => {
    const [parentOpen, setParentOpen] = createSignal(false);
    const [childOpen, setChildOpen] = createSignal(false);
    const parentDismiss = vi.fn(() => setParentOpen(false));
    const childDismiss = vi.fn(() => setChildOpen(false));
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <>
          <AnchoredPopover open={childOpen} anchor={() => anchor} onDismiss={childDismiss}>
            <div>child</div>
          </AnchoredPopover>
          <AnchoredPopover open={parentOpen} anchor={() => anchor} onDismiss={parentDismiss}>
            <div>parent</div>
          </AnchoredPopover>
        </>
      ),
      document.body,
    );

    setParentOpen(true);
    setChildOpen(true);

    pressEscape();
    expect(childDismiss).toHaveBeenCalledTimes(1);
    expect(parentDismiss).not.toHaveBeenCalled();

    pressEscape();
    expect(childDismiss).toHaveBeenCalledTimes(1);
    expect(parentDismiss).toHaveBeenCalledTimes(1);
  });

  it('drops a popover from the stack when it unmounts while open', () => {
    const lowerDismiss = vi.fn();
    const upperDismiss = vi.fn();
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={lowerDismiss}>
          <div>lower</div>
        </AnchoredPopover>
      ),
      document.body,
    );
    const host = document.createElement('div');
    document.body.appendChild(host);
    const disposeUpper = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={upperDismiss}>
          <div>upper</div>
        </AnchoredPopover>
      ),
      host,
    );

    disposeUpper();
    pressEscape();

    expect(upperDismiss).not.toHaveBeenCalled();
    expect(lowerDismiss).toHaveBeenCalledTimes(1);
  });
});
