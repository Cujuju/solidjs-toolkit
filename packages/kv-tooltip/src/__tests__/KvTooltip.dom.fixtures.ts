import { beforeEach, afterEach, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createComponent } from 'solid-js';
import { KvTooltip } from '../KvTooltip.js';

export function renderTooltip(props: Parameters<typeof KvTooltip>[0]): {
  dispose: () => void;
  container: HTMLDivElement;
} {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(() => createComponent(KvTooltip, props), container);
  return {
    dispose: () => {
      dispose();
      container.remove();
    },
    container,
  };
}

export function getTrigger(container: HTMLElement): HTMLElement {
  const trigger = container.querySelector('span');
  if (!trigger) throw new Error('expected wrapper <span> trigger');
  return trigger;
}

export function getPanel(): HTMLElement | null {
  return document.querySelector('.ckv-panel');
}

export function fire(el: EventTarget, type: 'mouseenter' | 'mouseleave' | 'mousemove'): void {
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 100, clientY: 100 }));
}

export function useTooltipTimers() {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('.ckv-panel').forEach((el) => el.remove());
  });
}
