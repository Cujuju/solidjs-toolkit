import { createSignal, type JSX } from 'solid-js';
import {
  AccordionGroup,
  AccordionLeaf,
  AccordionPanel,
  type AccordionAppearance,
  type AccordionOpenPlacement,
} from '@cujuju/solidjs-accordion-dock';
import { Card, Code, type EventLogApi } from '../ui';
import { Rows } from './AccordionDockDemoParts.js';

export function AccordionDockAppearance({ log }: { log: EventLogApi }): JSX.Element {
  const [appearance, setAppearance] = createSignal<AccordionAppearance>('cards');
  const [openPlacement, setOpenPlacement] = createSignal<AccordionOpenPlacement>('in-order');
  const [railDivider, setRailDivider] = createSignal(false);
  const [leafOpen, setLeafOpen] = createSignal(true);

  return (
    <>
      <h2>Appearance — one frame, or a card each</h2>
      <p class="note">
        <code>appearance</code> is CHROME ONLY: open, pin, reorder, sizing and flyouts
        behave identically under both, so it is safe to flip on a shipped dock.
        <code>flush</code> (the default) draws one frame around the whole dock and
        divides panels with hairline separators; <code>cards</code> moves the frame onto
        each panel — its own border, radius and surface, separated by
        <code>--acc-card-gap</code> — and the group stops drawing a frame at all, because
        a frame around a row of framed cards is a doubled line.
      </p>
      <Card cap='appearance — flush vs cards, both orientations' wide>
        <div style={{ width: '100%' }}>
          <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px', 'flex-wrap': 'wrap' }}>
            <button
              class="demo-btn"
              data-active={appearance() === 'cards' ? '' : undefined}
              onClick={() => setAppearance((v) => (v === 'cards' ? 'flush' : 'cards'))}
            >
              appearance: {appearance()}
            </button>
            <span class="readout">
              both orientations, one prop
            </span>
          </div>
          <div style={{ display: 'flex', gap: '16px', 'align-items': 'flex-start', 'flex-wrap': 'wrap' }}>
            <div style={{ width: '240px' }}>
            <AccordionGroup
              orientation="vertical"
              appearance={appearance()}
              policy="multi"
              ariaLabel="Appearance demo (vertical)"
            >
              <AccordionPanel id="ap-v-1" title="Symbols" count={4} defaultOpen>
                <p class="note">Cards stack with a vertical gap.</p>
              </AccordionPanel>
              <AccordionPanel id="ap-v-2" title="Strategies" count={2} defaultOpen>
                <p class="note">Each section is its own surface.</p>
              </AccordionPanel>
            </AccordionGroup>
            </div>

            <div style={{ width: '420px' }}>
            <AccordionGroup
              orientation="horizontal"
              appearance={appearance()}
              mode="fill"
              policy="multi"
              height="220px"
              ariaLabel="Appearance demo (horizontal)"
            >
              <AccordionPanel id="ap-h-1" title="One" defaultOpen>
                <p class="note">Columns sit side by side with a horizontal gap.</p>
              </AccordionPanel>
              <AccordionPanel id="ap-h-2" title="Two" defaultOpen>
                <p class="note">
                  The RAIL stays flush and is not a card — it never opens, holds no
                  content and cannot be pinned, so framing it as a peer of the panels
                  would be a category error.
                </p>
              </AccordionPanel>
            </AccordionGroup>
            </div>
          </div>
        </div>
      </Card>

      <h2>Open placement, rail divider, panel chrome</h2>
      <Code cap="more props">{`
<AccordionGroup orientation="horizontal" openPlacement="append" railDivider …>
  <AccordionPanel id="a" title="Watch" actions={<button>↻</button>} closable={false}
    headerClass="my-header" contentClass="my-content" railClass="my-rail-button">…</AccordionPanel>
  <AccordionPanel id="b" title="Notes" shrinkToContent>…</AccordionPanel>   // never taller than its content
  <AccordionLeaf id="leaf" open={open()} title="Detail" actions={…} closable shrinkToContent
    contentClass="my-content" onClose={() => setOpen(false)}>…</AccordionLeaf>
</AccordionGroup>

// Superseded by AccordionPanel's own tear-off portal; kept exported for compatibility:
<TearOffOutlet id="a" api={createTearOff(…)}>…</TearOffOutlet>
`}</Code>
      <Card cap="openPlacement · railDivider · actions · closable · shrinkToContent · headerClass / contentClass / railClass · leaf" wide>
        <div style={{ width: '100%' }}>
          <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '8px', 'flex-wrap': 'wrap' }}>
            <button class="demo-btn" onClick={() => setOpenPlacement((v) => (v === 'append' ? 'in-order' : 'append'))}>
              openPlacement: {openPlacement()}
            </button>
            <button class="demo-btn" data-active={railDivider() ? '' : undefined} onClick={() => setRailDivider((v) => !v)}>
              railDivider: {String(railDivider())}
            </button>
            <button class="demo-btn" disabled={leafOpen()} onClick={() => setLeafOpen(true)}>reopen leaf</button>
          </div>
          <AccordionGroup
            orientation="horizontal"
            mode="fill"
            policy="multi"
            height="260px"
            openPlacement={openPlacement()}
            railDivider={railDivider()}
            ariaLabel="Panel chrome demo"
            onChange={(id, open) => log.log(open ? 'open' : 'close', `chrome:${id}`)}
          >
            <AccordionPanel
              id="pc-watch"
              title="Watch"
              defaultOpen
              closable={false}
              actions={<button class="demo-btn" onClick={() => log.log('action', 'refresh')}>↻</button>}
              headerClass="demo-tinted"
              contentClass="demo-outlined"
              railClass="demo-tinted"
            >
              <p class="note">No close button; a header action that does not toggle.</p>
            </AccordionPanel>
            <AccordionPanel id="pc-notes" title="Notes" shrinkToContent>
              <p class="note">shrinkToContent: never wider than this text needs.</p>
            </AccordionPanel>
            <AccordionPanel id="pc-log" title="Log">
              <Rows n={8} label="line" />
            </AccordionPanel>
            <AccordionLeaf
              id="pc-leaf"
              open={leafOpen()}
              title="Detail"
              closable
              shrinkToContent
              actions={<button class="demo-btn" onClick={() => log.log('action', 'leaf')}>⋯</button>}
              contentClass="demo-outlined"
              onClose={() => setLeafOpen(false)}
            >
              <p class="note">A headless leaf with its own actions.</p>
            </AccordionLeaf>
          </AccordionGroup>
        </div>
      </Card>
    </>
  );
}
