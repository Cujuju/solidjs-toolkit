/**
 * CUSTOM SEGMENTS, and the `resetTo` that is sugar over the same contract.
 *
 * solid-js/web + manual dispose — see the note atop collapse.test.tsx.
 */

import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { rowOrder, segBtn } from './segments.fixtures.js';
import { createMount, click } from './picker.fixtures.js';

const { mount } = createMount();

describe('custom segments — rendering', () => {
  it('renders [start][value][inc][dec][end][reset] for the default layout', () => {
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={() => {}}
        min={1}
        max={100}
        resetTo={1}
        segments={[
          { key: 'a', icon: 'A', label: 'A', position: 'start', onSelect: () => {} },
          { key: 'b', icon: 'B', label: 'B', onSelect: () => {} },
        ]}
      />
    ));
    expect(rowOrder(host)).toEqual(['seg-a', 'value', 'inc', 'dec', 'seg-b', 'seg-reset']);
  });

  it('preserves array order within a side; position defaults to end', () => {
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={() => {}}
        segments={[
          { key: 'x', icon: 'X', label: 'X', onSelect: () => {} },
          { key: 'y', icon: 'Y', label: 'Y', onSelect: () => {} },
        ]}
      />
    ));
    expect(rowOrder(host)).toEqual(['value', 'inc', 'dec', 'seg-x', 'seg-y']);
  });

  it('is a labelled .cpnp-btn with a per-segment width override', () => {
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={() => {}}
        segments={[{ key: 'max', icon: 'MAX', label: 'Set to maximum', width: 40, onSelect: () => {} }]}
      />
    ));
    const btn = segBtn(host, 'max');
    expect(btn.classList.contains('cpnp-btn')).toBe(true);
    expect(btn.getAttribute('aria-label')).toBe('Set to maximum');
    expect(btn.style.width).toBe('40px');
  });
});

describe('custom segments — api channel', () => {
  it('setValue publishes through onChange, clamped to [min,max]', () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={1}
        max={10}
        segments={[{ key: 'big', icon: 'B', label: 'Big', onSelect: (api) => api.setValue(999) }]}
      />
    ));
    click(segBtn(host, 'big'));
    expect(changes).toEqual([10]);
  });

  it('setValue is a no-op when the resolved value equals the current one', () => {
    const changes: number[] = [];
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={(n) => changes.push(n)}
        min={1}
        max={10}
        segments={[{ key: 'same', icon: 'S', label: 'Same', onSelect: (api) => api.setValue(5) }]}
      />
    ));
    click(segBtn(host, 'same'));
    expect(changes).toEqual([]);
  });

  it('setValue(0) under excludeZero resolves to the smallest step on the current side', () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(-3);
    const host = mount(() => (
      <PillNumberPicker
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={-10}
        max={10}
        excludeZero
        segments={[{ key: 'zero', icon: '0', label: 'Zero', onSelect: (api) => api.setValue(0) }]}
      />
    ));
    click(segBtn(host, 'zero'));
    // Current is negative → 0 resolves to −1, never an emitted 0.
    expect(changes).toEqual([-1]);
  });

  it('api.value is the click-time value', () => {
    let seen: number | null = null;
    const host = mount(() => (
      <PillNumberPicker
        value={7}
        onChange={() => {}}
        segments={[{ key: 'peek', icon: 'P', label: 'Peek', onSelect: (api) => { seen = api.value; } }]}
      />
    ));
    click(segBtn(host, 'peek'));
    expect(seen).toBe(7);
  });

  it('the disabled predicate tracks the current value reactively', () => {
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker
        value={v()}
        onChange={(n) => setV(n)}
        min={1}
        max={10}
        segments={[{ key: 'g', icon: 'G', label: 'G', disabled: (cur) => cur === 5, onSelect: () => {} }]}
      />
    ));
    expect(segBtn(host, 'g').disabled).toBe(true);
    // Step up via the inc button → predicate re-evaluates against 6.
    click(host.querySelector('[data-pos="inc"]')!);
    expect(segBtn(host, 'g').disabled).toBe(false);
  });

  it('a disabled root disables every segment regardless of predicate', () => {
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={() => {}}
        disabled
        segments={[{ key: 'd', icon: 'D', label: 'D', onSelect: () => {} }]}
      />
    ));
    expect(segBtn(host, 'd').disabled).toBe(true);
  });
});
