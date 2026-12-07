/** The focused element to return to later, or `null` on SSR or when nothing but `body` has focus. */
export function focusedElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const el = document.activeElement;
  return el instanceof HTMLElement && el !== document.body ? el : null;
}

/** Focus `el` again if it is still in the document; a removed trigger is skipped. */
export function restoreFocus(el: HTMLElement | null): void {
  if (el?.isConnected) el.focus();
}
