import { describe, it, expect, vi, afterEach } from 'vitest';
import { createComponent } from 'solid-js';
import { KvTooltipPanel } from '../KvTooltipPanel.js';
import { isTopLayerSurfaceOpen } from '../_internal/topLayer.js';
import { PANEL_ATTRIBUTE, mount, mountWrapper, getPanel, resetTooltipPlatform } from './KvTooltip.platform.fixtures.js';
import { fire } from './KvTooltip.dom.fixtures.js';

/** The popover type the component promotes with. Mirrored, not imported: the
 *  component's constant is internal, and a test that imported it could not
 *  catch a change to it. */
const EXPECTED_POPOVER_TYPE = 'hint';

function requirePanel(): HTMLElement {
  const panel = getPanel();
  if (!panel) throw new Error('expected a mounted tooltip panel');
  return panel;
}

/** jsdom lacks `ToggleEvent` and `newState` is readonly on the real one, so it's defined on a plain `Event`. */
function toggleEvent(newState: string): Event {
  const e = new Event('toggle');
  Object.defineProperty(e, 'newState', { value: newState });
  return e;
}

/** Let the ref's `queueMicrotask` promotion attempt run before asserting. */
async function afterPromotionAttempt(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

afterEach(resetTooltipPlatform);

describe('degraded path (no Popover API — the jsdom case, and every old engine)', () => {
  it('renders the entries and leaves NO popover attribute behind', async () => {
    // `[popover]:not(:popover-open)` is `display: none`, so the attribute is written only around a
    // successful `showPopover()`.
    expect(typeof (document.createElement('div') as HTMLElement).showPopover).not.toBe('function');

    const dispose = mount(() =>
      createComponent(KvTooltipPanel, { entries: { Bid: '412.18' }, x: 10, y: 10 }),
    );
    await afterPromotionAttempt();

    const panel = requirePanel();
    expect(panel.hasAttribute('popover')).toBe(false);
    expect(panel.textContent).toContain('412.18');
    dispose();
  });

  it('the hover wrapper shows and hides normally without a Popover API', async () => {
    const { trigger, dispose } = mountWrapper();

    fire(trigger, 'mouseenter');
    await afterPromotionAttempt();
    expect(getPanel()).not.toBeNull();
    expect(getPanel()!.hasAttribute('popover')).toBe(false);

    fire(trigger, 'mouseleave');
    expect(getPanel()).toBeNull();

    dispose();
  });
});

describe('the toggle handler (platform dismissal)', () => {
  /** Mount a controlled panel and set the attribute a successful promotion would leave; jsdom can't promote. */
  function mountPromotedPanel(): {
    panel: HTMLElement;
    onPlatformDismiss: ReturnType<typeof vi.fn>;
    dispose: () => void;
  } {
    const onPlatformDismiss = vi.fn();
    const dispose = mount(() =>
      createComponent(KvTooltipPanel, {
        entries: { Bid: '412.18' },
        x: 10,
        y: 10,
        onPlatformDismiss,
      }),
    );
    const panel = requirePanel();
    panel.setAttribute('popover', EXPECTED_POPOVER_TYPE);
    return { panel, onPlatformDismiss, dispose };
  }

  it("newState 'closed' demotes the panel and notifies the owner exactly once", () => {
    const { panel, onPlatformDismiss, dispose } = mountPromotedPanel();

    panel.dispatchEvent(toggleEvent('closed'));

    // DEMOTED, not hidden: the element falls back to the 0.5.x fixed/z-index
    // box. Painted under a menu is a degradation; mounted-but-invisible is a
    // lie about state.
    expect(panel.hasAttribute('popover')).toBe(false);
    expect(panel.isConnected).toBe(true);
    expect(onPlatformDismiss).toHaveBeenCalledTimes(1);

    dispose();
  });

  it("newState 'open' is ignored entirely", () => {
    const { panel, onPlatformDismiss, dispose } = mountPromotedPanel();

    panel.dispatchEvent(toggleEvent('open'));

    expect(panel.getAttribute('popover')).toBe(EXPECTED_POPOVER_TYPE);
    expect(onPlatformDismiss).not.toHaveBeenCalled();

    dispose();
  });

  it('re-reads the element instead of trusting the event: a still-open popover is NOT demoted', () => {
    // `toggle` is queued, so close+reopen can arrive as one event. jsdom can't express
    // `:popover-open`, so the selector answer is stubbed.
    const { panel, onPlatformDismiss, dispose } = mountPromotedPanel();
    const matches = vi
      .spyOn(panel, 'matches')
      .mockImplementation((selector: string) => selector === ':popover-open');

    panel.dispatchEvent(toggleEvent('closed'));

    expect(matches).toHaveBeenCalledWith(':popover-open');
    expect(panel.getAttribute('popover')).toBe(EXPECTED_POPOVER_TYPE);
    expect(onPlatformDismiss).not.toHaveBeenCalled();

    dispose();
  });

  it('an engine that cannot parse :popover-open is treated as "not open"', () => {
    // Such an engine has nothing in the top layer, so demoting is safe. Simulated: newer jsdom parses it.
    const { panel, onPlatformDismiss, dispose } = mountPromotedPanel();
    const matches = vi.spyOn(panel, 'matches').mockImplementation((selector: string) => {
      if (selector === ':popover-open') throw new SyntaxError(`'${selector}' is not a valid selector`);
      return false;
    });

    panel.dispatchEvent(toggleEvent('closed'));

    expect(matches).toHaveBeenCalledWith(':popover-open');
    expect(panel.hasAttribute('popover')).toBe(false);
    expect(onPlatformDismiss).toHaveBeenCalledTimes(1);

    dispose();
  });

  it('a repeated close notifies again — de-duplication is the OWNER\'s job', () => {
    // Pins current behaviour: no "already dismissed" memory, so a second close calls back again.
    // Both consumers are idempotent.
    const { panel, onPlatformDismiss, dispose } = mountPromotedPanel();

    panel.dispatchEvent(toggleEvent('closed'));
    panel.dispatchEvent(toggleEvent('closed'));

    expect(onPlatformDismiss).toHaveBeenCalledTimes(2);
    expect(panel.hasAttribute('popover')).toBe(false);

    dispose();
  });

  it('the wrapper resyncs: a platform close UNMOUNTS the panel', () => {
    // Wrapper passes `hideNow`; otherwise `visible()` stays true and the next hover is a no-op.
    const { trigger, dispose } = mountWrapper();

    fire(trigger, 'mouseenter');
    const panel = requirePanel();
    panel.setAttribute('popover', EXPECTED_POPOVER_TYPE);

    panel.dispatchEvent(toggleEvent('closed'));
    expect(getPanel()).toBeNull();

    dispose();
  });
});

describe('the top-layer probe excludes our own panels', () => {
  it('queries with a :not([data-ckv-tooltip-panel]) exclusion', () => {
    // 0.6.0 bug: our promoted panel matched `[popover]:popover-open`, so tooltips suppressed each
    // other. jsdom can't parse it; lock the issued query (behaviour is e2e).
    const spy = vi.spyOn(document, 'querySelector').mockReturnValue(null);

    isTopLayerSurfaceOpen();

    expect(spy).toHaveBeenCalledTimes(1);
    const selector = spy.mock.calls[0]![0] as string;
    expect(selector).toContain(':popover-open');
    expect(selector).toContain(`:not([${PANEL_ATTRIBUTE}])`);
  });
});
