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

  function mount(ui: Parameters<typeof render>[0], target?: HTMLDivElement): HTMLDivElement {
    const host = target ?? document.body.appendChild(document.createElement('div'));
    dispose = render(ui, host);
    return host;
  }

  return { mount, unmount };
}

/** A pinned clock, so every DTE below is a fixed number and not a function of the test run. */
export const NOW = new Date(2026, 5, 13); // Sat 13 Jun 2026

/** A realistic ladder: the next few weeklies, then the monthlies. */
export const LADDER = ['2026-06-19', '2026-06-26', '2026-07-02', '2026-07-17', '2026-09-18'];

/** DTE from NOW, for reference: Jun 19 = 6, Jun 26 = 13, Jul 2 = 19, Jul 17 = 34, Sep 18 = 97. */

// ── DOM vocabulary — assert the contract, not the markup. ────────────────────
export const pill = (c: HTMLElement) => c.querySelector('.cpdp-pill') as HTMLButtonElement;

/** The pop-out is PORTALLED, so it is NOT under the host — look at the document. */
export const panel = () => document.body.querySelector('.cpdp-popout') as HTMLElement | null;

export const rows = () => [...document.body.querySelectorAll('.cpdp-row')] as HTMLElement[];

export const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

export const pills = () => [...document.body.querySelectorAll('.cpdp-pill')] as HTMLButtonElement[];

export const activeRow = () => document.body.querySelector('.cpdp-row[data-active]') as HTMLElement | null;

export const panels = () => document.body.querySelectorAll('.cpdp-popout');

export const keyOnDocument = (k: string) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
