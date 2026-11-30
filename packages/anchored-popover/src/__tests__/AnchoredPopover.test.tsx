import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover from '../AnchoredPopover.js';
import { type PopoverStub, findPopoverElement, makeAnchor, nextFrame, setupPopoverTest } from './AnchoredPopover.fixtures.js';

let stubs: PopoverStub;
let dispose: (() => void) | null = null;

setupPopoverTest(
  () => { dispose?.(); dispose = null; },
  (installedStubs) => { stubs = installedStubs; },
);

describe('AnchoredPopover', () => {
  it('uses popover="manual" mode (no UA light-dismiss racing trigger clicks)', () => {
    const [open] = createSignal(false);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    const el = findPopoverElement();
    expect(el.getAttribute('popover')).toBe('manual');
  });

  it('calls showPopover when open() flips false → true', () => {
    const [open, setOpen] = createSignal(false);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    expect(stubs.showPopover).not.toHaveBeenCalled();

    setOpen(true);

    expect(stubs.showPopover).toHaveBeenCalledTimes(1);
  });

  it('calls hidePopover when open() flips true → false', () => {
    const [open, setOpen] = createSignal(true);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    expect(stubs.showPopover).toHaveBeenCalledTimes(1);

    setOpen(false);

    expect(stubs.hidePopover).toHaveBeenCalledTimes(1);
  });

  it('skips redundant showPopover when the browser already reports open', () => {
    const [open, setOpen] = createSignal(false);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    stubs.setOpen(true);
    setOpen(true);

    expect(stubs.showPopover).not.toHaveBeenCalled();
  });

  describe('shellClass reactive applier', () => {
    it('applies shellClass to the popover shell element on mount', () => {
      const [open] = createSignal(false);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            shellClass="my-shell"
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      const el = findPopoverElement();
      expect(el.classList.contains('my-shell')).toBe(true);
    });

    it('removes the previous shellClass when the prop changes', () => {
      const [shellClass, setShellClass] = createSignal<string | undefined>('first');
      const [open] = createSignal(false);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            shellClass={shellClass()}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      const el = findPopoverElement();
      expect(el.classList.contains('first')).toBe(true);

      setShellClass('second');
      expect(el.classList.contains('first')).toBe(false);
      expect(el.classList.contains('second')).toBe(true);

      setShellClass(undefined);
      expect(el.classList.contains('second')).toBe(false);
    });
  });

  describe('shellStyle reactive applier', () => {
    it('writes CSS vars from shellStyle accessor to the shell', () => {
      const [open] = createSignal(false);
      const anchor = makeAnchor();
      const shellStyle = () => ({
        '--my-var': '42px',
        '--other-var': 'red',
      });
      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            shellStyle={shellStyle}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      const el = findPopoverElement();
      expect(el.style.getPropertyValue('--my-var')).toBe('42px');
      expect(el.style.getPropertyValue('--other-var')).toBe('red');
    });

    it('removes a key from the shell when the consumer drops it', () => {
      const [keys, setKeys] = createSignal<Record<string, string>>({
        '--a': '1px',
        '--b': '2px',
      });
      const [open] = createSignal(false);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            shellStyle={keys}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      const el = findPopoverElement();
      expect(el.style.getPropertyValue('--a')).toBe('1px');
      expect(el.style.getPropertyValue('--b')).toBe('2px');

      setKeys({ '--a': '1px' });
      expect(el.style.getPropertyValue('--a')).toBe('1px');
      expect(el.style.getPropertyValue('--b')).toBe('');
    });
  });
});

describe('shellClass with multiple tokens', () => {
  it('applies and swaps a whitespace-separated shellClass', () => {
    const [shellClass, setShellClass] = createSignal<string | undefined>('menu-shell theme-dark');
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover
          open={() => false}
          anchor={() => anchor}
          shellClass={shellClass()}
          onDismiss={() => {}}
        >
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    const el = findPopoverElement();
    expect(el.classList.contains('menu-shell')).toBe(true);
    expect(el.classList.contains('theme-dark')).toBe(true);

    setShellClass('  other  ');
    expect(el.classList.contains('menu-shell')).toBe(false);
    expect(el.classList.contains('theme-dark')).toBe(false);
    expect(el.classList.contains('other')).toBe(true);
  });
});

describe('UA [popover] inset override', () => {
  it('sets right/bottom to auto so only top/left constrain the shell', async () => {
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <AnchoredPopover open={() => true} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    const el = findPopoverElement();
    expect(el.style.right).toBe('auto');
    expect(el.style.bottom).toBe('auto');

    await nextFrame();
    expect(el.style.top).not.toBe('');
    expect(el.style.right).toBe('auto');
    expect(el.style.bottom).toBe('auto');
  });
});
