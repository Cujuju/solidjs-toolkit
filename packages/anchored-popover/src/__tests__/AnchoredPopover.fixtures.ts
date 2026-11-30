import { vi, beforeEach, afterEach } from 'vitest';

// jsdom lacks the Popover API; per-test stubs count showPopover/hidePopover calls and
// control `:popover-open`.

export interface PopoverStub {
  showPopover: ReturnType<typeof vi.fn>;
  hidePopover: ReturnType<typeof vi.fn>;
  /** Toggle whether `element.matches(':popover-open')` returns true. */
  setOpen: (open: boolean) => void;
}

const originalMatches = HTMLElement.prototype.matches;

function installPopoverStubs(): PopoverStub {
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

  return {
    showPopover,
    hidePopover,
    setOpen(open) {
      popoverOpen = open;
    },
  };
}

function uninstallPopoverStubs(): void {
  HTMLElement.prototype.matches = originalMatches;
  delete (HTMLElement.prototype as Partial<HTMLElement & { showPopover: unknown; hidePopover: unknown }>).showPopover;
  delete (HTMLElement.prototype as Partial<HTMLElement & { showPopover: unknown; hidePopover: unknown }>).hidePopover;
}

export function findPopoverElement(): HTMLElement {
  const el = document.querySelector('[popover]');
  if (!el) throw new Error('popover element not found in DOM');
  return el as HTMLElement;
}

export function makeAnchor(rect: Partial<DOMRect> = {}): HTMLElement {
  const el = document.createElement('div');
  const full: DOMRect = {
    top: rect.top ?? 100,
    left: rect.left ?? 50,
    right: rect.right ?? 150,
    bottom: rect.bottom ?? 130,
    width: rect.width ?? 100,
    height: rect.height ?? 30,
    x: rect.left ?? 50,
    y: rect.top ?? 100,
    toJSON: () => ({}),
  };
  el.getBoundingClientRect = () => full;
  document.body.appendChild(el);
  return el;
}

export function nextFrame(): Promise<void> {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

export function setupPopoverTest(cleanup: () => void, onInstall?: (stubs: PopoverStub) => void) {
  beforeEach(() => {
    const stubs = installPopoverStubs();
    onInstall?.(stubs);
    Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 768, configurable: true });
  });

  afterEach(() => {
    cleanup();
    uninstallPopoverStubs();
    document.body.innerHTML = '';
  });
}
