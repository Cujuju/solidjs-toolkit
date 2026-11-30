import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import type { createMount } from './picker.fixtures.js';

export function createPlainHarness(mount: ReturnType<typeof createMount>['mount']) {
  function plain(opts: {
    initial: number;
    min?: number;
    max?: number;
    step?: number;
    requireFocus?: boolean;
    applyChange?: boolean;
    disabled?: () => boolean;
  }) {
    const changes: number[] = [];
    const [v, setV] = createSignal(opts.initial);
    const host = mount(() => (
      <PillNumberPicker
        value={v()}
        onChange={(n) => { changes.push(n); if (opts.applyChange !== false) setV(n); }}
        min={opts.min ?? 1}
        max={opts.max ?? 100}
        step={opts.step}
        requireFocus={opts.requireFocus}
        disabled={opts.disabled?.()}
      />
    ));
    return { host, changes, value: v };
  }

  return plain;
}
