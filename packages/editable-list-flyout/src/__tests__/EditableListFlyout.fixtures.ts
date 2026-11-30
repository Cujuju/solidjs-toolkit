import { vi, beforeEach, afterEach } from 'vitest';

// jsdom popover API stubs — same shape as anchored-popover package.
const originalMatches = HTMLElement.prototype.matches;

function installPopoverStubs(): void {
  let popoverOpen = false;
  const showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpen = true;
  });
  const hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpen = false;
  });
  HTMLElement.prototype.matches = function (selectors: string): boolean {
    if (selectors === ':popover-open') return popoverOpen;
    return originalMatches.call(this, selectors);
  };
  (HTMLElement.prototype as HTMLElement & { showPopover: () => void }).showPopover = showPopover;
  (HTMLElement.prototype as HTMLElement & { hidePopover: () => void }).hidePopover = hidePopover;
}

function uninstallPopoverStubs(): void {
  HTMLElement.prototype.matches = originalMatches;
  delete (HTMLElement.prototype as Partial<HTMLElement & { showPopover: unknown; hidePopover: unknown }>).showPopover;
  delete (HTMLElement.prototype as Partial<HTMLElement & { showPopover: unknown; hidePopover: unknown }>).hidePopover;
}

export function makeAnchor(): HTMLElement {
  const el = document.createElement('button');
  el.getBoundingClientRect = () =>
    ({ top: 100, left: 50, right: 150, bottom: 130, width: 100, height: 30, x: 50, y: 100, toJSON: () => ({}) } as DOMRect);
  document.body.appendChild(el);
  return el;
}

export function findRows(): HTMLElement[] {
  return Array.from(document.querySelectorAll('[data-cuj-elr="row"]')) as HTMLElement[];
}

export function findRowByName(name: string): HTMLElement | undefined {
  return findRows().find(
    (row) => row.querySelector('[data-cuj-elr="label-text"]')?.textContent === name,
  );
}

export function findLabelInRow(row: HTMLElement): HTMLButtonElement | null {
  return row.querySelector('[data-cuj-elr="label"]');
}

export function findAddButton(): HTMLButtonElement | null {
  return document.querySelector('[data-cuj-elf="add-button"]');
}

export function findAddInput(): HTMLInputElement | null {
  return document.querySelector('[data-cuj-elf="add-input"]');
}

export function setupPopoverTest(cleanup: () => void) {
  beforeEach(() => {
    installPopoverStubs();
    Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 768, configurable: true });
  });

  afterEach(() => {
    cleanup();
    uninstallPopoverStubs();
    document.body.innerHTML = '';
  });
}
