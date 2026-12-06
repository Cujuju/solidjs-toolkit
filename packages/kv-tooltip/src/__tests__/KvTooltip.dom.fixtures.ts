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

function captureFlag(options?: boolean | EventListenerOptions): boolean {
  if (typeof options === 'boolean') return options;
  return Boolean(options?.capture);
}

/** Tracks live `window` listeners by exact (type, listener, capture) tuple. */
export function trackWindowListeners() {
  const active: Array<{
    type: string;
    listener: EventListenerOrEventListenerObject;
    capture: boolean;
  }> = [];
  const origAdd = window.addEventListener.bind(window);
  const origRemove = window.removeEventListener.bind(window);

  const addSpy = vi
    .spyOn(window, 'addEventListener')
    .mockImplementation((type, listener, options) => {
      if (listener) {
        const capture = captureFlag(options);
        const exists = active.some(
          (e) => e.type === type && e.listener === listener && e.capture === capture,
        );
        if (!exists) active.push({ type, listener, capture });
      }
      origAdd(type, listener, options);
    });

  const removeSpy = vi
    .spyOn(window, 'removeEventListener')
    .mockImplementation((type, listener, options) => {
      if (listener) {
        const capture = captureFlag(options);
        const idx = active.findIndex(
          (e) => e.type === type && e.listener === listener && e.capture === capture,
        );
        if (idx !== -1) active.splice(idx, 1);
      }
      origRemove(type, listener, options);
    });

  return {
    count: (type: string) => active.filter((e) => e.type === type).length,
    addCalls: (type: string) => addSpy.mock.calls.filter(([t]) => t === type).length,
    removeCalls: (type: string) => removeSpy.mock.calls.filter(([t]) => t === type).length,
    restore: () => {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    },
  };
}
