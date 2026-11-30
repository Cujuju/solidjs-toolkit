/**
 * The BEHAVIOUR, not the geometry: the pill hides the DTE, expanding escapes a clipping
 * ancestor, selecting hands back the caller's ORIGINAL object. Hand-disposed `render`, never
 * testing-library.
 */

import { describe, it, expect } from 'vitest';
import { PillDatePicker } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { Harness } from './PillDatePicker.fixtures.js';
import { createMount, NOW, LADDER, pill, panel, rows, click, panels } from './picker.fixtures.js';

const { mount, unmount } = createMount();
const rowText = (r: HTMLElement) => ({
  date: (r.querySelector('.cpdp-row-date') as HTMLElement).textContent,
  dte: (r.querySelector('.cpdp-row-dte') as HTMLElement).textContent,
});
const tooltip = () => document.body.querySelector('.ckv-panel') as HTMLElement | null;
const mouseEnter = (el: Element) =>
  el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
const mouseMove = (el: Element) =>
  el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 10, clientY: 10 }));

describe('collapsed', () => {
  it('shows ONLY the day + month — the DTE is what the tooltip is for', () => {
    const c = mount(() => <Harness initial="2026-07-17" />);
    expect(pill(c).textContent).toBe('Jul 17');
    expect(pill(c).textContent).not.toContain('d');
    expect(panel()).toBeNull();
  });

  it('shows the placeholder when nothing is selected', () => {
    const c = mount(() => <Harness />);
    expect(pill(c).textContent).toBe('Select');
    expect(pill(c).dataset.empty).toBe('true');
  });

  it('surfaces the DTE (and the long date) in a hover tooltip', () => {
    const c = mount(() => <Harness initial="2026-07-17" />);
    expect(tooltip()).toBeNull();

    // KvTooltip is a hover WRAPPER — the listener is on the span it wraps the pill in.
    const wrap = c.querySelector('.cpdp-trigger-wrap') as HTMLElement;
    mouseEnter(wrap);
    mouseMove(wrap);

    const t = tooltip();
    expect(t).not.toBeNull();
    expect(t!.textContent).toContain('Jul 17, 2026');
    expect(t!.textContent).toContain('34d');
  });

  it('has NO tooltip content when nothing is selected — there is nothing to describe', () => {
    const c = mount(() => <Harness />);
    const wrap = c.querySelector('.cpdp-trigger-wrap') as HTMLElement;
    mouseEnter(wrap);
    mouseMove(wrap);
    expect(tooltip()).toBeNull();
  });

  it('suppresses the tooltip while the ladder is open — the panel already shows every DTE', () => {
    const c = mount(() => <Harness initial="2026-07-17" />);
    click(pill(c));
    const wrap = c.querySelector('.cpdp-trigger-wrap') as HTMLElement;
    mouseEnter(wrap);
    mouseMove(wrap);
    expect(tooltip()).toBeNull();
  });
});

describe('expanded', () => {
  it('lists every expiration with BOTH its DTE and its date', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    expect(panel()).not.toBeNull();
    expect(rows().length).toBe(LADDER.length);
    expect(rowText(valueAt(rows(), 0))).toEqual({ date: 'Jun 19', dte: '6d' });
    expect(rowText(valueAt(rows(), 3))).toEqual({ date: 'Jul 17', dte: '34d' });
    expect(rowText(valueAt(rows(), 4))).toEqual({ date: 'Sep 18', dte: '97d' });
  });

  it('PORTALS the panel out of the root — the reason the control works at all', () => {
    // An in-flow expansion is clipped dead by any overflow:hidden / overflow-y:auto ancestor,
    // which is exactly the dense layout this exists for.
    const c = mount(() => (
      <div style={{ overflow: 'hidden', width: '60px' }}>
        <Harness />
      </div>
    ));
    click(pill(c));
    const p = panel();
    expect(p).not.toBeNull();
    expect(c.contains(p)).toBe(false);
  });

  it('marks the current selection', () => {
    const c = mount(() => <Harness initial="2026-07-02" />);
    click(pill(c));
    const selected = rows().filter((r) => r.dataset.selected === 'true');
    expect(selected.length).toBe(1);
    expect(rowText(valueAt(selected, 0)).date).toBe('Jul 2');
    expect(valueAt(selected, 0).getAttribute('aria-selected')).toBe('true');
  });

  it('a second click on the pill closes it', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    expect(panel()).not.toBeNull();
    click(pill(c));
    expect(panel()).toBeNull();
  });

  it('renders an empty message rather than a bare box when there are no expirations', () => {
    const c = mount(() => <Harness items={[]} />);
    click(pill(c));
    expect(rows().length).toBe(0);
    expect(panel()!.textContent).toContain('No expirations');
  });

  it('DISPOSES the panel when the picker unmounts — no orphan left in <body>', () => {
    // A consumer that unmounts a row while its picker is open (a keyed <For> rebuilding its
    // list, say) must not leak a floating panel into the document forever.
    const c = mount(() => <Harness />);
    click(pill(c));
    expect(panels().length).toBe(1);
    unmount();
    expect(panels().length).toBe(0);
  });
});

describe('DTE colour', () => {
  it('colours each row from the ramp', () => {
    const c = mount(() => <Harness />);
    click(pill(c));
    // Distinct bands: 6d (urgent, <= 7) vs 34d (far, > 30). Whatever the tokens resolve to,
    // the two must not be the same colour or the ramp is doing nothing.
    const urgent = valueAt(rows(), 0).querySelector('.cpdp-row-dte') as HTMLElement;
    const far = valueAt(rows(), 3).querySelector('.cpdp-row-dte') as HTMLElement;
    expect(urgent.style.color).not.toBe('');
    expect(urgent.style.color).not.toBe(far.style.color);
  });

  it('takes a caller-supplied ramp — the package ships no palette opinion', () => {
    const c = mount(() => (
      <PillDatePicker
        items={LADDER}
        value={null}
        onChange={() => {}}
        now={NOW}
        dteRamp={[
          { maxDte: 7, color: 'rgb(255, 0, 0)' },
          { maxDte: Number.POSITIVE_INFINITY, color: 'rgb(0, 0, 255)' },
        ]}
      />
    ));
    click(pill(c));
    const dteOf = (i: number) =>
      (valueAt(rows(), i).querySelector('.cpdp-row-dte') as HTMLElement).style.color;
    expect(dteOf(0)).toBe('rgb(255, 0, 0)'); // 6d
    expect(dteOf(3)).toBe('rgb(0, 0, 255)'); // 34d
  });
});
