import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { createMount } from './picker.fixtures.js';

const { mount, unmount } = createMount();

function pointer(type: string, opts: { pointerType: string; clientY: number; pointerId?: number }) {
  const EventCtor = typeof PointerEvent !== 'undefined' ? PointerEvent : MouseEvent;
  const ev = new EventCtor(type, { bubbles: true, cancelable: true, clientY: opts.clientY });
  Object.defineProperty(ev, 'pointerType', { value: opts.pointerType });
  Object.defineProperty(ev, 'pointerId', { value: opts.pointerId ?? 1 });
  return ev;
}

describe('PillNumberPicker touch scrubbing', () => {
  it('drags up to increase, down to decrease, and suppresses click-to-edit after scrub', () => {
    const [val, setVal] = createSignal(50);
    const host = mount(() => (
      <PillNumberPicker value={val()} onChange={setVal} min={25} max={100} step={5} />
    ));
    const valueEl = host.querySelector('[data-pos="value"]') as HTMLElement;

    valueEl.dispatchEvent(pointer('pointerdown', { pointerType: 'touch', clientY: 100 }));
    valueEl.dispatchEvent(pointer('pointermove', { pointerType: 'touch', clientY: 84 }));
    expect(val()).toBe(60);

    valueEl.dispatchEvent(pointer('pointermove', { pointerType: 'touch', clientY: 108 }));
    expect(val()).toBe(45);

    valueEl.dispatchEvent(pointer('pointerup', { pointerType: 'touch', clientY: 108 }));
    valueEl.click();
    // Should NOT enter text-editing mode after a scrub.
    expect(host.querySelector('input.cpnp-input')).toBeNull();
  });

  it('ignores mouse drags and respects disableTouchScrub', () => {
    const [val, setVal] = createSignal(50);
    const host = mount(() => (
      <PillNumberPicker value={val()} onChange={setVal} min={25} max={100} step={5} />
    ));
    const valueEl = host.querySelector('[data-pos="value"]') as HTMLElement;
    valueEl.dispatchEvent(pointer('pointerdown', { pointerType: 'mouse', clientY: 100 }));
    valueEl.dispatchEvent(pointer('pointermove', { pointerType: 'mouse', clientY: 60 }));
    valueEl.dispatchEvent(pointer('pointerup', { pointerType: 'mouse', clientY: 60 }));
    expect(val()).toBe(50);

    unmount();
    const [val2, setVal2] = createSignal(50);
    const host2 = mount(() => (
      <PillNumberPicker value={val2()} onChange={setVal2} min={25} max={100} step={5} disableTouchScrub />
    ));
    const el2 = host2.querySelector('[data-pos="value"]') as HTMLElement;
    el2.dispatchEvent(pointer('pointerdown', { pointerType: 'touch', clientY: 100 }));
    el2.dispatchEvent(pointer('pointermove', { pointerType: 'touch', clientY: 60 }));
    el2.dispatchEvent(pointer('pointerup', { pointerType: 'touch', clientY: 60 }));
    expect(val2()).toBe(50);
  });
});
