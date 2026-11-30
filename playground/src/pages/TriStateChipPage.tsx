import { For, createSignal, type JSX } from 'solid-js';
import {
  TriStateChip,
  applyTriState,
  tristateOf,
  EMPTY_TRI_STATE,
  type TriState,
  type TriStateValue,
} from '@cujuju/solidjs-tri-state-chip';
import { Card, Code } from '../ui';
import { TAGS, TriStateChipIndicators } from './TriStateChipIndicators.js';

/** Reverse cycle: neutral → excluded → included → neutral. */
const REVERSE_CYCLE: Record<TriState, TriState> = { unselected: 'excluded', excluded: 'included', included: 'unselected' };

export function TriStateChipPage(): JSX.Element {
  const [value, setValue] = createSignal<TriStateValue>({ ...EMPTY_TRI_STATE });
  const [custom, setCustom] = createSignal<TriState>('unselected');

  return (
    <>
      <h1>@cujuju/solidjs-tri-state-chip</h1>
      <p class="note">
        One chip, three states: <b>unselected</b> → <b>included</b> → <b>excluded</b> → back.
        The transitions are pure helpers (<code>cycleTriState</code>, <code>applyTriState</code>,{' '}
        <code>tristateOf</code>), so a store or a test can use them without rendering a chip.
      </p>
      <Code cap="usage">{`
import {
  TriStateChip, applyTriState, tristateOf,
  EMPTY_TRI_STATE, type TriStateValue,
} from '@cujuju/solidjs-tri-state-chip';
import '@cujuju/solidjs-tri-state-chip/styles.css';

const [value, setValue] = createSignal<TriStateValue>({ ...EMPTY_TRI_STATE });

<For each={TAGS}>{(tag) => (
  <TriStateChip
    label={tag}
    value={tristateOf(value(), tag)}
    onCycle={(next) => setValue((v) => applyTriState(v, tag, next))}
  />
)}</For>

// value() -> { included: ['calls'], excluded: ['puts'] }
`}</Code>

      <h2>Click each chip twice to cycle it fully</h2>
      <p class="note">
        The chip is pure presentation — the value lives in your store and the helpers do the
        transitions.
      </p>
      <div class="row">
        <Card cap="the three states">
          <For each={TAGS}>
            {(tag) => (
              <TriStateChip
                label={tag}
                value={tristateOf(value(), tag)}
                onCycle={(next) => setValue((v) => applyTriState(v, tag, next))}
              />
            )}
          </For>
        </Card>
        <Card cap="value">
          <span class="readout">
            included <b>{value().included.join(', ') || '—'}</b>
            <br />excluded <b>{value().excluded.join(', ') || '—'}</b>
          </span>
        </Card>
        <Card cap="disabled">
          <TriStateChip label="frozen" value="included" onCycle={() => {}} disabled />
        </Card>
        <Card cap="nextState (reverse) · custom glyph prefixes · stateText · ariaLabel · dataAttr">
          <TriStateChip
            label="earnings"
            value={custom()}
            onCycle={setCustom}
            nextState={(s) => REVERSE_CYCLE[s]}
            indicator="glyph"
            includePrefix="+ "
            excludePrefix="− "
            stateText={{ included: 'kept', excluded: 'dropped' }}
            ariaLabel="Earnings filter"
            dataAttr={{ 'data-testid': 'chip-earnings' }}
          />
          <span class="readout">state <b>{custom()}</b></span>
        </Card>
      </div>

      <TriStateChipIndicators />

      <h2>Theming</h2>
      <p class="note">
        Colours, the tint strength and the strike geometry are all custom properties.{' '}
        <code>--ctc-surface</code> is the one you must set: the strike's knockout is composited
        against it.
      </p>
      <Code cap="tokens">{`
/* The strike is a thin line wrapped in a KNOCKOUT — a band of the chip's own
   colour that erases the glyphs either side, so the line reads as cut THROUGH
   the word. The knockout is composited from the same tint the chip paints, so
   the two cannot drift apart. */
:root {
  --ctc-surface: #0f172a;            /* what the chip SITS ON — required */
  --ctc-tint-strength: 15%;          /* shared by state fills + knockout */
  --ctc-strike-thickness: 1px;       /* the visible line */
  --ctc-strike-knockout-width: 0.5px;/* dead space each side of it */
  --ctc-cut-thickness: 2px;          /* indicator="cut": the gap, no line */

  /* indicator="hatch": the hazard tape. Bar / space / lean / layer. */
  --ctc-hatch-angle: 45deg;
  --ctc-hatch-stripe-width: 4px;
  --ctc-hatch-gap-width: 6px;
  --ctc-hatch-tape-z: 0;
  --ctc-hatch-color: color-mix(in srgb, var(--ctc-color-excluded) 30%, transparent);

  --ctc-color-included: #10b981;
  --ctc-color-excluded: #f43f5e;

  /* Focus ring: a LIGHTENED version of the chip's own state colour.
     Override for a brighter one. */
  --ctc-focus-ring-color: color-mix(in srgb, currentColor 55%, #fff);
}
`}</Code>
    </>
  );
}
