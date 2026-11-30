import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createSignal } from 'solid-js';
import { Flyout, type FlyoutOption } from '../Flyout.js';
import { valueAt } from '../../../_shared/testing.js';
import { FRUITS, nextFrame, createRenderSelect, setupFlyoutTest } from './Flyout.fixtures.js';

let dispose: (() => void) | null = null;

setupFlyoutTest(() => { dispose?.(); dispose = null; });

const renderSelect = createRenderSelect((cleanup) => { dispose = cleanup; });

describe('Flyout', () => {

  it('ArrowDown moves focus to the next non-disabled option', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    // After-paint focuses Apple (index 0). Press ArrowDown → Banana (1).
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[1]);
  });

  it('ArrowUp moves focus to the previous non-disabled option', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'banana' });
    getTrigger().click();
    await nextFrame();
    // After-paint focuses Banana (index 1). Press ArrowUp → Apple (0).
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[0]);
  });

  it('Arrow navigation skips disabled options', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'cherry' });
    getTrigger().click();
    await nextFrame();
    // After-paint focuses Cherry (index 2). ArrowDown should skip Date
    // (disabled, index 3) and land on Elderberry (index 4).
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[4]);
  });

  it('Enter on a focused option fires onChange', async () => {
    const onChange = vi.fn();
    const { getTrigger } = renderSelect({ initialValue: 'apple', onChange });
    getTrigger().click();
    await nextFrame();
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onChange).toHaveBeenCalledWith('banana');
  });

  it('Escape closes the panel and restores focus to the trigger', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    expect(getOptions().length).toBeGreaterThan(0);
    expect(getTrigger().getAttribute('aria-expanded')).toBe('true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(getTrigger());
  });

  it('type-ahead: typing letters jumps focus to the first matching option', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[2]); // Cherry
  });

  it('type-ahead is case-insensitive', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'B', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[1]); // Banana
  });

  it('Space key on closed trigger opens the panel', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().focus();
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    getTrigger().dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    await nextFrame();
    expect(getOptions().length).toBeGreaterThan(0);
    expect(getTrigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('Home jumps focus to the first enabled option', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'elderberry' });
    getTrigger().click();
    await nextFrame();
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[0]); // Apple
  });

  it('End jumps focus to the last enabled option (skipping trailing disabled)', async () => {
    const { getTrigger, getOptions } = renderSelect({
      options: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
        { value: 'c', label: 'C', disabled: true },
      ],
      initialValue: 'a',
    });
    getTrigger().click();
    await nextFrame();
    const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(getOptions()[1]); // B (last enabled)
  });

  it('clicking the trigger to close restores focus to the trigger', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    expect(document.activeElement).toBe(getOptions()[0]);
    // happy-dom's click() does not focus the button — same as Safari / macOS Firefox.
    getTrigger().click();
    expect(getTrigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(getTrigger());
  });

  it('panel keyboard handling survives focus landing on panel chrome', async () => {
    const { getTrigger, getOptions } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    const panel = document.querySelector<HTMLElement>('.cujuju-select-flyout-panel')!;
    // A pointerdown on non-option chrome focuses the nearest focusable ancestor.
    expect(panel.getAttribute('tabindex')).toBe('-1');
    panel.focus();
    expect(document.activeElement).toBe(panel);
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect(document.activeElement).toBe(getOptions()[1]);
  });

  it('re-anchors focus when options are re-created while open', async () => {
    const [options, setOptions] = createSignal(FRUITS);
    dispose = render(
      () => <Flyout options={options()} value="banana" onChange={() => {}} />,
      document.body,
    );
    const trigger = document.querySelector<HTMLButtonElement>('[role="combobox"]')!;
    const getOptions = (): HTMLButtonElement[] =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    trigger.click();
    await nextFrame();
    expect(document.activeElement).toBe(getOptions()[1]);
    setOptions(FRUITS.map((o) => ({ ...o })));
    await nextFrame();
    expect(document.activeElement).toBe(getOptions()[1]);
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect(document.activeElement).toBe(getOptions()[2]);
  });

  it('shrinking options while open keeps DOM focus on the highlighted row', async () => {
    const LETTERS: FlyoutOption[] = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C' },
      { value: 'd', label: 'D' },
    ];
    const [options, setOptions] = createSignal(LETTERS);
    const [value, setValue] = createSignal('d');
    dispose = render(
      () => <Flyout options={options()} value={value()} onChange={setValue} />,
      document.body,
    );
    const trigger = document.querySelector<HTMLButtonElement>('[role="combobox"]')!;
    const getOptions = (): HTMLButtonElement[] =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    trigger.click();
    await nextFrame();
    expect(document.activeElement).toBe(getOptions()[3]); // D
    // An external value change re-runs the label effect, which reorders Solid's observers.
    setValue('c');
    // D's row object survives, so <For> keeps its (focused) DOM node while the
    // stale focusedIndex 3 is clamped to 0.
    setOptions([LETTERS[2]!, LETTERS[3]!]);
    await nextFrame();
    const rows = getOptions();
    expect(rows).toHaveLength(2);
    expect(rows[0]!.className).toContain('cujuju-select-flyout-option-focused');
    expect(rows[0]!.getAttribute('tabindex')).toBe('0');
    // Highlight and DOM focus must agree, or Enter commits a row the AT never announced.
    expect(document.activeElement).toBe(rows[0]);
  });
});

describe('Flyout — hover and ARIA wiring', () => {
  it('hover moves DOM focus with the highlight, so Enter commits the row that has focus', async () => {
    const { getTrigger, getOptions, getValue } = renderSelect({ initialValue: 'apple' });
    getTrigger().click();
    await nextFrame();
    const banana = valueAt(getOptions(), 1);
    banana.dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.activeElement).toBe(banana);
    banana.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(getValue()).toBe('banana');
  });
});
