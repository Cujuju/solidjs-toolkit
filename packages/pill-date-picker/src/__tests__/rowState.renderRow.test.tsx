import { describe, it, expect, vi } from 'vitest';
import { type PillDateRowContext } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { STATE_OF, Harness } from './rowState.fixtures.js';
import { createMount, pill, rows, click, keyOnDocument as key } from './picker.fixtures.js';

const { mount } = createMount();

describe('renderRow — the escape hatch', () => {
  const custom = (ctx: PillDateRowContext<string>) => (
    <span class="my-row" data-state={ctx.state}>
      {ctx.label} · {ctx.dteLabel} · {ctx.annotation ?? '—'} · {String(ctx.selected)}
    </span>
  );

  it('replaces the row CONTENT and receives the package\'s own formatting', () => {
    const c = mount(() => (
      <Harness renderRow={custom} initial="2026-07-17" annotation={() => 'note'} />
    ));
    click(pill(c));
    const mine = document.body.querySelectorAll('.my-row');
    expect(mine).toHaveLength(5);
    // label + dteLabel come from the package (formatDate / DTE math), so a
    // custom row does not re-implement them.
    expect(valueAt(mine, 3).textContent).toBe('Jul 17 · 34d · note · true');
    // The built-in cells are gone — this is a replacement, not an addition.
    expect(document.body.querySelector('.cpdp-row-date')).toBeNull();
  });

  it('keeps the row ELEMENT — role, state attributes and click stay the package\'s', () => {
    const picked = vi.fn();
    const c = mount(() => <Harness renderRow={custom} itemState={STATE_OF} onChange={picked} />);
    click(pill(c));
    expect(rows()).toHaveLength(5);
    expect(valueAt(rows(), 0).getAttribute('role')).toBe('option');
    expect(valueAt(rows(), 2).dataset.state).toBe('adjusted');
    expect(valueAt(rows(), 4).getAttribute('aria-disabled')).toBe('true');
    click(valueAt(rows(), 1));
    expect(picked).toHaveBeenCalledWith('2026-06-26');
  });

  it('cannot commit a disabled row even when the custom row nests its own button', () => {
    // The nested click bubbles into the SAME guarded handler — a custom row
    // cannot open a route around the refusal.
    const picked = vi.fn();
    const withButton = (ctx: PillDateRowContext<string>) => (
      <button type="button" class="inner">{ctx.label}</button>
    );
    const c = mount(() => <Harness renderRow={withButton} itemState={STATE_OF} onChange={picked} />);
    click(pill(c));
    const inner = [...document.body.querySelectorAll('.inner')] as HTMLElement[];
    click(valueAt(inner, 4)); // disabled row's own button
    expect(picked).not.toHaveBeenCalled();
    click(valueAt(inner, 1)); // available row's button still commits
    expect(picked).toHaveBeenCalledWith('2026-06-26');
  });

  it('hands a custom row the colour the BUILT-IN row would paint — including none, when disabled', () => {
    // Otherwise one state looks like two things: the default row drops the ramp on an
    // unactionable row, while a custom row reading the raw lookup would paint it red.
    const seen: Record<string, string | undefined> = {};
    const c = mount(() => (
      <Harness
        itemState={STATE_OF}
        renderRow={(ctx) => {
          seen[ctx.date] = ctx.dteColor;
          return <span class="my-row">{ctx.label}</span>;
        }}
      />
    ));
    click(pill(c));
    expect(seen['2026-09-18']).toBeUndefined(); // the disabled row
    expect(seen['2026-06-19']).toBeTruthy(); // an available one still gets the ramp
    expect(seen['2026-07-02']).toBeTruthy(); // adjusted keeps its urgency too
  });

  it('reports the live cursor through ctx.active', () => {
    const c = mount(() => <Harness renderRow={(ctx) => <span class="my-row">{String(ctx.active)}</span>} />);
    click(pill(c));
    key('ArrowDown');
    const flags = [...document.body.querySelectorAll('.my-row')].map((e) => e.textContent);
    expect(flags).toEqual(['true', 'false', 'false', 'false', 'false']);
  });
});
