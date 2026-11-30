import { vi } from 'vitest';
import { render } from 'solid-js/web';
import { AccordionGroup } from '../AccordionGroup.js';
import { AccordionPanel } from '../AccordionPanel.js';
import type { AccordionGroupApi, AccordionOrientation } from '../context.js';

export function mountGroup(options: {
  orientation: AccordionOrientation;
  autoHide?: boolean;
  panels: readonly { id: string; defaultOpen?: boolean }[];
}) {
  const onPinChange = vi.fn();
  let api!: AccordionGroupApi;

  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(
    () => (
      <AccordionGroup
        orientation={options.orientation}
        policy="multi"
        autoHide={options.autoHide ?? true}
        apiRef={(a) => (api = a)}
        onPinChange={onPinChange}
      >
        {options.panels.map((p) => (
          <AccordionPanel id={p.id} title={p.id} defaultOpen={p.defaultOpen}>
            <div data-testid={`${p.id}-body`}>{p.id} body</div>
          </AccordionPanel>
        ))}
      </AccordionGroup>
    ),
    container,
  );

  const panelEl = (id: string): HTMLElement | null =>
    container.querySelector(`.acc-panel[data-panel-id="${id}"]`) ??
    // The panel does not carry its id as an attribute in every build; fall back to
    // position, which is stable for these fixtures.
    (container.querySelectorAll('.acc-panel')[
      options.panels.findIndex((p) => p.id === id)
    ] as HTMLElement | undefined) ??
    null;

  return {
    api: () => api,
    container,
    panelEl,
    onPinChange,
    unmount: () => {
      dispose();
      container.remove();
    },
  };
}

export const TWO = [{ id: 'a' }, { id: 'b' }] as const;
