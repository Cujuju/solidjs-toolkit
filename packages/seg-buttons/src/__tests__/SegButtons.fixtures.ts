import { afterEach } from 'vitest';
import { render } from 'solid-js/web';

export function createMount() {
  let dispose: (() => void) | null = null;

  function unmount(): void {
    dispose?.();
    dispose = null;
  }

  afterEach(() => {
    unmount();
    document.body.innerHTML = '';
  });

  function mount(ui: Parameters<typeof render>[0]): HTMLDivElement {
    const host = document.createElement('div');
    document.body.appendChild(host);
    dispose = render(ui, host);
    return host;
  }

  return { mount, unmount };
}

export const buttons = (c: HTMLElement): HTMLButtonElement[] =>
  [...c.querySelectorAll('.csb-btn')] as HTMLButtonElement[];
export const key = (el: EventTarget, k: string): boolean =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
