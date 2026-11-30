import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { ChipFlyout } from '../ChipFlyout.js';
import { OPTIONS, trigger, setupChipFlyoutTest } from './ChipFlyout.fixtures.js';

setupChipFlyoutTest();

describe('ChipFlyout — tab strip', () => {
  const TABS = [
    { id: 'mangadex', label: 'MangaDex' },
    { id: 'local', label: 'Local' },
  ];
  /** Three entries so wrap-around and Home/End land somewhere DIFFERENT from the neighbour
   *  step; with two tabs every movement assertion is satisfied by the same element. */
  const THREE_TABS = [
    { id: 'mangadex', label: 'MangaDex' },
    { id: 'nhentai', label: 'nhentai' },
    { id: 'local', label: 'Local' },
  ];

  function tabButtons(): HTMLButtonElement[] {
    return [...document.querySelectorAll<HTMLButtonElement>('.cujuju-cf-tab')];
  }

  it('renders no tab strip when `tabs` is absent', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(document.querySelector('[role="tablist"]')).toBeNull();
    expect(tabButtons()).toHaveLength(0);
  });

  it('renders no tab strip when `tabs` is empty', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={[]}
      />
    ));
    fireEvent.click(trigger(container));
    expect(document.querySelector('[role="tablist"]')).toBeNull();
  });

  it('renders one tab per entry and marks the active one', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={TABS}
        activeTab="local"
        onTabChange={() => {}}
      />
    ));
    fireEvent.click(trigger(container));
    const tabs = tabButtons();
    expect(tabs.map((t) => t.textContent)).toEqual(['MangaDex', 'Local']);
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    // Roving tabindex: exactly one tab stop, on the active tab.
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['-1', '0']);
  });

  it('falls back to the first tab when `activeTab` is unset', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={TABS}
      />
    ));
    fireEvent.click(trigger(container));
    expect(tabButtons()[0]!.getAttribute('aria-selected')).toBe('true');
  });

  it('fires onTabChange with the clicked tab id', () => {
    const onTabChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={TABS}
        activeTab="mangadex"
        onTabChange={onTabChange}
      />
    ));
    fireEvent.click(trigger(container));
    fireEvent.click(tabButtons()[1]!);
    expect(onTabChange).toHaveBeenCalledWith('local');
  });

  it('arrow keys move FOCUS only, wrapping at the ends', () => {
    const onTabChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={THREE_TABS}
        activeTab="mangadex"
        onTabChange={onTabChange}
      />
    ));
    fireEvent.click(trigger(container));
    const [first, middle, last] = tabButtons() as [
      HTMLButtonElement,
      HTMLButtonElement,
      HTMLButtonElement,
    ];

    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(middle);
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(middle, { key: 'End' });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(middle, { key: 'Home' });
    expect(document.activeElement).toBe(first);

    // Manual activation: moving focus must not select, or a caller that
    // re-queries per tab would fetch once for every keypress.
    expect(onTabChange).not.toHaveBeenCalled();
    // ...and the selection is unmoved.
    expect(first.getAttribute('aria-selected')).toBe('true');
  });

  it('activates the focused tab on Enter', () => {
    const onTabChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={THREE_TABS}
        activeTab="mangadex"
        onTabChange={onTabChange}
      />
    ));
    fireEvent.click(trigger(container));
    fireEvent.keyDown(tabButtons()[0]!, { key: 'ArrowRight' });
    // A native <button> turns Enter/Space into a click; assert through the
    // click the browser would synthesise on the now-focused tab.
    fireEvent.click(document.activeElement!);
    expect(onTabChange).toHaveBeenCalledTimes(1);
    expect(onTabChange).toHaveBeenCalledWith('nhentai');
  });

  it('arrow keys reach the right tab after `tabs` shrinks while open', () => {
    const [tabs, setTabs] = createSignal<typeof THREE_TABS>(THREE_TABS);
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={tabs()}
        activeTab="mangadex"
      />
    ));
    fireEvent.click(trigger(container));
    // Same objects, middle one removed: `For` keeps the surviving buttons.
    setTabs([THREE_TABS[0]!, THREE_TABS[2]!]);
    const [first, last] = tabButtons() as [HTMLButtonElement, HTMLButtonElement];
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(last);
  });

  it('falls back to the first tab when `activeTab` names no tab', () => {
    // A caller whose tab list is fed by an async query can hold a vanished id; the strip
    // must not end up with zero selected tabs and zero tab stops.
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={TABS}
        activeTab="a-source-that-was-removed"
      />
    ));
    fireEvent.click(trigger(container));
    const tabs = tabButtons();
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['0', '-1']);
  });

  it('pairs each tab with the option list via aria-controls', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        tabs={TABS}
        activeTab="local"
      />
    ));
    fireEvent.click(trigger(container));
    const panel = document.querySelector('[role="tabpanel"]')!;
    expect(panel).not.toBeNull();
    const tabs = tabButtons();
    for (const t of tabs) {
      expect(t.getAttribute('aria-controls')).toBe(panel.id);
    }
    // The panel names the ACTIVE tab as its label.
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs[1]!.id);
    // The chips live inside it.
    expect(panel.querySelector('.cujuju-cf-chips')).not.toBeNull();
  });

  it('adds no tabpanel role when there are no tabs', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(document.querySelector('[role="tabpanel"]')).toBeNull();
    // The wrapper still renders, so layout is identical either way.
    expect(document.querySelector('.cujuju-cf-tabpanel')).not.toBeNull();
  });

  it('renders the tab strip above the search input', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        onSearchInput={() => {}}
        tabs={TABS}
      />
    ));
    fireEvent.click(trigger(container));
    const body = document.querySelector('.cujuju-cf-body')!;
    const strip = body.querySelector('[role="tablist"]')!;
    const search = body.querySelector('.cujuju-cf-search')!;
    expect(strip.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
  });
});
