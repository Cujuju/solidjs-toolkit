import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createSignal } from 'solid-js';
import EditableListRow from '../EditableListRow.js';
import { findRenameInput, findButtonByAriaLabel, findLabelButton, setupRowTest } from './EditableListRow.fixtures.js';

let dispose: (() => void) | null = null;

setupRowTest(() => { dispose?.(); dispose = null; });

describe('EditableListRow', () => {

  describe('inline rename', () => {
    it('Enter saves via onRename and exits rename mode on success', async () => {
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput();
      expect(input).not.toBeNull();
      input!.value = 'New Name';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(onRename).toHaveBeenCalledWith('New Name');
      await Promise.resolve();
      await Promise.resolve();
      expect(findRenameInput()).toBeNull();
    });

    it('STAYS in rename mode with typed value preserved when onRename rejects', async () => {
      const onRename = vi.fn(() => Promise.reject(new Error('collision')));
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput();
      input!.value = 'Conflicts';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(onRename).toHaveBeenCalledWith('Conflicts');
      await Promise.resolve();
      await Promise.resolve();
      const stillInput = findRenameInput();
      expect(stillInput).not.toBeNull();
      expect(stillInput!.value).toBe('Conflicts');
    });

    it('disables the input while the save promise is in flight', async () => {
      let resolveOnRename: () => void = () => {};
      const onRename = vi.fn(
        () => new Promise<void>((resolve) => { resolveOnRename = resolve; }),
      );
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput();
      input!.value = 'In Flight';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await Promise.resolve();
      const pendingInput = findRenameInput();
      expect(pendingInput).not.toBeNull();
      expect(pendingInput!.disabled).toBe(true);
      resolveOnRename();
      await Promise.resolve();
      await Promise.resolve();
      expect(findRenameInput()).toBeNull();
    });

    it('Escape cancels — onRename not called, input dismisses', () => {
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput();
      input!.value = 'Discarded';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(onRename).not.toHaveBeenCalled();
      expect(findRenameInput()).toBeNull();
    });

    it('blur saves the trimmed value', () => {
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput();
      input!.value = 'After Blur';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      input!.dispatchEvent(new Event('blur', { bubbles: true }));
      expect(onRename).toHaveBeenCalledWith('After Blur');
    });

    it('skips onRename when value unchanged', () => {
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Same"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      const input = findRenameInput();
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(onRename).not.toHaveBeenCalled();
    });

    it('explicit pencil click enters rename without invoking onActivate', () => {
      const onActivate = vi.fn();
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Old"
            selection={{ kind: 'none' }}
            onActivate={onActivate}
            onRename={onRename}
          />
        ),
        document.body,
      );
      const pencil = findButtonByAriaLabel('Rename Old');
      pencil!.click();
      expect(onActivate).not.toHaveBeenCalled();
      expect(findRenameInput()).not.toBeNull();
    });
  });

  describe('external rename trigger (pendingRename + onRenameClose)', () => {
    it('false → true edge enters rename mode', () => {
      const [pending, setPending] = createSignal(false);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="X"
            selection={{ kind: 'none' }}
            onRename={() => Promise.resolve()}
            pendingRename={pending}
          />
        ),
        document.body,
      );
      expect(findRenameInput()).toBeNull();
      setPending(true);
      expect(findRenameInput()).not.toBeNull();
    });

    it('does NOT re-trigger if pending stays true after Escape (edge-trigger)', () => {
      const [pending, setPending] = createSignal(false);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="X"
            selection={{ kind: 'none' }}
            onRename={() => Promise.resolve()}
            pendingRename={pending}
          />
        ),
        document.body,
      );
      setPending(true);
      const input = findRenameInput();
      expect(input).not.toBeNull();
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(findRenameInput()).toBeNull();
      expect(findRenameInput()).toBeNull();
    });

    it('fires onRenameClose on commit + on cancel', async () => {
      const onClose = vi.fn();
      const [pending, setPending] = createSignal(false);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="X"
            selection={{ kind: 'none' }}
            onRename={() => Promise.resolve()}
            pendingRename={pending}
            onRenameClose={() => {
              onClose();
              setPending(false);
            }}
          />
        ),
        document.body,
      );
      setPending(true);
      let input = findRenameInput();
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(onClose).toHaveBeenCalledTimes(1);
      setPending(true);
      input = findRenameInput();
      input!.value = 'Y';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
      expect(onClose).toHaveBeenCalledTimes(2);
    });
  });
});

describe('EditableListRow regressions', () => {

  describe('rename input accessible name', () => {
    it('labels the rename input (default and override)', () => {
      const [label, setLabel] = createSignal<string | undefined>(undefined);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Quarterly Report"
            selection={{ kind: 'none' }}
            onRename={() => Promise.resolve()}
            renameAriaLabel={label()}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      expect(findRenameInput()!.getAttribute('aria-label')).toBe('Rename Quarterly Report');
      setLabel('Rename report');
      expect(findRenameInput()!.getAttribute('aria-label')).toBe('Rename report');
    });
  });
});
