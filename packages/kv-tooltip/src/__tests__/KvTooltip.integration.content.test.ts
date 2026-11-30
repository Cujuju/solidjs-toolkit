import { describe, it, expect, vi } from 'vitest';
import { createSignal, getOwner, onCleanup } from 'solid-js';
import { KvTooltip } from '../KvTooltip.js';
import { useTooltipTimers, renderTooltip, getTrigger, getPanel, fire } from './KvTooltip.dom.fixtures.js';

describe('KvTooltip (integration)', () => {
  useTooltipTimers();

  // ─── freezeOnShow: content + position held for the life of one show ──────

  it('freezeOnShow holds the entries captured at show time while a live source ticks', () => {
    const [quote, setQuote] = createSignal({ Bid: '1.00' });
    const { dispose, container } = renderTooltip({
      get entries() { return quote(); },
      children: 'trigger',
      freezeOnShow: true,
    });

    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()!.textContent).toContain('1.00');

    setQuote({ Bid: '2.00' });                       // source ticks under a stationary cursor
    expect(getPanel()!.textContent).toContain('1.00'); // held
    expect(getPanel()!.textContent).not.toContain('2.00');

    // Hiding releases the freeze; the next show captures the current value.
    fire(getTrigger(container), 'mouseleave');
    expect(getPanel()).toBeNull();
    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()!.textContent).toContain('2.00');

    dispose();
  });

  it('without freezeOnShow the panel still tracks a live entries source (0.1.0 behaviour)', () => {
    const [quote, setQuote] = createSignal({ Bid: '1.00' });
    const { dispose, container } = renderTooltip({
      get entries() { return quote(); },
      children: 'trigger',
    });

    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()!.textContent).toContain('1.00');

    setQuote({ Bid: '2.00' });
    expect(getPanel()!.textContent).toContain('2.00');

    dispose();
  });

  it('freezeOnShow keeps the held panel up when the live source empties mid-show', () => {
    // Visibility must be gated on the list the panel RENDERS, not the live one.
    const [quote, setQuote] = createSignal({ Bid: '412.18' });
    const { dispose, container } = renderTooltip({
      get entries() { return quote(); },
      children: 'trigger',
      freezeOnShow: true,
    });

    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()!.textContent).toContain('412.18');

    setQuote({ Bid: '' });   // cleared bid; showEmpty=false empties the live list
    expect(getPanel()).not.toBeNull();
    expect(getPanel()!.textContent).toContain('412.18');

    dispose();
  });

  it('freezeOnShow holds the cursor point captured at show time', () => {
    const OFFSET_X = 12;
    const OFFSET_Y = 16;
    const { dispose, container } = renderTooltip({
      entries: { Foo: 'Bar' },
      children: 'trigger',
      freezeOnShow: true,
    });
    const trigger = getTrigger(container);

    fire(trigger, 'mouseenter');  // clientX/Y = 100 (see `fire`)
    const frozenTop = getPanel()!.style.top;
    const frozenLeft = getPanel()!.style.left;
    expect(frozenLeft).toBe(`${100 + OFFSET_X}px`);
    expect(frozenTop).toBe(`${100 + OFFSET_Y}px`);

    // Move the cursor a long way — the panel must not follow.
    trigger.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 500, clientY: 400 }));
    expect(getPanel()!.style.left).toBe(frozenLeft);
    expect(getPanel()!.style.top).toBe(frozenTop);

    dispose();
  });
});

describe('KvTooltip extraContent ownership', () => {
  useTooltipTimers();

  it('builds extraContent once per show, owned, and disposes it on hide', () => {
    const SHOW_DELAY_MS = 600;
    const builds: Array<{ owned: boolean }> = [];
    let disposed = 0;
    // A JSX prop compiles to a getter like this: every read builds a new tree.
    const props = {
      entries: {},
      children: 'trigger',
      showDelayMs: SHOW_DELAY_MS,
      get extraContent() {
        builds.push({ owned: getOwner() !== null });
        if (getOwner()) onCleanup(() => { disposed += 1; });
        return 'prose';
      },
    } as Parameters<typeof KvTooltip>[0];
    const { dispose, container } = renderTooltip(props);
    const trigger = getTrigger(container);
    expect(builds).toEqual([]);

    // The delayed show fires from a timer, where nothing owns a new tree.
    fire(trigger, 'mouseenter');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(getPanel()?.textContent).toBe('prose');
    expect(builds).toEqual([{ owned: true }]);

    fire(trigger, 'mouseleave');
    expect(getPanel()).toBeNull();
    expect(disposed).toBe(1);
    expect(builds).toHaveLength(1);
    dispose();
  });

  it('shows no panel when extraContent resolves empty', () => {
    const { dispose, container } = renderTooltip({ entries: {}, children: 'trigger', extraContent: undefined });
    fire(getTrigger(container), 'mouseenter');
    expect(getPanel()).toBeNull();
    dispose();
  });
});
