import { describe, expect, it } from 'vitest';
import { EMPTY_PATTERN_SPEC, buildPattern, matchRanges, specProblem, type PatternSpec } from '../engine.js';
import { compileKeywordPattern, isPatternSpec, keywordRegex, patternName, textPattern, textPatternOrEmpty } from '../engine.js';
import { defined } from '../../../_shared/testing.js';

const spec = (p: Partial<PatternSpec>): PatternSpec => ({ ...EMPTY_PATTERN_SPEC, ...p });
const matcher = (p: Partial<PatternSpec>): RegExp => compileKeywordPattern(buildPattern(spec(p)));

it('checks saved list shapes and derives labels and optional matchers', () => {
  expect(isPatternSpec(spec({ anyOf: ['sale'] }))).toBe(true);
  expect(isPatternSpec({ ...EMPTY_PATTERN_SPEC, noneOf: [1] })).toBe(false);
  expect(patternName(' /a.b/gi ')).toBe('a.b');
  expect(patternName('  sale ')).toBe('sale');
  expect(keywordRegex(' ')).toBeNull();
  expect(keywordRegex('/sale/gy')?.flags).toBe('');
  expect(keywordRegex('/sale/')?.test('SALE')).toBe(true);
});

describe('regex builder', () => {
  const gb = matcher({ anyOf: ['gb', 'group buy'], allOf: ['keyboard'], noneOf: ['sold out'] });

  it('needs any-of, all-of and none-of anywhere in the message, and marks the any-of term', () => {
    expect(gb.test('The keyboard group buy opens Friday')).toBe(true);
    expect(gb.test('GB opens friday for the new Keyboard')).toBe(true); // required word after the match, any case
    expect(gb.test('gb opens friday')).toBe(false); // no "keyboard"
    expect(gb.test('keyboard gb sold  out already')).toBe(false); // excluded, across extra spaces
    expect(gb.test('keyboard\ngb open')).toBe(true); // conditions span lines
    const text = 'keyboard gb and another group buy';
    expect(matchRanges(gb, text, 10).map(([s, e]) => text.slice(s, e))).toEqual(['gb', 'group buy']);
  });

  it('wildcards, whole words and case', () => {
    expect(matcher({ anyOf: ['restock*'] }).test('Restocked today')).toBe(true);
    expect(matcher({ anyOf: ['v?'] }).test('v2 is out')).toBe(true);
    expect(matcher({ anyOf: ['art'] }).test('start')).toBe(false);
    expect(matcher({ anyOf: ['art'], wholeWords: false }).test('start')).toBe(true);
    expect(matcher({ anyOf: ['Rust'], matchCase: true }).test('rust')).toBe(false);
    expect(matcher({ anyOf: ['c++', 'a/b'] }).test('learning C++ and a/b tests')).toBe(true);
  });

  it('rejects a rule that could only exclude, or a wildcard-only word', () => {
    expect(specProblem(spec({ noneOf: ['spam'] }))).toMatch(/at least one word/);
    expect(specProblem(spec({ anyOf: ['*'] }))).toMatch(/letter or digit/);
    expect(() => buildPattern(spec({}))).toThrow();
  });
});

describe("a keyword match's pattern", () => {
  const builder = spec({ anyOf: ['gb*open*now'] });
  /** A builder rule saved before a builder change: its stored copy is not what the builder makes now. */
  const stale = { pattern: '/gb\\w*open\\w*now/iu', spec: builder };

  it("runs a builder rule's current output, never its stored copy", () => {
    expect(textPattern(stale)).toBe(buildPattern(builder));
    expect(textPatternOrEmpty(stale)).toBe(buildPattern(builder));
  });

  it('runs a typed pattern as stored', () => {
    expect(textPattern({ pattern: 'gb, group buy', spec: null })).toBe('gb, group buy');
  });

  it("throws a builder rule's problem; the shown pattern is empty", () => {
    const empty = { pattern: '/old/iu', spec: EMPTY_PATTERN_SPEC };
    expect(() => textPattern(empty)).toThrow(defined(specProblem(EMPTY_PATTERN_SPEC) ?? undefined));
    expect(textPatternOrEmpty(empty)).toBe('');
  });
});
