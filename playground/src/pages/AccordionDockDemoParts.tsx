import { For, type JSX } from 'solid-js';
import { useAccordionGroup } from '@cujuju/solidjs-accordion-dock';

export function Rows(props: { n: number; label?: string }): JSX.Element {
  return (
    <div class="readout" style={{ padding: '4px 6px' }}>
      <For each={Array.from({ length: props.n }, (_, i) => i + 1)}>
        {(i) => <div>{props.label ?? 'row'} {i}</div>}
      </For>
    </div>
  );
}

/** Group-level controls, rendered INSIDE the group so they can reach its context.
 *  Doubles as the demo of `useAccordionGroup` for consumers building their own. */
export function GroupToolbar(): JSX.Element {
  const group = useAccordionGroup();
  return (
    <div
      style={{
        display: 'flex',
        gap: '6px',
        padding: '6px 8px',
        'border-top': '1px solid var(--acc-border)',
        flex: '0 0 auto',
      }}
    >
      <button class="demo-btn" onClick={() => group.collapseAll()}>
        collapse all
      </button>
      <button
        class="demo-btn"
        disabled={group.policy() === 'single'}
        title={
          group.policy() === 'single'
            ? 'no-op under policy="single" — an accordion cannot have all panels open'
            : undefined
        }
        onClick={() => group.expandAll()}
      >
        expand all
      </button>
    </div>
  );
}
