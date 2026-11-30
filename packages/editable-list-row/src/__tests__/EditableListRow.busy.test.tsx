import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createSignal } from 'solid-js';
import EditableListRow from '../EditableListRow.js';
import { findRenameInput, findButtonByAriaLabel, findLabelButton, flushMicrotasks, nextFrame, setupRowTest } from './EditableListRow.fixtures.js';

let dispose: (() => void) | null = null;

setupRowTest(() => { dispose?.(); dispose = null; });

describe('EditableListRow', () => {

  describe('busy state', () => {
    it('blocks body click when busy() returns true', () => {
      const onActivate = vi.fn();
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            onActivate={onActivate}
            busy={() => true}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      expect(onActivate).not.toHaveBeenCalled();
    });

    it('sets aria-busy="true" on the row', () => {
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            busy={() => true}
          />
        ),
        document.body,
      );
      const row = document.querySelector('[aria-busy="true"]');
      expect(row).not.toBeNull();
    });

    it('makes leadingControl inert while busy, so keyboard activation is blocked too', () => {
      const [busy, setBusy] = createSignal(true);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            leadingControl={() => <button type="button">pin</button>}
            busy={busy}
          />
        ),
        document.body,
      );
      // Solid writes the `inert` IDL property; jsdom lacks attribute reflection, so assert the property.
      const slot = document.querySelector('[data-cuj-elr="leading-control"]') as HTMLElement;
      expect(slot.inert).toBe(true);
      setBusy(false);
      expect(slot.inert).toBe(false);
    });
  });
});

describe('EditableListRow regressions', () => {

  describe('busy() is enforced at commit points', () => {
    it('does not call onRename when busy flips true while renaming', () => {
      const [busy, setBusy] = createSignal(false);
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
            busy={busy}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      setBusy(true);
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      input.dispatchEvent(new FocusEvent('blur'));
      expect(onRename).not.toHaveBeenCalled();
    });

    it('still calls onDelete when busy flips true after the confirm opened', async () => {
      const [busy, setBusy] = createSignal(false);
      let resolveConfirm: (ok: boolean) => void = () => {};
      const confirmDelete = vi.fn(
        () => new Promise<boolean>((resolve) => { resolveConfirm = resolve; }),
      );
      const onDelete = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Doomed"
            selection={{ kind: 'none' }}
            onDelete={onDelete}
            confirmDelete={confirmDelete}
            busy={busy}
          />
        ),
        document.body,
      );
      findButtonByAriaLabel('Delete Doomed')!.click();
      setBusy(true);
      resolveConfirm(true);
      await flushMicrotasks();
      expect(onDelete).toHaveBeenCalledTimes(1);
      setBusy(false);
      expect(findButtonByAriaLabel('Delete Doomed')!.disabled).toBe(false);
    });
  });

  describe('pendingRename while busy', () => {
    it('defers an external rename refused by busy() until busy clears', () => {
      const [busy, setBusy] = createSignal(true);
      const [pending, setPending] = createSignal(false);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="X"
            selection={{ kind: 'none' }}
            onRename={() => Promise.resolve()}
            pendingRename={pending}
            busy={busy}
          />
        ),
        document.body,
      );
      setPending(true);
      expect(findRenameInput()).toBeNull();
      setBusy(false);
      expect(findRenameInput()).not.toBeNull();
    });
  });

  describe('blur refused while busy', () => {
    function renderBusyRow() {
      const [busy, setBusy] = createSignal(false);
      const onRename = vi.fn(() => Promise.resolve());
      const onClose = vi.fn();
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
            onRenameClose={onClose}
            busy={busy}
          />
        ),
        document.body,
      );
      const outside = document.createElement('button');
      document.body.appendChild(outside);
      return { setBusy, onRename, onClose, outside };
    }

    it('keeps the typed value, then commits once busy clears', async () => {
      const { setBusy, onRename, onClose, outside } = renderBusyRow();
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      setBusy(true);
      outside.focus();
      expect(onRename).not.toHaveBeenCalled();
      expect(findRenameInput()!.value).toBe('New');
      expect(onClose).not.toHaveBeenCalled();
      setBusy(false);
      expect(onRename).toHaveBeenCalledWith('New');
      await flushMicrotasks();
      expect(findRenameInput()).toBeNull();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(outside);
    });

    it('does not commit when busy clears if the input regained focus', async () => {
      const { setBusy, onRename, outside } = renderBusyRow();
      findLabelButton()!.click();
      await nextFrame();
      const input = findRenameInput()!;
      input.value = 'New';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      setBusy(true);
      outside.focus();
      input.focus();
      setBusy(false);
      expect(onRename).not.toHaveBeenCalled();
      expect(findRenameInput()).toBe(input);
    });
  });
});
