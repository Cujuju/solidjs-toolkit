import { createSignal, type JSX } from 'solid-js';
import { PillNumberPicker, type PnpSegment } from '@cujuju/solidjs-pill-number-picker';
import { Code, Card, Tall } from '../ui';
import {
  Picker,
  NumberPickerLayouts,
  NumberPickerPlacementStress,
  NumberPickerLegRows,
} from './PillNumberPickerLayouts.js';
import { PillNumberPickerCommit } from './PillNumberPickerCommit.js';

/** Lot-size shortcuts: custom segments either side of the steppers. */
const LOT_SEGMENTS: PnpSegment[] = [
  { key: 'half', icon: '½', label: 'Halve', position: 'start', disabled: (v) => v <= 1, onSelect: (api) => api.setValue(Math.floor(api.value / 2)) },
  { key: 'x10', icon: '×10', label: 'Times ten', width: 34, onSelect: (api) => api.setValue(api.value * 10) },
];
/** The demo's default lot size, which the reset segment restores. */
const DEFAULT_LOTS = 5;

export function PillNumberPickerPage(): JSX.Element {
  const [controlledOpen, setControlledOpen] = createSignal(false);
  const [controlledVal, setControlledVal] = createSignal(4);

  const [pct, setPct] = createSignal(50);
  const [delta, setDelta] = createSignal(0);
  const [qty, setQty] = createSignal(0);
  const [nonZero, setNonZero] = createSignal(1);
  const [lots, setLots] = createSignal(DEFAULT_LOTS);

  return (
    <>
      <h1>@cujuju/solidjs-pill-number-picker</h1>
      <p class="note">
        Compact number stepper — 8 layouts, optional collapse-to-value with a portalled pop-out,
        auto-repeat with acceleration, a change/finish commit contract, formatted display, and
        spinbutton a11y.
      </p>
      <Code cap="usage">{`
import { PillNumberPicker } from '@cujuju/solidjs-pill-number-picker';
import '@cujuju/solidjs-pill-number-picker/styles.css';

const [qty, setQty] = createSignal(1);

<PillNumberPicker
  value={qty()}
  onChange={setQty}
  min={1}
  max={100}
  size="md"          // xs | sm | md
  editable           // click the value to type it
  collapsible        // collapse to the value; click to expand a pop-out
  layout="value-inc-dec"
/>
`}</Code>

      <NumberPickerLayouts />

      <h2>
        Formatting <small>— what the value LOOKS like is not what it IS</small>
      </h2>
      <div class="row">
        <Card cap="suffix + step + precision">
          <PillNumberPicker
            value={pct()}
            onChange={setPct}
            min={0}
            max={100}
            step={2.5}
            precision={1}
            suffix="%"
            ariaLabel="Allocation"
          />
          <span class="readout">
            raw <b>{pct()}</b>
          </span>
        </Card>
        <Card cap="zeroLabel — 0 is a state, not a number">
          <PillNumberPicker
            value={delta()}
            onChange={setDelta}
            min={-5}
            max={5}
            zeroLabel="flat"
            ariaLabel="Delta"
          />
          <span class="readout">
            raw <b>{delta()}</b>
          </span>
        </Card>
        <Card cap="displayValue — a full formatter">
          <PillNumberPicker
            value={qty()}
            onChange={setQty}
            min={-10}
            max={10}
            displayValue={(v) => (v > 0 ? `long ${v}` : v < 0 ? `short ${-v}` : '—')}
            width={92}
            ariaLabel="Position"
          />
          <span class="readout">
            raw <b>{qty()}</b>
          </span>
        </Card>
        <Card cap="showRange + rangeFormat">
          <PillNumberPicker
            value={pct()}
            onChange={setPct}
            min={0}
            max={100}
            showRange
            rangeFormat={(v, min, max) => `${v} of ${min}–${max}`}
            ariaLabel="With range"
          />
        </Card>
      </div>

      <PillNumberPickerCommit />

      <NumberPickerPlacementStress />
      <NumberPickerLegRows />

      <h2>Input behaviour</h2>
      <div class="row">
        <Card cap="auto-repeat with acceleration — hold [+] down">
          <PillNumberPicker
            value={pct()}
            onChange={setPct}
            min={0}
            max={100}
            autoRepeatDelay={300}
            autoRepeatInterval={60}
            autoRepeatAcceleration
            ariaLabel="Accelerating"
          />
          <span class="readout">
            it speeds up the longer you hold
          </span>
        </Card>
        <Card cap="disableWheel — scroll over it, nothing happens">
          <PillNumberPicker
            value={pct()}
            onChange={setPct}
            min={0}
            max={100}
            disableWheel
            ariaLabel="No wheel"
          />
        </Card>
        <Card cap="requireFocus — wheel only works once you click it">
          <PillNumberPicker
            value={pct()}
            onChange={setPct}
            min={0}
            max={100}
            requireFocus
            ariaLabel="Focus-gated wheel"
          />
        </Card>
        <Card cap="invertScroll — wheel-up decrements">
          <PillNumberPicker
            value={pct()}
            onChange={setPct}
            min={0}
            max={100}
            invertScroll
            ariaLabel="Inverted"
          />
        </Card>
      </div>
      <p class="note">
        <code>requireFocus</code> is the one to reach for inside a scrolling list: an unfocused
        picker that eats the wheel event traps the user's scroll on a control they were only
        passing over.
      </p>

      <h2>Chrome</h2>
      <div class="row">
        <Card cap="custom increment / decrement icons">
          <PillNumberPicker
            value={qty()}
            onChange={setQty}
            min={-10}
            max={10}
            incrementIcon={<span style={{ color: 'var(--green)' }}>▲</span>}
            decrementIcon={<span style={{ color: 'var(--red)' }}>▼</span>}
            ariaLabel="Arrows"
          />
        </Card>
        <Card cap="geometry — width / height / buttonWidth / fontSize">
          <PillNumberPicker
            value={qty()}
            onChange={setQty}
            min={-10}
            max={10}
            width={120}
            height={30}
            buttonWidth={30}
            fontSize={15}
            ariaLabel="Chunky"
          />
        </Card>
        <Card cap="disabled">
          <PillNumberPicker value={5} onChange={() => {}} disabled ariaLabel="Disabled" />
        </Card>
        <Card cap="controlled open state">
          <PillNumberPicker
            collapsible
            open={controlledOpen()}
            onOpenChange={setControlledOpen}
            value={controlledVal()}
            onChange={setControlledVal}
            min={1}
            max={100}
            ariaLabel="Controlled"
          />
          <button class="side" data-side="buy" onClick={() => setControlledOpen((o) => !o)}>
            {controlledOpen() ? 'close' : 'open'} from outside
          </button>
          <span class="readout">
            value <b>{controlledVal()}</b>
          </span>
        </Card>
        <Card cap="excludeZero — stepping skips 0">
          <PillNumberPicker value={nonZero()} onChange={setNonZero} min={-5} max={5} excludeZero ariaLabel="Non-zero" />
          <span class="readout">value <b>{nonZero()}</b></span>
        </Card>
        <Card cap="resetTo · resetIcon · resetLabel · incrementLabel / decrementLabel">
          <PillNumberPicker
            value={lots()}
            onChange={setLots}
            min={1}
            max={500}
            resetTo={DEFAULT_LOTS}
            resetIcon="⟲"
            resetLabel="Reset to default lots"
            incrementLabel="One more lot"
            decrementLabel="One fewer lot"
            ariaLabel="Lots"
          />
        </Card>
        <Card cap="segments — ½ at the start, ×10 at the end">
          <PillNumberPicker value={lots()} onChange={setLots} min={1} max={500} segments={LOT_SEGMENTS} ariaLabel="Lots with shortcuts" />
          <span class="readout">lots <b>{lots()}</b></span>
        </Card>
        <Card cap="popoutGap 12 — space between the pill and its pop-out">
          <PillNumberPicker value={qty()} onChange={setQty} min={-10} max={10} collapsible popoutGap={12} ariaLabel="Gap" />
        </Card>
        <Card cap="editable — click the value INSIDE the pop-out to type">
          <Picker collapsible initial={25} />
          <Picker collapsible initial={25} editable={false} />
        </Card>
      </div>

      <h2>Placement — top by preference, flips when it must</h2>
      <p class="note">
        The picker at the bottom of this page has no room below it, so its pop-out opens upward.
        Resize the window to force the flip.
      </p>
      <Tall />
      <div class="row">
        <Card cap="bottom of the page — opens upward">
          <Picker collapsible initial={8} />
        </Card>
      </div>
    </>
  );
}
