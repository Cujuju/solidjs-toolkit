import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import EditableListRow from '../EditableListRow.js';
import { findButtonByAriaLabel, flushMicrotasks, nextFrame, setupRowTest } from './EditableListRow.fixtures.js';

let dispose: (() => void) | null = null;

setupRowTest(() => { dispose?.(); dispose = null; });

describe('EditableListRow', () => {

  describe('delete with confirm', () => {
    it('invokes confirmDelete prop with row name in body; calls onDelete on accept', async () => {
      const confirmDelete = vi.fn().mockResolvedValueOnce(true);
      const onDelete = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Doomed"
            selection={{ kind: 'none' }}
            onDelete={onDelete}
            confirmDelete={confirmDelete}
          />
        ),
        document.body,
      );
      const trash = findButtonByAriaLabel('Delete Doomed');
      trash!.click();
      // Flush enough microtasks for the chained `await confirmDelete()`
      // and `await onDelete()` to settle (handleDelete is async; the
      // click handler doesn't await it).
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(confirmDelete).toHaveBeenCalledTimes(1);
      const opts = confirmDelete.mock.calls[0]?.[0] as { message: string };
      expect(opts.message).toContain('Doomed');
      expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it('skips onDelete when confirmDelete resolves false', async () => {
      const confirmDelete = vi.fn().mockResolvedValueOnce(false);
      const onDelete = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Spared"
            selection={{ kind: 'none' }}
            onDelete={onDelete}
            confirmDelete={confirmDelete}
          />
        ),
        document.body,
      );
      findButtonByAriaLabel('Delete Spared')!.click();
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(onDelete).not.toHaveBeenCalled();
      expect(findButtonByAriaLabel('Delete Spared')!.disabled).toBe(false);
    });

    it('falls back to window.confirm when confirmDelete is omitted', async () => {
      const origConfirm = window.confirm;
      const confirmSpy = vi.fn(() => true);
      window.confirm = confirmSpy as unknown as typeof window.confirm;

      const onDelete = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Doomed"
            selection={{ kind: 'none' }}
            onDelete={onDelete}
          />
        ),
        document.body,
      );
      findButtonByAriaLabel('Delete Doomed')!.click();
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(confirmSpy).toHaveBeenCalledWith('Delete "Doomed"?');
      expect(onDelete).toHaveBeenCalledTimes(1);

      window.confirm = origConfirm;
    });
  });
});

// Vitest runs on Node, but this package has no @types/node; type only what the rejection test uses.
declare const process: {
  on(event: 'unhandledRejection', listener: (reason: unknown) => void): void;
  off(event: 'unhandledRejection', listener: (reason: unknown) => void): void;
};

describe('EditableListRow regressions', () => {

  describe('delete robustness', () => {
    it('swallows an onDelete rejection instead of leaking an unhandled rejection', async () => {
      const unhandled = vi.fn();
      process.on('unhandledRejection', unhandled);
      const onDelete = vi.fn(() => Promise.reject(new Error('offline')));
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Doomed"
            selection={{ kind: 'none' }}
            onDelete={onDelete}
            confirmDelete={() => Promise.resolve(true)}
          />
        ),
        document.body,
      );
      findButtonByAriaLabel('Delete Doomed')!.click();
      await flushMicrotasks();
      await new Promise((resolve) => setTimeout(resolve));
      process.off('unhandledRejection', unhandled);
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(unhandled).not.toHaveBeenCalled();
      expect(findButtonByAriaLabel('Delete Doomed')!.disabled).toBe(false);
    });

    it('disables the trash button while confirm/delete is in flight', async () => {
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
          />
        ),
        document.body,
      );
      const trash = findButtonByAriaLabel('Delete Doomed')!;
      trash.click();
      expect(trash.disabled).toBe(true);
      trash.click();
      expect(confirmDelete).toHaveBeenCalledTimes(1);
      resolveConfirm(true);
      await flushMicrotasks();
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(trash.disabled).toBe(false);
    });
  });

  describe('trash button focus', () => {
    it('restores focus to the trash button after the confirm is cancelled', async () => {
      let resolveConfirm: (ok: boolean) => void = () => {};
      const confirmDelete = () => new Promise<boolean>((resolve) => { resolveConfirm = resolve; });
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Doomed"
            selection={{ kind: 'none' }}
            onDelete={() => Promise.resolve()}
            confirmDelete={confirmDelete}
          />
        ),
        document.body,
      );
      const trash = findButtonByAriaLabel('Delete Doomed')!;
      trash.focus();
      trash.click();
      expect(trash.disabled).toBe(true);
      // jsdom doesn't blur on disable; emulate the browser dropping focus.
      trash.disabled = false;
      trash.blur();
      trash.disabled = true;
      expect(document.activeElement).not.toBe(trash);
      resolveConfirm(false);
      await flushMicrotasks();
      await nextFrame();
      expect(trash.disabled).toBe(false);
      expect(document.activeElement).toBe(trash);
    });

    it('restores focus when a confirm dialog unmounts after it resolves', async () => {
      let resolveConfirm: (ok: boolean) => void = () => {};
      const dialogButton = document.createElement('button');
      const confirmDelete = () =>
        new Promise<boolean>((resolve) => {
          document.body.appendChild(dialogButton);
          dialogButton.focus();
          resolveConfirm = resolve;
        });
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Doomed"
            selection={{ kind: 'none' }}
            onDelete={() => Promise.resolve()}
            confirmDelete={confirmDelete}
          />
        ),
        document.body,
      );
      const trash = findButtonByAriaLabel('Delete Doomed')!;
      trash.focus();
      trash.click();
      expect(document.activeElement).toBe(dialogButton);
      resolveConfirm(false);
      await flushMicrotasks();
      dialogButton.remove();
      await nextFrame();
      expect(document.activeElement).toBe(trash);
    });
  });
});
