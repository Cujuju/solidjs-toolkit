import { describe, expect, it, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { mount, rowsOf } from './harness.js';
import { setupVirtualLogTest } from './createVirtualLog.fixtures.js';

setupVirtualLogTest();

describe('createVirtualLog', () => {

  it('never writes the offset while a touch is down: the correction goes to shift, then one write at rest', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    h.writes.length = 0;
    h.touch('touchstart', 1);
    // r80 is drawn below the view (380-400 from the bottom; view is 500-600) and grows by 30.
    h.resize({ r80: 50 });
    expect(h.writes).toEqual([]);
    expect(h.log().shift()).toBe(30);
    expect(h.log().distanceFromBottom()).toBe(530);
    h.touch('touchend', 0);
    await h.settle();
    expect(h.writes).toEqual([530]);
    expect(h.log().shift()).toBe(0);
  });

  it('following at the bottom, a viewport resize mid-touch that leaves the offset short goes back to the bottom at rest', async () => {
    const h = mount(rowsOf(100, 20), { following: () => true });
    await h.flush();
    h.touch('touchstart', 1);
    // The keyboard closing: the scroller grows and the engine lands the offset above the bottom.
    h.scroller().scrollTop = -30;
    h.resizeView(140);
    expect(h.log().distanceFromBottom()).toBe(30);
    expect(h.native()).toBe(30);
    h.touch('touchend', 0);
    await h.settle();
    expect(h.log().distanceFromBottom()).toBe(0);
    expect(h.native()).toBe(0);
  });

  it('a touch after such a resize keeps the view where the user left it', async () => {
    const h = mount(rowsOf(100, 20), { following: () => true });
    await h.flush();
    h.touch('touchstart', 1);
    h.scroller().scrollTop = -30;
    h.resizeView(140);
    h.touch('touchend', 0);
    h.touch('touchstart', 1);
    h.touch('touchend', 0);
    await h.settle();
    expect(h.log().distanceFromBottom()).toBe(30);
  });

  it('a resize mid-touch away from the bottom keeps the view', async () => {
    const h = mount(rowsOf(100, 20), { following: () => false });
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    h.touch('touchstart', 1);
    h.scroller().scrollTop = -530;
    h.resizeView(140);
    h.touch('touchend', 0);
    await h.settle();
    expect(h.log().distanceFromBottom()).toBe(530);
  });

  it('holdRow centers a row and keeps it centered as it is measured, until the user scrolls', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    expect(h.log().holdRow('r50')).toBe(true);
    // r50 spans 980-1000: centered, L = 990 - 50.
    expect(h.native()).toBe(940);
    await h.flush();
    h.resize({ r60: 40 });
    expect(h.native()).toBe(960);
    h.scroller().dispatchEvent(new Event('wheel'));
    expect(h.log().holding()).toBe(false);
    expect(h.log().holdRow('nope')).toBe(false);
  });

  it('holdRow at { bottom } puts a row back where bottomOf read it, and keeps it there as rows grow', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    expect(h.log().holdRow('r50', { bottom: 120 })).toBe(true);
    // r50's bottom is 980 from the canvas bottom: L = 980 - 120.
    expect(h.native()).toBe(860);
    expect(h.log().bottomOf('r50')).toBe(120);
    // r60, newer, grows by 20: r50 rises with it and the view follows.
    h.resize({ r60: 40 });
    expect(h.native()).toBe(880);
    expect(h.log().bottomOf('r50')).toBe(120);
    expect(h.log().bottomOf('nope')).toBeNull();
  });

  it('scrollToKey brings a far row in and refines it once measured', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    expect(h.log().scrollToKey('r10')).toBe(true);
    await h.flush();
    // r10 spans 1780-1800 measured; auto aligns its top with the view's top.
    expect(h.native()).toBe(1700);
    expect(h.log().scrollToKey('nope')).toBe(false);
  });

  it('navigation aligns with the live height before the resize observer reports it', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    // The view grows to 200 with no observer delivery yet.
    h.view.height = 200;
    expect(h.log().holdRow('r50')).toBe(true);
    // r50 spans 980-1000: centered in 200, L = 990 - 100.
    expect(h.native()).toBe(890);
    h.view.height = 300;
    expect(h.log().scrollToKey('r50', { align: 'center' })).toBe(true);
    expect(h.native()).toBe(840);
  });

  it('keyboard: one Tab stop on the newest row in view; arrows move between rows', async () => {
    const h = mount(rowsOf(20, 20));
    await h.flush();
    const tabbable = () => h.drawn().filter((k) => h.rowEl(k!)!.tabIndex === 0);
    expect(tabbable()).toEqual(['r19']);
    h.rowEl('r19')!.focus();
    h.rowEl('r19')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await h.flush();
    expect(document.activeElement).toBe(h.rowEl('r18'));
    expect(tabbable()).toEqual(['r18']);
  });

  describe('review regressions', () => {
    it('a settle that commits a shift larger than the drawn range keeps every on-screen row element', async () => {
      const h = mount(rowsOf(100, 20));
      await h.flush();
      h.userScrollTo(500);
      await h.settle();
      const onScreen = ['r70', 'r71', 'r72', 'r73', 'r74'];
      const before = onScreen.map((k) => h.rowEl(k));
      const at = () => h.log().startOf('r72') - h.log().distanceFromBottom();
      const was = at();
      h.touch('touchstart', 1);
      h.resize({ r80: 320, r81: 320, r82: 320, r83: 320 });
      expect(h.log().shift()).toBe(1200);
      h.touch('touchend', 0);
      await h.settle();
      expect(h.log().shift()).toBe(0);
      // Settling also rescales estimates (measured rows ran large): the offset differs, the view does not.
      expect(at()).toBeCloseTo(was, 6);
      // The same nodes, not equal ones: a recreated row reloads its media.
      expect(onScreen.map((k, i) => h.rowEl(k) === before[i])).toEqual([true, true, true, true, true]);
    });

    it('a finger resting on the log, however long, gets no write', async () => {
      const h = mount(rowsOf(100, 20));
      await h.flush();
      h.userScrollTo(500);
      await h.settle();
      h.writes.length = 0;
      h.touch('touchstart', 1);
      await vi.advanceTimersByTimeAsync(3000);
      h.resize({ r80: 50 });
      await vi.advanceTimersByTimeAsync(3000);
      expect(h.writes).toEqual([]);
    });

    it('hidden, rows measuring 0 keep their sizes', async () => {
      const h = mount(rowsOf(100, 20));
      await h.flush();
      h.userScrollTo(500);
      await h.settle();
      const start = h.log().startOf('r70');
      h.resizeView(0, 0);
      h.resize({ r70: 0, r71: 0, r72: 0, r80: 0 });
      h.resizeView(100, 300);
      await h.flush();
      expect(h.log().startOf('r70')).toBe(start);
      expect(h.native()).toBe(500);
    });

    it('the top is reported only once the runway is gone from the committed extent', async () => {
      const [hasOlder, setHasOlder] = createSignal(true);
      const h = mount(rowsOf(10, 20), { hasOlder, runwayPx: 300 });
      await h.flush();
      h.userScrollTo(400);
      await h.settle();
      h.touch('touchstart', 1);
      setHasOlder(false);
      expect(h.log().distanceFromTop()).toBeGreaterThanOrEqual(1);
      h.touch('touchend', 0);
      await h.settle();
      expect(h.log().extent()).toBe(200);
      expect(h.log().distanceFromTop()).toBeLessThanOrEqual(0);
    });

    it('a jump measured at exactly its estimate stops refining: a later scroll is not pulled back', async () => {
      const h = mount(rowsOf(100, 20));
      await h.flush();
      h.log().scrollToKey('r10');
      await h.flush();
      h.userScrollTo(900);
      await h.settle();
      expect(h.native()).toBe(900);
    });

    it('following, mid-scroll the newest row holds its place: growth pushes content up, with no correction to snap later', async () => {
      const h = mount(rowsOf(100, 20), { following: () => true });
      await h.flush();
      h.touch('touchstart', 1);
      h.userScrollTo(50);
      h.resize({ r97: 50 });
      expect(h.log().shift()).toBe(0);
      expect(h.log().distanceFromBottom()).toBe(50);
      h.touch('touchend', 0);
      h.writes.length = 0;
      await h.settle();
      // Nothing was held, so nothing moves at rest: the view stays where the user left it.
      expect(h.writes).toEqual([]);
      expect(h.native()).toBe(50);
    });

    it('reports the user scroll delta, and 0 for its own writes', async () => {
      const h = mount(rowsOf(100, 20));
      await h.flush();
      h.userScrollTo(100);
      expect(h.log().lastScrollDelta()).toBe(100);
      await h.settle();
      h.resize({ r96: 50 });
      h.scroller().dispatchEvent(new Event('scroll'));
      expect(h.log().lastScrollDelta()).toBe(0);
    });

    it('replacing every row opens the new log at its newest row', async () => {
      const h = mount(rowsOf(100, 20));
      await h.flush();
      h.userScrollTo(500);
      await h.settle();
      h.setRows(rowsOf(100, 20, 'x'));
      await h.flush();
      expect(h.native()).toBe(0);
    });
  });
});
