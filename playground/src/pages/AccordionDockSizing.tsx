import { createSignal, type JSX } from 'solid-js';
import {
  AccordionGroup,
  AccordionPanel,
  type AccordionGroupApi,
  type AccordionRailSide,
} from '@cujuju/solidjs-accordion-dock';
import { Card, type EventLogApi } from '../ui';
import { GroupToolbar, Rows } from './AccordionDockDemoParts.js';

export function AccordionDockSizing({ log }: { log: EventLogApi }): JSX.Element {
  /** Captured via `apiRef` — drives the collapse/expand buttons that sit OUTSIDE the
   *  horizontal group, where `useAccordionGroup()` cannot reach. */
  let natApi: AccordionGroupApi | undefined;

  const [railSide, setRailSide] = createSignal<AccordionRailSide>('left');

  return (
    <>
      <h2>Sizing — the choice to make</h2>
      <p class="note">
        Same panels, same policy, two sizing models. <code>fill</code> is the real VS
        dock (fixed group height, open panels split the leftover space, collapsed ones
        are just their header bar). <code>natural</code> is the familiar disclosure
        stack (each open panel is as tall as its content; the container scrolls).
      </p>

      <div class="row">
        <Card cap='mode="fill" — fixed 420px dock'>
          <div style={{ width: '300px' }}>
            <AccordionGroup
              mode="fill"
              policy="single"
              height="420px"
              ariaLabel="Fill-mode dock"
              onChange={(id, open) => log.log(open ? 'open' : 'close', id)}
              onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', id)}
            >
              <AccordionPanel id="solution" title="Solution Explorer" count={7} defaultOpen>
                <Rows n={10} label="file" />
              </AccordionPanel>
              <AccordionPanel id="props" title="Properties" count={12}>
                <Rows n={12} label="prop" />
              </AccordionPanel>
              <AccordionPanel id="toolbox" title="Toolbox">
                <Rows n={8} label="tool" />
              </AccordionPanel>
              <AccordionPanel id="output" title="Output" pinnable={false}>
                <Rows n={14} label="line" />
              </AccordionPanel>
              <GroupToolbar />
            </AccordionGroup>
            <p class="note">
              Pin <b>Solution Explorer</b>, then open <b>Toolbox</b> — the pinned panel
              keeps its share of the height instead of collapsing. <b>Output</b> is
              <code> pinnable=false</code>, so it always obeys.
            </p>
          </div>
        </Card>

        <Card cap='mode="natural" — content height, container scrolls'>
          <div style={{ width: '300px' }}>
            <div style={{ 'max-height': '420px', overflow: 'auto' }}>
              <AccordionGroup
                mode="natural"
                policy="single"
                ariaLabel="Natural-mode stack"
                onChange={(id, open) => log.log(open ? 'open' : 'close', `natural:${id}`)}
                onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', `natural:${id}`)}
              >
                <AccordionPanel id="n-solution" title="Solution Explorer" count={7} defaultOpen>
                  <Rows n={10} label="file" />
                </AccordionPanel>
                <AccordionPanel id="n-props" title="Properties" count={12}>
                  <Rows n={12} label="prop" />
                </AccordionPanel>
                <AccordionPanel id="n-toolbox" title="Toolbox">
                  <Rows n={8} label="tool" />
                </AccordionPanel>
                <AccordionPanel id="n-output" title="Output">
                  <Rows n={14} label="line" />
                </AccordionPanel>
              </AccordionGroup>
            </div>
            <p class="note">
              The scroll container is the CONSUMER's, not the group's — pin two panels
              here and the stack simply gets taller.
            </p>
          </div>
        </Card>
      </div>

      <h2>Horizontal — rail on one edge, columns grow away from it</h2>
      <p class="note">
        <code>orientation="horizontal"</code>. Every panel gets a button in the rail,
        stacked below the one before it, label rotated. Click one and its column expands
        out from the rail; columns sit <b>in the order you opened them</b>, not
        declaration order. The rail button keeps the accent stripe while its column is
        open, and shows a pin glyph when pinned. Pinning works exactly as it does
        vertically: a pinned column survives the next panel being opened.
      </p>
      <p class="note">
        <code>railSide</code> docks the rail to either edge and the columns always grow
        AWAY from it — rail left, columns run left-to-right; rail right, they mirror and
        run right-to-left, so a panel always appears to come out of its own button. The
        open ORDER is identical either way; only the reading direction flips.
      </p>

      <div class="row">
        <Card cap='horizontal + fill — columns split the width' wide>
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px' }}>
              <button
                class="demo-btn"
                data-active={railSide() === 'left' ? '' : undefined}
                onClick={() => setRailSide('left')}
              >
                rail left
              </button>
              <button
                class="demo-btn"
                data-active={railSide() === 'right' ? '' : undefined}
                onClick={() => setRailSide('right')}
              >
                rail right
              </button>
            </div>
            <AccordionGroup
              orientation="horizontal"
              railSide={railSide()}
              mode="fill"
              policy="single"
              height="360px"
              storageKey="playground:acc:rail"
              ariaLabel="Horizontal rail dock"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `rail:${id}`)}
              onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', `rail:${id}`)}
              onOrderChange={(order) => log.log('onOrderChange', order.join(','))}
              onSizeChange={(sizes) => log.log('onSizeChange', sizes)}
              onTearOff={(id) => log.log('onTearOff', id)}
              onDock={(id) => log.log('onDock', id)}
              onTearOffError={(id, reason) => log.log('onTearOffError', { id, reason })}
            >
              {/* `tearOffable` is opt-in per panel, and these two are the demo of
                  it: a panel whose content assumes it shares a document with the
                  dock should not advertise the affordance. */}
              <AccordionPanel id="r-solution" title="Solution Explorer" count={7} tearOffable defaultOpen>
                <Rows n={12} label="file" />
              </AccordionPanel>
              <AccordionPanel id="r-props" title="Properties" count={12} tearOffable>
                <Rows n={12} label="prop" />
              </AccordionPanel>
              <AccordionPanel id="r-toolbox" title="Toolbox">
                <Rows n={10} label="tool" />
              </AccordionPanel>
              <AccordionPanel id="r-errors" title="Error List" count={3}>
                <Rows n={6} label="error" />
              </AccordionPanel>
              <AccordionPanel id="r-output" title="Output" pinnable={false}>
                <Rows n={14} label="line" />
              </AccordionPanel>
            </AccordionGroup>
            <p class="note">
              Pin two, open a third — the pinned columns hold their slots and the new one
              lands to their right. Collapse everything and you are left with just the
              rail, which is the sidebar-collapse behaviour. Persisted, so a reload keeps
              both the open set and the order.
            </p>
            <p class="note">
              <strong>Tear-off:</strong> Solution Explorer and Properties carry a ⤢ in
              their title bar — it pops the panel into its own OS window, which keeps
              rendering live because the content is <em>moved</em> there rather than
              re-created. Move or resize that window and dock it again with ⤓; it reopens
              where you left it. Closing the window docks the panel too, and closing this
              tab takes its popups with it. A blocked popup leaves the panel exactly where
              it was rather than pretending it left.
            </p>
          </div>
        </Card>
      </div>

      <div class="row">
        <Card cap='horizontal + multi + natural — fixed-width columns, group scrolls' wide>
          <div style={{ width: '100%', overflow: 'auto' }}>
            <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px' }}>
              <button class="demo-btn" onClick={() => natApi?.collapseAll()}>
                collapse all
              </button>
              <button class="demo-btn" onClick={() => natApi?.expandAll()}>
                expand all
              </button>
            </div>
            <AccordionGroup
              apiRef={(a) => (natApi = a)}
              orientation="horizontal"
              mode="natural"
              policy="multi"
              height="300px"
              ariaLabel="Horizontal natural dock"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `railnat:${id}`)}
              onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', `railnat:${id}`)}
            >
              <AccordionPanel id="rn-a" title="Watchlist" count={5} defaultOpen>
                <Rows n={8} label="sym" />
              </AccordionPanel>
              <AccordionPanel id="rn-b" title="Positions" count={2}>
                <Rows n={8} label="pos" />
              </AccordionPanel>
              <AccordionPanel id="rn-c" title="Orders">
                <Rows n={8} label="ord" />
              </AccordionPanel>
              <AccordionPanel id="rn-d" title="Chain">
                <Rows n={8} label="strike" />
              </AccordionPanel>
            </AccordionGroup>
            <p class="note">
              <code>policy="multi"</code> here, so open as many as you like — each column
              is a fixed <code>--acc-col-width</code> and the group scrolls sideways once
              they overflow. This is the variant where open-ORDER is easiest to see.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
