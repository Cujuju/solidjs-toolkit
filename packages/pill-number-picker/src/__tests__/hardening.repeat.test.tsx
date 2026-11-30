import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { createMount, buttonsIn, click, pointerDown } from './picker.fixtures.js';
import { createPlainHarness } from './plainHarness.js';

const { mount } = createMount(vi.useRealTimers);
/** A pointer-generated click: `detail` is the click count, 0 only for keyboard/programmatic clicks. */
const pointerClick = (el: Element) =>
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
const pointerUp = (el: EventTarget) =>
  el.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }) as unknown as Event);

const plain = createPlainHarness(mount);

describe('auto-repeat', () => {
  it('releasing a hold does NOT add one extra step on top of it', () => {
    // `click` is dispatched after `pointerup`, so a held press produced N repeat steps
    // plus one more — overshooting the value the user was watching when they released.
    vi.useFakeTimers();
    const { host, changes } = plain({ initial: 5 });
    const inc = valueAt(buttonsIn(host), 0);
    pointerDown(inc);
    vi.advanceTimersByTime(400 + 60 * 2); // delay + two intervals => 3 ticks
    pointerUp(inc);
    pointerClick(inc);
    expect(changes).toEqual([6, 7, 8]);
  });

  it('a quick tap still steps exactly once — the click is the only step', () => {
    vi.useFakeTimers();
    const { host, changes } = plain({ initial: 5 });
    const inc = valueAt(buttonsIn(host), 0);
    pointerDown(inc);
    vi.advanceTimersByTime(50); // released well before the repeat threshold
    pointerUp(inc);
    pointerClick(inc);
    expect(changes).toEqual([6]);
  });

  it('going DISABLED mid-hold stops the repeat', () => {
    // Consumer disables without advancing the value; a disabled <button> gets no pointerup to stop the hold.
    vi.useFakeTimers();
    const changes: number[] = [];
    const [disabled, setDisabled] = createSignal(false);
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        disabled={disabled()}
        onChange={(n) => { changes.push(n); setDisabled(true); }}
        min={1}
        max={100}
      />
    ));
    pointerDown(valueAt(buttonsIn(host), 0));
    vi.advanceTimersByTime(400); // first tick: publishes 6, consumer disables
    expect(changes).toEqual([6]);
    vi.advanceTimersByTime(5000); // no pointerup will ever arrive
    expect(changes, 'the repeat outlived the enabled state').toEqual([6]);
  });

  it('a hold refused at a bound ends its timer chain', () => {
    // A refused tick stopped the repeat, then the tick re-armed itself anyway.
    vi.useFakeTimers();
    const changes: number[] = [];
    const [v, setV] = createSignal(4);
    const host = mount(() => (
      <PillNumberPicker value={v()} onChange={(n) => { changes.push(n); setV(n); }} min={1} max={5} />
    ));
    pointerDown(valueAt(buttonsIn(host), 0));
    vi.advanceTimersByTime(400 + 60 * 3); // tick 1 reaches max, tick 2 is refused
    expect(changes).toEqual([5]);
    expect(vi.getTimerCount(), 'a refused hold left a timer armed').toBe(0);
    setV(1);
    vi.advanceTimersByTime(5000); // still no pointerup
    expect(changes, 'a dead hold published after the value was lowered').toEqual([5]);
  });
});
const pointerLeave = (el: EventTarget) =>
  el.dispatchEvent(new MouseEvent('pointerleave', { bubbles: false }) as unknown as Event);
const pointerCancel = (el: EventTarget) =>
  el.dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }) as unknown as Event);

describe('auto-repeat — an abandoned hold leaves no latch behind', () => {
  // Dragging off the button (or a cancelled pointer) produces NO click, so the "swallow the
  // release click" flag must not survive into the next activation — a keyboard Enter/Space.
  for (const [name, abandon] of [['pointerleave', pointerLeave], ['pointercancel', pointerCancel]] as const) {
    it(`a hold ended by ${name} does not swallow the next keyboard click`, () => {
      vi.useFakeTimers();
      const { host, changes } = plain({ initial: 5 });
      const inc = valueAt(buttonsIn(host), 0);
      pointerDown(inc);
      vi.advanceTimersByTime(400); // one repeat tick => 6
      abandon(inc);
      click(inc); // keyboard activation: a click with no pointerdown before it
      expect(changes).toEqual([6, 7]);
    });
  }
});

// ── Round 3 ────────────────────────────────────────────────────────────────

describe('auto-repeat — the release click is recognised at the click', () => {
  it('touch order (pointerup → pointerleave → click) still swallows the release click', () => {
    vi.useFakeTimers();
    const { host, changes } = plain({ initial: 5 });
    const inc = valueAt(buttonsIn(host), 0);
    pointerDown(inc);
    vi.advanceTimersByTime(400); // one repeat tick => 6
    pointerUp(inc);
    pointerLeave(inc);
    pointerClick(inc);
    expect(changes).toEqual([6]);
  });

  it('a hold stopped by going disabled does not swallow a keyboard click after re-enable', () => {
    vi.useFakeTimers();
    const changes: number[] = [];
    const [disabled, setDisabled] = createSignal(false);
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        disabled={disabled()}
        onChange={(n) => { changes.push(n); setDisabled(true); }}
        min={1}
        max={100}
      />
    ));
    const inc = valueAt(buttonsIn(host), 0);
    pointerDown(inc);
    vi.advanceTimersByTime(400); // publishes 6, consumer disables; no click will follow
    setDisabled(false);
    click(inc); // keyboard activation
    expect(changes).toEqual([6, 6]);
  });
});
