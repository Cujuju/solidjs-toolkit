import { describe, expect, it } from 'vitest';
import { createSignal } from 'solid-js';
import { mount, rowsOf } from './harness.js';
import { setupVirtualLogTest } from './createVirtualLog.fixtures.js';

setupVirtualLogTest();

describe('createVirtualLog', () => {

  it('loads older rows near the top, once at a time', async () => {
    let calls = 0;
    let resolve!: () => void;
    const h = mount(rowsOf(30, 20), {
      loadOlder: () => {
        calls++;
        return new Promise<void>((r) => (resolve = r));
      },
    });
    await h.flush();
    h.userScrollTo(400);
    h.userScrollTo(450);
    expect(calls).toBe(1);
    h.setRows([...rowsOf(30, 20, 'o'), ...h.rows()]);
    resolve();
    await h.flush();
  });

  it('reserves a runway above the oldest row while older rows remain', async () => {
    const h = mount(rowsOf(10, 20), { hasOlder: () => true, runwayPx: 300 });
    await h.flush();
    expect(h.log().extent()).toBe(500);
    expect(h.log().distanceFromTop()).toBeGreaterThan(0);
  });

  it('loads newer rows as the bottom nears while hasNewer, once at a time', async () => {
    let calls = 0;
    const h = mount(rowsOf(100, 20), { hasNewer: () => true, loadNewer: () => (calls++, new Promise<void>(() => {})) });
    await h.flush();
    // At the bottom of the loaded rows: near.
    expect(calls).toBe(1);
    h.userScrollTo(10);
    h.userScrollTo(20);
    expect(calls).toBe(1);
  });

  it('does not load newer rows far from the bottom, or without hasNewer', async () => {
    let calls = 0;
    const [hasNewer, setHasNewer] = createSignal(false);
    const h = mount(rowsOf(100, 20), { hasNewer, loadNewer: async () => void calls++ });
    await h.flush();
    h.userScrollTo(1500);
    setHasNewer(true);
    h.userScrollTo(1490);
    expect(calls).toBe(0);
    h.userScrollTo(100);
    expect(calls).toBe(1);
  });

  it('while newer rows remain, rows added below mid-scroll take the bottom runway: no shift, and an invisible refill at rest', async () => {
    const h = mount(rowsOf(50, 20), { hasNewer: () => true, loadNewer: () => new Promise<void>(() => {}), runwayPx: 300 });
    await h.flush();
    h.log().scrollToBottom();
    expect(h.native()).toBe(300);
    h.userScrollTo(600);
    await h.settle();
    const view = () => h.log().startOf('r20') - (h.native() + h.log().shift());
    const top = view();
    h.touch('touchstart', 1);
    h.setRows([...h.rows(), ...rowsOf(10, 20, 'n')]);
    await h.flush();
    expect(h.log().shift()).toBe(0);
    expect(view()).toBe(top);
    h.touch('touchend', 0);
    h.writes.length = 0;
    await h.settle();
    // Refilled: rows below grew the content by 200, so one write keeps the view where it was.
    expect(h.writes).toEqual([800]);
    expect(view()).toBe(top);
  });

  it('with a bottom runway, the newest loaded row is the bottom: following and distance agree', async () => {
    const h = mount(rowsOf(50, 20), { hasNewer: () => true, loadNewer: () => new Promise<void>(() => {}), runwayPx: 300, following: () => true });
    await h.flush();
    expect(h.native()).toBe(300);
    expect(h.log().distanceFromBottom()).toBe(0);
    h.resizeView(120);
    await h.flush();
    expect(h.log().distanceFromBottom()).toBe(0);
  });

  it('when one end finishes loading, the other end is checked again', async () => {
    let newerCalls = 0;
    let resolveOlder!: () => void;
    const h = mount(rowsOf(8, 20), {
      loadOlder: () => new Promise<void>((r) => (resolveOlder = r)),
      hasNewer: () => true,
      loadNewer: () => (newerCalls++, Promise.reject(new Error('busy'))),
    });
    await h.flush();
    const before = newerCalls;
    resolveOlder();
    await h.flush();
    expect(newerCalls).toBeGreaterThan(before);
  });
});
