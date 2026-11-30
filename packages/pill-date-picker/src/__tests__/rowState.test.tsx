/**
 * Per-row state and the `renderRow` escape hatch, tested as INTERACTION: an unavailable row
 * must be uncommittable by every route, and the cursor must never rest where Enter refuses to
 * act.
 */

import { describe, it, expect, vi } from 'vitest';
import { PillDatePicker } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { STATE_OF, Harness } from './rowState.fixtures.js';
import { createMount, NOW, LADDER, pill, rows, click, keyOnDocument as key, activeRow } from './picker.fixtures.js';

const { mount } = createMount();
const pointerEnter = (el: Element) =>
  el.dispatchEvent(new MouseEvent('pointerenter', { bubbles: true }) as unknown as Event);

describe('itemState — what the row IS', () => {
  it('defaults every row to available, so an unstated ladder behaves as before', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    expect(rows().map((r) => r.dataset.state)).toEqual(['available', 'available', 'available', 'available', 'available']);
    expect(rows().some((r) => r.getAttribute('aria-disabled'))).toBe(false);
  });

  it('stamps the caller\'s state on the row, and announces disabled to a screen reader', () => {
    const c = mount(() => <Harness itemState={STATE_OF} />);
    click(pill(c));
    expect(rows().map((r) => r.dataset.state)).toEqual([
      'available', 'available', 'adjusted', 'available', 'disabled',
    ]);
    // aria-disabled, NOT removal: the row is unavailable, not absent, and a
    // ladder missing its unavailable dates misrepresents the calendar.
    expect(valueAt(rows(), 4).getAttribute('aria-disabled')).toBe('true');
    expect(valueAt(rows(), 2).getAttribute('aria-disabled')).toBeNull();
  });

  it('keeps an ADJUSTED row fully pickable — it is a caveat, not a refusal', () => {
    const picked = vi.fn();
    const c = mount(() => <Harness itemState={STATE_OF} onChange={picked} />);
    click(pill(c));
    click(valueAt(rows(), 2)); // Jul 2, adjusted
    expect(picked).toHaveBeenCalledWith('2026-07-02');
  });

  it('REFUSES to commit a disabled row on click, and stays open', () => {
    const picked = vi.fn();
    const c = mount(() => <Harness itemState={STATE_OF} onChange={picked} />);
    click(pill(c));
    click(valueAt(rows(), 4)); // Sep 18, disabled
    expect(picked).not.toHaveBeenCalled();
    // The panel must not close either — closing would look like the pick worked.
    expect(rows()).toHaveLength(5);
  });

  it('renders the caller\'s annotation, and only where they gave one', () => {
    const c = mount(() => (
      <Harness
        itemState={STATE_OF}
        annotation={(i) => (i === '2026-07-02' ? '≈ 145' : i === '2026-09-18' ? 'no puts' : undefined)}
      />
    ));
    click(pill(c));
    const notes = rows().map((r) => r.querySelector('.cpdp-row-note')?.textContent ?? null);
    expect(notes).toEqual([null, null, '≈ 145', null, 'no puts']);
  });
});

describe('the keyboard never rests where Enter refuses to act', () => {
  it('steps OVER a disabled row on ArrowDown', () => {
    const c = mount(() => <Harness itemState={STATE_OF} initial="2026-07-17" />);
    click(pill(c));
    // Cursor opens on the selection (index 3); the next row (4) is disabled, so
    // ArrowDown must wrap past it to row 0 rather than land on it.
    expect(activeRow()!.textContent).toContain('Jul 17');
    key('ArrowDown');
    expect(activeRow()!.textContent).toContain('Jun 19');
  });

  it('steps OVER a disabled row on ArrowUp', () => {
    const c = mount(() => <Harness itemState={STATE_OF} initial="2026-06-19" />);
    click(pill(c));
    key('ArrowUp'); // from row 0 backwards → row 4 is disabled → row 3
    expect(activeRow()!.textContent).toContain('Jul 17');
  });

  it('Home / End land on the first / last ENABLED row', () => {
    const c = mount(() => (
      // Both ends disabled, so a naive first/last would pick an inert row.
      <Harness itemState={(i) => (i === '2026-06-19' || i === '2026-09-18' ? 'disabled' : 'available')} />
    ));
    click(pill(c));
    key('End');
    expect(activeRow()!.textContent).toContain('Jul 17');
    key('Home');
    expect(activeRow()!.textContent).toContain('Jun 26');
  });

  it('a pointer over a disabled row does not move the cursor onto it', () => {
    const c = mount(() => <Harness itemState={STATE_OF} initial="2026-06-19" />);
    click(pill(c));
    pointerEnter(valueAt(rows(), 1)); // available → takes the cursor
    expect(activeRow()!.textContent).toContain('Jun 26');
    pointerEnter(valueAt(rows(), 4)); // disabled → cursor must not follow
    expect(activeRow()!.textContent).toContain('Jun 26');
  });

  it('with EVERY row disabled: nothing activates and Enter commits nothing', () => {
    const picked = vi.fn();
    const c = mount(() => <Harness itemState={() => 'disabled'} onChange={picked} />);
    click(pill(c));
    key('ArrowDown');
    expect(activeRow()).toBeNull(); // bounded scan settles on "nothing active"
    key('Enter');
    expect(picked).not.toHaveBeenCalled();
  });

  it('opening on a selection that has SINCE become disabled cannot be re-committed by Enter', () => {
    // The seeded cursor stays on the selection (moving it would make Enter pick
    // a value the user never chose) — so the commit guard is what must refuse.
    const picked = vi.fn();
    const c = mount(() => (
      <Harness itemState={(i) => (i === '2026-07-17' ? 'disabled' : 'available')} initial="2026-07-17" onChange={picked} />
    ));
    click(pill(c));
    expect(activeRow()!.textContent).toContain('Jul 17');
    key('Enter');
    expect(picked).not.toHaveBeenCalled();
    // ...and the first arrow key still moves to a usable row.
    key('ArrowDown');
    expect(activeRow()!.textContent).toContain('Sep 18');
  });
});

describe('a ladder where nothing can be taken says so', () => {
  it('states it once, above rows that STAY on screen', () => {
    const c = mount(() => <Harness itemState={() => 'disabled'} />);
    click(pill(c));
    // The rows are the market's real calendar — deleting them would misrepresent
    // it. The reason goes above them, once, instead of being discovered five
    // times by clicking.
    expect(rows()).toHaveLength(5);
    const line = document.body.querySelector('.cpdp-empty') as HTMLElement;
    expect(line.textContent).toBe('Nothing selectable');
  });

  it('takes the caller\'s wording', () => {
    const c = mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        itemState={() => 'disabled'}
        noneSelectableMessage="No puts listed at any expiration"
      />
    ));
    click(pill(c));
    expect((document.body.querySelector('.cpdp-empty') as HTMLElement).textContent)
      .toBe('No puts listed at any expiration');
  });

  it('stays quiet while ANY row is takeable', () => {
    const c = mount(() => <Harness itemState={STATE_OF} />);
    click(pill(c));
    expect(document.body.querySelector('.cpdp-empty')).toBeNull();
  });

  it('does not confuse "nothing takeable" with "no rows"', () => {
    // An empty list is a different fact and keeps its own message.
    const c = mount(() => <Harness items={[]} itemState={() => 'disabled'} />);
    click(pill(c));
    expect((document.body.querySelector('.cpdp-empty') as HTMLElement).textContent)
      .toBe('No expirations');
  });
});

describe('duplicate keys are a caller bug, said out loud', () => {
  it('warns once per duplicate — two rows would share state, selection AND dom id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const c = mount(() => (
      <PillDatePicker
        items={['2026-06-19', '2026-06-19', '2026-07-17']}
        value={null}
        onChange={() => {}}
        now={NOW}
      />
    ));
    click(pill(c));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(valueAt(warn.mock.calls, 0)[0])).toContain('duplicate key');
    warn.mockRestore();
  });

  it('says nothing for a ladder whose keys are distinct', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const c = mount(() => <Harness />);
    click(pill(c));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
