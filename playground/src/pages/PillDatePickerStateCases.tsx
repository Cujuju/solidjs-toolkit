import { createSignal, type JSX } from 'solid-js';
import { PillDatePicker, type PillDateRowContext } from '@cujuju/solidjs-pill-date-picker';
import { Code, Card } from '../ui';
import {
  DATES,
  LADDER,
  HELD_STRIKE,
  daysFromToday,
  snappedStrike,
  strikeState,
  strikeNote,
  SESSIONS,
  sessionKey,
  VENUE_DAY_OFFSET,
  type Expiry,
} from './pillDatePickerDemoExpirations.js';

export function PillDatePickerStateCases(): JSX.Element {
  const [payloadPick, setPayloadPick] = createSignal<Expiry | null>(null);
  const [statePick, setStatePick] = createSignal<string | null>(null);
  const [richPick, setRichPick] = createSignal<Expiry | null>(null);
  const [liveVal, setLiveVal] = createSignal<string | null>(DATES[1] ?? null);
  const [controlledOpen, setControlledOpen] = createSignal(false);
  const [controlledVal, setControlledVal] = createSignal<string | null>(DATES[3] ?? null);
  const [sessionPick, setSessionPick] = createSignal<string | null>(null);
  const [fmtPick, setFmtPick] = createSignal<string | null>(null);

  return (
    <>
      <h2>
        Caller payload survives the round trip <small>(the object form)</small>
      </h2>
      <p class="note">
        <code>items</code> takes bare ISO strings <i>or</i> objects with a <code>date</code> key
        plus whatever else you want to hang off them. <code>onChange</code> hands back the
        ORIGINAL item — by reference, not a copy — so the payload (here: open interest and a
        weekly/monthly flag) is still there, still typed. The tooltip below is built from it.
      </p>
      <div class="row">
        <Card cap="objects in, objects out">
          <PillDatePicker
            items={LADDER}
            value={payloadPick()?.date ?? null}
            onChange={setPayloadPick}
            tooltipEntries={(item, dte) => ({
              Expires: item.date,
              DTE: dte === null ? '—' : `${dte}d`,
              Kind: item.kind,
              OI: item.oi.toLocaleString(),
            })}
            ariaLabel="Expiration"
          />
          <span class="readout">
            {payloadPick()
              ? (
                <>
                  picked <b>{payloadPick()!.date}</b> · kind <b>{payloadPick()!.kind}</b> · oi{' '}
                  <b>{payloadPick()!.oi.toLocaleString()}</b>
                </>
              )
              : 'nothing picked yet'}
          </span>
        </Card>
        <Card cap="controlled open state">
          <PillDatePicker
            items={DATES}
            value={controlledVal()}
            onChange={setControlledVal}
            open={controlledOpen()}
            onOpenChange={setControlledOpen}
            ariaLabel="Controlled expiration"
          />
          <button class="demo-btn" onClick={() => setControlledOpen((o) => !o)}>
            {controlledOpen() ? 'close' : 'open'} from outside
          </button>
        </Card>
      </div>

      <h2>
        Per-row state <small>— available / adjusted / disabled</small>
      </h2>
      <p class="note">
        "Can I pick this?" is not a boolean in a real ladder. The rows below model a leg held at
        strike <b>{HELD_STRIKE}</b> against a grid that coarsens with time: near-dated rows list
        that exact strike, later ones only list rungs around it (still pickable — the strike
        moves, and the note says where to), and the last one lists nothing for that right at all.
        Open it: the disabled row is <b>visible but inert</b>, the arrow keys step over it, and
        the pointer will not park the cursor on it.
      </p>
      <Code cap="itemState + annotation">{`
<PillDatePicker
  items={DATES}
  itemState={(d) => listsMyStrike(d) ? 'available'
                  : listsSomething(d) ? 'adjusted' : 'disabled'}
  annotation={(d) => nearestRung(d)}   // '≈ 150', 'no puts listed'
  …
/>
`}</Code>
      <div class="row">
        <Card cap="one rule, three states (open it)">
          <PillDatePicker
            items={DATES}
            value={statePick()}
            onChange={setStatePick}
            itemState={strikeState}
            annotation={strikeNote}
            tooltipEntries={(item, dte) => ({
              Expires: String(item),
              DTE: dte === null ? '—' : `${dte}d`,
              Strike: strikeState(String(item)) === 'disabled'
                ? 'not listed'
                : `${HELD_STRIKE} → ${snappedStrike(String(item))}`,
            })}
            ariaLabel="Expiration"
          />
          <span class="readout">
            {statePick()
              ? <>picked <b>{statePick()}</b> · strike <b>{snappedStrike(statePick()!)}</b></>
              : 'nothing picked yet'}
          </span>
        </Card>
        <Card cap="every row disabled — said once, rows kept">
          <PillDatePicker
            items={DATES}
            value={null}
            onChange={() => {}}
            itemState={() => 'disabled'}
            annotation={() => 'not tradeable'}
            noneSelectableMessage="No puts listed at any expiration"
            ariaLabel="Expiration"
          />
        </Card>
        <Card cap="selected row that has since gone disabled">
          <PillDatePicker
            items={DATES}
            value={DATES[2]}
            onChange={() => {}}
            itemState={(d) => (d === DATES[2] ? 'disabled' : 'available')}
            annotation={(d) => (d === DATES[2] ? 'delisted' : undefined)}
            ariaLabel="Expiration"
          />
        </Card>
      </div>

      <h2>
        <code>renderRow</code> <small>— the escape hatch, when the three columns are not enough</small>
      </h2>
      <p class="note">
        Replaces what is <i>inside</i> a row, never the row itself: the package keeps
        <code> role="option"</code>, the state attributes, the cursor and the click — including
        the guarantee that a disabled row cannot be committed even if your row nests its own
        button. The context hands you the package's own <code>label</code>,
        <code> dteLabel</code> and <code>dteColor</code>, so a row that only adds a column does
        not re-implement the formatting it did not touch. Prefer{' '}
        <code>itemState</code> + <code>annotation</code> where they fit — they keep every
        consumer's ladder looking like the same control.
      </p>
      <div class="row">
        <Card cap="a third column, package formatting kept">
          <PillDatePicker
            items={LADDER}
            value={richPick()?.date ?? null}
            onChange={setRichPick}
            itemState={(e) => strikeState(e.date)}
            renderRow={(ctx: PillDateRowContext<Expiry>) => (
              <>
                <span style={{ 'font-weight': 700 }}>{ctx.label}</span>
                <span
                  style={{
                    flex: '1 1 auto',
                    'text-align': 'end',
                    'font-size': '0.8em',
                    color: ctx.state === 'adjusted' ? 'var(--amber, #fb923c)' : 'var(--muted)',
                  }}
                >
                  {ctx.item.kind} · {(ctx.item.oi / 1000).toFixed(0)}k oi
                </span>
                <span style={{ color: ctx.dteColor, 'font-variant-numeric': 'tabular-nums' }}>
                  {ctx.dteLabel}
                </span>
              </>
            )}
            ariaLabel="Expiration"
          />
          <span class="readout">
            {richPick() ? <>picked <b>{richPick()!.date}</b></> : 'nothing picked yet'}
          </span>
        </Card>
        <Card cap="ctx.active / ctx.selected are LIVE (arrow through it)">
          <PillDatePicker
            items={DATES}
            value={liveVal()}
            onChange={setLiveVal}
            renderRow={(ctx) => (
              <>
                <span>{ctx.label}</span>
                <span style={{ flex: '1 1 auto', 'text-align': 'end', 'font-size': '0.8em', color: 'var(--muted)' }}>
                  {ctx.active ? 'cursor' : ''}{ctx.selected ? ' · selected' : ''}
                </span>
                <span style={{ color: ctx.dteColor }}>{ctx.dteLabel}</span>
              </>
            )}
            ariaLabel="Expiration"
          />
        </Card>
      </div>

      <h2>Keys, labels, empty states</h2>
      <Code cap="more props">{`
// Two contracts per date: key them, and own the DTE number.
<PillDatePicker items={sessions} keyOf={(s) => \`\${s.date}-\${s.settle}\`}
  dteOf={(s) => calendarDte(s.date) + 1} value={key()} onChange={(s) => setKey(keyOf(s))} />

<PillDatePicker items={DATES} value={null} onChange={…} placeholder="Expiry"
  formatDate={(iso) => iso.slice(5).replace('-', '/')} disableTooltip popoutGap={12} />
<PillDatePicker items={[]} value={null} onChange={…} emptyMessage="Nothing listed" />
`}</Code>
      <div class="row">
        <Card cap="keyOf + dteOf — AM/PM settled on one date">
          <PillDatePicker
            items={SESSIONS}
            keyOf={sessionKey}
            dteOf={(s) => daysFromToday(s.date) + VENUE_DAY_OFFSET}
            value={sessionPick()}
            onChange={(s) => setSessionPick(s ? sessionKey(s) : null)}
            annotation={(s) => `${s.settle}-settled`}
            ariaLabel="Session"
          />
          <span class="readout">key <b>{sessionPick() ?? '—'}</b></span>
        </Card>
        <Card cap="placeholder · formatDate · disableTooltip · popoutGap 12">
          <PillDatePicker
            items={DATES}
            value={fmtPick()}
            onChange={setFmtPick}
            placeholder="Expiry"
            formatDate={(isoDate) => isoDate.slice(5).replace('-', '/')}
            disableTooltip
            popoutGap={12}
            ariaLabel="Formatted"
          />
        </Card>
        <Card cap="emptyMessage — no items">
          <PillDatePicker items={[]} value={null} onChange={() => {}} emptyMessage="Nothing listed" ariaLabel="Empty" />
        </Card>
      </div>
    </>
  );
}
