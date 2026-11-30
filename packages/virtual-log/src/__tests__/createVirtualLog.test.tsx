import { describe, expect, it, vi } from 'vitest';
import { render } from '@solidjs/testing-library';
import { createEffect, createRoot } from 'solid-js';
import { mount, rowsOf } from './harness.js';
import { createVirtualLog } from '../createVirtualLog.js';
import { VirtualLog } from '../VirtualLog.js';
import { setupVirtualLogTest } from './createVirtualLog.fixtures.js';

setupVirtualLogTest();

describe('createVirtualLog', () => {
  it('draws the newest rows at the bottom, measured on mount', async () => {
    const h = mount(rowsOf(100, 20), { estimateSize: 10 });
    await h.flush();
    expect(h.drawn().at(-1)).toBe('r99');
    expect(h.drawn()).not.toContain('r0');
    expect(h.log().startOf('r98')).toBe(20);
    // Rows drawn so far are measured at 20 (and keep it once undrawn); the rest are still estimated at 10.
    expect(h.log().extent()).toBeGreaterThan(1000);
    expect(h.log().extent()).toBeLessThan(2000);
  });

  it('at rest, a row growing below the view is compensated with a write', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    h.writes.length = 0;
    h.resize({ r80: 50 });
    expect(h.writes).toEqual([530]);
    expect(h.log().shift()).toBe(0);
  });

  it('a row growing above the view moves nothing', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    h.writes.length = 0;
    // r60 spans 780-800: above the view's top edge (600).
    h.resize({ r60: 80 });
    expect(h.writes).toEqual([]);
  });

  it('its own writes do not count as the user scrolling', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    h.resize({ r80: 50 });
    h.scroller().dispatchEvent(new Event('scroll'));
    expect(h.log().isScrolling()).toBe(false);
  });

  it('a new newest row while reading history keeps the view still', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    h.writes.length = 0;
    h.setRows([...h.rows(), { key: 'new', h: 20 }]);
    await h.flush();
    expect(h.native()).toBe(520);
  });

  it('following at the bottom, a new row shows with no write', async () => {
    const h = mount(rowsOf(100, 20), { following: () => true });
    await h.flush();
    h.writes.length = 0;
    h.setRows([...h.rows(), { key: 'new', h: 20 }]);
    await h.flush();
    expect(h.writes).toEqual([]);
    expect(h.native()).toBe(0);
    expect(h.drawn().at(-1)).toBe('new');
  });

  it('following but scrolled a little up, a new row keeps the bottom edge instead of snapping to the newest row', async () => {
    const h = mount(rowsOf(100, 20), { following: () => true });
    await h.flush();
    h.userScrollTo(50);
    await h.settle();
    h.setRows([...h.rows(), { key: 'new', h: 20 }]);
    await h.flush();
    h.resize({ new: 20 }); // the harness measures rows added after mount only through resize
    await h.flush();
    // The view keeps what it showed: the new row lifts it by its own height.
    expect(h.log().distanceFromBottom()).toBe(70);
  });

  it('a row appended by an isScrolling effect mid-scroll keeps the reading anchor', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    let appended = false;
    createRoot(() => createEffect(() => {
      if (h.log().isScrolling() && !appended) {
        appended = true;
        h.setRows([...h.rows(), { key: 'new', h: 20 }]);
      }
    }));
    h.userScrollTo(50);
    h.resize({ new: 20 });
    // The new newest row lifts the view by its height (as a correction, mid-scroll), keeping what is read in place.
    expect(h.log().distanceFromBottom()).toBe(70);
  });

  it('isScrolling is reactive: an effect sees scrolling start and stop', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    const seen: boolean[] = [];
    createRoot(() => createEffect(() => seen.push(h.log().isScrolling())));
    h.touch('touchstart', 1);
    h.touch('touchend', 0);
    await h.settle();
    expect(seen).toEqual([false, true, false]);
  });

  it('keeps a row element across prepends and appends', async () => {
    const h = mount(rowsOf(5, 20));
    await h.flush();
    const el = h.rowEl('r3');
    h.setRows([{ key: 'old', h: 20 }, ...h.rows(), { key: 'new', h: 20 }]);
    await h.flush();
    expect(h.rowEl('r3') === el).toBe(true);
    expect(h.drawn()).toEqual(['old', 'r0', 'r1', 'r2', 'r3', 'r4', 'new']);
  });

  it('rows that arrive while hidden are placed by the anchor from before it hid', async () => {
    const h = mount(rowsOf(100, 20));
    await h.flush();
    h.userScrollTo(500);
    await h.settle();
    const view = () => h.log().startOf('r72') - (h.native() + h.log().shift());
    const was = view();
    h.resizeView(0, 0);
    h.setRows([...h.rows(), ...rowsOf(10, 20, 'n')]);
    await h.flush();
    h.resizeView(100, 300);
    await h.flush();
    expect(view()).toBe(was);
  });
});

describe('VirtualLog row contract', () => {
  it('draws falsy rows: `0` is a row, only `undefined` is absence', async () => {
    const VIEW_PX = 100;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      height: 20, width: 300, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {},
    } as DOMRect);
    const result = render(() => {
      const log = createVirtualLog<number>({ rows: () => [0, 1], getKey: String, estimateSize: 20 });
      return (
        <div
          ref={(el) => {
            Object.defineProperties(el, {
              clientHeight: { get: () => VIEW_PX, configurable: true },
              clientWidth: { get: () => 300, configurable: true },
              getClientRects: { value: () => [{}], configurable: true },
            });
            log.ref(el);
          }}
        >
          <VirtualLog log={log}>{(row) => <span data-value>{String(row())}</span>}</VirtualLog>
        </div>
      );
    });
    await vi.advanceTimersByTimeAsync(0);
    const values = [...result.container.querySelectorAll('[data-value]')].map((e) => e.textContent);
    expect(values.sort()).toEqual(['0', '1']);
  });
});
