import { describe, it, expect } from 'vitest';
import { defined, valueAt } from '../../../_shared/testing.js';
import {
  block, catalog, guidedSource, links, prepareText, preset, templates, textOf, workshop, workshopRegex,
  detect, makeChoice, merge, reorder, replaceText, split, splitWords, ungroup, type Kind, type Link, type Workshop,
} from '../engine.js';

const config = (s: Workshop) => ({ workshop: s, spec: null, pattern: 'stale' });
const matches = (s: Workshop, t: string) => !prepareText(config(s)).check(t).reason;

describe('pattern workshop', () => {
  it.each(templates.map((name, i) => [name, i] as const))('runs the %s examples through the saved matcher', (_, i) => {
    const { pattern, examples } = preset(i);
    for (const [text, yes] of examples) expect(matches(pattern, text), text).toBe(yes);
  });

  it('turns selected words into independent choices and keeps surrounding edits literal', () => {
    const text = 'please tell me more';
    const range = defined(makeChoice([block(text)], 11, 14));
    expect(range.selected).toBe(1);
    valueAt(range.parts, 1).words.push('us');
    expect(guidedSource(workshop(range.parts))).toBe('please\\s+tell\\s+(?:me|us)\\s+more');
    const plus = replaceText(range.parts, text + ' for $2.00');
    const next = defined(makeChoice(plus, 0, 11));
    valueAt(next.parts, 0).words.push('send');
    expect(matches(workshop(next.parts), 'send us more for $2.00')).toBe(true);
    expect(matches(workshop(next.parts), 'send them more for $2.00')).toBe(false);
    const detected = detect(plus);
    expect(detected.parts.at(-1)?.kind).toBe('price');
    expect(matches(workshop(detected.parts), 'please tell us more for $12.50')).toBe(true);
    expect(textOf(detected.parts)).toBe(text + ' for $2.00');
  });

  it('preserves grouped semantics, connections and reordering', () => {
    const { parts } = preset(0).pattern;
    const grouped = merge(parts, 0);
    expect(guidedSource(workshop(grouped))).toEqual(guidedSource(workshop(parts)));
    expect(ungroup(grouped, 0)).toEqual(parts);
    expect(textOf(reorder(parts, 1, 0))).toBe('me please tell more');
    expect(textOf(defined(split(parts, 0, 6)))).toBe(textOf(parts));
    expect(splitWords(parts).map((p) => p.kind)).toEqual(['fixed', 'fixed', 'list', 'fixed']);
  });

  it('compiles every catalog type and connection', () => {
    for (const kind of Object.keys(catalog) as Kind[]) {
      const before = { ...block('a'), cap: 'first' };
      const part = { ...block('x', kind, ' '), ref: 'first', inner: [block('x')] };
      expect(() => workshopRegex(workshop([before, part])), kind).not.toThrow();
    }
    for (const link of Object.keys(links) as Link[]) {
      const parts = [block('a'), { ...block('b', 'fixed', ' '), link }];
      expect(() => workshopRegex(workshop(parts)), link).not.toThrow();
    }
  });
  it('handles optional neighbors, either order, message scope and exclusions', () => {
    const s = preset(0).pattern;
    s.scope = 'full';
    valueAt(s.parts, 0).repeat = 'optional';
    valueAt(s.parts, 1).repeat = 'optional';
    expect(matches(s, 'more')).toBe(true);
    expect(matches(s, 'us more')).toBe(true);
    expect(matches(s, 'please tell more')).toBe(true);
    const near = preset(3).pattern;
    valueAt(near.parts, 1).link = 'either';
    near.exclude = 'sold out';
    near.require = 'now';
    expect(matches(near, 'restock Orbit now')).toBe(true);
    expect(matches(near, 'sold out Orbit restock now')).toBe(false);
    expect(matches(near, 'Orbit restock now sold out')).toBe(false);
    expect(matches(near, 'restock Orbit')).toBe(false);
  });

  it('rejects missing references and empty or invalid ranges', () => {
    const s = preset(4).pattern;
    delete valueAt(s.parts, 0).cap;
    expect(() => prepareText(config(s))).toThrow(/previously named/);
    expect(() => workshopRegex(workshop([{ ...block('test'), repeat: 'optional' }]))).toThrow(/required/);
    expect(() => workshopRegex(workshop([{ ...block('test'), repeat: 'many', from: 5, to: 2 }]))).toThrow(/whole number/);
    expect(() => workshopRegex(workshop([block('test', 'list', '', [])]))).toThrow(/word or phrase/);
  });

  it('keeps explicit no-flags manual regex case sensitive and supports numbered templates', () => {
    const s = workshop();
    s.manual = { body: '(Hello) (world)', flags: '' };
    s.template = '{2} · {1} · {match}';
    expect(matches(s, 'hello world')).toBe(false);
    expect(prepareText(config(s)).check('Hello world').alert).toBe('world · Hello · Hello world');
    s.template = '{missing}';
    expect(() => prepareText(config(s))).toThrow(/Unknown capture/);
  });

  it('checks fuzzy spelling only after the pattern matches', () => {
    const s = workshop([block('Orbit')]);
    s.filter = 'fuzzy';
    expect(matches(s, 'Orbit restok')).toBe(true);
    expect(matches(s, 'Orbit resting')).toBe(false);
    expect(matches(s, 'restock')).toBe(false);
  });

  it('round-trips all presets without relying on the stored regex copy', () => {
    for (const index of templates.keys()) {
      const { pattern, examples } = preset(index);
      const saved = JSON.parse(JSON.stringify(config(pattern)));
      const { re, check } = prepareText(saved);
      expect(re.toString()).toBe(workshopRegex(pattern).toString());
      for (const [text, yes] of examples) expect(check(text).reason === null).toBe(yes);
      expect(saved).toEqual(config(pattern));
    }
  });

  it('keeps captures, thresholds and templates together through serialization', () => {
    const saved = JSON.parse(JSON.stringify(config(preset(1).pattern)));
    const { check } = prepareText(saved);
    expect(check('Orbit 65 restock $99 keys.shop').alert).toBe('Orbit 65 is back at $99. Shop at keys.shop.');
    expect(check('Orbit 65 restock $150 keys.shop')).toMatchObject({ reason: 'Not below 150', alert: null });
    saved.workshop.filter = 'above';
    expect(prepareText(saved).check('Orbit 65 restock $160 keys.shop').reason).toBeNull();
  });

  it('returns a meaning request for the host and leaves unmatched messages rejected', () => {
    const pattern = workshop([block('sale')]);
    pattern.filter = 'meaning';
    const { check, intent } = prepareText(config(pattern));
    expect(intent).toBe(pattern.intent);
    expect(check('sale').reason).toBeNull();
    expect(check('closed').reason).toBe('No match');
    pattern.intent = ' ';
    expect(() => prepareText(config(pattern))).toThrow(/meaning/);
  });

  it('handles partial and multi-block selections, including punctuation and Unicode', () => {
    const parts = splitWords([block('say (hello 世界) now')]);
    const choice = defined(makeChoice(parts, 5, 13));
    expect(textOf(choice.parts)).toBe('say (hello 世界) now');
    valueAt(choice.parts, choice.selected).words.push('goodbye');
    expect(matches(workshop(choice.parts), 'say (goodbye) now')).toBe(true);
    expect(makeChoice(parts, 3, 4)).toBeUndefined();
  });

  it('applies context outside the match and respects repeat bounds and case', () => {
    const pattern = workshop([{ ...block('A'), repeat: 'many', from: 2, to: 3, context: 'after', guard: '#' }]);
    pattern.flags = 'u';
    expect(prepareText(config(pattern)).check('#AAA').match?.[0]).toBe('AAA');
    expect(matches(pattern, '#aa')).toBe(false);
    expect(matches(pattern, 'AA')).toBe(false);
    expect(matches(pattern, '#A')).toBe(false);
  });

  it('validates ranges, flags and missing groups', () => {
    const pattern = workshop([block('x', 'group')]);
    expect(() => prepareText(config(pattern))).toThrow(/group/);
    for (const flags of ['g', 'y']) {
      pattern.manual = { body: 'a', flags };
      expect(() => prepareText(config(pattern))).toThrow(/sticky/);
    }
  });
});
