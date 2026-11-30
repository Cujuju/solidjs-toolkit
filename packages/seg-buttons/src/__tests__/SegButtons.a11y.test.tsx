import { describe, it, expect, vi, onTestFinished } from 'vitest';
import { Portal } from 'solid-js/web';
import { createSignal, For } from 'solid-js';
import { SegGroup } from '../SegGroup.js';
import { SegButton } from '../SegButton.js';
import { valueAt } from '../../../_shared/testing.js';
import { buttons, key, createMount } from './SegButtons.fixtures.js';

const { mount } = createMount();
const group = (c: HTMLElement): HTMLElement => c.querySelector('.csb-group') as HTMLElement;

describe('a11y roles', () => {
  it('group mode uses aria-pressed and NO radio role', () => {
    const c = mount(() => (
      <SegGroup value="a" onChange={() => {}} ariaLabel="Group">
        <SegButton value="a" label="A" />
      </SegGroup>
    ));

    expect(group(c).getAttribute('role')).toBe('group');
    expect(group(c).getAttribute('aria-label')).toBe('Group');
    expect(valueAt(buttons(c), 0).getAttribute('role')).toBeNull();
    expect(valueAt(buttons(c), 0).getAttribute('aria-pressed')).toBe('true');
    expect(valueAt(buttons(c), 0).getAttribute('aria-checked')).toBeNull();
  });

  it('radiogroup mode uses role=radio + aria-checked, and a ROVING tabindex', () => {
    // Exactly one button may be tabbable, or the group swallows N tab stops instead of one.
    const c = mount(() => (
      <SegGroup value="b" onChange={() => {}} role="radiogroup" ariaLabel="Side">
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" />
        <SegButton value="c" label="C" />
      </SegGroup>
    ));

    expect(group(c).getAttribute('role')).toBe('radiogroup');
    expect(buttons(c).map((b) => b.getAttribute('role'))).toEqual(['radio', 'radio', 'radio']);
    expect(buttons(c).map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(buttons(c).map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
    expect(valueAt(buttons(c), 0).getAttribute('aria-pressed')).toBeNull();
  });

  it('an uncontrolled radiogroup still renders radios, driven by `active` / `onClick`', () => {
    const [sel, setSel] = createSignal('a');
    const c = mount(() => (
      <SegGroup role="radiogroup">
        <SegButton label="A" active={sel() === 'a'} onClick={() => setSel('a')} />
        <SegButton label="B" active={sel() === 'b'} onClick={() => setSel('b')} />
      </SegGroup>
    ));
    const a = valueAt(buttons(c), 0);
    const b = valueAt(buttons(c), 1);
    expect(a.getAttribute('role')).toBe('radio');
    expect(a.getAttribute('aria-checked')).toBe('true');
    expect(b.getAttribute('aria-checked')).toBe('false');
    // Roving: the checked option is the only tab stop, and arrows select through onClick.
    expect(a.tabIndex).toBe(0);
    expect(b.tabIndex).toBe(-1);
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(sel()).toBe('b');
    expect(b.getAttribute('aria-checked')).toBe('true');
  });
});

describe('radiogroup keyboard (roving focus)', () => {
  it('ArrowRight moves to the next option and SELECTS it', () => {
    const [value, setValue] = createSignal('a');
    const c = mount(() => (
      <SegGroup value={value()} onChange={setValue} role="radiogroup">
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" />
        <SegButton value="c" label="C" />
      </SegGroup>
    ));

    key(valueAt(buttons(c), 0), 'ArrowRight');
    expect(value()).toBe('b');
    expect(document.activeElement).toBe(buttons(c)[1]);
  });

  it('ArrowLeft moves backwards', () => {
    const [value, setValue] = createSignal('c');
    const c = mount(() => (
      <SegGroup value={value()} onChange={setValue} role="radiogroup">
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" />
        <SegButton value="c" label="C" />
      </SegGroup>
    ));

    key(valueAt(buttons(c), 2), 'ArrowLeft');
    expect(value()).toBe('b');
  });

  it('WRAPS at both ends rather than dead-ending', () => {
    const [value, setValue] = createSignal('a');
    const c = mount(() => (
      <SegGroup value={value()} onChange={setValue} role="radiogroup">
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" />
        <SegButton value="c" label="C" />
      </SegGroup>
    ));

    key(valueAt(buttons(c), 0), 'ArrowLeft'); // off the front -> last
    expect(value()).toBe('c');

    key(valueAt(buttons(c), 2), 'ArrowRight'); // off the end -> first
    expect(value()).toBe('a');
  });

  it('SKIPS a disabled option in both directions instead of dead-ending on it', () => {
    // Was a pinned defect: the handler stepped onto the disabled option, the browser dropped the
    // click, and ArrowRight appeared to do nothing. Disabled options are now filtered out.
    const [value, setValue] = createSignal('a');
    const c = mount(() => (
      <SegGroup value={value()} onChange={setValue} role="radiogroup">
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" disabled />
        <SegButton value="c" label="C" />
      </SegGroup>
    ));

    key(valueAt(buttons(c), 0), 'ArrowRight');
    expect(value()).toBe('c');
    expect(document.activeElement).toBe(buttons(c)[2]);

    key(valueAt(buttons(c), 2), 'ArrowLeft');
    expect(value()).toBe('a');
    expect(document.activeElement).toBe(buttons(c)[0]);
  });

  it('mirrors the arrows under dir="rtl", where the next DOM sibling is drawn to the LEFT', () => {
    // jsdom computes no `direction`, so the stub stands in for `[dir=rtl]`. Only the GROUP is
    // rtl: flex items are ordered by the container, not by the buttons' own direction.
    const realGetComputedStyle = window.getComputedStyle.bind(window);
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el) =>
      el.classList.contains('csb-group')
        ? Object.assign(realGetComputedStyle(el), { direction: 'rtl' })
        : realGetComputedStyle(el),
    );
    onTestFinished(() => spy.mockRestore());
    const [value, setValue] = createSignal('b');
    const c = mount(() => (
      <div dir="rtl">
        <SegGroup value={value()} onChange={setValue} role="radiogroup">
          <SegButton value="a" label="A" />
          <SegButton value="b" label="B" />
          <SegButton value="c" label="C" />
        </SegGroup>
      </div>
    ));

    key(valueAt(buttons(c), 1), 'ArrowRight');
    expect(value()).toBe('a');

    key(valueAt(buttons(c), 0), 'ArrowLeft');
    expect(value()).toBe('b');
  });

  it('does not rove into a NESTED group’s buttons', () => {
    const [value, setValue] = createSignal('a');
    const c = mount(() => (
      <SegGroup value={value()} onChange={setValue} role="radiogroup">
        <SegButton value="a" label="A" />
        <SegGroup value="x" onChange={() => {}} role="radiogroup">
          <SegButton value="x" label="X" />
        </SegGroup>
        <SegButton value="b" label="B" />
      </SegGroup>
    ));

    key(valueAt(buttons(c), 0), 'ArrowRight');
    expect(value()).toBe('b');
    expect(document.activeElement).toBe(buttons(c)[2]);
  });

  it('still roves when the buttons are PORTALED out of the group element', () => {
    // Context flows through the owner tree, so these are radios with no `.csb-group` ancestor;
    // roving falls back to the shared parent element.
    const [value, setValue] = createSignal('a');
    mount(() => (
      <SegGroup value={value()} onChange={setValue} role="radiogroup">
        <Portal>
          <SegButton value="a" label="A" />
          <SegButton value="b" label="B" />
        </Portal>
      </SegGroup>
    ));

    const portaled = buttons(document.body);
    expect(portaled.length).toBe(2);
    expect(valueAt(portaled, 0).closest('.csb-group')).toBeNull();

    key(valueAt(portaled, 0), 'ArrowRight');
    expect(value()).toBe('b');
    expect(document.activeElement).toBe(portaled[1]);
  });

  it('ignores the arrows entirely in plain group mode', () => {
    const onChange = vi.fn();
    const c = mount(() => (
      <SegGroup value="a" onChange={onChange}>
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" />
      </SegGroup>
    ));

    key(valueAt(buttons(c), 0), 'ArrowRight');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('radiogroup has exactly one tab stop while any option is enabled', () => {
  const tabbable = (c: HTMLElement): number[] => buttons(c).map((b) => b.tabIndex);

  it('falls back to the first option when the value matches none', () => {
    const [v, setV] = createSignal('');
    const c = mount(() => (
      <SegGroup value={v()} onChange={setV} role="radiogroup">
        <SegButton value="a" label="A" />
        <SegButton value="b" label="B" />
      </SegGroup>
    ));

    expect(tabbable(c)).toEqual([0, -1]);

    setV('b');
    expect(tabbable(c)).toEqual([-1, 0]);
  });

  it('skips disabled options — a disabled button cannot take focus, so it cannot be the stop', () => {
    const c = mount(() => (
      <SegGroup value="b" onChange={() => {}} role="radiogroup">
        <SegButton value="a" label="A" disabled />
        <SegButton value="b" label="B" disabled />
        <SegButton value="c" label="C" />
      </SegGroup>
    ));

    expect(tabbable(c)).toEqual([-1, -1, 0]);
  });

  it('has NO tab stop when every option is disabled — and the arrows are inert', () => {
    const onChange = vi.fn();
    const c = mount(() => (
      <SegGroup value="a" onChange={onChange} role="radiogroup">
        <SegButton value="a" label="A" disabled />
        <SegButton value="b" label="B" disabled />
      </SegGroup>
    ));

    expect(tabbable(c)).toEqual([-1, -1]);

    // Arrows on a disabled option do nothing: Solid's delegated handler skips disabled nodes
    // (web.js:491), and the `idx < 0` guard backs that up if the event ever arrives.
    const before = document.activeElement;
    key(valueAt(buttons(c), 0), 'ArrowRight');
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(before);
  });

  it('follows DOM order, not mount order, when an option is inserted before the others', () => {
    const [opts, setOpts] = createSignal(['b', 'c']);
    const c = mount(() => (
      <SegGroup value="" onChange={() => {}} role="radiogroup">
        <For each={opts()}>{(o) => <SegButton value={o} label={o} />}</For>
      </SegGroup>
    ));

    setOpts(['a', 'b', 'c']);
    expect(buttons(c).map((b) => b.dataset.label)).toEqual(['a', 'b', 'c']);
    expect(tabbable(c)).toEqual([0, -1, -1]);
  });
});
