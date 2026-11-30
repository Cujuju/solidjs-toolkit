import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'solid-js/web';
import { createComponent, createSignal } from 'solid-js';
import { KvTooltip } from '../KvTooltip.js';
import AnchoredPopover from '../../../anchored-popover/src/AnchoredPopover.js';
import { PANEL_ATTRIBUTE, mount, mountWrapper, getPanel, resetTooltipPlatform } from './KvTooltip.platform.fixtures.js';
import { fire } from './KvTooltip.dom.fixtures.js';

afterEach(resetTooltipPlatform);

describe('Escape (the layering contract)', () => {
  function pressEscape(): boolean {
    const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.dispatchEvent(e);
    return e.defaultPrevented;
  }

  it('marks the key CONSUMED when it actually hid a visible panel', () => {
    // The shown tooltip tops the shared Escape stack, so it hides alone and the menu
        // survives. AnchoredPopover needs the Popover API; stubbed for this case only.
    const proto = HTMLElement.prototype as Partial<Record<'showPopover' | 'hidePopover', () => void>>;
    proto.showPopover = () => {};
    proto.hidePopover = () => {};
    const originalMatches = HTMLElement.prototype.matches;
    HTMLElement.prototype.matches = function (this: HTMLElement, selectors: string): boolean {
      return selectors === ':popover-open' ? false : originalMatches.call(this, selectors);
    };
    const cleanups: Array<() => void> = [];
    try {
      const menuDismiss = vi.fn();
      const menuAnchor = document.createElement('button');
      document.body.appendChild(menuAnchor);
      cleanups.push(() => menuAnchor.remove());
      cleanups.push(mount(() =>
        createComponent(AnchoredPopover, {
          open: () => true,
          anchor: () => menuAnchor,
          onDismiss: menuDismiss,
          get children() {
            return 'menu';
          },
        }),
      ));
      const { trigger, dispose } = mountWrapper();
      cleanups.push(dispose);

      fire(trigger, 'mouseenter');
      expect(getPanel()).not.toBeNull();

      expect(pressEscape()).toBe(true);
      expect(getPanel()).toBeNull();
      expect(menuDismiss, 'one Escape closed the menu under the tooltip too').not.toHaveBeenCalled();
    } finally {
      while (cleanups.length) cleanups.pop()!();
      delete proto.showPopover;
      delete proto.hidePopover;
      HTMLElement.prototype.matches = originalMatches;
    }
  });

  it('leaves the key alone when there is no visible panel', () => {
    // The listener exists only while a panel does. An Escape swallowed by a
    // tooltip that is not on screen would silently eat the menu's dismissal.
    const { dispose } = mountWrapper();

    expect(pressEscape()).toBe(false);

    dispose();
  });

  it('leaves the key alone when the panel was withdrawn mid-show (disabled flipped)', () => {
    // The panel unmounts without a hover-intent hide, so `visible` alone is
    // not proof that anything is on screen.
    const [disabled, setDisabled] = createSignal(false);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const dispose = render(
      () =>
        createComponent(KvTooltip, {
          entries: { Bid: '1.00' },
          get disabled() { return disabled(); },
          children: 'trigger',
        }),
      container,
    );
    const trigger = container.querySelector('span')!;

    fire(trigger, 'mouseenter');
    expect(getPanel()).not.toBeNull();

    setDisabled(true);
    expect(getPanel()).toBeNull();
    expect(pressEscape()).toBe(false);

    dispose();
    container.remove();
  });
});
