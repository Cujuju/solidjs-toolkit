import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import type { createMount } from './picker.fixtures.js';

/** Records everything published, so a test can assert the WHOLE stream — "did it stay
 *  silent" is the point of 'finish' mode, and a final-value check cannot see it. */
export interface Log {
  changes: number[];
  commits: number[];
  cancels: number[];
}
export function createCommitHarness(mount: ReturnType<typeof createMount>['mount']) {
  function harness(opts: {
    commit?: 'change' | 'finish';
    initial?: number;
    revertOnCancel?: boolean;
  }): { host: HTMLDivElement; log: Log; value: () => number } {
    const log: Log = { changes: [], commits: [], cancels: [] };
    const [v, setV] = createSignal(opts.initial ?? 5);
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        commit={opts.commit}
        revertOnCancel={opts.revertOnCancel}
        value={v()}
        onChange={(n) => { log.changes.push(n); setV(n); }}
        onCommit={(n) => log.commits.push(n)}
        onCancel={(n) => log.cancels.push(n)}
        min={1}
        max={100}
        ariaLabel="Quantity"
      />
    ));
    return { host, log, value: v };
  }

  return harness;
}
