import { afterEach, beforeEach, vi } from 'vitest';

// jsdom has no showModal/close. A STUB of the platform behaviour AlertDialog relies on: the `open`
// attribute, a `close` event queued as a task, Esc's `cancel`, and focus refused outside an open modal.

type DialogProto = HTMLDialogElement & { showModal: () => void; close: () => void };
const proto = HTMLDialogElement.prototype as DialogProto;
const nativeFocus = HTMLElement.prototype.focus;
const openModals = new Set<HTMLDialogElement>();

/** A modal dialog in the document makes everything outside it inert. */
const isInert = (el: Element): boolean =>
  [...openModals].some((modal) => modal.isConnected && !modal.contains(el));

export const showModal = vi.fn(function (this: HTMLDialogElement) {
  if (this.open) throw new DOMException('Dialog is already open', 'InvalidStateError');
  this.setAttribute('open', '');
  openModals.add(this);
});

export const close = vi.fn(function (this: HTMLDialogElement) {
  if (!this.open) return;
  this.removeAttribute('open');
  openModals.delete(this);
  // The spec queues an element task to fire `close`; it is not dispatched inside close().
  setTimeout(() => this.dispatchEvent(new Event('close')));
});

/** Lets queued `close` events fire. */
export const flushTasks = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

/** The platform's Esc on a modal dialog: a cancelable `cancel`, then a close unless prevented. */
export function pressEscape(dialog: HTMLDialogElement): void {
  const cancel = new Event('cancel', { cancelable: true });
  if (dialog.dispatchEvent(cancel)) dialog.close();
}

export function installDialogStub(): void {
  beforeEach(() => {
    showModal.mockClear();
    close.mockClear();
    openModals.clear();
    proto.showModal = showModal;
    proto.close = close;
    HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
      if (!isInert(this)) nativeFocus.call(this, options);
    };
  });
  afterEach(() => {
    delete (proto as Partial<DialogProto>).showModal;
    delete (proto as Partial<DialogProto>).close;
    HTMLElement.prototype.focus = nativeFocus;
  });
}
