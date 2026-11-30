/**
 * happy-dom has no Popover API; the suite stubs `matches(':popover-open')` and no-op
 * showPopover/hidePopover via `setOpen`.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createSignal } from 'solid-js';
import { Flyout } from '../Flyout.js';
import { valueAt } from '../../../_shared/testing.js';
import { FRUITS, nextFrame, createRenderSelect, setupFlyoutTest } from './Flyout.fixtures.js';

let dispose: (() => void) | null = null;

setupFlyoutTest(() => { dispose?.(); dispose = null; });

const renderSelect = createRenderSelect((cleanup) => { dispose = cleanup; });

describe('Flyout', () => {
  it('renders the selected option label as the trigger label', () => {
    const { getTrigger } = renderSelect({ initialValue: 'banana' });
    expect(getTrigger().textContent).toContain('Banana');
  });

  it('renders the placeholder when value matches no option', () => {
    const { getTrigger } = renderSelect({
      initialValue: 'nonexistent',
      placeholder: 'Pick one…',
    });
    expect(getTrigger().textContent).toContain('Pick one…');
  });

  it('clicking the trigger opens the panel and renders all options', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    getTrigger().click();
    await nextFrame();
    expect(getTrigger().getAttribute('aria-expanded')).toBe('true');
    const opts = getOptions();
    expect(opts).toHaveLength(FRUITS.length);
    // Text is the label only; the selection marker is CSS, so copying or text queries never see it.
    expect(opts.map((o) => o.textContent?.trim())).toEqual([
      'Apple',
      'Banana',
      'Cherry',
      'Date',
      'Elderberry',
    ]);
    // Selection is carried by ARIA + the class, which is what actually
    // conveys it to assistive tech and to the stylesheet.
    expect(valueAt(opts, 0).getAttribute('aria-selected')).toBe('true');
    expect(valueAt(opts, 0).className).toContain('cujuju-select-flyout-option-selected');
    expect(valueAt(opts, 1).getAttribute('aria-selected')).toBe('false');
  });

  it('surface="plain" paints a solid panel instead of glass', async () => {
    const { getTrigger } = renderSelect({ initialValue: 'apple', surface: 'plain' });
    getTrigger().click();
    await nextFrame();
    const panel = document.querySelector('.cujuju-select-flyout-panel')!;
    expect(panel.classList.contains('cujuju-glass-menu--plain')).toBe(true);
    expect(panel.classList.contains('glass-menu')).toBe(false);
  });

  it('passes trigger and option titles through as native tooltips', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple', title: 'Pick a fruit', options: [{ value: 'apple', label: 'Apple', title: 'Crisp' }] });
    expect(getTrigger().title).toBe('Pick a fruit');
    getTrigger().click();
    await nextFrame();
    expect(getOptions()[0]!.title).toBe('Crisp');
  });

  it('clicking an option fires onChange with that value and closes the panel', async () => {
    const onChange = vi.fn();
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple', onChange });
    getTrigger().click();
    await nextFrame();
    const banana = getOptions().find((o) => o.textContent?.includes('Banana'))!;
    banana.click();
    expect(onChange).toHaveBeenCalledWith('banana');
    // Panel closed — happy-dom doesn't enforce [popover]:not(:popover-open)
    // {display:none} so the option DOM persists; assert on aria-expanded
    // (the source of truth our reactive state drives) instead.
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('aria-expanded reflects open state', async () => {
    const { getTrigger } = renderSelect({ initialValue: 'apple' });
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    getTrigger().click();
    await nextFrame();
    expect(getTrigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('disabled prop disables the trigger button (panel never opens)', () => {
    const onChange = vi.fn();
    const { getTrigger } = renderSelect({ initialValue: 'apple', disabled: true, onChange });
    expect(getTrigger().disabled).toBe(true);
    expect(getTrigger().getAttribute('aria-disabled')).toBe('true');
    getTrigger().click();
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('selected option carries aria-selected="true"', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'banana' });
    getTrigger().click();
    await nextFrame();
    const banana = getOptions().find((o) => o.textContent?.includes('Banana'))!;
    expect(banana.getAttribute('aria-selected')).toBe('true');
    const apple = getOptions().find((o) => o.textContent?.includes('Apple'))!;
    expect(apple.getAttribute('aria-selected')).toBe('false');
  });

  it('disabled flipping true while open closes the panel and blocks commit', async () => {
    const onChange = vi.fn();
    const [disabled, setDisabled] = createSignal(false);
    dispose = render(
      () => (
        <Flyout options={FRUITS} value="apple" onChange={onChange} disabled={disabled()} />
      ),
      document.body,
    );
    const trigger = document.querySelector<HTMLButtonElement>('[role="combobox"]')!;
    trigger.click();
    await nextFrame();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    setDisabled(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    document.querySelectorAll<HTMLButtonElement>('[role="option"]')[1]!.click();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Flyout — hover and ARIA wiring', () => {

  it('aria-controls points at the listbox itself', async () => {
    const { getTrigger } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    const target = document.getElementById(getTrigger().getAttribute('aria-controls')!);
    expect(target?.getAttribute('role')).toBe('listbox');
  });

  it('renders optional option icons in both the trigger and listbox rows', async () => {
    const { getTrigger, getOptions } = renderSelect({
      initialValue: 'apple',
      options: [
        { value: 'apple', label: 'Apple', icon: () => <svg data-icon="apple" /> },
        { value: 'banana', label: 'Banana', icon: () => <svg data-icon="banana" /> },
      ],
    });
    expect(getTrigger().querySelector('[data-icon="apple"]')).not.toBeNull();
    getTrigger().click();
    await nextFrame();
    const rows = getOptions();
    expect(rows[0]!.querySelector('[data-icon="apple"]')).not.toBeNull();
    expect(rows[1]!.querySelector('[data-icon="banana"]')).not.toBeNull();
  });
});
