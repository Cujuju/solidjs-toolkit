import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { PillToggle } from '../PillToggle.js';
import { cleanupToggles, renderToggle } from './_helpers.js';

afterEach(() => {
  cleanupToggles();
  document.body.innerHTML = '';
});

const space = (repeat = false): KeyboardEvent =>
  new KeyboardEvent('keydown', { key: ' ', repeat, bubbles: true, cancelable: true });

const activeLayer = (toggle: HTMLButtonElement): string | undefined =>
  toggle.querySelector('.ctp-eye[data-active="true"]')?.classList.contains('ctp-eye-on') ? 'on' : 'off';

describe('appearance="eye"', () => {
  it('renders the eye instead of the dot and swaps the glyph with enabled', () => {
    const [on, setOn] = createSignal(true);
    const { toggle } = renderToggle({
      appearance: 'eye',
      get enabled() { return on(); },
      onToggle: () => setOn((v) => !v),
      ariaLabel: 'Layer',
    });
    const button = toggle();
    expect(button.getAttribute('data-appearance')).toBe('eye');
    expect(button.querySelector('.ctp-dot')).toBeNull();
    expect(button.getAttribute('role')).toBe('switch');
    expect(activeLayer(button)).toBe('on');

    button.click();
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(activeLayer(button)).toBe('off');
  });

  it('keeps the switch keyboard contract: one toggle per Space press, Enter inert', () => {
    const onToggle = vi.fn();
    const { toggle } = renderToggle({ appearance: 'eye', enabled: true, onToggle });
    toggle().dispatchEvent(space());
    toggle().dispatchEvent(space(true));
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    toggle().dispatchEvent(enter);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(enter.defaultPrevented).toBe(true);
  });

  it('does not let a click reach a clickable ancestor', () => {
    const onRow = vi.fn();
    const onToggle = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    // A delegated onClick, the way a Solid host wires a clickable row.
    const dispose = render(
      () => <div onClick={onRow}><PillToggle appearance="eye" enabled onToggle={onToggle} /></div>,
      container,
    );
    container.querySelector('button')?.click();
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onRow).not.toHaveBeenCalled();
    dispose();
  });

  it('sizes a square box from the preset, with no pill radius', () => {
    const { toggle } = renderToggle({ appearance: 'eye', enabled: true, onToggle: () => {}, size: 'xs' });
    expect(toggle().style.width).toBe('16px');
    expect(toggle().style.height).toBe('16px');
    expect(toggle().style.borderRadius).toBe('');
  });

  it('stays a binary switch when indeterminate is passed', () => {
    const { toggle } = renderToggle({ appearance: 'eye', enabled: false, indeterminate: true, onToggle: () => {} });
    expect(toggle().getAttribute('role')).toBe('switch');
    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });
});
