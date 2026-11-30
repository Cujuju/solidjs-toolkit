import { afterEach } from 'vitest';
import { render } from 'solid-js/web';

export function createMount(afterCleanup?: () => void) {
  let dispose: (() => void) | null = null;

  function unmount(): void {
    dispose?.();
    dispose = null;
  }

  afterEach(() => {
    unmount();
    document.body.innerHTML = '';
    afterCleanup?.();
  });

  function mount(ui: Parameters<typeof render>[0]): HTMLDivElement {
    const host = document.createElement('div');
    document.body.appendChild(host);
    dispose = render(ui, host);
    return host;
  }

  return { mount, unmount };
}

export const panel = () => document.body.querySelector('.cpnp-popout') as HTMLElement | null;
export const buttonsIn = (el: ParentNode | null) =>
  (el ? [...el.querySelectorAll('.cpnp-btn')] : []) as HTMLButtonElement[];
export const anchorValue = (c: HTMLElement) =>
  c.querySelector('.cpnp-anchor [data-pos="value"], .cpnp-anchor [data-placeholder="true"]') as HTMLElement;
export const inputEl = () => document.body.querySelector('.cpnp-input') as HTMLInputElement | null;
export const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
export const key = (el: EventTarget, k: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
export const pointerDown = (el: EventTarget) =>
  el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }) as unknown as Event);
