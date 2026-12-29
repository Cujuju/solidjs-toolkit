import { onCleanup } from 'solid-js';

export function listenOutside(listener: (event: MouseEvent) => void) {
  if (typeof document === 'undefined') return;
  document.addEventListener('mousedown', listener, true);
  onCleanup(() => document.removeEventListener('mousedown', listener, true));
}

export function viewportSize() {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function observePlacement(el: HTMLElement, update: () => void) {
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
  observer?.observe(el);
  window.addEventListener('scroll', update, { capture: true, passive: true });
  window.addEventListener('resize', update);
  onCleanup(() => {
    observer?.disconnect();
    window.removeEventListener('scroll', update, true);
    window.removeEventListener('resize', update);
  });
}
