import { createSignal } from 'solid-js';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defined } from '../../../_shared/testing.js';
import { PatternBuilder, PatternWorkshop, type TextMatch, type PatternWorkshopProps } from '../index.js';
import { block, prepareText, preset, workshop, workshopRegex } from '../engine.js';

afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const input = (name: string, value: string) => fireEvent.input(screen.getByLabelText(name), { target: { value } });
const choose = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const empty = { pattern: '', spec: null };

function open(value: TextMatch = empty, options: Partial<PatternWorkshopProps> = {}) {
  const apply = vi.fn<(value: TextMatch) => void>();
  const cancel = vi.fn();
  const view = render(() => <PatternWorkshop value={value} onApply={apply} onCancel={cancel} {...options} />);
  return { ...view, apply, cancel };
}

describe('workshop', () => {
  it('builds me or us from a single literal, saves and reopens the result', () => {
    const text = 'please tell me more';
    const original = workshop([block(text)]);
    const first = open({ pattern: 'old', spec: null, workshop: original });
    const field = screen.getByLabelText<HTMLTextAreaElement>('Example message');
    const start = text.indexOf('me');
    field.setSelectionRange(start, start + 'me'.length);
    fireEvent.select(field);
    click('Make block');
    input('Add word or phrase', 'us');
    fireEvent.keyDown(screen.getByLabelText('Add word or phrase'), { key: 'Enter' });
    expect(screen.getByRole('status').textContent).toContain('2 of 2');
    expect(button('Edit example 2').querySelector('[data-tone="violet"]')?.textContent).toBe('us');
    click('Use pattern');
    const saved = defined(first.apply.mock.calls[0]?.[0]);
    expect(original.parts).toEqual([block(text)]);
    expect(saved.pattern).toBe('/please\\s+tell\\s+(?:me|us)\\s+more/iu');
    const parsed = JSON.parse(JSON.stringify(saved));
    first.unmount();
    const next = open(parsed);
    click('Use pattern');
    expect(next.apply).toHaveBeenCalledWith(saved);
    const { check } = prepareText(parsed);
    expect(['me', 'us', 'them'].map((word) => check(text.replace('me', word)).reason)).toEqual([null, null, 'No match']);
  });

  it('retains manual source, explicit flags, captures and template after a mode round trip', () => {
    const pattern = workshop([block('Hi')]);
    pattern.manual = { body: '(Hi)', flags: '' };
    pattern.template = '{1}';
    const saved = { pattern: '/(Hi)/', spec: null, workshop: pattern };
    const { apply } = open(saved);
    click('Guided');
    click('Edit regex');
    click('Use pattern');
    expect(apply).toHaveBeenCalledWith(saved);
    input('Regular expression', '(');
    expect(screen.getByRole('alert').textContent).toBeTruthy();
    expect(button('Use pattern').hasAttribute('disabled')).toBe(true);
    click('Undo');
    fireEvent.click(screen.getByLabelText('i · Ignore case'));
    click('Use pattern');
    expect(apply.mock.calls.at(-1)?.[0].pattern).toBe('/(Hi)/i');
  });

  it('restores the original after regrouping, changing a connection and reordering', () => {
    const { apply } = open();
    click('Merge right');
    click('Ungroup');
    click('Move left');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Example message').value).toBe('me please tell more');
    click('Connections');
    choose('Spacing or order', 'near');
    input('Max words', '5');
    click('Use pattern');
    expect(apply.mock.calls[0]?.[0].pattern).toContain('{0,5}');
    click('Reset');
    click('Use pattern');
    expect(apply.mock.calls[1]?.[0].pattern).toBe(workshopRegex(preset(0).pattern).toString());
  });

  it('exposes valid edits to the host and prevents applying a blocked filter', () => {
    const { apply, cancel } = open(empty, {
      meaningBlocked: 'Choose another filter',
      preview: (props) => <span data-testid="intent">{props.prepared.intent}</span>,
    });
    click('Filters');
    choose('Filter', 'meaning');
    input('Meaning', 'Release news');
    expect(screen.getByTestId('intent').textContent).toBe('Release news');
    expect(screen.getByRole('alert').textContent).toBe('Choose another filter');
    expect(button('Use pattern').hasAttribute('disabled')).toBe(true);
    input('Meaning', '');
    expect(screen.queryByTestId('intent')).toBeNull();
    click('Cancel');
    expect(cancel).toHaveBeenCalledOnce();
    expect(apply).not.toHaveBeenCalled();
  });

  it('updates expected outcomes and live example highlights', async () => {
    open();
    click('Add example');
    await Promise.resolve();
    input('Example 4', 'please tell everyone more');
    fireEvent.blur(screen.getByLabelText('Example 4'));
    expect(screen.getByRole('status').textContent).toContain('3 of 4');
    input('Add word or phrase', 'everyone');
    click('Add');
    expect(screen.getByRole('status').textContent).toContain('4 of 4');
    click('Remove example 4');
    expect(screen.getByRole('status').textContent).toContain('3 of 3');
  });

  it('detects prices, searches the catalog and validates a missing reference', () => {
    open();
    input('Example message', 'Total $99');
    click('Auto-detect');
    click(/Price ▾/);
    input('Search match types', 'same as');
    click('Same as earlier');
    expect(screen.getByRole('alert').textContent).toMatch(/previously named/);
    click('Undo');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

it('keeps slash-delimited input mounted and restores the keyword draft across modes', () => {
  const [value, setValue] = createSignal<TextMatch>(empty);
  render(() => <PatternBuilder value={value()} onChange={(next) => setValue({ ...next })} />);
  const field = screen.getByLabelText('Keywords');
  field.focus();
  input('Keywords', '/r/');
  expect(document.activeElement).toBe(field);
  input('Keywords', '/r/mk');
  expect(document.activeElement).toBe(field);
  click('Word lists');
  expect(value().spec?.anyOf).toEqual(['/r/mk']);
  click('Keywords');
  expect(screen.getByLabelText<HTMLInputElement>('Keywords').value).toBe('/r/mk');
  setValue({ pattern: '/new/i', spec: null });
  expect(screen.queryByLabelText('Keywords')).toBeNull();
  click('Keywords');
  expect(screen.getByLabelText<HTMLInputElement>('Keywords').value).toBe('/new/i');
});

it('lets an invalid flag be removed while keeping valid flags', () => {
  const { apply } = open({ pattern: '/r/mk', spec: null });
  expect(button('Use pattern').hasAttribute('disabled')).toBe(true);
  click('Remove flag k');
  click('Use pattern');
  expect(apply.mock.calls[0]?.[0].pattern).toBe('/r/m');
});

it.each([['/(/', 'i'], ['/(/m', 'm']])('repairs %s without inserting literal slashes or changing flags', (pattern, flags) => {
  const { apply } = open({ pattern, spec: null });
  expect(screen.getByLabelText<HTMLTextAreaElement>('Regular expression').value).toBe('(');
  input('Regular expression', '(ok)');
  click('Use pattern');
  expect(apply.mock.calls[0]?.[0].workshop?.manual).toEqual({ body: '(ok)', flags });
});

it('keeps keywords, lists, and a live sample reactive in the controlled builder', () => {
  const [value, setValue] = createSignal<TextMatch>(empty);
  render(() => <PatternBuilder value={value()} onChange={setValue} />);
  input('Keywords', 'news, paper');
  click('Word lists');
  input('…and none of', 'old,');
  expect(value().spec?.noneOf).toEqual(['old']);
  click('Test it');
  input('Try it', 'news paper');
  expect(screen.getByText(/2 hits/)).toBeTruthy();
  input('Try it', 'old news');
  expect(screen.getByText('No match.')).toBeTruthy();
  click('Keywords');
  expect(value().pattern).toBe('news, paper');
});

it('hides the inline tester when the host tests patterns itself', () => {
  render(() => <PatternBuilder value={{ pattern: 'news', spec: null }} onChange={() => undefined} tester={false} />);
  expect(screen.queryByRole('button', { name: 'Test it' })).toBeNull();
});
