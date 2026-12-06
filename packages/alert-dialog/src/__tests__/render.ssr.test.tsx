import { describe, expect, it } from 'vitest';
import { renderToString } from 'solid-js/web';
import { AlertDialog } from '../index.js';

const OPEN_ATTRIBUTE = /<dialog[^>]*\sopen[\s=>]/;

describe('server render', () => {
  it('renders closed', () => {
    const html = renderToString(() => (
      <AlertDialog open={false} onOpenChange={() => {}} title="Delete project?" />
    ));
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('Delete project?');
    expect(html).not.toMatch(OPEN_ATTRIBUTE);
  });

  it('renders open without the open attribute, which would block showModal on hydration', () => {
    const html = renderToString(() => (
      <AlertDialog open onOpenChange={() => {}} title="Delete project?" description="Gone for good." destructive />
    ));
    expect(html).toContain('Gone for good.');
    expect(html).toContain('aria-describedby=');
    expect(html).toContain('data-destructive');
    expect(html).not.toMatch(OPEN_ATTRIBUTE);
  });
});
