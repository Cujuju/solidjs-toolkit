import { onCleanup } from 'solid-js';

export function observeSizes(elements: Element[], draw: () => void) {
  if (typeof ResizeObserver === 'undefined') {
    draw();
    return;
  }
  const observer = new ResizeObserver(draw);
  for (const element of elements) observer.observe(element);
  onCleanup(() => observer.disconnect());
}

export async function copyText(text: string) {
  if (!navigator.clipboard) throw new Error('Clipboard unavailable. Select the full regex to copy it.');
  await navigator.clipboard.writeText(text);
}

export const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
