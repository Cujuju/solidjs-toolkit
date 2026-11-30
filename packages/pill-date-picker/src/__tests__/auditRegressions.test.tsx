/**
 * Audit register regressions (F060, F006, F063, F008, F029, F033, F030, F010, F046, F043).
 * Layout is stubbed per test — jsdom lays nothing out, so every rect is otherwise zero.
 */

import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillDatePicker } from '../PillDatePicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { SELECTED, keyOn, restoreLayout } from './auditRegressions.fixtures.js';
import { createMount, NOW, LADDER, pills, panel, activeRow, click } from './picker.fixtures.js';

const { mount } = createMount(restoreLayout);
const panels = () => [...document.body.querySelectorAll('.cpdp-popout')] as HTMLElement[];

describe('F060 — the open ladder serves only keystrokes that belong to it', () => {
  it('does not commit or swallow keys typed into a control that already had focus', () => {
    const picked = vi.fn();
    const c = mount(() => (
      <>
        <PillDatePicker items={LADDER} value={SELECTED} onChange={picked} now={NOW} open />
        <input type="text" />
      </>
    ));
    const input = c.querySelector('input')!;
    input.focus();
    expect(keyOn(input, ' ').defaultPrevented).toBe(false);
    expect(keyOn(input, 'Home').defaultPrevented).toBe(false);
    expect(keyOn(input, 'Enter').defaultPrevented).toBe(false);
    expect(picked).not.toHaveBeenCalled();
  });

  it('closes the ladder when focus moves to something outside it', () => {
    const c = mount(() => (
      <>
        <PillDatePicker items={LADDER} value={SELECTED} onChange={() => {}} now={NOW} />
        <input type="text" />
      </>
    ));
    valueAt(pills(), 0).focus();
    click(valueAt(pills(), 0));
    expect(panel()).not.toBeNull();
    c.querySelector('input')!.focus();
    expect(panel()).toBeNull();
  });

  it('still serves keys aimed at the pill itself', () => {
    const picked = vi.fn();
    mount(() => <PillDatePicker items={LADDER} value={null} onChange={picked} now={NOW} />);
    const pill = valueAt(pills(), 0);
    pill.focus();
    click(pill);
    keyOn(pill, 'ArrowDown');
    keyOn(pill, 'Enter');
    expect(picked).toHaveBeenCalledWith('2026-06-19');
    expect(panel()).toBeNull(); // the trigger's own Enter handler must not reopen it
  });
});

describe('F063 — an Escape the picker consumed goes no further', () => {
  it('does not reach an enclosing handler, and cancels the default close-request', () => {
    const outer = vi.fn();
    const wrapper = document.createElement('div');
    wrapper.addEventListener('keydown', outer);
    document.body.appendChild(wrapper);
    mount(
      () => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />,
      wrapper,
    );
    const pill = valueAt(pills(), 0);
    pill.focus();
    click(pill);
    const e = keyOn(pill, 'Escape');
    expect(panel()).toBeNull();
    expect(e.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
  });

  it('dismisses the ladder on top of the stack even when focus is elsewhere', () => {
    const [topOpen, setTopOpen] = createSignal(false);
    const topOpenChanges: boolean[] = [];
    const c = mount(() => (
      <>
        <input type="text" />
        <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />
        <PillDatePicker
          items={LADDER}
          value={null}
          onChange={() => {}}
          now={NOW}
          open={topOpen()}
          onOpenChange={(o) => {
            topOpenChanges.push(o);
            setTopOpen(o);
          }}
        />
      </>
    ));
    const input = c.querySelector('input')!;
    input.focus();
    click(valueAt(pills(), 0));
    setTopOpen(true);
    expect(panels()).toHaveLength(2);
    const e = keyOn(input, 'Escape');
    expect(e.defaultPrevented).toBe(true);
    expect(topOpenChanges).toEqual([false]);
    expect(valueAt(pills(), 1).getAttribute('aria-expanded')).toBe('false');
    // Escape dismisses ONE layer: the picker underneath survives the refocus the dismissed one
    // hands back to its pill, and is then the top of the stack for the next Escape.
    expect(panels()).toHaveLength(1);
    expect(valueAt(pills(), 0).getAttribute('aria-expanded')).toBe('true');
    expect(keyOn(valueAt(pills(), 1), 'Escape').defaultPrevented).toBe(true);
    expect(panels()).toHaveLength(0);
  });
});

describe('F008 / F046 — disabled + controlled open releases everything the panel owned', () => {
  it('drops the keyboard, stops claiming expanded, and re-seeds when re-enabled', () => {
    const [dis, setDis] = createSignal(false);
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={SELECTED}
        onChange={() => {}}
        now={NOW}
        open
        onOpenChange={() => {}}
        disabled={dis()}
      />
    ));
    setDis(true);
    expect(panel()).toBeNull();
    expect(keyOn(document, 'ArrowDown').defaultPrevented).toBe(false);
    const combo = valueAt(pills(), 0);
    expect(combo.getAttribute('aria-expanded')).toBe('false');
    expect(combo.getAttribute('aria-controls')).toBeNull();
    setDis(false);
    expect(activeRow()!.textContent).toContain('Jul 17');
  });
});

describe('F010 — Enter/Space with no active row are still owned by the open list', () => {
  it("prevents the pill's native activation instead of letting it dismiss the ladder", () => {
    mount(() => (
      <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} itemState={() => 'disabled'} />
    ));
    const pill = valueAt(pills(), 0);
    pill.focus();
    click(pill);
    keyOn(pill, 'ArrowDown');
    expect(activeRow()).toBeNull();
    expect(keyOn(pill, 'Enter').defaultPrevented).toBe(true);
    expect(keyOn(pill, ' ').defaultPrevented).toBe(true);
  });
});

describe('F043 — aria-activedescendant only ever names a rendered row', () => {
  it('names nothing when the selection is not in the ladder', () => {
    mount(() => <PillDatePicker items={[]} value={SELECTED} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    expect(valueAt(pills(), 0).getAttribute('aria-activedescendant')).toBeNull();
  });

  it('drops the pointer when the active row leaves a re-supplied ladder', () => {
    const [items, setItems] = createSignal<string[]>(LADDER);
    mount(() => <PillDatePicker items={items()} value={null} onChange={() => {}} now={NOW} />);
    click(valueAt(pills(), 0));
    keyOn(document, 'ArrowDown');
    expect(valueAt(pills(), 0).getAttribute('aria-activedescendant')).toBeTruthy();
    setItems(LADDER.slice(1));
    expect(valueAt(pills(), 0).getAttribute('aria-activedescendant')).toBeNull();
  });
});

// ── Round 2 (review a / review b) ─────────────────────────────────────────────

describe('F060 — containment is judged on the composed path, so a shadow-root host still works', () => {
  it('serves keys aimed at a pill inside a shadow root, and focus returning to it keeps the ladder', () => {
    const shadowHost = document.createElement('div');
    document.body.appendChild(shadowHost);
    const root = shadowHost.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    root.appendChild(container);
    mount(
      () => <PillDatePicker items={LADDER} value={null} onChange={() => {}} now={NOW} />,
      container,
    );
    const pill = root.querySelector('.cpdp-pill') as HTMLButtonElement;
    pill.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    expect(panel()).not.toBeNull();
    pill.focus();
    expect(panel(), 'focus landing on the pill closed its own ladder').not.toBeNull();
    const e = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true, composed: true });
    pill.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(activeRow()).not.toBeNull();
  });
});

describe('F045 / F031 — a non-finite caller dteOf reaches consumers as null', () => {
  it('ctx.dte and tooltipEntries see null, never NaN', () => {
    const rowDtes: (number | null)[] = [];
    const tipDtes: (number | null)[] = [];
    mount(() => (
      <PillDatePicker
        items={LADDER}
        value={SELECTED}
        onChange={() => {}}
        now={NOW}
        dteOf={() => Number.NaN}
        tooltipEntries={(_item, dte) => {
          tipDtes.push(dte);
          return {};
        }}
        renderRow={(ctx) => {
          rowDtes.push(ctx.dte);
          return <span>{ctx.dteLabel}</span>;
        }}
      />
    ));
    click(valueAt(pills(), 0));
    expect(tipDtes.length).toBeGreaterThan(0);
    expect(rowDtes).toHaveLength(LADDER.length);
    expect([...tipDtes, ...rowDtes].every((d) => d === null)).toBe(true);
  });
});
