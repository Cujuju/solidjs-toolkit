import { describe, it, expect, vi } from 'vitest';
import { useTooltipTimers, renderTooltip, getTrigger, getPanel, fire } from './KvTooltip.dom.fixtures.js';

describe('KvTooltip (integration)', () => {
  useTooltipTimers();

  // ─── Wiring contract: helper handlers connected to correct events ───────

  it('non-interactive: trigger mouseenter shows panel; mouseleave hides immediately', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');
    fire(trigger, 'mousemove');
    expect(getPanel()).not.toBeNull();

    fire(trigger, 'mouseleave');
    expect(getPanel()).toBeNull();

    dispose();
  });

  it('interactive + hideOnPointerDown: a press inside the panel keeps it open', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      interactive: true,
      hideOnPointerDown: true,
    });
    const trigger = getTrigger(container);
    fire(trigger, 'mouseenter');
    fire(trigger, 'mousemove');
    const panel = getPanel()!;

    panel.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(getPanel()).not.toBeNull();

    // A press on the trigger itself still hides.
    trigger.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(getPanel()).toBeNull();
    dispose();
  });

  it('interactive: hide is debounced by default 100ms', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      interactive: true,
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');
    fire(trigger, 'mousemove');
    expect(getPanel()).not.toBeNull();

    fire(trigger, 'mouseleave');
    vi.advanceTimersByTime(99);
    expect(getPanel()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(getPanel()).toBeNull();

    dispose();
  });

  it('interactive: panel mouseenter cancels pending hide (the original bug, regression-locked)', () => {
    // Regression lock: pre-fix, trigger mouseleave unmounted the panel before the pointer reached it.
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      interactive: true,
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');
    fire(trigger, 'mousemove');
    fire(trigger, 'mouseleave');           // arm hide

    vi.advanceTimersByTime(50);            // mid-flight
    const panel = getPanel();
    expect(panel).not.toBeNull();          // proves: panel still in DOM during traversal

    fire(panel!, 'mouseenter');             // user crossed the gap → cancel hide

    vi.advanceTimersByTime(500);            // well past 100ms
    expect(getPanel()).not.toBeNull();      // still there, panel is reachable

    dispose();
  });

  it('interactive: hideDelayMs prop overrides the default', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      interactive: true,
      hideDelayMs: 50,
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');
    fire(trigger, 'mousemove');
    fire(trigger, 'mouseleave');
    vi.advanceTimersByTime(49);
    expect(getPanel()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(getPanel()).toBeNull();

    dispose();
  });

  // ─── CSS / JS contract: data-interactive matches the prop ───────────────

  it('data-interactive attribute matches the interactive prop (CSS / JS layer agreement)', () => {
    // styles.css keys pointer-events on [data-interactive="true"]; this locks the JS side so the
    // layers can't desync.

    // interactive=false (default): no attribute or attribute is undefined
    {
      const { dispose, container } = renderTooltip({
        entries: { Foo: 'Bar' },
        children: 'trigger',
      });
      fire(getTrigger(container), 'mouseenter');
      fire(getTrigger(container), 'mousemove');
      const panel = getPanel();
      expect(panel).not.toBeNull();
      expect(panel!.getAttribute('data-interactive')).toBeNull();
      dispose();
    }

    // interactive=true: attribute set to 'true'
    {
      const { dispose, container } = renderTooltip({
        entries: { Foo: 'Bar' },
        children: 'trigger',
        interactive: true,
      });
      fire(getTrigger(container), 'mouseenter');
      fire(getTrigger(container), 'mousemove');
      const panel = getPanel();
      expect(panel).not.toBeNull();
      expect(panel!.getAttribute('data-interactive')).toBe('true');
      dispose();
    }
  });

  // ─── Dismissal: pointerdown wiring ──────────────────────────────────────

  it('hideOnPointerDown: pointerdown on the trigger hides the panel', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      hideOnPointerDown: true,
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');
    expect(getPanel()).not.toBeNull();

    // Solid delegates pointerdown at the document, so the event must bubble.
    trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(getPanel()).toBeNull();

    dispose();
  });

  it('without hideOnPointerDown, pointerdown leaves the panel up (0.1.x behaviour)', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');
    trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(getPanel()).not.toBeNull();

    dispose();
  });

  // ─── Dismissal: scroll ──────────────────────────────────────────────────

  it('hideOnScroll: a scroll in a nested container dismisses the panel', () => {
    // `scroll` does not bubble out of a nested scroller — the capture-phase
    // window listener is what makes this case reachable at all.
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);

    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      hideOnScroll: true,
    });

    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()).not.toBeNull();

    scroller.dispatchEvent(new Event('scroll'));   // bubbles: false, on purpose
    expect(getPanel()).toBeNull();

    dispose();
    scroller.remove();
  });

  it('without hideOnScroll the panel survives a scroll (0.1.x behaviour)', () => {
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);

    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
    });

    fire(getTrigger(container), 'mouseenter');
    scroller.dispatchEvent(new Event('scroll'));
    expect(getPanel()).not.toBeNull();

    dispose();
    scroller.remove();
  });

  // ─── Disabled gate works through the helper ─────────────────────────────

  it('disabled prop suppresses panel even on trigger mouseenter', () => {
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      disabled: true,
    });

    fire(getTrigger(container), 'mouseenter');
    fire(getTrigger(container), 'mousemove');
    expect(getPanel()).toBeNull();

    dispose();
  });
});
