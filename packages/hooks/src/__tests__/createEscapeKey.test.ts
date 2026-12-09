import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'solid-js';
import { createEscapeKey } from '../createEscapeKey.js';

describe('createEscapeKey', () => {
  it('fires on Escape', () => {
    const handler = vi.fn();
    createRoot(() => createEscapeKey(handler));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('ignores other keys', () => {
    const handler = vi.fn();
    createRoot(() => createEscapeKey(handler));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(handler).not.toHaveBeenCalled();
  });

  it('skips an Escape already consumed with preventDefault', () => {
    const handler = vi.fn();
    const dispose = createRoot((d) => {
      createEscapeKey(handler);
      return d;
    });
    const consume = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', consume, true);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    } finally {
      window.removeEventListener('keydown', consume, true);
      dispose();
    }
    expect(handler).not.toHaveBeenCalled();
  });

  it('respects enabled=false', () => {
    const handler = vi.fn();
    createRoot(() => createEscapeKey(handler, { enabled: () => false }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(handler).not.toHaveBeenCalled();
  });
});
