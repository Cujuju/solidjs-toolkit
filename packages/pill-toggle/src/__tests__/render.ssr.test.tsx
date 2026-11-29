import { describe, expect, it } from 'vitest';
import { renderToString } from 'solid-js/web';
import { PillToggle } from '../index.js';

describe('server render', () => {
  it.each([false, true])('renders with enabled=%s', (enabled) => {
    expect(typeof renderToString(() => <PillToggle enabled={enabled} onToggle={() => {}} />)).toBe('string');
  });

  it.each([false, true])('renders the eye appearance with enabled=%s', (enabled) => {
    const html = renderToString(() => <PillToggle appearance="eye" enabled={enabled} onToggle={() => {}} />);
    expect(html).toContain('data-appearance="eye"');
  });
});
