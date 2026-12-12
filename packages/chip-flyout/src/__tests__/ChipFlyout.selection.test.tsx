import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { ChipFlyout, type ChipOption } from '../ChipFlyout.js';
import { EMPTY_TRI_STATE, type TriStateValue } from '@cujuju/solidjs-tri-state-chip';
import { valueAt } from '../../../_shared/testing.js';
import { OPTIONS, trigger, chips, setupChipFlyoutTest } from './ChipFlyout.fixtures.js';

setupChipFlyoutTest();

describe('ChipFlyout — multi mode', () => {
  it('toggles a value into the array on chip click', () => {
    const onChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={onChange} />
    ));
    fireEvent.click(trigger(container));
    fireEvent.click(valueAt(chips(), 0));
    expect(onChange).toHaveBeenCalledWith(['a']);
  });

  it('removes a selected value on second chip click', () => {
    const onChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={['a']} onChange={onChange} />
    ));
    fireEvent.click(trigger(container));
    fireEvent.click(valueAt(chips(), 0));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('shows an included count badge on the trigger', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={['a', 'b']} onChange={() => {}} />
    ));
    expect(trigger(container).querySelector('.cujuju-cf-badge--included')?.textContent).toBe('+2');
  });
});

describe('ChipFlyout — tri-state mode', () => {
  it('cycles an option unselected -> included on first chip click', () => {
    const onChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout
        mode="tri-state"
        label="Status"
        options={OPTIONS}
        value={{ ...EMPTY_TRI_STATE }}
        onChange={onChange}
      />
    ));
    fireEvent.click(trigger(container));
    fireEvent.click(valueAt(chips(), 0));
    expect(onChange).toHaveBeenCalledWith({ included: ['a'], excluded: [] });
  });

  it('renders +N / -N badges from the tri-state value', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="tri-state"
        label="Status"
        options={OPTIONS}
        value={{ included: ['a'], excluded: ['b'] }}
        onChange={() => {}}
      />
    ));
    expect(trigger(container).querySelector('.cujuju-cf-badge--included')?.textContent).toBe('+1');
    expect(trigger(container).querySelector('.cujuju-cf-badge--excluded')?.textContent).toBe('−1');
  });

  it('shows a Clear action that resets the value', () => {
    const onChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout
        mode="tri-state"
        label="Status"
        options={OPTIONS}
        value={{ included: ['a'], excluded: [] }}
        onChange={onChange}
      />
    ));
    fireEvent.click(trigger(container));
    const clear = document.querySelector<HTMLButtonElement>('.cujuju-cf-clear');
    expect(clear).not.toBeNull();
    fireEvent.click(clear!);
    expect(onChange).toHaveBeenCalledWith({ included: [], excluded: [] });
  });

  it('omits the Clear action when the value is empty', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="tri-state"
        label="Status"
        options={OPTIONS}
        value={{ ...EMPTY_TRI_STATE }}
        onChange={() => {}}
      />
    ));
    fireEvent.click(trigger(container));
    expect(document.querySelector('.cujuju-cf-clear')).toBeNull();
  });
});

describe('ChipFlyout — grouping & typeahead', () => {
  it('preserves group-specific labels for a shared value in the default layout', () => {
    const options = [
      { value: 'a', label: 'Alpha', group: 'Greek' },
      { value: 'a', label: 'A', group: 'Latin' },
    ];
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Letters" options={options} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(chips().map(chip => chip.textContent)).toEqual(['Alpha', 'A']);
  });

  it('renders a group header when options carry a group', () => {
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={[
          { value: 'a', label: 'Alpha', group: 'letters' },
          { value: '1', label: 'One', group: 'numbers' },
        ]}
        value={[]}
        onChange={() => {}}
      />
    ));
    fireEvent.click(trigger(container));
    const headers = [...document.querySelectorAll('.cujuju-cf-group-header')];
    expect(headers.map((h) => h.textContent)).toEqual(['Letters', 'Numbers']);
  });

  it('renders a search input when onSearchInput is wired', () => {
    const onSearchInput = vi.fn();
    const { container } = render(() => (
      <ChipFlyout
        mode="multi"
        label="Tags"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        onSearchInput={onSearchInput}
      />
    ));
    fireEvent.click(trigger(container));
    const search = document.querySelector<HTMLInputElement>('.cujuju-cf-search');
    expect(search).not.toBeNull();
    fireEvent.input(search!, { target: { value: 'al' } });
    expect(onSearchInput).toHaveBeenCalledWith('al');
  });
});

describe('ChipFlyout — non-neutral chips sort first', () => {
  const ABC = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
    { value: 'c', label: 'Gamma' },
  ];
  const LABELS = ['Alpha', 'Beta', 'Gamma', 'One', 'Two'];

  /** Chip labels in DOM order. Matched by label so a state glyph can't break the read. */
  function chipOrder(): (string | undefined)[] {
    return chips().map((c) => LABELS.find((l) => c.textContent!.includes(l)));
  }
  function chipByLabel(label: string): HTMLButtonElement {
    const el = chips().find((c) => c.textContent!.includes(label));
    if (!el) throw new Error(`expected a chip labelled ${label}`);
    return el;
  }

  function renderMulti(initial: string[], options: ChipOption[] = ABC, extra: { sort?: boolean } = {}) {
    const [value, setValue] = createSignal<string[]>(initial);
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={options} value={value()} onChange={setValue} sort={extra.sort} />
    ));
    return container;
  }

  it('hoists chips that are non-neutral when the panel opens', () => {
    const container = renderMulti(['c']);
    fireEvent.click(trigger(container));
    expect(chipOrder()).toEqual(['Gamma', 'Alpha', 'Beta']);
  });

  it('hoists both enabled and disabled tri-state chips, keeping their order', () => {
    const { container } = render(() => (
      <ChipFlyout mode="tri-state" label="Status" options={ABC} value={{ included: ['c'], excluded: ['b'] }} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(chipOrder()).toEqual(['Beta', 'Gamma', 'Alpha']);
  });

  it('does not move a chip toggled while open, in either direction', () => {
    const container = renderMulti(['c']);
    fireEvent.click(trigger(container));
    fireEvent.click(chipByLabel('Beta'));
    expect(chipOrder()).toEqual(['Gamma', 'Alpha', 'Beta']);
    fireEvent.click(chipByLabel('Gamma'));
    expect(chipOrder()).toEqual(['Gamma', 'Alpha', 'Beta']);
  });

  it('re-sorts on the next open', () => {
    const container = renderMulti(['c']);
    fireEvent.click(trigger(container));
    fireEvent.click(chipByLabel('Gamma'));
    fireEvent.click(chipByLabel('Beta'));
    fireEvent.click(trigger(container));
    fireEvent.click(trigger(container));
    expect(chipOrder()).toEqual(['Beta', 'Alpha', 'Gamma']);
  });

  it('respects `sort` within the hoisted and remaining runs', () => {
    const container = renderMulti(['c', 'b'], [ABC[2]!, ABC[1]!, ABC[0]!], { sort: true });
    fireEvent.click(trigger(container));
    expect(chipOrder()).toEqual(['Beta', 'Gamma', 'Alpha']);
  });

  it('hoists within its group and leaves group order alone', () => {
    const container = renderMulti(['2'], [
      { value: 'a', label: 'Alpha', group: 'letters' },
      { value: 'b', label: 'Beta', group: 'letters' },
      { value: '1', label: 'One', group: 'numbers' },
      { value: '2', label: 'Two', group: 'numbers' },
    ]);
    fireEvent.click(trigger(container));
    const headers = [...document.querySelectorAll('.cujuju-cf-group-header')];
    expect(headers.map((h) => h.textContent)).toEqual(['Letters', 'Numbers']);
    expect(chipOrder()).toEqual(['Alpha', 'Beta', 'Two', 'One']);
  });

  it('does not move a tri-state chip cycled through every state while open', () => {
    const [value, setValue] = createSignal<TriStateValue>({ included: ['c'], excluded: [] });
    const { container } = render(() => (
      <ChipFlyout mode="tri-state" label="Status" options={ABC} value={value()} onChange={setValue} />
    ));
    fireEvent.click(trigger(container));
    const atOpen = ['Gamma', 'Alpha', 'Beta'];
    expect(chipOrder()).toEqual(atOpen);
    fireEvent.click(chipByLabel('Beta')); // included
    fireEvent.click(chipByLabel('Beta')); // excluded
    fireEvent.click(chipByLabel('Gamma')); // excluded
    expect(chipOrder()).toEqual(atOpen);
    fireEvent.click(chipByLabel('Gamma')); // unselected
    expect(chipOrder()).toEqual(atOpen);
  });

  it('snapshots on a parent-driven open and re-sorts on the next one', () => {
    const [open, setOpen] = createSignal(false);
    const [value, setValue] = createSignal<string[]>(['c']);
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={ABC} value={value()} onChange={setValue} open={open()} onOpenChange={setOpen} />
    ));
    setOpen(true);
    expect(chipOrder()).toEqual(['Gamma', 'Alpha', 'Beta']);
    fireEvent.click(chipByLabel('Beta'));
    expect(chipOrder()).toEqual(['Gamma', 'Alpha', 'Beta']);
    setOpen(false);
    setOpen(true);
    expect(chipOrder()).toEqual(['Beta', 'Gamma', 'Alpha']);
  });
});
