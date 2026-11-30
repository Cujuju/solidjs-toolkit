/// <reference types="vite/client" />
/**
 * SegGroup + SegButton: the controlled/uncontrolled context fork and radiogroup roving focus.
 * Uses `solid-js/web` render, not testing-library, which loads a second Solid and leaks Portals.
 */

import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { SegGroup } from '../SegGroup.js';
import { SegButton } from '../SegButton.js';
import { valueAt } from '../../../_shared/testing.js';
import { buttons, createMount } from './SegButtons.fixtures.js';

const { mount } = createMount();
const click = (el: Element): boolean =>
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('uncontrolled mode (SegGroup has no `value`)', () => {
  it('a button drives its own `active` / `onClick` — the group provides no context', () => {
    const onClick = vi.fn();
    const c = mount(() => (
      <SegGroup ariaLabel="Side">
        <SegButton label="Buy" active onClick={onClick} />
        <SegButton label="Sell" onClick={onClick} />
      </SegGroup>
    ));

    expect(valueAt(buttons(c), 0).getAttribute('aria-pressed')).toBe('true');
    expect(valueAt(buttons(c), 1).getAttribute('aria-pressed')).toBe('false');

    click(valueAt(buttons(c), 1));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a `value` on the button is INERT without a value on the group', () => {
    // Fork is `ctx?.controlled && props.value !== undefined`: `value` on buttons but not the group
    // silently goes uncontrolled. Pinned because it fails quietly.
    const onChange = vi.fn();
    const onClick = vi.fn();
    const c = mount(() => (
      <SegGroup onChange={onChange}>
        <SegButton value="buy" label="Buy" onClick={onClick} />
      </SegGroup>
    ));

    click(valueAt(buttons(c), 0));
    expect(onChange).not.toHaveBeenCalled(); // not controlled -> group's onChange never runs
    expect(onClick).toHaveBeenCalledTimes(1); // falls back to the button's own handler
  });
});

describe('controlled mode (SegGroup has a `value`)', () => {
  it('active state is read from the group, and clicking emits the button’s value', () => {
    const [value, setValue] = createSignal('buy');
    const c = mount(() => (
      <SegGroup value={value()} onChange={setValue} ariaLabel="Side">
        <SegButton value="buy" label="Buy" />
        <SegButton value="sell" label="Sell" />
      </SegGroup>
    ));

    expect(valueAt(buttons(c), 0).getAttribute('aria-pressed')).toBe('true');

    click(valueAt(buttons(c), 1));
    expect(value()).toBe('sell');
    expect(valueAt(buttons(c), 0).getAttribute('aria-pressed')).toBe('false');
    expect(valueAt(buttons(c), 1).getAttribute('aria-pressed')).toBe('true');
  });

  it('the group’s value WINS over a button’s own `active` prop', () => {
    // Both are settable at once and they can disagree. Context must be authoritative, or a
    // stale `active` left behind during a refactor would quietly out-vote the real state.
    const c = mount(() => (
      <SegGroup value="sell" onChange={() => {}}>
        <SegButton value="buy" label="Buy" active />
        <SegButton value="sell" label="Sell" />
      </SegGroup>
    ));

    expect(valueAt(buttons(c), 0).getAttribute('aria-pressed')).toBe('false');
    expect(valueAt(buttons(c), 1).getAttribute('aria-pressed')).toBe('true');
  });

  it('re-clicking the ALREADY-ACTIVE option still emits onChange', () => {
    // Documents, not endorses: no equality guard, so a re-click fires onChange; consumers must dedupe.
    const onChange = vi.fn();
    const c = mount(() => (
      <SegGroup value="buy" onChange={onChange}>
        <SegButton value="buy" label="Buy" />
      </SegGroup>
    ));

    click(valueAt(buttons(c), 0));
    click(valueAt(buttons(c), 0));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith('buy');
  });

  it('carries a non-string value type through onChange untouched', () => {
    const onChange = vi.fn();
    const c = mount(() => (
      <SegGroup<number> value={1} onChange={onChange}>
        <SegButton<number> value={1} label="one" />
        <SegButton<number> value={2} label="two" />
      </SegGroup>
    ));

    click(valueAt(buttons(c), 1));
    expect(onChange).toHaveBeenCalledWith(2);
  });
});

describe('disabled', () => {
  it('does not emit in controlled mode', () => {
    const onChange = vi.fn();
    const c = mount(() => (
      <SegGroup value="buy" onChange={onChange}>
        <SegButton value="sell" label="Sell" disabled />
      </SegGroup>
    ));

    click(valueAt(buttons(c), 0));
    expect(onChange).not.toHaveBeenCalled();
    expect(valueAt(buttons(c), 0).disabled).toBe(true);
  });

  it('does not emit in uncontrolled mode', () => {
    const onClick = vi.fn();
    const c = mount(() => (
      <SegGroup>
        <SegButton label="Sell" disabled onClick={onClick} />
      </SegGroup>
    ));

    click(valueAt(buttons(c), 0));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('sizing', () => {
  it('applies the size preset as a class', () => {
    const c = mount(() => (
      <SegGroup>
        <SegButton label="xs" size="xs" />
        <SegButton label="sm" size="sm" />
        <SegButton label="md" />
      </SegGroup>
    ));

    expect(valueAt(buttons(c), 0).className).toContain('csb-btn-xs');
    expect(valueAt(buttons(c), 1).className).toContain('csb-btn-sm');
    expect(valueAt(buttons(c), 2).className).toContain('csb-btn-md'); // md is the default
  });

  it('raw overrides land as inline styles on top of the preset', () => {
    const c = mount(() => (
      <SegGroup>
        <SegButton label="A" height={30} paddingX={9} fontSize={15} minWidth={70} />
      </SegGroup>
    ));

    const b = valueAt(buttons(c), 0);
    expect(b.style.height).toBe('30px');
    expect(b.style.paddingInlineStart).toBe('9px');
    expect(b.style.paddingInlineEnd).toBe('9px');
    expect(b.style.fontSize).toBe('15px');
    expect(b.style.minWidth).toBe('70px');
  });

  it('reserves bold width by default, so selecting an option does not reflow the group', () => {
    // The active label goes bold; without reserved width every sibling shifts sideways on click.
    const c = mount(() => (
      <SegGroup>
        <SegButton label="A" />
        <SegButton label="B" reserveBoldWidth={false} />
      </SegGroup>
    ));

    expect(valueAt(buttons(c), 0).dataset.reserveBold).toBe('true');
    expect(valueAt(buttons(c), 0).dataset.label).toBe('A'); // the CSS reserves width off this attribute
    expect(valueAt(buttons(c), 1).dataset.reserveBold).toBeUndefined();
  });

  it('renders children in place of the label, keeping data-label for the width reservation', () => {
    const c = mount(() => (
      <SegGroup>
        <SegButton label="Buy">
          <span data-custom>custom</span>
        </SegButton>
      </SegGroup>
    ));

    expect(valueAt(buttons(c), 0).querySelector('[data-custom]')).not.toBeNull();
    expect(valueAt(buttons(c), 0).dataset.label).toBe('Buy');
  });
});

describe('controlled mode follows `value` after mount', () => {
  // Solid's Provider reads its `value` once, untracked. Deciding controlled-ness by swapping the
  // provided object froze it at mount; the flag must live on a stable context object instead.
  it('a group mounted with `value` undefined becomes controlled once a value arrives', () => {
    const [tf, setTf] = createSignal<string | undefined>(undefined);
    const c = mount(() => (
      <SegGroup value={tf()} onChange={setTf}>
        <SegButton value="day" label="Day" />
        <SegButton value="week" label="Week" />
      </SegGroup>
    ));

    setTf('day');
    expect(buttons(c).map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);

    click(valueAt(buttons(c), 1));
    expect(tf()).toBe('week');
    expect(buttons(c).map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });

  it('a group whose `value` becomes undefined falls back to the buttons’ own handlers', () => {
    const [v, setV] = createSignal<string | undefined>('buy');
    const onChange = vi.fn();
    const onClick = vi.fn();
    const c = mount(() => (
      <SegGroup value={v()} onChange={onChange}>
        <SegButton value="buy" label="Buy" onClick={onClick} />
      </SegGroup>
    ));

    setV(undefined);
    click(valueAt(buttons(c), 0));
    expect(onChange).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('stylesheet', () => {
  const CSS = Object.values(
    import.meta.glob('../styles.css', { query: '?raw', import: 'default', eager: true }),
  )[0] as string;

  it('fills buttons with background-color, so the `background` shorthand cannot reset --seg-bg-clip', () => {
    const buttonRules = CSS.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.csb-btn[^{]*\{[^}]*\}/g) ?? [];
    expect(buttonRules.length).toBeGreaterThan(0);
    for (const rule of buttonRules) expect(rule).not.toMatch(/(^|[\s;{])background\s*:/);
  });
});
