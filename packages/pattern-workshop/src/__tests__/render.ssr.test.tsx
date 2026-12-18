import { renderToString } from 'solid-js/web';
import { describe, expect, it } from 'vitest';
import { PatternBuilder, PatternWorkshop } from '../index.js';

const value = { pattern: '', spec: null };
const noop = () => {};

describe('server rendering', () => {
  it('renders the compact builder with its dialog closed', () => {
    const html = renderToString(() => <PatternBuilder value={value} onChange={noop} />);
    expect(html).toContain('Word lists');
    expect(html).not.toContain('<dialog');
  });

  it('renders guided and manual editors without browser globals', () => {
    const render = (manual: boolean) => renderToString(() =>
      <PatternWorkshop value={value} manual={manual} onCancel={noop} onApply={noop} />
    );
    expect(render(false)).toContain('please tell');
    expect(render(true)).toContain('Regular expression');
  });
});
