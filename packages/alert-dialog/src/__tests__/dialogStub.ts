import { afterEach, beforeEach, vi } from 'vitest';

// jsdom has no showModal/close. A STUB of the platform behaviour AlertDialog relies on: the `open`
// attribute, a `close` event (dispatched synchronously, where browsers queue it), and Esc's `cancel`.

type DialogProto = HTMLDialogElement & { showModal: () => void; close: () => void };
const proto = HTMLDialogElement.prototype as DialogProto;

export const showModal = vi.fn(function (this: HTMLDialogElement) {
  if (this.open) throw new DOMException('Dialog is already open', 'InvalidStateError');
  this.setAttribute('open', '');
});

export const close = vi.fn(function (this: HTMLDialogElement) {
  if (!this.open) return;
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
});

/** The platform's Esc on a modal dialog: a cancelable `cancel`, then a close unless prevented. */
export function pressEscape(dialog: HTMLDialogElement): void {
  const cancel = new Event('cancel', { cancelable: true });
  if (dialog.dispatchEvent(cancel)) dialog.close();
}

export function installDialogStub(): void {
  beforeEach(() => {
    showModal.mockClear();
    close.mockClear();
    proto.showModal = showModal;
    proto.close = close;
  });
  afterEach(() => {
    delete (proto as Partial<DialogProto>).showModal;
    delete (proto as Partial<DialogProto>).close;
  });
}
