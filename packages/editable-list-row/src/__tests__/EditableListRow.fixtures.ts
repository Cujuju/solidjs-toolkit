import { beforeEach, afterEach } from 'vitest';

export function findRenameInput(): HTMLInputElement | null {
  return document.querySelector('[data-cuj-elr="rename-input"]');
}

export function findButtonByAriaLabel(label: string): HTMLButtonElement | null {
  return document.querySelector(`button[aria-label="${label}"]`);
}

export function findLabelButton(): HTMLButtonElement | null {
  return document.querySelector('[data-cuj-elr="label"]');
}

const MICROTASK_FLUSH_ROUNDS = 5;

export async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < MICROTASK_FLUSH_ROUNDS; i++) await Promise.resolve();
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export function setupRowTest(cleanup: () => void) {
  beforeEach(() => {
    // Default window.confirm to reject so the fallback path doesn't fire
    // any pending onDelete handlers under tests that don't explicitly opt
    // into confirm mocking.
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });
}
