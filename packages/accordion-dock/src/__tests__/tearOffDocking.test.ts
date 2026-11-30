import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { valueAt } from '../../../_shared/testing.js';
import { mountController, restoreWindowOpen, stubWindowOpen, type FakeWindow } from './tearOffFixture.js';

let opened: FakeWindow[];
let openSpy: MockInstance<typeof window.open>;

beforeEach(() => {
  ({ opened, openSpy } = stubWindowOpen());
});

afterEach(() => restoreWindowOpen(openSpy));

describe('createTearOff — coming home', () => {
  it('dock() clears the signal and closes the window', async () => {
    const { api, dispose } = mountController();
    api.tearOff('files');
    api.dock('files');

    expect(api.isTornOff('files')).toBe(false);
    // Deferred to a microtask so the Portal's nodes move home while the popup
    // document is still healthy.
    expect(valueAt(opened, 0).closed).toBe(false);
    await Promise.resolve();
    expect(valueAt(opened, 0).closed).toBe(true);
    dispose();
  });

  it('dock() on a docked panel is a no-op', () => {
    const { api, dispose } = mountController();
    expect(() => api.dock('never-torn')).not.toThrow();
    expect(api.tornOff()).toEqual([]);
    dispose();
  });

  it('the user closing the popup docks the panel', () => {
    // `pagehide` is the fast path — it also covers a RELOAD of the popup, where
    // the reloaded document is blank and can never get its nodes back.
    const { api, dispose } = mountController();
    api.tearOff('files');
    valueAt(opened, 0).emit('pagehide');
    expect(api.isTornOff('files')).toBe(false);
    dispose();
  });

  it('fires onDock for BOTH causes — its own call and the user closing', () => {
    const onDock = vi.fn();
    const { api, dispose } = mountController({ onDock });

    api.tearOff('a');
    api.dock('a');
    api.tearOff('b');
    valueAt(opened, 1).emit('pagehide');

    expect(onDock.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
    dispose();
  });

  it('docks only once when the window reports closing twice', () => {
    // pagehide and the close poll can both fire for one close; `finish` guards
    // on rec.closed so the second is a no-op.
    const onDock = vi.fn();
    const { api, dispose } = mountController({ onDock });
    api.tearOff('files');
    valueAt(opened, 0).emit('pagehide');
    valueAt(opened, 0).emit('pagehide');
    expect(onDock).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('dockAll brings every panel home', async () => {
    const { api, dispose } = mountController();
    api.tearOff('a');
    api.tearOff('b');
    api.dockAll();

    expect(api.tornOff()).toEqual([]);
    await Promise.resolve();
    expect(opened.map((w) => w.closed)).toEqual([true, true]);
    dispose();
  });
});

describe('createTearOff — the opener dying', () => {
  it('closes every popup when the opener unloads', () => {
    // A popup outliving its opener still PAINTS, but its reactive graph is gone —
    // a frozen screenshot that looks live and accepts clicks that do nothing.
    const { api, dispose } = mountController();
    api.tearOff('a');
    api.tearOff('b');

    window.dispatchEvent(new Event('pagehide'));
    expect(opened.map((w) => w.closed)).toEqual([true, true]);
    dispose();
  });

  it('disposing the group brings every panel home', () => {
    const { api, dispose } = mountController();
    api.tearOff('a');
    dispose();
    expect(api.tornOff()).toEqual([]);
  });
});
