import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'solid-js';
import { render } from 'solid-js/web';
import { createEscapeOwner } from '@cujuju/solidjs-hooks';
import { ContextMenu } from '../ContextMenu.js';
import type { ContextMenuEntry } from '../types.js';
import { valueAt } from '../../../_shared/testing.js';
import { flyouts, hover, nextFrame, ResizeObserverStub, rootMenu, setupContextMenu, wrappers } from './hardeningFixture.js';

let dispose: (() => void) | null = null;
const { renderMenu, topLayer } = setupContextMenu(() => dispose, (next) => { dispose = next; });

describe('ContextMenu — submenu top layer', () => {
  // Solid only: GlassMenu's `display: flex` already overrides the closed-[popover] display:none.
  it('measures the solid flyout after showing it, so the first flip uses its real size', async () => {
    const FLYOUT_W = 220;
    const PARENT = { left: 800, right: 1000 };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const base = { x: 0, y: 0, top: 10, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
      if (this.classList.contains('cujuju-context-menu-flyout')) {
        // A closed [popover] is display:none — zero-sized until shown.
        const open = topLayer.includes(this);
        return { ...base, width: open ? FLYOUT_W : 0, height: open ? 100 : 0 } as DOMRect;
      }
      if (this.classList.contains('cujuju-context-menu')) {
        return { ...base, ...PARENT, width: PARENT.right - PARENT.left } as DOMRect;
      }
      return { ...base } as DOMRect;
    });

    renderMenu(
      [{ submenu: true, label: 'Export', children: [{ label: 'CSV', onClick: () => {} }] }],
      'solid',
    );
    hover(valueAt(wrappers(), 0));
    await nextFrame();

    expect(valueAt(flyouts(), 0).style.left).toBe(`${PARENT.left - FLYOUT_W}px`);
  });

  it('a submenu closed before its frame fires does not promote its detached flyout', async () => {
    renderMenu([
      { submenu: true, label: 'A', children: [{ label: 'a', onClick: () => {} }] },
      { submenu: true, label: 'B', children: [{ label: 'b', onClick: () => {} }] },
    ]);
    hover(valueAt(wrappers(), 0));
    hover(valueAt(wrappers(), 1));
    await nextFrame();

    expect(topLayer.every((el) => el.isConnected)).toBe(true);
  });

  it('keeps every ancestor above its child when submenus nest two levels', async () => {
    renderMenu([
      {
        submenu: true,
        label: 'A',
        children: [{ submenu: true, label: 'B', children: [{ label: 'Leaf', onClick: () => {} }] }],
      },
    ]);
    hover(valueAt(wrappers(), 0));
    await nextFrame();
    const flyoutA = valueAt(flyouts(), 0);
    hover(valueAt(wrappers(flyoutA), 0));
    await nextFrame();
    const flyoutB = flyouts().find((f) => f !== flyoutA) as HTMLElement;

    expect(topLayer.indexOf(flyoutB)).toBeLessThan(topLayer.indexOf(flyoutA));
    expect(topLayer.indexOf(flyoutA)).toBeLessThan(topLayer.indexOf(rootMenu()));
  });
});

describe('ContextMenu — shared Escape stack', () => {
  it('Escape closes the menu alone when it opened over another Escape owner', () => {
    const below = vi.fn();
    const disposeBelow = createRoot((d) => {
      createEscapeOwner({ open: () => true, onDismiss: below });
      return d;
    });
    const onClose = vi.fn();
    dispose = render(() => <ContextMenu x={10} y={10} onClose={onClose} items={[{ label: 'A', onClick: () => {} }]} />, document.body);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();
    disposeBelow();
  });
});

describe('ContextMenu — submenu keyboard path', () => {
  const items: ContextMenuEntry[] = [
    { submenu: true, label: 'More', children: [{ label: 'Child', onClick: () => {} }] },
  ];
  const trigger = () => document.querySelector<HTMLButtonElement>('.cujuju-context-menu-item-has-submenu')!;

  it('the trigger is a focusable button announcing its menu', () => {
    renderMenu(items);
    expect(trigger().tagName).toBe('BUTTON');
    expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('a keyboard click (Enter/Space) opens the submenu and focuses its first row', async () => {
    renderMenu(items);
    trigger().dispatchEvent(new MouseEvent('click', { bubbles: true })); // detail 0: keyboard-synthesised
    await nextFrame();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.textContent).toContain('Child');
  });

  it('ArrowRight opens it; ArrowLeft closes it and returns focus to the trigger', async () => {
    renderMenu(items);
    trigger().focus();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await nextFrame();
    expect(flyouts()).toHaveLength(1);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(flyouts()).toHaveLength(0);
    expect(document.activeElement).toBe(trigger());
  });

  it('Escape from a focused built-in flyout dismisses the whole menu', async () => {
    const onClose = vi.fn();
    renderMenu(items, undefined, onClose);
    trigger().click();
    await nextFrame();
    const leaf = valueAt(flyouts(), 0).querySelector('button')!;
    expect(document.activeElement).toBe(leaf);

    leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(leaf);
  });

  it('a detached flyout retains no hook from the root Escape owner', async () => {
    renderMenu(items);
    trigger().click();
    await nextFrame();
    const flyout = valueAt(flyouts(), 0);
    const leaf = flyout.querySelector('button')!;
    // Escape ownership wraps Solid's delegated keydown handler on an owned node.
    const keydown = Reflect.get(flyout, '$$keydown');
    leaf.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
    leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));

    expect(flyout.isConnected).toBe(false);
    expect(rootMenu()).not.toBeNull();
    expect(Reflect.get(flyout, '$$keydown')).toBe(keydown);
  });

  it('an open submenu disconnects its ResizeObserver when the menu unmounts', async () => {
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class extends ResizeObserverStub {
      disconnect(): void {
        disconnect();
      }
    });
    renderMenu(items);
    hover(wrappers()[0]!);
    await nextFrame();
    disconnect.mockClear();
    dispose!();
    dispose = null;
    expect(disconnect).toHaveBeenCalled();
  });
});
