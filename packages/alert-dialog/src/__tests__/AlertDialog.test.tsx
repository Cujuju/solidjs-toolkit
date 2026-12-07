import { afterEach, describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { createSignal, Show } from 'solid-js';
import { cleanup, render, fireEvent, screen } from '@solidjs/testing-library';
import { AlertDialog, type AlertDialogProps } from '../AlertDialog.js';
import { flushTasks, installDialogStub, pressEscape, showModal } from './dialogStub.js';

installDialogStub();
// No vitest globals, so testing-library cannot register its own cleanup.
afterEach(cleanup);

type Overrides = Partial<Omit<AlertDialogProps, 'open' | 'onOpenChange'>>;

/** A caller that honours onOpenChange, beside a trigger that holds focus before opening. */
function setup(overrides: Overrides = {}) {
  const [open, setOpen] = createSignal(false);
  const onOpenChange = vi.fn((next: boolean): void => {
    setOpen(next);
  });
  render(() => (
    <>
      <button type="button">Delete project</button>
      <AlertDialog
        title="Delete project?"
        confirmLabel="Delete"
        {...overrides}
        open={open()}
        onOpenChange={onOpenChange}
      />
    </>
  ));
  const trigger = screen.getByText('Delete project');
  const dialog = document.querySelector('dialog') as HTMLDialogElement;
  const openFromTrigger = (): void => {
    trigger.focus();
    setOpen(true);
  };
  return {
    dialog,
    trigger,
    onOpenChange,
    setOpen,
    openFromTrigger,
    cancel: () => screen.getByText('Cancel'),
    confirm: () => screen.getByText('Delete'),
  };
}

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('AlertDialog ARIA', () => {
  it('is an alertdialog labelled by its title and described by its description', () => {
    const { dialog, openFromTrigger } = setup({ description: 'This removes every file.' });
    // Closed, the dialog is display:none and out of the accessibility tree.
    openFromTrigger();
    expect(dialog).toHaveAttribute('role', 'alertdialog');
    expect(dialog).toHaveAccessibleName('Delete project?');
    expect(dialog).toHaveAccessibleDescription('This removes every file.');
  });

  it('omits aria-describedby when there is no description', () => {
    const { dialog } = setup();
    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('treats a description that resolves to nothing as absent', () => {
    // Two children resolve to an array, `[false, null]`.
    const { dialog } = setup({ description: <>{false}{null}</> });
    expect(dialog).not.toHaveAttribute('aria-describedby');
    expect(dialog.querySelector('.cujuju-alert-dialog-description')).toBeNull();
  });

  it('leaves the confirm button non-destructive by default', () => {
    expect(setup().confirm()).not.toHaveAttribute('data-destructive');
  });

  it('marks the confirm button destructive when asked', () => {
    expect(setup({ destructive: true }).confirm()).toHaveAttribute('data-destructive');
  });
});

describe('AlertDialog open and focus', () => {
  it('opens modally and focuses Cancel, the safe action', () => {
    const { dialog, openFromTrigger, cancel } = setup();
    expect(dialog.open).toBe(false);
    openFromTrigger();
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    expect(cancel()).toHaveFocus();
  });

  it('returns focus to the trigger when closed', () => {
    const { trigger, openFromTrigger, cancel } = setup();
    openFromTrigger();
    fireEvent.click(cancel());
    expect(trigger).toHaveFocus();
  });

  it('returns focus to the trigger when unmounted while open, without a late onOpenChange', async () => {
    const [mounted, setMounted] = createSignal(false);
    const onOpenChange = vi.fn();
    render(() => (
      <>
        <button type="button">trigger</button>
        <Show when={mounted()}>
          <AlertDialog open title="Discard?" onOpenChange={onOpenChange} />
        </Show>
      </>
    ));
    const trigger = screen.getByText('trigger');
    trigger.focus();
    setMounted(true);
    expect(screen.getByText('Cancel')).toHaveFocus();
    // Cleanup runs while the dialog is still attached and modal, so the trigger is inert until it closes.
    setMounted(false);
    expect(trigger).toHaveFocus();
    await flushTasks();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('AlertDialog keyboard and dismissal', () => {
  it('Esc asks the caller to close, and the platform does not close it on its own', () => {
    const { dialog, onOpenChange, setOpen, openFromTrigger } = setup();
    openFromTrigger();
    // A caller that ignores the request keeps the dialog open.
    onOpenChange.mockImplementationOnce(() => {});
    pressEscape(dialog);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(dialog.open).toBe(true);
    setOpen(false);
    expect(dialog.open).toBe(false);
  });

  it('Esc closes it through a caller that honours onOpenChange', () => {
    const { dialog, trigger, openFromTrigger } = setup();
    openFromTrigger();
    pressEscape(dialog);
    expect(dialog.open).toBe(false);
    expect(trigger).toHaveFocus();
  });

  it('Cancel closes it', () => {
    const { dialog, onOpenChange, openFromTrigger, cancel } = setup();
    openFromTrigger();
    fireEvent.click(cancel());
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(dialog.open).toBe(false);
  });

  it('a backdrop click does not close it', () => {
    const { dialog, onOpenChange, openFromTrigger } = setup();
    openFromTrigger();
    // A click on the ::backdrop targets the dialog element itself.
    fireEvent.click(dialog);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
  });

  it('resyncs the caller when the platform closes it without a cancel event', async () => {
    const { dialog, onOpenChange, openFromTrigger } = setup();
    openFromTrigger();
    dialog.close();
    await flushTasks();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('ignores a queued close event once the caller has reopened it', async () => {
    const { dialog, onOpenChange, setOpen, openFromTrigger } = setup();
    openFromTrigger();
    setOpen(false);
    setOpen(true);
    await flushTasks();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
  });
});

describe('AlertDialog confirm', () => {
  it('closes on confirm without an onConfirm handler', () => {
    const { dialog, openFromTrigger, confirm } = setup();
    openFromTrigger();
    fireEvent.click(confirm());
    expect(dialog.open).toBe(false);
  });

  it('closes right after a synchronous onConfirm', () => {
    const onConfirm = vi.fn();
    const { dialog, openFromTrigger, confirm } = setup({ onConfirm });
    openFromTrigger();
    fireEvent.click(confirm());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(false);
  });

  it('holds open and pending until an async onConfirm resolves, then closes', async () => {
    const work = deferred();
    const onConfirm = vi.fn(() => work.promise);
    const { dialog, onOpenChange, openFromTrigger, confirm, cancel } = setup({ onConfirm });
    openFromTrigger();
    fireEvent.click(confirm());

    expect(dialog.open).toBe(true);
    expect(dialog).toHaveAttribute('aria-busy', 'true');
    expect(confirm()).toHaveAttribute('data-pending');
    expect(confirm()).toHaveAttribute('aria-disabled', 'true');
    expect(cancel()).toHaveAttribute('aria-disabled', 'true');

    // While pending: no second run, and neither Cancel nor Esc dismisses.
    fireEvent.click(confirm());
    fireEvent.click(cancel());
    pressEscape(dialog);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);

    work.resolve();
    await work.promise;
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(dialog.open).toBe(false);
  });

  it('stays open when an async onConfirm rejects, and hands the error on', async () => {
    const work = deferred();
    const failure = new Error('network');
    const onConfirmError = vi.fn();
    const { dialog, onOpenChange, openFromTrigger, confirm } = setup({
      onConfirm: () => work.promise,
      onConfirmError,
    });
    openFromTrigger();
    fireEvent.click(confirm());
    work.reject(failure);
    await work.promise.catch(() => {});
    await Promise.resolve();

    expect(onConfirmError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
    expect(confirm()).not.toHaveAttribute('data-pending');
    expect(confirm()).not.toHaveAttribute('aria-disabled');
    expect(dialog).not.toHaveAttribute('aria-busy');
  });

  it('ignores a confirm that settles after the caller already closed it', async () => {
    const work = deferred();
    const { dialog, onOpenChange, setOpen, openFromTrigger, confirm } = setup({
      onConfirm: () => work.promise,
    });
    openFromTrigger();
    fireEvent.click(confirm());
    setOpen(false);
    expect(dialog.open).toBe(false);

    work.resolve();
    await work.promise;
    expect(onOpenChange).not.toHaveBeenCalled();

    // Reopened, the stale run left no pending state behind.
    setOpen(true);
    expect(confirm()).not.toHaveAttribute('data-pending');
  });

  it('neither goes pending nor closes a reopened dialog when onConfirm closes it before awaiting', async () => {
    const work = deferred();
    let close = (): void => {};
    const { dialog, onOpenChange, setOpen, openFromTrigger, confirm } = setup({
      onConfirm: () => {
        close();
        return work.promise;
      },
    });
    close = () => setOpen(false);
    openFromTrigger();
    fireEvent.click(confirm());
    expect(dialog.open).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();

    setOpen(true);
    expect(confirm()).not.toHaveAttribute('data-pending');
    work.resolve();
    await work.promise;
    expect(dialog.open).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('reports a rejection after close to the handler set when confirm was clicked', async () => {
    const work = deferred();
    const failure = new Error('item A failed');
    const handlerA = vi.fn();
    const handlerB = vi.fn();
    const [open, setOpen] = createSignal(true);
    const [onConfirmError, setOnConfirmError] = createSignal(handlerA);
    render(() => (
      <AlertDialog
        open={open()}
        onOpenChange={setOpen}
        title="Delete item?"
        onConfirm={() => work.promise}
        onConfirmError={onConfirmError()}
      />
    ));
    fireEvent.click(screen.getByText('Confirm'));
    setOpen(false);
    setOnConfirmError(() => handlerB);
    setOpen(true);

    work.reject(failure);
    await work.promise.catch(() => {});
    await Promise.resolve();
    expect(handlerA).toHaveBeenCalledExactlyOnceWith(failure);
    expect(handlerB).not.toHaveBeenCalled();
  });
});
