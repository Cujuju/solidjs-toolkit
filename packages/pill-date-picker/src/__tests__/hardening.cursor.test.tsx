import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillDatePicker } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { createMount, NOW, LADDER, pills, rows, panels, click, keyOnDocument as key, activeRow } from './picker.fixtures.js';

const { mount } = createMount();

describe('3 — the cursor is keyed to the ROW, not to a slot', () => {
  it('stays on the same date when the ladder is re-supplied', () => {
    const [items, setItems] = createSignal<string[]>(LADDER);
    mount(() => (
      <PillDatePicker items={items()} value={'2026-09-18'} onChange={() => {}} now={NOW} />
    ));
    click(valueAt(pills(), 0));
    key('ArrowDown'); // off the selection, onto Jun 19
    expect(activeRow()!.textContent).toContain('Jun 19');
    setItems([...LADDER]); // an idle refetch: same contents, new array identity
    expect(activeRow()!.textContent).toContain('Jun 19'); // NOT teleported to the selection
  });

  it('survives rows being REMOVED above it — and commits what the user was looking at', () => {
    const picked = vi.fn();
    const [items, setItems] = createSignal<string[]>(LADDER);
    mount(() => <PillDatePicker items={items()} value={null} onChange={picked} now={NOW} />);
    click(valueAt(pills(), 0));
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown'); // Jul 2 — index 2 today
    expect(activeRow()!.textContent).toContain('Jul 2');
    setItems(LADDER.slice(1)); // an async ladder settling: Jul 2 is now index 1
    expect(activeRow()!.textContent).toContain('Jul 2');
    key('Enter');
    // Under an index cursor this committed Jul 17 — the row that MOVED INTO the
    // slot the user's cursor was pointing at.
    expect(picked).toHaveBeenCalledWith('2026-07-02');
  });

  it('drops the cursor honestly when its own row disappears', () => {
    const [items, setItems] = createSignal<string[]>(LADDER);
    mount(() => <PillDatePicker items={items()} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    key('ArrowDown'); // Jun 19
    setItems(LADDER.slice(1)); // ...which is the row that just left
    expect(activeRow()).toBeNull(); // no cursor beats a cursor on the wrong row
  });

  it('clicking a row commits THAT row after a reorder', () => {
    const picked = vi.fn();
    const [items, setItems] = createSignal<string[]>(LADDER);
    mount(() => <PillDatePicker items={items()} value={null} onChange={picked} now={NOW} />);
    click(valueAt(pills(), 0));
    setItems([...LADDER].reverse());
    click(valueAt(rows(), 0));
    expect(picked).toHaveBeenCalledWith('2026-09-18');
  });
});

describe('4 — the active row is announceable', () => {
  it('wires combobox → listbox → active row, and only while open', () => {
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    const combo = valueAt(pills(), 0);
    expect(combo.getAttribute('aria-activedescendant')).toBeNull();
    expect(combo.getAttribute('aria-controls')).toBeNull();

    click(combo);
    key('ArrowDown');
    const active = activeRow()!;
    expect(active.id).toBeTruthy();
    expect(combo.getAttribute('aria-activedescendant')).toBe(active.id);
    // Queried by ROLE, not by class: the listbox is the row container inside
    // the pop-out shell, and which element carries the role is exactly what
    // `aria-controls` has to agree with.
    const listbox = document.body.querySelector('[role="listbox"]') as HTMLElement;
    expect(combo.getAttribute('aria-controls')).toBe(listbox.id);
    expect(listbox.id).toBeTruthy();
  });

  /**
   * The status line is the only thing reporting an all-inert ladder, and its text changes
   * underneath a user already reading it. It may not live INSIDE the listbox.
   */
  it('announces the status line, and keeps it out of the listbox', () => {
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        itemState={() => 'disabled'}
        noneSelectableMessage="Checking which expirations list 737…"
      />
    ));
    click(valueAt(pills(), 0));
    const status = document.body.querySelector('.cpdp-empty') as HTMLElement;
    expect(status.textContent).toBe('Checking which expirations list 737…');
    expect(status.getAttribute('role')).toBe('status');
    const listbox = document.body.querySelector('[role="listbox"]') as HTMLElement;
    expect(listbox.contains(status)).toBe(false);
    // …and the rows it excludes are still inside it.
    expect(listbox.querySelectorAll('.cpdp-row').length).toBe(LADDER.length);
  });

  it('drops the pointer when the ladder closes — a descendant that is not in the document is a lie', () => {
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    const combo = valueAt(pills(), 0);
    click(combo);
    key('ArrowDown');
    expect(combo.getAttribute('aria-activedescendant')).toBeTruthy();
    key('Escape');
    expect(combo.getAttribute('aria-activedescendant')).toBeNull();
    expect(combo.getAttribute('aria-controls')).toBeNull();
  });

  it('gives two instances distinct ids', () => {
    mount(() => (
      <>
        <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} open />
        <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} open />
      </>
    ));
    // The id lives on the LISTBOX (the row container), which is what
    // `aria-controls` points at — the pop-out shell around it carries none.
    expect(panels().length).toBe(2);
    const ids = [...document.body.querySelectorAll('[role="listbox"]')].map(
      (p) => (p as HTMLElement).id,
    );
    expect(new Set(ids).size).toBe(2);
  });
});

describe('the keyboard cursor and custom row content', () => {
  it('scrolls the panel just enough to show the row the arrows land on', () => {
    const ROW_H = 40;
    const VIEW_H = 100;
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    const panel = panels()[0] as HTMLElement;
    // jsdom has no layout: rows stack ROW_H apart, the panel shows VIEW_H of them.
    let scrollTop = 0;
    Object.defineProperty(panel, 'scrollTop', { get: () => scrollTop, set: (v: number) => { scrollTop = v; }, configurable: true });
    Object.defineProperty(panel, 'clientHeight', { value: VIEW_H, configurable: true });
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const i = rows().indexOf(this as HTMLElement);
      const top = i < 0 ? 0 : i * ROW_H - scrollTop;
      const height = i < 0 ? VIEW_H : ROW_H;
      return { x: 0, y: top, top, left: 0, right: 100, bottom: top + height, width: 100, height, toJSON: () => ({}) } as DOMRect;
    });

    key('End');
    expect(scrollTop).toBe(LADDER.length * ROW_H - VIEW_H);
    key('Home');
    expect(scrollTop).toBe(0);
    spy.mockRestore();
  });

  it('leaves a key that custom row content already consumed alone', () => {
    const onChange = vi.fn();
    mount(() => <PillDatePicker items={LADDER} value={LADDER[0]} onChange={onChange} now={NOW} />);
    click(valueAt(pills(), 0));
    const row = valueAt(rows(), 0);
    row.addEventListener('keydown', (e) => e.preventDefault()); // e.g. an input taking Space
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    expect(onChange).not.toHaveBeenCalled();
    expect(panels()).toHaveLength(1);
  });
});
