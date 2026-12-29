/**
 * Contract tests for tip routing: with a consumer `tooltip`, no target gets a native `title`.
 */
import { assert, describe, it } from 'vitest';
import { withTip, type TipTitle } from '../tip.js';
import type { ColorTooltipProps } from '../types.js';

const spec = (text: string, name: string) => ({ text: () => text, name: () => name });

/** Records the title the target was given and returns a marker for it. */
function probe() {
  const seen: { title?: TipTitle } = {};
  const target = (title: TipTitle) => { seen.title = title; return 'TARGET'; };
  return { seen, target };
}

describe('withTip without a consumer tooltip', () => {
  it('puts the text in a native title', () => {
    const { seen, target } = probe();
    assert.equal(withTip(undefined, spec('#ff0000', '#ff0000'), target), 'TARGET');
    assert.equal(seen.title?.(), '#ff0000');
  });

  it('sets no title for empty text', () => {
    const { seen, target } = probe();
    withTip(undefined, spec('', 'Colour #ff0000'), target);
    assert.equal(seen.title?.(), undefined);
  });
});

describe('withTip with a consumer tooltip', () => {
  const render = (text: string, name: string) => {
    const { seen, target } = probe();
    let received: ColorTooltipProps | undefined;
    const tooltip = (p: ColorTooltipProps) => { received = p; return p.children; };
    const out = withTip(tooltip, spec(text, name), target);
    return { out, seen, received: received! };
  };

  it('wraps the target and gives it no title', () => {
    const { out, seen, received } = render('#ff0000', 'Saved colour #ff0000');
    assert.equal(out, 'TARGET');
    assert.equal(received.text, '#ff0000');
    assert.equal(seen.title?.(), undefined);
  });

  it('flags text the accessible name already carries', () => {
    assert.equal(render('#ff0000', 'Saved colour #ff0000').received.inName, true);
    assert.equal(render('#ff0000', 'Background').received.inName, false);
    assert.equal(render('Current', '').received.inName, false);
  });

  it('reads text live', () => {
    let text = '#000000';
    let received: ColorTooltipProps | undefined;
    withTip((p) => { received = p; return null; }, { text: () => text, name: () => '' }, () => null);
    text = '#ffffff';
    assert.equal(received!.text, '#ffffff');
  });
});

describe('components', () => {
  it('set titles only from withTip', () => {
    const sources = import.meta.glob<string>(['../**/*.tsx', '!../__tests__/**'], { query: '?raw', import: 'default', eager: true });
    assert.isNotEmpty(Object.keys(sources));
    for (const [file, source] of Object.entries(sources)) {
      const titles = source.match(/\btitle=\{?[^\s>]*/g) ?? [];
      assert.deepEqual(titles.filter((t) => t !== 'title={title()}'), [], file);
    }
  });
});
