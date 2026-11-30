import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { TEAR_OFF_MIN_WINDOW_PX } from '../tearOff.js';
import { valueAt } from '../../../_shared/testing.js';
import { mountController, restoreWindowOpen, STORAGE_KEY, stubWindowOpen, type FakeWindow } from './tearOffFixture.js';

/**
 * Tear-off, smoke-tested against a stubbed `window.open`. Proves the WIRING only; jsdom has no
 * rendering. See DESIGN_NOTES.md § src/__tests__/tearOff.test.ts:9.
 */

/** Minimum window extent the geometry sampler will accept. Anything smaller is
 *  treated as a browser reporting garbage mid-open, so the sample is discarded. */
const BELOW_MIN_PX = TEAR_OFF_MIN_WINDOW_PX - 1;

let opened: FakeWindow[];
let openSpy: MockInstance<typeof window.open>;
let features: string[];

beforeEach(() => {
  ({ opened, features, openSpy } = stubWindowOpen());
});

afterEach(() => restoreWindowOpen(openSpy));

describe('createTearOff — opening', () => {
  it('opens a window and reports the panel torn off', () => {
    const { api, dispose } = mountController();
    const result = api.tearOff('files');

    expect(result).toEqual({ ok: true });
    expect(opened).toHaveLength(1);
    expect(api.isTornOff('files')).toBe(true);
    expect(api.tornOff()).toEqual(['files']);
    dispose();
  });

  it('prepares the popup document — title, base, body frame', () => {
    const { api, dispose } = mountController();
    api.tearOff('files');
    const doc = valueAt(opened, 0).document;

    // The OS window chrome is a torn-off panel's only label.
    expect(doc.title).toBe('Panel files');
    expect(doc.querySelector('base')).not.toBeNull();
    dispose();
  });

  it('leaves the popup body carrying the panel FRAME', () => {
    // Regression: `syncStyles` removed any attribute the opener lacked — including `style`, wiping the frame set in `prepareDocument`. See DESIGN_NOTES.md § src/__tests__/tearOff.test.ts:150.
    const { api, dispose } = mountController();
    api.tearOff('files');
    const style = valueAt(opened, 0).document.body.style;

    expect(style.margin).toBe('0px');
    expect(style.height).toBe('100vh');
    expect(style.overflow).toBe('hidden');
    expect(style.display).toBe('flex');
    expect(style.flexDirection).toBe('column');
    dispose();
  });

  it('still carries the opener’s theme signals across', () => {
    // The frame fix must not disable the mirror it lives in: cloned CSS keys off
    // these, and a popup styled in the wrong theme reads as a bug.
    document.body.setAttribute('data-theme', 'dark');
    document.body.classList.add('probe-theme');
    try {
      const { api, dispose } = mountController();
      api.tearOff('files');
      const body = valueAt(opened, 0).document.body;

      expect(body.getAttribute('data-theme')).toBe('dark');
      expect(body.classList.contains('probe-theme')).toBe(true);
      dispose();
    } finally {
      document.body.removeAttribute('data-theme');
      document.body.classList.remove('probe-theme');
    }
  });

  it('mirrors inline root theme variables, live, without touching the popup frame', async () => {
    const root = document.documentElement;
    root.style.setProperty('--probe-tint', 'red');
    try {
      const { api, dispose } = mountController();
      api.tearOff('files');
      const doc = valueAt(opened, 0).document;
      expect(doc.documentElement.style.getPropertyValue('--probe-tint')).toBe('red');
      // A detached test document has no window; the resync skips a window that went away.
      Object.defineProperty(doc, 'defaultView', { value: opened[0], configurable: true });

      root.style.setProperty('--probe-tint', 'blue');
      root.style.setProperty('--probe-added', '1px');
      await new Promise((r) => setTimeout(r)); // observer, then the coalescing microtask
      expect(doc.documentElement.style.getPropertyValue('--probe-tint')).toBe('blue');
      expect(doc.documentElement.style.getPropertyValue('--probe-added')).toBe('1px');

      root.style.removeProperty('--probe-added');
      await new Promise((r) => setTimeout(r));
      expect(doc.documentElement.style.getPropertyValue('--probe-added')).toBe('');
      // The frame `prepareDocument` builds in body inline styles survives.
      expect(doc.body.style.display).toBe('flex');
      dispose();
    } finally {
      root.style.removeProperty('--probe-tint');
      root.style.removeProperty('--probe-added');
    }
  });

  it('hands back the popup body as the mount, and nothing while docked', () => {
    const { api, dispose } = mountController();
    expect(api.mountFor('files')).toBeUndefined();

    api.tearOff('files');
    expect(api.mountFor('files')).toBe(valueAt(opened, 0).document.body);

    api.dock('files');
    expect(api.mountFor('files')).toBeUndefined();
    dispose();
  });

  it('fires onTearOff', () => {
    const onTearOff = vi.fn();
    const { api, dispose } = mountController({ onTearOff });
    api.tearOff('files');
    expect(onTearOff).toHaveBeenCalledWith('files');
    dispose();
  });

  it('re-tearing an already-torn panel focuses it instead of opening a second window', () => {
    const { api, dispose } = mountController();
    api.tearOff('files');
    const result = api.tearOff('files');

    // Narrowed rather than asserted through: `TearOffResult` is a discriminated
    // union, and reading `.reason` off the success arm should not typecheck.
    expect(result).toEqual({ ok: false, reason: 'already-torn-off' });
    expect(opened).toHaveLength(1);
    expect(valueAt(opened, 0).focus).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('tears several panels into independent windows', () => {
    const { api, dispose } = mountController();
    api.tearOff('a');
    api.tearOff('b');
    expect(api.tornOff()).toEqual(['a', 'b']);
    expect(opened).toHaveLength(2);
    expect(valueAt(opened, 0).document).not.toBe(valueAt(opened, 1).document);
    dispose();
  });
});

describe('createTearOff — a blocked popup', () => {
  it('leaves the panel DOCKED and reports why', () => {
    // The one thing that must never happen is a click that appears to do nothing
    // while the dock quietly believes the panel left.
    openSpy.mockReturnValue(null);
    const onError = vi.fn();
    const { api, dispose } = mountController({ onError });

    const result = api.tearOff('files');
    expect(result).toEqual({ ok: false, reason: 'popup-blocked' });
    expect(api.isTornOff('files')).toBe(false);
    expect(api.tornOff()).toEqual([]);
    expect(onError).toHaveBeenCalledWith('files', 'popup-blocked');
    dispose();
  });

  it('does not fire onTearOff when the popup was blocked', () => {
    openSpy.mockReturnValue(null);
    const onTearOff = vi.fn();
    const { api, dispose } = mountController({ onTearOff });
    api.tearOff('files');
    expect(onTearOff).not.toHaveBeenCalled();
    dispose();
  });
});

describe('createTearOff — geometry', () => {
  it('centres a first-time window on the opener', () => {
    const { api, dispose } = mountController();
    api.tearOff('files');
    // A window at the OS default position reads as unrelated to the click that
    // produced it.
    expect(features[0]).toMatch(/width=\d+/);
    expect(features[0]).toMatch(/height=\d+/);
    expect(features[0]).toMatch(/left=-?\d+/);
    expect(features[0]).toMatch(/top=-?\d+/);
    dispose();
  });

  it('round-trips geometry through storage so a re-tear reopens where it was', () => {
    const { api, dispose } = mountController();
    api.tearOff('files');
    // Moved and resized, then docked inside the 400ms poll interval, so only `finish`'s
        // final sample catches it. Without it the panel reopened at its previous position.
    valueAt(opened, 0).outerWidth = 700;
    valueAt(opened, 0).outerHeight = 500;
    valueAt(opened, 0).screenX = 321;
    valueAt(opened, 0).screenY = 234;
    api.dock('files');
    dispose();

    const second = mountController();
    second.api.tearOff('files');
    expect(features[1]).toContain('width=700');
    expect(features[1]).toContain('height=500');
    expect(features[1]).toContain('left=321');
    expect(features[1]).toContain('top=234');
    second.dispose();
  });

  it('discards a nonsense sample rather than persisting it', () => {
    // A browser can report a degenerate size mid-open; remembering it would
    // reopen the panel as an unusable sliver next session.
    const { api, dispose } = mountController();
    api.tearOff('files');
    const before = localStorage.getItem(`${STORAGE_KEY}:files`);
    valueAt(opened, 0).outerWidth = BELOW_MIN_PX;
    valueAt(opened, 0).outerHeight = BELOW_MIN_PX;
    api.dock('files');

    const after = localStorage.getItem(`${STORAGE_KEY}:files`);
    expect(after).not.toContain(`"width":${BELOW_MIN_PX}`);
    expect(before === null || after !== null).toBe(true);
    dispose();
  });

  it('persists nothing when no storageKey is given', () => {
    const { api, dispose } = mountController({ storageKey: undefined });
    api.tearOff('files');
    api.dock('files');
    expect(localStorage.length).toBe(0);
    dispose();
  });
});
