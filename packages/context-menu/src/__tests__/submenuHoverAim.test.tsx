import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { ContextMenu } from '../ContextMenu.js';
import { ContextMenuSubmenuTrigger } from '../index.js';
import { aimRegion } from '../_internal/submenuAim.js';
import type { ContextMenuEntry, ContextMenuSubmenu } from '../types.js';
import { valueAt } from '../../../_shared/testing.js';
import { flyouts, hover, nextFrame, rootMenu, setupContextMenu, wrappers } from './hardeningFixture.js';

let dispose: (() => void) | null = null;
const { renderMenu } = setupContextMenu(() => dispose, (next) => { dispose = next; });

describe('ContextMenu — submenu hover aim', () => {
  const items = (): ContextMenuEntry[] => [
    { submenu: true, label: 'Export', children: [{ label: 'CSV', onClick: () => {} }] },
    { label: 'Delete', onClick: () => {} },
    { submenu: true, label: 'Share', children: [{ label: 'Link', onClick: () => {} }] },
  ];
  const deleteRow = () =>
    Array.from(rootMenu().querySelectorAll('.cujuju-context-menu-item')).find(
      (el) => el.textContent === 'Delete',
    ) as HTMLElement;
  // jsdom has no layout: the flyout sits to the right of the parent, which ends at x = 200.
  const FLYOUT = { left: 200, right: 400, top: 0, bottom: 300 };
  // The pointer leaves the Export row through its bottom edge, short of the flyout.
  const EXIT = { x: 150, y: 28 };
  const graceMs = () => aimRegion(EXIT.x, EXIT.y, FLYOUT)!.graceMs;
  const flyoutLabel = () => flyouts()[0]?.textContent;

  function pointer(type: string, target: EventTarget, x: number, y: number, init: MouseEventInit = {}) {
    // jsdom has no PointerEvent; the handlers read only MouseEvent fields plus pointerType.
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, ...init }));
  }
  // The trigger samples the pointer inside itself; the leave carries the landing point.
  function leaveExport(relatedTarget: EventTarget = deleteRow(), from = EXIT) {
    pointer('pointermove', wrappers()[0]!, from.x, from.y);
    pointer('pointerleave', wrappers()[0]!, EXIT.x, EXIT.y, { bubbles: false, relatedTarget });
  }

  async function openExport() {
    renderMenu(items());
    hover(wrappers()[0]!);
    await nextFrame();
    expect(flyoutLabel()).toBe('CSV');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  }

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const zero = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
      if (!this.classList.contains('cujuju-context-menu-flyout')) return zero as DOMRect;
      return { ...zero, ...FLYOUT, width: FLYOUT.right - FLYOUT.left, height: FLYOUT.bottom } as DOMRect;
    });
  });

  it('judges a single move that lands off course at once, from the last point inside the trigger', async () => {
    // Chromium reports pointerleave at the landing point, so the aim must start from inside.
    await openExport();
    leaveExport(deleteRow(), { x: EXIT.x, y: EXIT.y - 8 });

    expect(flyouts()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a single diagonal move that lands on course aiming', async () => {
    await openExport();
    pointer('pointermove', wrappers()[0]!, EXIT.x, EXIT.y - 8);
    pointer('pointerleave', wrappers()[0]!, 175, 36, { bubbles: false, relatedTarget: deleteRow() });

    expect(flyoutLabel()).toBe('CSV');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('starts no aim without a pointer sample inside the trigger', async () => {
    await openExport();
    pointer('pointerleave', wrappers()[0]!, EXIT.x, EXIT.y, { bubbles: false, relatedTarget: deleteRow() });

    expect(flyouts()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the mouse sample when a touch leaves the trigger', async () => {
    await openExport();
    pointer('pointermove', wrappers()[0]!, EXIT.x, EXIT.y - 8);
    const touchLeave = new MouseEvent('pointerleave', { clientX: EXIT.x, clientY: EXIT.y + 40 });
    Object.defineProperty(touchLeave, 'pointerType', { value: 'touch' });
    wrappers()[0]!.dispatchEvent(touchLeave);
    pointer('pointerleave', wrappers()[0]!, 175, 36, { bubbles: false, relatedTarget: deleteRow() });

    expect(flyoutLabel()).toBe('CSV');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('samples a custom trigger even when its child stops pointermove', async () => {
    const share: ContextMenuSubmenu = { submenu: true, label: 'Share', children: [{ label: 'Link', onClick: () => {} }] };
    dispose = render(() => (
      <ContextMenu x={10} y={10} onClose={() => {}} items={[
        { custom: () => (
          <ContextMenuSubmenuTrigger submenu={share} class="share-cell">
            <span class="share-label" ref={(el) => el.addEventListener('pointermove', (e) => e.stopPropagation())}>Share</span>
          </ContextMenuSubmenuTrigger>
        ) },
        { label: 'Delete', onClick: () => {} },
      ]} />
    ), document.body);
    const cell = document.querySelector<HTMLElement>('button.share-cell')!;
    hover(cell);
    await nextFrame();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    pointer('pointermove', cell.querySelector('.share-label')!, EXIT.x, EXIT.y - 8);
    // An on-course landing aims only if the sample got through; without one the flyout would close.
    pointer('pointerleave', cell, 175, 36, { bubbles: false, relatedTarget: deleteRow() });

    expect(flyoutLabel()).toBe('Link');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('drops a deferred sibling that becomes disabled before the hand-off', async () => {
    const [shareDisabled, setShareDisabled] = createSignal(false);
    const share: ContextMenuSubmenu = { submenu: true, label: 'Share', children: [{ label: 'Link', onClick: () => {} }] };
    dispose = render(() => (
      <ContextMenu x={10} y={10} onClose={() => {}} items={[
        items()[0]!,
        { custom: () => (
          <ContextMenuSubmenuTrigger submenu={share} disabled={shareDisabled()} class="share-cell">
            Share
          </ContextMenuSubmenuTrigger>
        ) },
      ]} />
    ), document.body);
    hover(wrappers()[0]!);
    await nextFrame();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const shareCell = document.querySelector('button.share-cell')!;
    leaveExport(shareCell);
    hover(shareCell);
    setShareDisabled(true);
    vi.advanceTimersByTime(graceMs());

    expect(flyouts()).toHaveLength(0);
  });

  it('closes at once when the pointer moves straight down to the next row', async () => {
    await openExport();
    leaveExport();
    pointer('pointermove', deleteRow(), EXIT.x, EXIT.y + 12);

    expect(flyouts()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stays open while the pointer crosses a sibling row on a diagonal into the flyout', async () => {
    await openExport();
    leaveExport();
    pointer('pointerover', deleteRow(), 170, 40);
    pointer('pointermove', deleteRow(), 170, 40);
    expect(flyoutLabel()).toBe('CSV');

    hover(flyouts()[0]!);
    vi.advanceTimersByTime(graceMs());

    expect(flyoutLabel()).toBe('CSV');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('closes when the pointer stops inside the aim region past the grace', async () => {
    await openExport();
    leaveExport();
    pointer('pointermove', deleteRow(), 170, 40);

    vi.advanceTimersByTime(graceMs() - 1);
    expect(flyouts()).toHaveLength(1);
    vi.advanceTimersByTime(1);

    expect(flyouts()).toHaveLength(0);
  });

  it('defers a sibling submenu crossed mid-aim, then opens it once the pointer settles there', async () => {
    await openExport();
    leaveExport(wrappers()[1]!);
    hover(wrappers()[1]!);
    expect(flyoutLabel()).toBe('CSV');

    pointer('pointermove', wrappers()[1]!, EXIT.x, EXIT.y + 40);

    expect(flyouts()).toHaveLength(1);
    expect(flyoutLabel()).toBe('Link');
  });

  it('drops a deferred sibling the pointer has already left', async () => {
    await openExport();
    leaveExport(wrappers()[1]!);
    hover(wrappers()[1]!);
    pointer('pointerleave', wrappers()[1]!, 170, 40, { bubbles: false });
    vi.advanceTimersByTime(graceMs());

    expect(flyouts()).toHaveLength(0);
  });

  it('closes when the pointer leaves the menu away from the flyout', async () => {
    await openExport();
    leaveExport(document.body);
    pointer('pointermove', document.body, EXIT.x, 500);

    expect(flyouts()).toHaveLength(0);
  });

  it('stays open when the pointer leaves the menu inside the aim region', async () => {
    // A flyout taller than the parent: the straight path to its lower rows runs outside the parent.
    await openExport();
    leaveExport(document.body);
    pointer('pointermove', document.body, 195, 200);

    expect(flyoutLabel()).toBe('CSV');
  });

  it('keeps the submenu open when the pointer returns to its trigger', async () => {
    await openExport();
    leaveExport();
    hover(wrappers()[0]!);
    vi.advanceTimersByTime(graceMs());

    expect(flyoutLabel()).toBe('CSV');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('closes at once on a hover elsewhere in the parent with no aim in progress', async () => {
    // The pointer came back out of the flyout onto another row.
    await openExport();
    pointer('pointerover', deleteRow(), 100, 40);

    expect(flyouts()).toHaveLength(0);
  });

  it('starts no aim for a touch pointer', async () => {
    await openExport();
    const touchLeave = new MouseEvent('pointerleave', { clientX: EXIT.x, clientY: EXIT.y });
    Object.defineProperty(touchLeave, 'pointerType', { value: 'touch' });
    wrappers()[0]!.dispatchEvent(touchLeave);

    expect(vi.getTimerCount()).toBe(0);
    expect(flyoutLabel()).toBe('CSV');
  });

  it('removes its pointermove listener and timer when the menu unmounts mid-aim', async () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    await openExport();
    leaveExport();
    dispose?.();
    dispose = null;

    expect(vi.getTimerCount()).toBe(0);
    expect(remove.mock.calls.some(([type]) => type === 'pointermove')).toBe(true);
  });

  it('keyboard activation ends the aim and keeps the flyout open', async () => {
    await openExport();
    const trigger = wrappers()[0]!.querySelector('button')!;
    const leaf = flyouts()[0]!.querySelector('button')!;
    leaveExport();
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    vi.advanceTimersByTime(graceMs());

    expect(flyoutLabel()).toBe('CSV');
    expect(document.activeElement).toBe(leaf);
  });

  it('closes an open submenu when its parent menu scrolls (the flyout would detach)', async () => {
    renderMenu(items());
    hover(valueAt(wrappers(), 0));
    await nextFrame();

    const scroller = rootMenu().querySelector('.cujuju-glass-menu-body') as HTMLElement;
    scroller.dispatchEvent(new Event('scroll'));

    expect(flyouts()).toHaveLength(0);
  });

  it('closes an open submenu when the menu moves to a new open point', async () => {
    const entries = items();
    const [at, setAt] = createSignal({ x: 100, y: 100 });
    dispose = render(
      () => <ContextMenu x={at().x} y={at().y} onClose={() => {}} items={entries} />,
      document.body,
    );
    hover(valueAt(wrappers(), 0));
    await nextFrame();
    expect(flyouts()).toHaveLength(1);

    setAt({ x: 700, y: 500 });

    expect(flyouts()).toHaveLength(0);
  });
});
