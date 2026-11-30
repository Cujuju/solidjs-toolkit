import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createSignal } from 'solid-js';
import EditableListRow from '../EditableListRow.js';
import { findRenameInput, findLabelButton, flushMicrotasks, nextFrame, setupRowTest } from './EditableListRow.fixtures.js';

let dispose: (() => void) | null = null;

setupRowTest(() => { dispose?.(); dispose = null; });

// jsdom doesn't blur a focused element on removal; Chrome does, synchronously. Emulate it.
function emulateBlurOnRemoval(): () => void {
  const replaceChild = Node.prototype.replaceChild;
  const removeChild = Node.prototype.removeChild;
  const remove = Element.prototype.remove;
  const blurIfFocusedWithin = (node: Node): void => {
    const active = document.activeElement;
    if (active && node.contains(active)) active.dispatchEvent(new FocusEvent('blur'));
  };
  Node.prototype.replaceChild = function (this: Node, node: Node, child: Node) {
    blurIfFocusedWithin(child);
    return replaceChild.call(this, node, child);
  } as typeof replaceChild;
  Node.prototype.removeChild = function (this: Node, child: Node) {
    blurIfFocusedWithin(child);
    return removeChild.call(this, child);
  } as typeof removeChild;
  Element.prototype.remove = function (this: Element) {
    blurIfFocusedWithin(this);
    remove.call(this);
  };
  return () => {
    Node.prototype.replaceChild = replaceChild;
    Node.prototype.removeChild = removeChild;
    Element.prototype.remove = remove;
  };
}

describe('EditableListRow regressions', () => {

  describe('rename focus management', () => {
    function renderRenameRow(onRename: (next: string) => Promise<void>): void {
      dispose = render(
        () => (
          <EditableListRow id="r1" name="Old" selection={{ kind: 'none' }} onRename={onRename} />
        ),
        document.body,
      );
    }

    it('Escape returns focus to the label button', async () => {
      renderRenameRow(() => Promise.resolve());
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      expect(document.activeElement).toBe(input);
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await nextFrame();
      expect(document.activeElement).toBe(findLabelButton());
    });

    it('Enter commit success returns focus to the label button', async () => {
      renderRenameRow(() => Promise.resolve());
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await flushMicrotasks();
      await nextFrame();
      expect(document.activeElement).toBe(findLabelButton());
    });

    it('Enter commit rejection re-focuses the input after it re-enables', async () => {
      renderRenameRow(() => Promise.reject(new Error('collision')));
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'Conflicts';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      // jsdom neither blurs on disable nor blurs a disabled element; emulate the browser dropping focus.
      input.disabled = false;
      input.blur();
      input.disabled = true;
      expect(document.activeElement).not.toBe(input);
      await flushMicrotasks();
      await nextFrame();
      expect(input.disabled).toBe(false);
      expect(document.activeElement).toBe(input);
    });

    it('blur commit does not pull focus back into the row', async () => {
      renderRenameRow(() => Promise.resolve());
      const outside = document.createElement('button');
      document.body.appendChild(outside);
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      outside.focus();
      await flushMicrotasks();
      await nextFrame();
      expect(document.activeElement).toBe(outside);
    });
  });

  describe('rename exits with browser blur-on-unmount', () => {
    async function openRename(onRename: (next: string) => Promise<void>, onRenameClose: () => void) {
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
            onRenameClose={onRenameClose}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      await nextFrame();
      return findRenameInput()!;
    }

    it('Escape after typing does not commit and closes once', async () => {
      const onRename = vi.fn(() => Promise.resolve());
      const onClose = vi.fn();
      const input = await openRename(onRename, onClose);
      input.value = 'Typed';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const restore = emulateBlurOnRemoval();
      try {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      } finally {
        restore();
      }
      await flushMicrotasks();
      expect(onRename).not.toHaveBeenCalled();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('Enter with an unchanged value closes once', async () => {
      const onClose = vi.fn();
      const input = await openRename(() => Promise.resolve(), onClose);
      const restore = emulateBlurOnRemoval();
      try {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      } finally {
        restore();
      }
      await flushMicrotasks();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('Enter success after the consumer renamed closes once', async () => {
      const [name, setName] = createSignal('Old');
      const onClose = vi.fn();
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name={name()}
            selection={{ kind: 'none' }}
            onRename={async (next) => { setName(next); }}
            onRenameClose={onClose}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const restore = emulateBlurOnRemoval();
      try {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flushMicrotasks();
      } finally {
        restore();
      }
      expect(findRenameInput()).toBeNull();
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('keyboard save does not steal focus moved elsewhere', () => {
    async function enterWhileSaving(settle: (deferred: { resolve: () => void; reject: (e: Error) => void }) => void) {
      let deferred = { resolve: () => {}, reject: (_e: Error) => {} };
      const onRename = () => new Promise<void>((resolve, reject) => { deferred = { resolve, reject }; });
      dispose = render(
        () => (
          <EditableListRow id="r1" name="Old" selection={{ kind: 'none' }} onRename={onRename} />
        ),
        document.body,
      );
      const outside = document.createElement('button');
      document.body.appendChild(outside);
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      outside.focus();
      settle(deferred);
      await flushMicrotasks();
      await nextFrame();
      return outside;
    }

    it('on success', async () => {
      const outside = await enterWhileSaving((d) => d.resolve());
      expect(findRenameInput()).toBeNull();
      expect(document.activeElement).toBe(outside);
    });

    it('on rejection', async () => {
      const outside = await enterWhileSaving((d) => d.reject(new Error('collision')));
      expect(findRenameInput()).not.toBeNull();
      expect(document.activeElement).toBe(outside);
    });
  });
});
