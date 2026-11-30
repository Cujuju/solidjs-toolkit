import { type FlyoutOption, Flyout } from '../Flyout.js';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { beforeEach, afterEach } from 'vitest';

const originalMatches = HTMLElement.prototype.matches;

function installPopoverStubs(): { setOpen: (open: boolean) => void } {
  let popoverOpen = false;
  HTMLElement.prototype.matches = function (selectors: string): boolean {
    if (selectors === ':popover-open') return popoverOpen;
    return originalMatches.call(this, selectors);
  };
  (HTMLElement.prototype as HTMLElement & { showPopover: () => void }).showPopover = function () {
    popoverOpen = true;
  };
  (HTMLElement.prototype as HTMLElement & { hidePopover: () => void }).hidePopover = function () {
    popoverOpen = false;
  };
  return { setOpen: (open) => { popoverOpen = open; } };
}

function uninstallPopoverStubs(): void {
  HTMLElement.prototype.matches = originalMatches;
  delete (HTMLElement.prototype as Partial<HTMLElement & { showPopover: unknown; hidePopover: unknown }>).showPopover;
  delete (HTMLElement.prototype as Partial<HTMLElement & { showPopover: unknown; hidePopover: unknown }>).hidePopover;
}

export const FRUITS: FlyoutOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'date', label: 'Date', disabled: true },
  { value: 'elderberry', label: 'Elderberry' },
];

interface RenderArgs {
  options?: FlyoutOption[];
  initialValue?: string;
  placeholder?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  surface?: 'glass' | 'plain';
  title?: string;
}

export async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

export function createRenderSelect(registerDispose: (dispose: () => void) => void) {
  function renderSelect(args: RenderArgs = {}): {
    getValue: () => string;
    getTrigger: () => HTMLButtonElement;
    getOptions: () => HTMLButtonElement[];
  } {
    const [value, setValue] = createSignal(args.initialValue ?? '');
    const dispose = render(
      () => (
        <Flyout
          options={args.options ?? FRUITS}
          value={value()}
          onChange={(v) => {
            setValue(v);
            args.onChange?.(v);
          }}
          placeholder={args.placeholder}
          disabled={args.disabled}
          ariaLabel="Fruit picker"
          surface={args.surface}
          title={args.title}
        />
      ),
      document.body,
    );
    registerDispose(dispose);
    return {
      getValue: () => value(),
      getTrigger: () => document.querySelector<HTMLButtonElement>('[role="combobox"]')!,
      getOptions: () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]')),
    };
  }

  return renderSelect;
}

export function setupFlyoutTest(cleanup: () => void) {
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
