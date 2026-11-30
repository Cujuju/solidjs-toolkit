import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { PillDatePicker } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { Harness } from './PillDatePicker.fixtures.js';
import { createMount, NOW, LADDER, pill, panel, rows, click } from './picker.fixtures.js';

const { mount, unmount } = createMount();
const key = (el: EventTarget, k: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const pointerDown = (el: EventTarget) =>
  el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }) as unknown as Event);

describe('select', () => {
  it('selecting a row updates the pill and CLOSES the pop-out', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    click(valueAt(rows(), 3));
    expect(panel()).toBeNull();
    expect(pill(c).textContent).toBe('Jul 17');
  });

  it('hands back the ORIGINAL item — payload keys survive the round trip', () => {
    // The whole point of accepting the object form. A caller who hangs their own data off an
    // expiration must get that data back, not a reconstructed `{ date }` shell.
    interface Expiry { date: string; oi: number; monthly: boolean }
    const items: Expiry[] = [
      { date: '2026-06-19', oi: 12_400, monthly: false },
      { date: '2026-07-17', oi: 98_100, monthly: true },
    ];
    const seen: Expiry[] = [];
    const c = mount(() => (
      <PillDatePicker
        items={items}
        value={null}
        onChange={(item) => seen.push(item)}
        now={NOW}
      />
    ));
    click(pill(c));
    click(valueAt(rows(), 1));

    expect(seen.length).toBe(1);
    // Identity, not just shape — a copy would pass a deep-equal check and still have lost a
    // caller's non-enumerable or class-instance payload.
    expect(seen[0]).toBe(items[1]);
    expect(valueAt(seen, 0).oi).toBe(98_100);
    expect(valueAt(seen, 0).monthly).toBe(true);
  });

  it('renders the object form exactly like the string form', () => {
    const c = mount(() => (
      <PillDatePicker
        items={[{ date: '2026-07-17', oi: 1 }]}
        value="2026-07-17"
        onChange={() => {}}
        now={NOW}
      />
    ));
    expect(pill(c).textContent).toBe('Jul 17');
  });
});

describe('keyboard', () => {
  it('opens from the keyboard (Enter, Space, ArrowDown) — or the ladder is mouse-only', () => {
    for (const k of ['Enter', ' ', 'ArrowDown']) {
      const c = mount(() => <Harness />);
      key(pill(c), k);
      expect(panel(), `"${k}" did not open the picker`).not.toBeNull();
      unmount();
      document.body.innerHTML = '';
    }
  });

  it('walks the list with the arrows and commits with Enter', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    key(document, 'ArrowDown'); // -> row 0
    key(document, 'ArrowDown'); // -> row 1
    expect(valueAt(rows(), 1).dataset.active).toBe('true');
    key(document, 'Enter');
    expect(panel()).toBeNull();
    expect(pill(c).textContent).toBe('Jun 26');
  });

  it('opens with the CURRENT selection under the cursor, so Enter is not a surprise', () => {
    const c = mount(() => <Harness initial="2026-07-17" />);
    click(pill(c));
    expect(valueAt(rows(), 3).dataset.active).toBe('true');
    key(document, 'Enter');
    expect(pill(c).textContent).toBe('Jul 17'); // unchanged — Enter re-picked what was there
  });

  it('wraps at both ends rather than dead-ending', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    key(document, 'ArrowUp'); // from nothing-active, Up seeds the LAST row
    expect(valueAt(rows(), LADDER.length - 1).dataset.active).toBe('true');
    key(document, 'ArrowDown'); // wraps to the first
    expect(valueAt(rows(), 0).dataset.active).toBe('true');
  });

  it('Home and End jump to the ends', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    key(document, 'End');
    expect(valueAt(rows(), LADDER.length - 1).dataset.active).toBe('true');
    key(document, 'Home');
    expect(valueAt(rows(), 0).dataset.active).toBe('true');
  });
});

describe('dismiss', () => {
  it('dismisses on an outside pointerdown', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    pointerDown(outside);
    expect(panel()).toBeNull();
  });

  it('does NOT dismiss on a pointerdown INSIDE the panel', () => {
    // Otherwise the panel would close the instant you reached for a row.
    const c = mount(() => <Harness />);
    click(pill(c));
    pointerDown(valueAt(rows(), 0));
    expect(panel()).not.toBeNull();
  });

  it('dismisses on Escape', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    key(document, 'Escape');
    expect(panel()).toBeNull();
  });

  it('leaves the selection alone when dismissed without picking', () => {
    const c = mount(() => <Harness initial="2026-07-17" />);
    click(pill(c));
    key(document, 'Escape');
    expect(pill(c).textContent).toBe('Jul 17');
  });
});

describe('open state', () => {
  it('honours a CONTROLLED open state', () => {
    const [open, setOpen] = createSignal(false);
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        open={open()}
        onOpenChange={setOpen}
      />
    ));
    expect(panel()).toBeNull();
    setOpen(true);
    expect(panel()).not.toBeNull();
    setOpen(false);
    expect(panel()).toBeNull();
  });

  it('reports open-state changes to onOpenChange', () => {
    const seen: boolean[] = [];
    const c = mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        onOpenChange={(o) => seen.push(o)}
      />
    ));
    click(pill(c));
    key(document, 'Escape');
    expect(seen).toEqual([true, false]);
  });

  it('reflects open state in aria-expanded', () => {
    const c = mount(() => <Harness />);
    expect(pill(c).getAttribute('aria-expanded')).toBe('false');
    click(pill(c));
    expect(pill(c).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('keyOf — when a date is NOT unique in the ladder', () => {
  /** SPX (AM-settled) and SPXW (PM-settled) both expire on the third Friday. Two different
   *  contracts, one calendar day. Keyed by date alone the control cannot tell them apart. */
  const SPX_LADDER = [
    { id: 'SPX-2026-06-19', date: '2026-06-19', settle: 'AM' },
    { id: 'SPXW-2026-06-19', date: '2026-06-19', settle: 'PM' },
    { id: 'SPXW-2026-06-26', date: '2026-06-26', settle: 'PM' },
  ];

  it('selects the RIGHT one of two same-date contracts', () => {
    const c = mount(() => (
      <PillDatePicker
        items={SPX_LADDER}
        value="SPXW-2026-06-19"
        keyOf={(i) => i.id}
        onChange={() => {}}
        now={NOW}
      />
    ));
    click(pill(c));
    const selected = rows().filter((r) => r.dataset.selected === 'true');
    // Exactly ONE row is selected, and it is the PM contract — not both same-date rows, and
    // not the first one that happened to match the date.
    expect(selected.length).toBe(1);
    expect(selected[0]).toBe(rows()[1]);
  });

  it('without keyOf, a same-date ladder lights up BOTH rows — the bug this prop exists for', () => {
    // Pinned deliberately: this is the honest behaviour of date-keying, and it is why a
    // caller with a same-date ladder MUST supply keyOf.
    const c = mount(() => (
      <PillDatePicker items={SPX_LADDER} value="2026-06-19" onChange={() => {}} now={NOW} />
    ));
    click(pill(c));
    expect(rows().filter((r) => r.dataset.selected === 'true').length).toBe(2);
  });

  it('still hands back the ORIGINAL item, payload intact', () => {
    const got: unknown[] = [];
    const c = mount(() => (
      <PillDatePicker
        items={SPX_LADDER}
        value={null}
        keyOf={(i) => i.id}
        onChange={(item) => got.push(item)}
        now={NOW}
      />
    ));
    click(pill(c));
    click(valueAt(rows(), 1));
    expect(got).toEqual([SPX_LADDER[1]]);
    expect(got[0]).toBe(SPX_LADDER[1]); // by reference, not a copy
  });

  it('defaults to the date when keyOf is omitted — existing callers are untouched', () => {
    const c = mount(() => (
      <PillDatePicker items={LADDER} value="2026-07-17" onChange={() => {}} now={NOW} />
    ));
    click(pill(c));
    const selected = rows().filter((r) => r.dataset.selected === 'true');
    expect(selected.length).toBe(1);
    expect(selected[0]).toBe(rows()[3]);
  });
});
