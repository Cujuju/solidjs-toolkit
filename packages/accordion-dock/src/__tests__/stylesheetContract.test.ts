import { describe, expect, it } from 'vitest';
import { expandStylesheets, valueAt } from '../../../_shared/testing.js';
import { accordionStyles, CSS_SOURCES, stripCssComments } from './accordionStylesheetSources.js';

describe('every stylesheet is actually loaded', () => {
  it('reaches every stylesheet from index.ts', () => {
    expect(Object.keys(CSS_SOURCES).length).toBeGreaterThan(0);
    expect(accordionStyles.unloaded).toEqual([]);
  });
});

/**
 * The cascade-layer split: TOKENS layered, COMPONENT RULES unlayered. Breaking it is silent.
 * See DESIGN_NOTES.md § src/__tests__/domContract.test.tsx:331.
 */
describe('cascade layers', () => {
  /** The text inside each `@layer … { … }` block, found by brace matching —
   *  regex alone cannot pair braces, and the blocks nest (a media query holds a
   *  layer holding a token block). */
  function layeredRegions(source: string): string[] {
    const regions: string[] = [];
    const opener = /@layer[^{]*\{/g;
    let match: RegExpExecArray | null;
    while ((match = opener.exec(source)) !== null) {
      let depth = 1;
      let i = match.index + match[0].length;
      const start = i;
      while (i < source.length && depth > 0) {
        if (source[i] === '{') depth++;
        else if (source[i] === '}') depth--;
        i++;
      }
      regions.push(source.slice(start, i - 1));
    }
    return regions;
  }

  it('no component rule is inside a layer', () => {
    /*
         * A rule counts as a COMPONENT rule by what it DECLARES, not what it selects.
         * See DESIGN_NOTES.md § src/__tests__/domContract.test.tsx:370.
         */
    const offenders: string[] = [];
    for (const [path, raw] of Object.entries(CSS_SOURCES)) {
      const source = stripCssComments(raw);
      for (const region of layeredRegions(source)) {
        for (const rule of region.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
          const selector = valueAt(rule, 1).trim();
          if (!selector.includes('.acc-')) continue;
          const declaresRealProperty = valueAt(rule, 2)
            .split(';')
            .map((d) => d.trim())
            .filter((d) => d.length > 0)
            .some((d) => !d.startsWith('--'));
          if (declaresRealProperty) offenders.push(`${path.split('/').pop()}: ${selector}`);
        }
      }
    }
    expect(
      offenders,
      'these component rules sit inside @layer, where an unlayered rule beats them regardless of specificity',
    ).toEqual([]);
  });

  it('the token block IS layered, in the file that owns the defaults', () => {
    // The other half. Tokens must stay layered so a consumer restating
    // `--acc-accent` unlayered wins without specificity games — dropping the layer
    // entirely would be the opposite over-correction.
    const { css } = expandStylesheets(CSS_SOURCES, ['../styles.css']);
    const regions = layeredRegions(stripCssComments(css));
    expect(regions.join('\n')).toContain('--acc-accent');
  });
});
