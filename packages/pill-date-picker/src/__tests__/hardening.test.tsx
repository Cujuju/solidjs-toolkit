/**
 * The five defects found before 0.2.0 shipped: `disabled` guarded only the trigger, two open
 * pickers shared one keypress, the cursor was an INDEX, no `aria-activedescendant`, and
 * `itemState` ran per render.
 */

import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillDatePicker } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { createMount, NOW, LADDER, pills, rows, panels, click, keyOnDocument as key } from './picker.fixtures.js';

const { mount } = createMount();

describe('1 — a disabled control is inert, panel and all', () => {
  it('closes an open ladder when the control becomes disabled', () => {
    const [dis, setDis] = createSignal(false);
    mount(() => (
      <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} disabled={dis()} />
    ));
    click(valueAt(pills(), 0));
    expect(rows()).toHaveLength(5);
    setDis(true);
    expect(panels()).toHaveLength(0);
    // A disabled combobox must not claim to be expanded.
    expect(valueAt(pills(), 0).getAttribute('aria-expanded')).toBe('false');
  });

  it('hides the ladder of a CONTROLLED-open picker too, and tells the parent', () => {
    // Controlled open belongs to the parent, so disabling can only ASK it to close — but
    // rendering is ours, and a panel on a switched-off control must not stay.
    const onOpenChange = vi.fn();
    const [dis, setDis] = createSignal(false);
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        open
        onOpenChange={onOpenChange}
        disabled={dis()}
      />
    ));
    expect(panels()).toHaveLength(1);
    setDis(true);
    expect(panels()).toHaveLength(0);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('refuses to commit even if a row is somehow clicked while disabled', () => {
    // Belt for the close above: the guard lives in commit(), so no route in —
    // including a portalled row still under the pointer — can act.
    const picked = vi.fn();
    const [dis, setDis] = createSignal(false);
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={picked}
        now={NOW}
        disabled={dis()}
        open
      />
    ));
    setDis(true);
    const row = rows()[1];
    if (row) click(row);
    expect(picked).not.toHaveBeenCalled();
  });
});

describe('2 — only the top open picker owns the keyboard', () => {
  it('commits in the most recently opened one, not in both', () => {
    const a = vi.fn();
    const b = vi.fn();
    mount(() => (
      <>
        <PillDatePicker items={LADDER} value={null} onChange={a} now={NOW} open />
        <PillDatePicker items={LADDER} value={null} onChange={b} now={NOW} open />
      </>
    ));
    key('ArrowDown');
    key('Enter');
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('hands the keyboard back when the top one closes', () => {
    const a = vi.fn();
    const b = vi.fn();
    const [bOpen, setBOpen] = createSignal(true);
    mount(() => (
      <>
        <PillDatePicker items={LADDER} value={null} onChange={a} now={NOW} open />
        <PillDatePicker items={LADDER} value={null} onChange={b} now={NOW} open={bOpen()} />
      </>
    ));
    setBOpen(false); // the top picker closes; the one underneath must wake up
    key('ArrowDown');
    key('Enter');
    expect(b).not.toHaveBeenCalled();
    expect(a).toHaveBeenCalledTimes(1);
  });
});

describe('5 — itemState is asked once per item, not once per read', () => {
  it('costs one call per item for an open, and none for a keypress', () => {
    let calls = 0;
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        open
        itemState={() => {
          calls++;
          return 'available';
        }}
      />
    ));
    expect(calls).toBe(LADDER.length);
    key('ArrowDown');
    key('ArrowDown');
    // The arrows scan the ladder for the next enabled row; that scan must read
    // the memo, not re-ask the caller.
    expect(calls).toBe(LADDER.length);
  });

  it('re-asks when the items or the predicate change, and not otherwise', () => {
    let calls = 0;
    const [items, setItems] = createSignal<string[]>(LADDER);
    mount(() => (
      <PillDatePicker
        items={items()}
        value={null}
        onChange={() => {}}
        now={NOW}
        open
        itemState={() => {
          calls++;
          return 'available';
        }}
      />
    ));
    calls = 0;
    setItems([...LADDER, '2026-12-18']);
    expect(calls).toBe(LADDER.length + 1);
  });
});
