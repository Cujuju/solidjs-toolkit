import { createSignal, type JSX } from 'solid-js';
import { PillNumberPicker } from '@cujuju/solidjs-pill-number-picker';
import { Card } from '../ui';

export function PillNumberPickerCommit(): JSX.Element {
  // commit: 'finish' — the pop-out edits a local draft; onChange and onCommit fire together only
  // on commit. Escape or an outside click reverts. Wheel/arrows on the pill still stream onChange.
  const [limit, setLimit] = createSignal(412.5);
  const [committed, setCommitted] = createSignal(412.5);
  const [cancels, setCancels] = createSignal(0);

  return (
    <>
      <h2>
        The commit contract <small>— change vs finish</small>
      </h2>
      <p class="note">
        <code>commit: 'change'</code> (default) means every step IS the value. Fine for a chart
        setting; wrong for a limit price, where an intermediate keystroke would fire a request per
        digit. With <code>commit: 'finish'</code>, the pop-out edits a local draft: <code>onChange</code>{' '}
        and <code>onCommit</code> fire together only on commit — <b>Enter</b>, or clicking the pill
        to close it. <b>Escape</b> or a pointer press outside reverts to the last committed value
        and calls <code>onCancel</code>. Stepping the collapsed pill with the wheel or the arrow
        keys opens no session, so it still streams <code>onChange</code> alone.
      </p>
      <div class="row">
        <Card cap="commit: 'finish' — type, then Enter (commit) or Escape (revert)">
          <PillNumberPicker
            collapsible
            value={limit()}
            onChange={setLimit}
            commit="finish"
            onCommit={setCommitted}
            onCancel={() => setCancels((n) => n + 1)}
            revertOnCancel
            min={0}
            max={1000}
            step={0.05}
            precision={2}
            editable
            width={80}
            ariaLabel="Limit price"
          />
          <span class="readout">
            onChange <b>{limit().toFixed(2)}</b>
            <br />
            committed <b>{committed().toFixed(2)}</b>
            <br />
            reverted <b>{cancels()}</b> times
          </span>
        </Card>
      </div>
    </>
  );
}
