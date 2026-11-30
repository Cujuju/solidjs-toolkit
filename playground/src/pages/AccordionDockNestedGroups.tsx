import { type JSX } from 'solid-js';
import { AccordionGroup, AccordionPanel } from '@cujuju/solidjs-accordion-dock';
import { Card, type EventLogApi } from '../ui';
import { GroupToolbar, Rows } from './AccordionDockDemoParts.js';

export function AccordionDockNestedGroups({ log }: { log: EventLogApi }): JSX.Element {
  return (
    <>
      <h2>Customisation — icons, accents, labels, sizes</h2>
      <p class="note">
        Every panel takes <code>icon</code>, <code>railLabel</code> (a shorter string for
        the rotated rail button), <code>tooltip</code>, <code>accent</code> (recolours
        that panel's rail marker, pin and focus ring — it just sets
        <code> --acc-accent</code> on the subtree), <code>minSize</code>,
        <code> defaultSize</code>, <code>closable</code>, <code>lazyMount</code>, plus
        <code> class</code> / <code>headerClass</code> / <code>contentClass</code> /
        <code> railClass</code> / <code>style</code> hooks.
      </p>
      <div class="row">
        <Card cap="per-panel icon + accent + railLabel" wide>
          <div style={{ width: '100%' }}>
            <AccordionGroup
              orientation="horizontal"
              mode="fill"
              policy="multi"
              height="300px"
              ariaLabel="Customisation demo"
            >
              <AccordionPanel
                id="c-a"
                title="Positions"
                railLabel="POS"
                icon="📈"
                accent="#10b981"
                tooltip="Open positions"
                count={4}
                minSize={160}
                defaultOpen
              >
                <Rows n={6} label="pos" />
              </AccordionPanel>
              <AccordionPanel
                id="c-b"
                title="Risk"
                railLabel="RISK"
                icon="⚠"
                accent="#f59e0b"
                tooltip="Risk console"
              >
                <Rows n={6} label="greek" />
              </AccordionPanel>
              <AccordionPanel
                id="c-c"
                title="Alerts"
                railLabel="ALRT"
                icon="🔔"
                accent="#ef4444"
                count={2}
                lazyMount
              >
                <Rows n={6} label="alert" />
              </AccordionPanel>
            </AccordionGroup>
          </div>
        </Card>
      </div>

      <h2>Levels — nested groups, each with its own accordion + pins</h2>
      <div class="row">
        <Card cap="fill mode, two levels deep">
          <div style={{ width: '340px' }}>
            <AccordionGroup
              mode="fill"
              policy="single"
              height="440px"
              storageKey="playground:acc:nested"
              ariaLabel="Nested dock"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `L0:${id}`)}
              onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', `L0:${id}`)}
            >
              <AccordionPanel id="explorer" title="Solution Explorer" defaultOpen>
                <AccordionGroup
                  mode="fill"
                  policy="single"
                  storageKey="playground:acc:nested:explorer"
                  ariaLabel="Explorer sub-sections"
                  onChange={(id, open) => log.log(open ? 'open' : 'close', `L1:${id}`)}
                  onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', `L1:${id}`)}
                >
                  <AccordionPanel id="src" title="src" count={24} defaultOpen>
                    <Rows n={6} label="module" />
                  </AccordionPanel>
                  <AccordionPanel id="tests" title="tests" count={9}>
                    <Rows n={6} label="spec" />
                  </AccordionPanel>
                  <AccordionPanel id="assets" title="assets" count={41}>
                    <Rows n={6} label="asset" />
                  </AccordionPanel>
                </AccordionGroup>
              </AccordionPanel>

              <AccordionPanel id="team" title="Team Explorer">
                <Rows n={6} label="branch" />
              </AccordionPanel>

              <AccordionPanel id="errors" title="Error List" count={3}>
                <Rows n={6} label="error" />
              </AccordionPanel>
            </AccordionGroup>
            <p class="note">
              The inner group is a full accordion in its own right — its own single-open
              policy, its own pins, its own <code>storageKey</code>. Persisted here, so
              reload the page to see both levels come back.
            </p>
          </div>
        </Card>

        <Card cap='policy="multi" — pins still gate collapse-all'>
          <div style={{ width: '300px' }}>
            <AccordionGroup
              mode="natural"
              policy="multi"
              ariaLabel="Multi-open group"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `multi:${id}`)}
              onPinChange={(id, pinned) => log.log(pinned ? 'pin' : 'unpin', `multi:${id}`)}
            >
              <AccordionPanel id="m-a" title="Watch 1" defaultOpen>
                <Rows n={3} label="sym" />
              </AccordionPanel>
              <AccordionPanel id="m-b" title="Watch 2" defaultOpen>
                <Rows n={3} label="sym" />
              </AccordionPanel>
              <AccordionPanel id="m-c" title="Locals">
                <Rows n={3} label="var" />
              </AccordionPanel>
              <GroupToolbar />
            </AccordionGroup>
            <p class="note">
              Nothing auto-collapses here, so the pin's ONLY job is to survive
              <code> collapse all</code>. Pin one, hit collapse all.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
