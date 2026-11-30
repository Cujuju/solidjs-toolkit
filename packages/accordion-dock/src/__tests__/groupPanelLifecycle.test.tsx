import { describe, expect, it, vi } from 'vitest';
import { createSignal, Show } from 'solid-js';
import { render } from 'solid-js/web';
import { AccordionGroup } from '../AccordionGroup.js';
import { AccordionLeaf } from '../AccordionLeaf.js';
import { AccordionPanel } from '../AccordionPanel.js';
import type { AccordionGroupApi, AccordionOrientation } from '../context.js';

describe('a leaf is controlled — the group asks, it does not command', () => {
  /**
   * Mounts a group holding one panel and one leaf whose `open` prop the TEST owns,
   * the way a consumer does.
   */
  function mountWithLeaf() {
    const onClose = vi.fn();
    const [leafOpen, setLeafOpen] = createSignal(true);
    // Separate from `leafOpen`: one models the consumer closing the pane, the other
    // models the component going away entirely (a route change, a `<Show>`).
    const [leafMounted, setLeafMounted] = createSignal(true);
    let api!: AccordionGroupApi;

    const container = document.createElement('div');
    document.body.appendChild(container);
    const dispose = render(
      () => (
        <AccordionGroup orientation="horizontal" policy="multi" apiRef={(a) => (api = a)}>
          <AccordionPanel id="files" title="Files" defaultOpen>
            <div>files</div>
          </AccordionPanel>
          <Show when={leafMounted()}>
            <AccordionLeaf id="detail" title="Detail" open={leafOpen()} onClose={onClose}>
              <div>detail</div>
            </AccordionLeaf>
          </Show>
        </AccordionGroup>
      ),
      container,
    );

    return {
      api: () => api,
      onClose,
      setLeafOpen,
      setLeafMounted,
      unmount: () => {
        dispose();
        container.remove();
      },
    };
  }

  it('setOpen(leaf, false) asks the owner instead of editing the open list', () => {
    /* THE defect. See DESIGN_NOTES.md § src/__tests__/groupInvariants.test.tsx:272. */
    const g = mountWithLeaf();
    expect(g.api().isOpen('detail')).toBe(true);

    g.api().setOpen('detail', false);

    expect(g.onClose).toHaveBeenCalledTimes(1);
    // Still open, because the owner has not flipped the prop yet. That is the
    // point: the group does not get to decide.
    expect(g.api().isOpen('detail')).toBe(true);
    g.unmount();
  });

  it('follows once the owner actually flips the prop', () => {
    const g = mountWithLeaf();
    g.api().setOpen('detail', false);
    g.setLeafOpen(false);
    expect(g.api().isOpen('detail')).toBe(false);
    g.unmount();
  });

  it('still closes a PANEL directly — only leaves are controlled', () => {
    // Guards the over-broad version of the fix.
    const g = mountWithLeaf();
    g.api().setOpen('files', false);
    expect(g.api().isOpen('files')).toBe(false);
    g.unmount();
  });

  it('drops a leaf from the open list when it unmounts', () => {
    // A leaf's open state mirrors a prop the consumer owns, so an entry outliving the
        // component is a claim about something gone — and it used to be persisted.
    const g = mountWithLeaf();
    expect(g.api().openOrder()).toContain('detail');

    g.setLeafMounted(false);
    expect(g.api().openOrder()).not.toContain('detail');
    g.unmount();
  });

  it('keeps a PANEL\'s open state across an unmount', () => {
    // The deliberate asymmetry, pinned so the purge above cannot widen into it: a panel's
        // open state is the group's own, and remembering it across a remount is intended.
    const g = mountWithLeaf();
    expect(g.api().openOrder()).toContain('files');
    g.setLeafMounted(false);
    expect(g.api().openOrder()).toContain('files');
    g.unmount();
  });
});

describe('an activator survives its own replacement', () => {
  /**
   * Mounts a group whose ORIENTATION the test drives, because that is what swaps one
   * activator for another under the same panel id.
   */
  function mountSwappable() {
    const [orientation, setOrientation] = createSignal<AccordionOrientation>('horizontal');
    let api!: AccordionGroupApi;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const dispose = render(
      () => (
        <AccordionGroup orientation={orientation()} policy="multi" apiRef={(a) => (api = a)}>
          <AccordionPanel id="a" title="A" defaultOpen>
            <div>a</div>
          </AccordionPanel>
        </AccordionGroup>
      ),
      container,
    );
    return {
      api: () => api,
      setOrientation,
      unmount: () => {
        dispose();
        container.remove();
      },
    };
  }

  /** An activator is only useful if it is in the document — a detached one reports
   *  a zero rect and swallows focus, both silently. */
  const liveActivator = (api: AccordionGroupApi): boolean => {
    const el = api.activatorElOf('a');
    return el !== undefined && document.contains(el);
  };

  it('keeps one through a horizontal→vertical swap', () => {
    const g = mountSwappable();
    expect(liveActivator(g.api())).toBe(true);
    g.setOrientation('vertical');
    expect(liveActivator(g.api())).toBe(true);
    g.unmount();
  });

  it('keeps one through a vertical→horizontal swap', () => {
    /* THE regression test. See DESIGN_NOTES.md § src/__tests__/groupInvariants.test.tsx:381. */
    const g = mountSwappable();
    g.setOrientation('vertical');
    expect(liveActivator(g.api())).toBe(true);
    g.setOrientation('horizontal');
    expect(liveActivator(g.api())).toBe(true);
    g.unmount();
  });

  it('survives repeated swaps', () => {
    const g = mountSwappable();
    for (let i = 0; i < 4; i++) {
      g.setOrientation('vertical');
      expect(liveActivator(g.api())).toBe(true);
      g.setOrientation('horizontal');
      expect(liveActivator(g.api())).toBe(true);
    }
    g.unmount();
  });
});
