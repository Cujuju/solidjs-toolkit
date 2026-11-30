import { afterEach, vi } from 'vitest';
import { cleanup } from '@solidjs/testing-library';

export const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
];

/** The trigger button — the first (and only) child rendered inline. */
export function trigger(container: HTMLElement): HTMLButtonElement {
  const el = container.querySelector<HTMLButtonElement>('.cujuju-cf-trigger');
  if (!el) throw new Error('expected a trigger button');
  return el;
}

/** Portal'd panel lives on document.body, outside the render container. */
export function panel(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[role="dialog"]');
}

export function chips(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('.ctc-chip')];
}

export function setupChipFlyoutTest() {
  // Dispose each render, then hard-clear the body: ChipFlyout Portals its panel to
  // `document.body`, and a leftover contaminates the global lookups below.
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });
}
