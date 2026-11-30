import { type JSX } from 'solid-js';
import { Code, EventLog, createEventLog } from '../ui';
import { AccordionDockSizing } from './AccordionDockSizing.js';
import { AccordionDockRail } from './AccordionDockRail.js';
import { AccordionDockMillerColumns } from './AccordionDockMillerColumns.js';
import { AccordionDockNestedGroups } from './AccordionDockNestedGroups.js';
import { AccordionDockLayouts } from './AccordionDockLayouts.js';
import { AccordionDockAppearance } from './AccordionDockAppearance.js';

/**
 * The accordion-dock demo and its DESIGN SURFACE: does `fill` or `natural` sizing feel right,
 * and does the pin read as "exempt from auto-collapse"? Consumed by package name, like a
 * consumer.
 */

export function AccordionDockPage(): JSX.Element {
  const log = createEventLog();

  return (
    <>
      <h1>accordion-dock <span class="readout">@cujuju/solidjs-accordion-dock</span></h1>
      <p class="note">
        A Visual Studio style dock: a stack of collapsible panels where opening one
        auto-collapses its siblings (<code>policy="single"</code>) — except the ones
        you have <b>pinned</b>. The pin is the whole idea: it exempts a panel from the
        accordion's auto-collapse and from <code>collapseAll()</code>, so you can keep
        two or three panels permanently open and let the rest take turns in the
        remaining space.
      </p>

      <Code cap="usage">{`
import { AccordionGroup, AccordionPanel } from '@cujuju/solidjs-accordion-dock';

<AccordionGroup mode="fill" policy="single" height="420px" storageKey="app:dock">
  <AccordionPanel id="solution" title="Solution Explorer" defaultOpen>
    <Tree />
  </AccordionPanel>
  <AccordionPanel id="props" title="Properties" count={12}>
    <PropertyGrid />
  </AccordionPanel>
  <AccordionPanel id="output" title="Output" pinnable={false}>
    <Log />
  </AccordionPanel>
</AccordionGroup>

// Same panels, sidebar-style: collapsed ones become buttons in a left rail,
// open ones expand out to the right in the order they were opened.
<AccordionGroup orientation="horizontal" mode="fill" height="360px">
  ...same children...
</AccordionGroup>
`}</Code>

      <AccordionDockSizing log={log} />
      <AccordionDockRail log={log} />
      <AccordionDockMillerColumns log={log} />
      <AccordionDockNestedGroups log={log} />
      <AccordionDockLayouts log={log} />
      <AccordionDockAppearance log={log} />

      <h2>Keyboard</h2>
      <p class="note">
        Activators are a roving group — the stacked headers in <code>vertical</code>, the
        rail buttons in <code>horizontal</code>, same handler for both. <b>↑/↓</b> move
        between them (wrapping), <b>Home/End</b> jump to the ends, <b>→</b> expands,
        <b> ←</b> collapses, <b>Space/Enter</b> toggles. Tab enters the panel content, so
        traversing a 6-panel dock costs one Tab, not six. Note that the nav axis is
        vertical in BOTH orientations — the activators stack downward either way, so
        ←/→ never has to mean two different things.
      </p>

      <EventLog
        log={log}
        hint="Watch the auto-collapse: opening one panel emits a close for each unpinned sibling."
      />
    </>
  );
}
