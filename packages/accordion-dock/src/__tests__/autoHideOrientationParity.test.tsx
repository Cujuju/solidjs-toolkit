import { describe, expect, it } from 'vitest';
import { mountGroup, TWO } from './autoHideFixture.js';

describe('the orientation-neutral parts did not fork', () => {
  it('collapseKeepPin and closeAndUnpin behave identically in vertical', () => {
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);
    g.api().togglePin('a');

    g.api().collapseKeepPin('a');
    expect(g.api().isOpen('a')).toBe(false);
    expect(g.api().isPinned('a')).toBe(true); // the pin SURVIVES

    g.api().setOpen('a', true);
    g.api().closeAndUnpin('a');
    expect(g.api().isOpen('a')).toBe(false);
    expect(g.api().isPinned('a')).toBe(false); // the pin is DROPPED
    g.unmount();
  });

  it('showsRailButton collapses to "always" in vertical, with no special case', () => {
    // A vertical panel's activator is its own header, always rendered — so the rail-button
        // question has one answer, and that is the rule returning the same value for every input.
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    expect(g.api().showsRailButton('a')).toBe(true);
    g.api().setOpen('a', true);
    g.api().togglePin('a');
    expect(g.api().showsRailButton('a')).toBe(true);
    g.unmount();
  });

  it('partitionAtRail is INERT in vertical — the rail is a horizontal concept', () => {
    // Confirmed rather than assumed: `railDivider` gates on orientation, so a pinned vertical
        // panel is not dragged into a "static region" that has no meaning on this axis.
    const g = mountGroup({ orientation: 'vertical', panels: TWO });
    g.api().setOpen('a', true);
    g.api().togglePin('a');

    expect(g.api().railDivider()).toBe(false);
    expect(g.api().isStaticColumn('a')).toBe(false);
    expect(g.api().isRailBoundary('a')).toBe(false);
    g.unmount();
  });
});

describe('horizontal is unchanged', () => {
  it('still flies out when open and unpinned', () => {
    const g = mountGroup({ orientation: 'horizontal', panels: TWO });
    g.api().setOpen('a', true);
    expect(g.api().isFlyout('a')).toBe(true);
    g.unmount();
  });

  it('still removes the docked shell from the layout while flying out', () => {
    // The horizontal-only rule: the rail button is the activator, so the column
    // can go entirely.
    const g = mountGroup({ orientation: 'horizontal', panels: TWO });
    g.api().setOpen('a', true);
    expect(g.panelEl('a')!.getAttribute('data-flyout')).toBe('true');
    g.unmount();
  });

  it('still puts a pinned open column in the static region', () => {
    const g = mountGroup({ orientation: 'horizontal', panels: TWO });
    g.api().setOpen('a', true);
    g.api().togglePin('a');

    expect(g.api().railDivider()).toBe(true);
    expect(g.api().isStaticColumn('a')).toBe(true);
    g.unmount();
  });
});
