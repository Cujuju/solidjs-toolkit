import { describe, expect, it } from 'vitest';
import { Show, createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { AccordionGroup } from '../AccordionGroup.js';
import { AccordionPanel } from '../AccordionPanel.js';
import type { AccordionGroupApi } from '../context.js';
import { mountGroup, TWO } from './autoHideFixture.js';

/**
 * AUTO-HIDE IN `vertical` — the parity contract. jsdom has no layout, so the overlay is
 * asserted structurally. See DESIGN_NOTES.md § src/__tests__/verticalAutoHide.test.tsx:7.
 */

describe('vertical auto-hide — a flyout is possible at all', () => {
  it('an open UNPINNED panel is a flyout', () => {
    // The bug this replaces: `isFlyout` returned false for vertical outright, so
    // the `autoHide` prop was silently inert and the panel just docked.
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);

    expect(g.api().isFlyout('a')).toBe(true);
    g.unmount();
  });

  it('an open PINNED panel is NOT a flyout — it takes real space', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);
    g.api().togglePin('a');

    expect(g.api().isPinned('a')).toBe(true);
    expect(g.api().isFlyout('a')).toBe(false);
    g.unmount();
  });

  it('pinning a flyout promotes it in place, with no transition code', () => {
    // The derivation contract: `isFlyout` is a predicate over open × pinned, so
    // promotion is a state change, never a move.
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);
    expect(g.api().isFlyout('a')).toBe(true);

    g.api().togglePin('a');
    expect(g.api().isFlyout('a')).toBe(false);

    g.api().togglePin('a');
    expect(g.api().isFlyout('a')).toBe(true);
    g.unmount();
  });

  it('a CLOSED panel is never a flyout, pinned or not', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    expect(g.api().isFlyout('a')).toBe(false);
    g.api().togglePin('a');
    expect(g.api().isFlyout('a')).toBe(false);
    g.unmount();
  });

  it('autoHide off → an open unpinned panel docks, as before', () => {
    const g = mountGroup({ orientation: 'vertical', autoHide: false, panels: TWO });
    g.api().setOpen('a', true);
    expect(g.api().isFlyout('a')).toBe(false);
    g.unmount();
  });
});

describe('vertical auto-hide — the activator survives', () => {
  it('the header bar stays in the DOM while its panel is flying out', () => {
    // THE invariant: the flyout is anchored to this element and dismissed through it.
        // Horizontal removes the docked shell wholesale, which in vertical would take the
        // header with it.
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);

    const el = g.panelEl('a');
    expect(el).not.toBeNull();
    expect(el!.querySelector('.acc-header-row')).not.toBeNull();
    g.unmount();
  });

  it('the flying-out panel is marked, so CSS can size it as collapsed', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);

    expect(g.panelEl('a')!.getAttribute('data-flyout')).toBe('true');
    g.unmount();
  });

  it('the flying-out shell carries no inline flex, so an explicit size cannot grow it', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setSize('a', 200);
    g.api().setOpen('a', true);

    expect(g.panelEl('a')!.style.flex).toBe('');
    g.unmount();
  });

  it('unmounting an open flyout panel removes its flyout', () => {
    const [showA, setShowA] = createSignal(true);
    let api!: AccordionGroupApi;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const dispose = render(
      () => (
        <AccordionGroup orientation="vertical" policy="multi" autoHide apiRef={(a) => (api = a)}>
          <Show when={showA()}>
            <AccordionPanel id="a" title="a">
              <div>a body</div>
            </AccordionPanel>
          </Show>
          <AccordionPanel id="b" title="b">
            <div>b body</div>
          </AccordionPanel>
        </AccordionGroup>
      ),
      container,
    );
    api.setOpen('a', true);
    expect(api.isFlyout('a')).toBe(true);
    expect(document.querySelector('.acc-flyout')).not.toBeNull();

    setShowA(false);

    expect(api.isFlyout('a')).toBe(false);
    expect(document.querySelector('.acc-flyout')).toBeNull();
    expect(api.visualOpenIds()).toEqual([]);

    // Remembered open state survives the unmount.
    setShowA(true);
    expect(api.isFlyout('a')).toBe(true);
    dispose();
    container.remove();
  });

  it("the panel's inline content host is hidden, so the content is not in flow twice", () => {
    // The subtree is portalled into the flyout; the inline host must not also render it,
        // or the panel would reflow exactly as a docked one does.
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);

    const host = g.panelEl('a')!.querySelector('.acc-content') as HTMLElement | null;
    expect(host).not.toBeNull();
    expect(host!.hasAttribute('hidden')).toBe(true);
    g.unmount();
  });

  it('a PINNED panel keeps its content in flow — that is what pinning means', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);
    g.api().togglePin('a');

    const host = g.panelEl('a')!.querySelector('.acc-content') as HTMLElement | null;
    expect(host!.hasAttribute('hidden')).toBe(false);
    expect(g.panelEl('a')!.getAttribute('data-flyout')).toBe('false');
    g.unmount();
  });
});

describe('auto-hide — keyboard focus dismissal', () => {
  it('focus entering a portalled child popover keeps the flyout; focus elsewhere dismisses it', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);
    expect(g.api().isFlyout('a')).toBe(true);

    // A select's options, portalled outside the flyout, as the pointer path already exempts.
    const childPopover = document.createElement('div');
    childPopover.setAttribute('popover', 'manual');
    const option = document.createElement('button');
    childPopover.appendChild(option);
    document.body.appendChild(childPopover);
    option.focus();
    expect(g.api().isOpen('a')).toBe(true);

    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    expect(g.api().isOpen('a')).toBe(false);

    childPopover.remove();
    outside.remove();
    g.unmount();
  });
});
