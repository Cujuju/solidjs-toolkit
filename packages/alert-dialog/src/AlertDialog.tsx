import { children, createEffect, createSignal, createUniqueId, onCleanup, Show, type JSX } from 'solid-js';
import { focusedElement, restoreFocus } from './_internal/focus.js';

const DEFAULT_CONFIRM_LABEL = 'Confirm';
const DEFAULT_CANCEL_LABEL = 'Cancel';

export interface AlertDialogProps {
  /** Caller-controlled visibility. */
  open: boolean;
  /** Called with `false` on Esc, Cancel, or a settled confirm. Set `open` from it. */
  onOpenChange: (open: boolean) => void;
  /** Heading; labels the dialog via `aria-labelledby`. */
  title: JSX.Element;
  /** Consequence text; describes the dialog via `aria-describedby` when rendered. */
  description?: JSX.Element;
  /** Confirm button content. Default `'Confirm'`. */
  confirmLabel?: JSX.Element;
  /** Cancel button content. Default `'Cancel'`. */
  cancelLabel?: JSX.Element;
  /** Paints the confirm button with the danger token. */
  destructive?: boolean;
  /**
   * Runs on confirm. A returned promise holds the dialog open and pending until it settles:
   * resolve closes, reject keeps it open. Without `onConfirm`, confirm just closes.
   */
  onConfirm?: () => void | PromiseLike<unknown>;
  /** Receives an `onConfirm` rejection; the handler set at confirm time gets it. Omitted, it is rethrown. */
  onConfirmError?: (error: unknown) => void;
  /** Extra classes on the `<dialog>`. */
  class?: string;
}

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as PromiseLike<unknown> | undefined)?.then === 'function';

// Solid renders nothing visible for these; they must not wire `aria-describedby` to an empty node.
const isRendered = (node: JSX.Element): boolean =>
  Array.isArray(node)
    ? node.some(isRendered)
    : node !== undefined && node !== null && typeof node !== 'boolean' && node !== '';

/**
 * Modal confirmation for destructive or irreversible actions, on native `<dialog>` + `showModal()`:
 * the platform supplies the top layer, inert background, focus containment and Esc. Initial
 * focus lands on Cancel; a backdrop click does nothing.
 */
export function AlertDialog(props: AlertDialogProps): JSX.Element {
  const titleId = createUniqueId();
  const descriptionId = createUniqueId();
  // Read once: each read of a JSX prop builds a new tree.
  const title = children(() => props.title);
  const description = children(() => props.description);
  const confirmLabel = children(() => props.confirmLabel ?? DEFAULT_CONFIRM_LABEL);
  const cancelLabel = children(() => props.cancelLabel ?? DEFAULT_CANCEL_LABEL);
  const [pending, setPending] = createSignal(false);

  let dialog: HTMLDialogElement | undefined;
  let cancelButton: HTMLButtonElement | undefined;
  let returnFocusTo: HTMLElement | null = null;
  // Bumped on every close, so a confirm settling after it neither closes nor clears a later pending.
  let session = 0;
  let disposed = false;

  const show = (): void => {
    if (!dialog || dialog.open) return;
    returnFocusTo = focusedElement();
    dialog.showModal();
    cancelButton?.focus();
  };

  const hide = (): void => {
    session++;
    setPending(false);
    if (dialog?.open) dialog.close();
    restoreFocus(returnFocusTo);
    returnFocusTo = null;
  };

  createEffect(() => (props.open ? show() : hide()));
  onCleanup(() => {
    disposed = true;
    session++;
    // Cleanup runs before Solid detaches the node. Leave the top layer first: an open modal makes the trigger inert.
    if (dialog?.open) dialog.close();
    restoreFocus(returnFocusTo);
    returnFocusTo = null;
  });

  const requestClose = (): void => {
    if (!pending()) props.onOpenChange(false);
  };

  const confirm = (): void => {
    if (pending()) return;
    const current = session;
    // Captured now, so a later session's handler never receives this run's error.
    const onConfirmError = props.onConfirmError;
    const result = props.onConfirm?.();
    // False when onConfirm closed the dialog itself before returning.
    const owned = current === session;
    if (!isPromiseLike(result)) {
      if (owned) props.onOpenChange(false);
      return;
    }
    if (owned) setPending(true);
    result.then(
      () => {
        if (current !== session) return;
        setPending(false);
        props.onOpenChange(false);
      },
      (error: unknown) => {
        if (current === session) setPending(false);
        if (!onConfirmError) throw error;
        onConfirmError(error);
      },
    );
  };

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={isRendered(description()) ? descriptionId : undefined}
      aria-busy={pending() ? 'true' : undefined}
      class={`glass-menu cujuju-alert-dialog${props.class ? ` ${props.class}` : ''}`}
      onCancel={(event) => {
        // Esc: the caller owns `open`, so the platform must not close it behind their back.
        event.preventDefault();
        requestClose();
      }}
      onClose={() => {
        // A forced close request; resync the caller. `close` is queued, so skip one a reopen or unmount superseded.
        if (!disposed && props.open && !dialog?.open) props.onOpenChange(false);
      }}
    >
      <h2 id={titleId} class="cujuju-alert-dialog-title">
        {title()}
      </h2>
      <Show when={isRendered(description())}>
        <div id={descriptionId} class="cujuju-alert-dialog-description">
          {description()}
        </div>
      </Show>
      <div class="cujuju-alert-dialog-actions">
        {/* aria-disabled, not disabled: a disabled button drops focus out of the dialog. */}
        <button
          ref={cancelButton}
          type="button"
          class="cujuju-alert-dialog-button cujuju-alert-dialog-cancel"
          aria-disabled={pending() ? 'true' : undefined}
          onClick={requestClose}
        >
          {cancelLabel()}
        </button>
        <button
          type="button"
          class="cujuju-alert-dialog-button cujuju-alert-dialog-confirm"
          data-destructive={props.destructive ? '' : undefined}
          data-pending={pending() ? '' : undefined}
          aria-disabled={pending() ? 'true' : undefined}
          onClick={confirm}
        >
          {confirmLabel()}
        </button>
      </div>
    </dialog>
  );
}
