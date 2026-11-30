import { For, createSignal, type JSX } from 'solid-js';
import { AccordionGroup, AccordionPanel } from '@cujuju/solidjs-accordion-dock';
import { Card, type EventLogApi } from '../ui';
import { Rows } from './AccordionDockDemoParts.js';

/**
 * Panels for the rail-overflow card. Twelve, so the tail cannot fit any dock height here — a
 * count that merely might overflow would depend on the reader's window size.
 */
const OVERFLOW_PANEL_TITLES = [
  'Watchlist', 'Positions', 'Orders', 'Chain', 'Risk', 'Alerts',
  'Fills', 'Greeks', 'News', 'Notes', 'Scanner', 'Journal',
];

/** Rail labels are rotated into a 40px strip, so they are abbreviated. */
const RAIL_LABEL_LENGTH = 4;

/** The package's documented default for `hoverOpenDelayMs`; the slider starts here. */
const DEFAULT_HOVER_OPEN_DELAY_MS = 350;
const MAX_HOVER_OPEN_DELAY_MS = 1000;

export function AccordionDockRail({ log }: { log: EventLogApi }): JSX.Element {
  const [hoverDelay, setHoverDelay] = createSignal(DEFAULT_HOVER_OPEN_DELAY_MS);
  const [autoHide, setAutoHide] = createSignal(true);
  const [hoverToOpen, setHoverToOpen] = createSignal(false);
  const [railMode, setRailMode] = createSignal<'menu' | 'pan'>('menu');

  return (
    <>
      <h2>Auto-hide — where the pin changes meaning</h2>
      <p class="note">
        <code>autoHide</code> turns the rail into a Visual Studio auto-hide dock. An
        unpinned panel no longer opens as a column that pushes its siblings around: it
        opens as a transient <b>overlay</b> anchored to its own rail button, floating
        over the content and dismissing when you look away. <b>Pinning it promotes it
        to a real docked column.</b>
      </p>
      <p class="note">
        This is the one place the pin stops meaning "exempt from auto-collapse" and
        starts meaning <b>"make this permanent"</b> — and the two readings are the same
        idea seen from different sides. In both, the pin is what survives the next
        thing you do. Toggle <code>autoHide</code> off and the identical panels go back
        to being plain columns, which is the comparison worth making with both states
        in front of you.
      </p>
      <div class="row">
        <Card cap="autoHide — unpinned opens as an overlay, pinned docks" wide>
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px', 'flex-wrap': 'wrap' }}>
              <button
                class="demo-btn"
                data-active={autoHide() ? '' : undefined}
                onClick={() => setAutoHide((v) => !v)}
              >
                autoHide: {String(autoHide())}
              </button>
              <button
                class="demo-btn"
                data-active={hoverToOpen() ? '' : undefined}
                disabled={!autoHide()}
                title={
                  autoHide()
                    ? undefined
                    : 'hoverToOpen only means anything while autoHide is on'
                }
                onClick={() => setHoverToOpen((v) => !v)}
              >
                hoverToOpen: {String(hoverToOpen())}
              </button>
              <label class="readout">
                hoverOpenDelayMs{' '}
                <input type="range" min={0} max={MAX_HOVER_OPEN_DELAY_MS} step={50} value={hoverDelay()} onInput={(e) => setHoverDelay(e.currentTarget.valueAsNumber)} />{' '}
                {hoverDelay()}
              </label>
            </div>
            <AccordionGroup
              orientation="horizontal"
              mode="fill"
              policy="multi"
              autoHide={autoHide()}
              hoverToOpen={hoverToOpen()}
              hoverOpenDelayMs={hoverDelay()}
              height="320px"
              ariaLabel="Auto-hide dock"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `hide:${id}`)}
              onPinChange={(id, p) => log.log(p ? 'pin' : 'unpin', `hide:${id}`)}
            >
              <AccordionPanel id="ah-explorer" title="Solution Explorer" railLabel="EXPL" icon="📁" count={7}>
                <Rows n={10} label="file" />
              </AccordionPanel>
              <AccordionPanel id="ah-props" title="Properties" railLabel="PROP" icon="⚙" count={12}>
                <Rows n={12} label="prop" />
              </AccordionPanel>
              <AccordionPanel id="ah-toolbox" title="Toolbox" railLabel="TOOL" icon="🧰">
                <Rows n={8} label="tool" />
              </AccordionPanel>
              <AccordionPanel id="ah-output" title="Output" railLabel="OUT" icon="📃">
                <Rows n={14} label="line" />
              </AccordionPanel>
            </AccordionGroup>
            <p class="note">
              Click a rail button — the panel floats in over the content. Click elsewhere
              and it goes away without you having to close it. Now <b>pin</b> it: it stops
              floating and becomes a column that takes real space, and the next panel you
              open floats over the remainder instead of displacing it. Unpin to send it
              back to being transient. With <code>hoverToOpen</code> on, the flyout also
              opens on hover — off by default, because a rail you cannot move the mouse
              across without summoning panels is hostile.
            </p>
          </div>
        </Card>
      </div>

      <h2>Rail overflow — a menu, or a pannable strip</h2>
      <p class="note">
        Twelve panels do not fit in a 40px rail, and a scrollbar in a strip that narrow
        lands on top of the rotated labels. Two strategies, one prop. Under
        <code> railOverflow="menu"</code> the buttons that do not fit collapse into a
        <code> ⋯</code> at the end of the rail; under <code>railOverflow="pan"</code> the
        rail keeps scrolling but the scrollbar is replaced by a drag gesture and a fade
        at each end.
      </p>
      <p class="note">
        They are alternatives rather than companions, which is why it is one prop and
        not two booleans: once the menu has absorbed everything that did not fit, the
        rail no longer overflows, so there is nothing left to pan.
      </p>
      <div class="row">
        <Card cap="12 panels in a short rail — switch the strategy" wide>
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px' }}>
              <button
                class="demo-btn"
                data-active={railMode() === 'menu' ? '' : undefined}
                onClick={() => setRailMode('menu')}
              >
                railOverflow: menu
              </button>
              <button
                class="demo-btn"
                data-active={railMode() === 'pan' ? '' : undefined}
                onClick={() => setRailMode('pan')}
              >
                railOverflow: pan
              </button>
            </div>
            <AccordionGroup
              orientation="horizontal"
              mode="natural"
              policy="multi"
              railOverflow={railMode()}
              height="300px"
              ariaLabel="Rail overflow demo"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `of:${id}`)}
            >
              <For each={OVERFLOW_PANEL_TITLES}>
                {(title, i) => (
                  <AccordionPanel
                    id={`of-${i()}`}
                    title={title}
                    railLabel={title.slice(0, RAIL_LABEL_LENGTH).toUpperCase()}
                    defaultOpen={i() === 0}
                  >
                    <Rows n={6} label="row" />
                  </AccordionPanel>
                )}
              </For>
            </AccordionGroup>
            <p class="note">
              <b>menu</b> — the tail collapses into <code>⋯</code>; open it and the panels
              that did not fit are listed, with a checkmark on the ones already open. The
              rail re-measures itself when the window, the density or the font changes, so
              the cut never goes stale.
            </p>
            <p class="note">
              <b>pan</b> — drag the rail to scroll it. <b>Middle-button drag</b> anywhere,
              <b> Space held + drag</b> anywhere, or a <b>plain drag on empty rail
              background</b> all pan. A plain drag <i>on a button</i> still <b>reorders</b>,
              which is the whole reason pan needs a modifier: reorder is available always,
              panning only once the rail overflows, so the always-available gesture keeps
              the unmodified drag. A pan that actually moved swallows the click, so
              panning across a button never opens it.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
