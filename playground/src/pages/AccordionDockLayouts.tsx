import { createSignal, type JSX } from 'solid-js';
import {
  AccordionGroup,
  AccordionPanel,
  type AccordionGroupApi,
  type AccordionLayout,
  DEFAULT_MIN_SIZE_PX,
} from '@cujuju/solidjs-accordion-dock';
import { Card, type EventLogApi } from '../ui';
import { Rows } from './AccordionDockDemoParts.js';

/** Cap for the eviction demo. Two, not three: with three the eviction only fires
 *  after four clicks, by which point it reads as a glitch rather than a rule. */
const MAX_OPEN_DEMO = 2;

export function AccordionDockLayouts({ log }: { log: EventLogApi }): JSX.Element {
  let capApi: AccordionGroupApi | undefined;
  const [saved, setSaved] = createSignal<AccordionLayout | null>(null);
  const [dense, setDense] = createSignal(false);
  const [animated, setAnimated] = createSignal(true);

  return (
    <>
      <h2>Layout snapshots, maxOpen, density, animation</h2>
      <p class="note">
        One dock, four features that are otherwise invisible. <b>Save</b> captures
        <code> getLayout()</code> — open set, pins, order and sizes as one plain object —
        and <b>restore</b> plays it back; a version mismatch is refused whole rather than
        half-applied. <code>maxOpen={'{2}'}</code> caps the open columns: open a third and
        the least-recently-opened UNPINNED one is evicted, so pinning is how you keep a
        column through the churn. The toggles switch <code>density</code> and
        <code> animated</code>, both of which are pure CSS.
      </p>
      <div class="row">
        <Card cap="maxOpen=2 — pin one, then open others and watch eviction" wide>
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px', 'flex-wrap': 'wrap' }}>
              <button class="demo-btn" onClick={() => setSaved(capApi?.getLayout() ?? null)}>
                save layout
              </button>
              <button
                class="demo-btn"
                disabled={saved() === null}
                onClick={() => {
                  const l = saved();
                  if (l !== null) capApi?.setLayout(l);
                }}
              >
                restore layout
              </button>
              <button
                class="demo-btn"
                data-active={dense() ? '' : undefined}
                onClick={() => setDense((v) => !v)}
              >
                density: {dense() ? 'compact' : 'comfortable'}
              </button>
              <button
                class="demo-btn"
                data-active={animated() ? '' : undefined}
                onClick={() => setAnimated((v) => !v)}
              >
                animated: {String(animated())}
              </button>
              <span class="readout">
                saved <b>{saved() === null ? 'none' : `${saved()?.open.length} open`}</b>
              </span>
            </div>
            <AccordionGroup
              apiRef={(a) => (capApi = a)}
              orientation="horizontal"
              mode="fill"
              policy="multi"
              maxOpen={MAX_OPEN_DEMO}
              density={dense() ? 'compact' : 'comfortable'}
              animated={animated()}
              height="320px"
              ariaLabel="Cap and layout demo"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `cap:${id}`)}
              onPinChange={(id, p) => log.log(p ? 'pin' : 'unpin', `cap:${id}`)}
            >
              <AccordionPanel id="k-a" title="Watchlist" badge="info" count={5} defaultOpen>
                <Rows n={8} label="sym" />
              </AccordionPanel>
              <AccordionPanel id="k-b" title="Positions" badge="success" count={2}>
                <Rows n={8} label="pos" />
              </AccordionPanel>
              <AccordionPanel id="k-c" title="Orders" badge="warning">
                <Rows n={8} label="ord" />
              </AccordionPanel>
              <AccordionPanel id="k-d" title="Errors" badge="danger" count={3}>
                <Rows n={8} label="err" />
              </AccordionPanel>
            </AccordionGroup>
            <p class="note">
              The coloured dots are <code>badge</code> — a state dot, not a count. A panel
              can carry an urgent badge and a count of zero, which is why they are separate
              slots. Right-click any rail button or title bar for the context menu.
            </p>
          </div>
        </Card>
      </div>

      <h2>Reorder + resize</h2>
      <p class="note">
        <b>Reorder</b> — drag a rail button (or a vertical header) to move a panel in
        the strip. <code>Alt+↑</code> / <code>Alt+↓</code> does the same from the
        keyboard, always: a drag-only affordance is unreachable, not merely awkward.
        Order persists with the open/pinned state, and <code>onOrderChange</code> reports
        it. The drag itself is your own <code>@cujuju/solidjs-reorder-list</code> primitive
        — vendored into <code>src/vendor/</code> because it is not on npm yet, and to be
        replaced by a real dependency once it is. Turn it off with
        <code> reorderable={'{false}'}</code>.
      </p>
      <p class="note">
        <b>Resize</b> — drag the boundary between two adjacent open panels. A drag moves
        that boundary only: it adds to one panel and takes the same from its neighbour,
        so the dock can never overflow or leave a gap. Sizes seed from the DOM on first
        drag, clamp to <code>minSize</code> (default {String(DEFAULT_MIN_SIZE_PX)}px),
        persist, and report via <code>onSizeChange</code>. <code>resetSizes()</code> on
        the API hands sizing back to the mode. Turn it off with
        <code> resizable={'{false}'}</code>.
      </p>
      <p class="note">
        <b>Collapse by overdrag</b> — keep pulling a splitter past a panel's minimum
        instead of stopping at it. Once you overshoot the minimum by the collapse
        margin the panel arms itself, and releasing there collapses it to the rail
        rather than snapping it back. Try it on any horizontal card above: drag the
        boundary of an open column hard into its neighbour and let go.
      </p>
      <p class="note">
        This exists because the alternative is a dead zone. A splitter that simply
        stops at <code>minSize</code> spends the rest of the drag ignoring the pointer,
        which reads as the control having hung; carrying on past the floor turns that
        wasted travel into the one gesture you actually wanted. The panel arms
        <i> before</i> release, so overshooting and changing your mind is a drag back,
        not an undo — nothing collapses until you let go.
      </p>
    </>
  );
}
