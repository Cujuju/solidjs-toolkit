import { render } from 'solid-js/web';
import { type JSX } from 'solid-js';
import { vi } from 'vitest';
import { getTrigger, renderTooltip } from './KvTooltip.dom.fixtures.js';

/**
 * Platform contract (`popover="hint"`). jsdom has no Popover API, so this tests OUR side: the
 * degraded path, the `toggle` demote handler, and Escape consumption. Platform behaviour is e2e.
 */

/** The private identity marker every panel carries; see `_internal/topLayer.ts`. */
export const PANEL_ATTRIBUTE = 'data-ckv-tooltip-panel';

export function mount(component: () => JSX.Element): () => void {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(component, container);
  return () => {
    dispose();
    container.remove();
  };
}

/** Mount the hover wrapper and hand back its trigger `<span>`. */
export function mountWrapper(): { trigger: HTMLElement; dispose: () => void } {
  const { container, dispose } = renderTooltip({ entries: { Bid: '1.00' }, children: 'trigger' });
  return { trigger: getTrigger(container), dispose };
}

export function getPanel(): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[${PANEL_ATTRIBUTE}]`);
}

export function resetTooltipPlatform() {
  vi.restoreAllMocks();
  document.querySelectorAll(`[${PANEL_ATTRIBUTE}]`).forEach((el) => el.remove());
}
