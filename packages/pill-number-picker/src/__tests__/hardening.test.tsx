/**
 * Hardening — paths where ONE publish path disagreed with the others. Rendered with
 * solid-js/web + manual dispose, NOT @solidjs/testing-library (see collapse.test.tsx).
 */

import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { valueCell } from './hardening.fixtures.js';
import { createMount, panel, buttonsIn, anchorValue, click, key, pointerDown } from './picker.fixtures.js';
import { createPlainHarness } from './plainHarness.js';

const { mount, unmount } = createMount(vi.useRealTimers);
/** Returns false when the picker called preventDefault — i.e. it ate the page scroll. */
const wheel = (el: EventTarget, deltaY: number) =>
  el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));

const plain = createPlainHarness(mount);

describe('wheel — a gesture only counts when it is vertical AND can move the value', () => {
  it('deltaY === 0 (a horizontal swipe / shift+wheel) does NOT step', () => {
    // `deltaY < 0 ? up : down` splits three values with one test, so 0 fell into DOWN:
    // scrolling a container sideways over the pill walked the value to min.
    const { host, changes } = plain({ initial: 5 });
    const notEaten = wheel(valueCell(host), 0);
    expect(changes).toEqual([]);
    expect(notEaten, 'a horizontal gesture was swallowed').toBe(true);
  });

  it('a wheel that cannot move the value publishes nothing and lets the page scroll', () => {
    const { host, changes } = plain({ initial: 100, max: 100 });
    const notEaten = wheel(valueCell(host), -100); // up, already at max
    expect(changes).toEqual([]);
    expect(notEaten, 'a maxed-out picker swallowed the page scroll').toBe(true);
  });

  it('step={0} cannot turn every tick into a no-op publish', () => {
    const { host, changes } = plain({ initial: 5, step: 0 });
    wheel(valueCell(host), 100);
    wheel(valueCell(host), 100);
    expect(changes).toEqual([]);
  });

  it('a wheel that DOES move still steps and still claims the gesture', () => {
    const { host, changes } = plain({ initial: 5 });
    const notEaten = wheel(valueCell(host), 100);
    expect(changes).toEqual([4]);
    expect(notEaten).toBe(false);
  });
});

describe('wheel across a collapsible flip', () => {
  it('still steps after `collapsible` swaps the root element', () => {
    // The listener was bound to the first root only; the swapped-in root never got one.
    const changes: number[] = [];
    const [collapsible, setCollapsible] = createSignal(false);
    const host = mount(() => (
      <PillNumberPicker collapsible={collapsible()} value={5} onChange={(n) => changes.push(n)} min={1} max={100} />
    ));
    const root = () => host.querySelector('.cpnp-root') as HTMLElement;
    wheel(root(), 100);
    expect(changes).toEqual([4]);
    setCollapsible(true);
    expect(root().dataset.collapsible).toBe('true');
    wheel(root(), 100);
    expect(changes, 'the wheel died with the old root').toEqual([4, 4]);
  });
});

describe('requireFocus', () => {
  it('survives an inline edit — focus that left the widget no longer counts', () => {
    // An edit once ended without clearing a stored focus flag, leaving requireFocus dead.
    const { host, changes } = plain({ initial: 5, requireFocus: true });
    const span = valueCell(host);
    click(span); // enter edit mode
    const input = host.querySelector('.cpnp-input') as HTMLInputElement;
    expect(input).not.toBeNull();
    input.dispatchEvent(new FocusEvent('blur')); // clicked away — nothing is focused now
    const notEaten = wheel(valueCell(host), 100);
    expect(changes, 'the wheel stepped a picker that has no focus').toEqual([]);
    expect(notEaten, 'the wheel was swallowed by an unfocused picker').toBe(true);
  });
});

describe('requireFocus — focus anywhere inside the widget counts', () => {
  it('moving from the inline editor to this picker’s own + keeps the wheel live', () => {
    const { host, changes } = plain({ initial: 5, requireFocus: true });
    click(valueCell(host));
    (host.querySelector('.cpnp-input') as HTMLInputElement).focus();
    valueAt(buttonsIn(host), 1).focus();
    wheel(valueCell(host), 100);
    expect(changes, 'focus never left the widget, yet the wheel was blocked').toEqual([4]);
  });

  it('focus leaving a stepper button for outside the widget gates the wheel again', () => {
    const { host, changes } = plain({ initial: 5, requireFocus: true });
    click(valueCell(host));
    (host.querySelector('.cpnp-input') as HTMLInputElement).focus();
    const inc = valueAt(buttonsIn(host), 0);
    inc.focus();
    wheel(valueCell(host), 100);
    expect(changes).toEqual([4]);
    inc.blur();
    wheel(valueCell(host), 100);
    expect(changes, 'focus left the widget, yet the wheel still stepped').toEqual([4]);
  });
});

describe('movement — every stepping input goes through one path', () => {
  // Pins the stepBy contract: keys, page keys, wheel and buttons resolve excludeZero and the
  // bounds identically. Round 2 routed the keys and the wheel through it.
  it('arrows, page keys, wheel and buttons all skip zero and stop at the bound', () => {
    const run = (drive: (host: HTMLElement) => void) => {
      const changes: number[] = [];
      const [v, setV] = createSignal(2);
      const host = mount(() => (
        <PillNumberPicker excludeZero value={v()} onChange={(n) => { changes.push(n); setV(n); }} min={-2} max={2} />
      ));
      for (let i = 0; i < 5; i++) drive(host);
      unmount();
      document.body.innerHTML = '';
      return changes;
    };
    const expected = [1, -1, -2];
    expect(run((h) => key(valueCell(h), 'ArrowDown'))).toEqual(expected);
    expect(run((h) => wheel(valueCell(h), 100))).toEqual(expected);
    expect(run((h) => click(valueAt(buttonsIn(h), 1)))).toEqual(expected);
    expect(run((h) => key(valueCell(h), 'PageDown'))).toEqual([-2]);
  });
});

describe('requireFocus — read from the DOM at wheel time', () => {
  it('a panel unmounted with focus inside it leaves no focus state behind', () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker collapsible requireFocus value={v()} onChange={(n) => { changes.push(n); setV(n); }} min={1} max={100} />
    ));
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    click(anchorValue(host));
    valueAt(buttonsIn(panel()), 0).focus();
    pointerDown(outside); // unmounts the panel; no focusout reaches a listener
    expect(panel()).toBeNull();
    wheel(anchorValue(host), 100);
    expect(changes, 'the wheel stepped a pill that has no focus').toEqual([]);
  });
});

describe('page keys — the multi-step path skips zero too', () => {
  it('PageDown landing exactly on 0 resolves to -1', () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(10);
    const host = mount(() => (
      <PillNumberPicker excludeZero value={v()} onChange={(n) => { changes.push(n); setV(n); }} min={-20} max={20} />
    ));
    key(valueCell(host), 'PageDown');
    expect(changes).toEqual([-1]);
  });
});
