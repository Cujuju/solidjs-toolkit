import { For, createSignal, type JSX } from 'solid-js';
import { PillNumberPicker, type PnpLayout } from '@cujuju/solidjs-pill-number-picker';
import { Card, ClipBox, EdgeRight, ScrollBox } from '../ui';

/** Every arrangement of [value][+][−] the control supports. The `v-` prefixed two stack the
 *  buttons vertically beside the value. */
const LAYOUTS: PnpLayout[] = [
  'value-inc-dec',
  'value-dec-inc',
  'inc-value-dec',
  'dec-value-inc',
  'inc-dec-value',
  'dec-inc-value',
  'v-inc-value-dec',
  'v-dec-value-inc',
];

/** One picker with its own state — so every instance on the page is independently live. */
export function Picker(props: {
  collapsible?: boolean;
  initial?: number;
  size?: 'xs' | 'sm' | 'md';
  editable?: boolean;
  max?: number;
  layout?: PnpLayout;
}) {
  const [v, setV] = createSignal(props.initial ?? 1);
  return (
    <PillNumberPicker
      collapsible={props.collapsible}
      value={v()}
      onChange={setV}
      min={1}
      max={props.max ?? 100}
      size={props.size}
      editable={props.editable}
      layout={props.layout}
      ariaLabel="Quantity"
    />
  );
}

/** A StockApp-shaped option leg: side chip (click flips), qty picker, strike. */
function LegRow(props: { strike: number; right: 'C' | 'P'; initial: number; collapsible?: boolean }) {
  const [side, setSide] = createSignal<'buy' | 'sell'>(props.initial > 0 ? 'buy' : 'sell');
  const [qty, setQty] = createSignal(Math.abs(props.initial));
  return (
    <div class="leg">
      <button
        class="side"
        data-side={side()}
        onClick={() => setSide((s) => (s === 'buy' ? 'sell' : 'buy'))}
        title="Flip side"
      >
        {side() === 'buy' ? 'BTO' : 'STO'}
      </button>
      <PillNumberPicker
        collapsible={props.collapsible}
        value={qty()}
        onChange={setQty}
        min={1}
        max={100}
        size="xs"
        ariaLabel="Contracts"
      />
      <span class="strike">
        {props.strike}
        {props.right}
      </span>
    </div>
  );
}

const LEGS: Array<{ strike: number; right: 'C' | 'P'; initial: number }> = [
  { strike: 6200, right: 'P', initial: 1 },
  { strike: 6250, right: 'P', initial: -1 },
  { strike: 6300, right: 'C', initial: -10 },
  { strike: 6350, right: 'C', initial: 1 },
];

export function NumberPickerLayouts(): JSX.Element {
  return (
    <>
      <h2>
        collapse <small>(click a number)</small>
      </h2>
      <p class="note">
        Collapsed, the picker is the value alone and still steps on wheel + arrow keys. Click /
        Enter / Space expands it into a portalled pop-out.
      </p>
      <div class="row">
        <Card cap="collapsed vs expanded — md / sm / xs">
          <Picker collapsible initial={1} size="md" />
          <Picker collapsible initial={12} size="sm" />
          <Picker collapsible initial={100} size="xs" />
        </Card>
        <Card cap="not collapsible (the old default) — unchanged">
          <Picker initial={3} size="md" />
          <Picker initial={3} size="sm" />
          <Picker initial={3} size="xs" />
        </Card>
        <Card cap="never truncates — 1, 10, 100, max 100000">
          <Picker collapsible initial={1} />
          <Picker collapsible initial={10} />
          <Picker collapsible initial={100} />
          <Picker collapsible initial={100000} max={100000} />
        </Card>
      </div>

      <h2>
        Eight layouts <small>— where the buttons sit relative to the value</small>
      </h2>
      <p class="note">
        The default is <code>value-inc-dec</code>: value on the left, <code>[+]</code> then{' '}
        <code>[−]</code> on the right. The rest exist because a picker at the right edge of a
        dense row wants its buttons on the <i>left</i>, and a vertical stack (the two{' '}
        <code>v-</code> layouts) halves the horizontal footprint.
      </p>
      <div class="row">
        <For each={LAYOUTS}>
          {(l) => (
            <Card cap={l}>
              <Picker initial={4} layout={l} size="sm" />
            </Card>
          )}
        </For>
      </div>
    </>
  );
}

export function NumberPickerPlacementStress(): JSX.Element {
  return (
    <>
      <h2>The hostile ancestors</h2>
      <p class="note">
        Both boxes below would <b>clip</b> an in-flow expansion dead. Open a picker inside each:
        the panel escapes. In the scroll box, scroll while it is open — it tracks the anchor
        (fixed positioning + a captured scroll listener), because the container that moves is not{' '}
        <code>window</code>.
      </p>
      <div class="row">
        <Card cap="overflow: hidden, width 150px">
          <ClipBox>
            <Picker collapsible initial={7} size="sm" />
          </ClipBox>
        </Card>
        <Card cap="overflow-y: auto — scroll it while open">
          <ScrollBox>
            <For each={[...LEGS, ...LEGS]}>
              {(l) => <LegRow strike={l.strike} right={l.right} initial={l.initial} collapsible />}
            </For>
          </ScrollBox>
        </Card>
        <Card cap="edge of the viewport — panel clamps, never leaves the screen">
          <EdgeRight>
            <Picker collapsible initial={42} size="sm" />
          </EdgeRight>
        </Card>
      </div>
    </>
  );
}

export function NumberPickerLegRows(): JSX.Element {
  return (
    <>
      <h2>
        In situ — the StockApp leg row <small>(the density it must survive)</small>
      </h2>
      <p class="note">
        Left: collapsed qty. Right: the full picker, as it ships today. The side chip flips
        BTO/STO on click. Note how much of the row the expanded picker's chrome eats.
      </p>
      <div class="row">
        <Card cap="collapsed qty">
          <div style={{ width: '190px' }}>
            <For each={LEGS}>
              {(l) => <LegRow strike={l.strike} right={l.right} initial={l.initial} collapsible />}
            </For>
          </div>
        </Card>
        <Card cap="full picker (today)">
          <div style={{ width: '190px' }}>
            <For each={LEGS}>
              {(l) => <LegRow strike={l.strike} right={l.right} initial={l.initial} />}
            </For>
          </div>
        </Card>
      </div>
    </>
  );
}
