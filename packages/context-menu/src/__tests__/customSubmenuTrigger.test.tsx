/// <reference types="vite/client" />
import { describe, it, expect, vi } from 'vitest';
import { createSignal, Show } from 'solid-js';
import { render } from 'solid-js/web';
import { ContextMenu } from '../ContextMenu.js';
import { ContextMenuSubmenuTrigger } from '../index.js';
import submenuItemSource from '../SubmenuItem.tsx?raw';
import type { ContextMenuEntry, ContextMenuSubmenu } from '../types.js';
import { valueAt } from '../../../_shared/testing.js';
import { flyouts, hover, nextFrame, rootMenu, setupContextMenu, wrappers } from './hardeningFixture.js';

let dispose: (() => void) | null = null;
const { renderMenu } = setupContextMenu(() => dispose, (next) => { dispose = next; });

describe('ContextMenuSubmenuTrigger', () => {
  const onLeaf = vi.fn();
  const submenu: ContextMenuSubmenu = {
    submenu: true, label: 'Export', children: [{ label: 'CSV', onClick: onLeaf }],
  };
  const customRow = (disabled = false, entry = submenu): ContextMenuEntry => ({
    custom: () => (
      <div class="custom-cells">
        <button type="button" class="cujuju-context-menu-item">Copy</button>
        <ContextMenuSubmenuTrigger submenu={entry} disabled={disabled} class="export-cell">
          <span>Export formats</span>
        </ContextMenuSubmenuTrigger>
      </div>
    ),
  });
  const trigger = () => document.querySelector<HTMLButtonElement>('button.export-cell')!;

  it('opens on hover from a cell and closes the menu when a flyout leaf is clicked', async () => {
    const onClose = vi.fn();
    const [open, setOpen] = createSignal(true);
    dispose = render(() => (
      <Show when={open()}>
        <ContextMenu x={10} y={10} items={[customRow()]} onClose={() => { onClose(); setOpen(false); }} />
      </Show>
    ), document.body);
    expect(trigger().parentElement?.className).toBe('custom-cells');
    expect(trigger().classList.contains('cujuju-context-menu-item')).toBe(true);
    hover(trigger());
    await nextFrame();
    const leaf = flyouts()[0]!.querySelector('button')!;
    expect(leaf.textContent).toBe('CSV');
    leaf.click();
    expect(onLeaf).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(rootMenu()).toBeNull();
    expect(flyouts()).toHaveLength(0);
  });

  it('does not click the enclosing custom row when the trigger is activated', async () => {
    const onRow = vi.fn();
    renderMenu([{
      custom: () => (
        <div onClick={onRow}>
          <ContextMenuSubmenuTrigger submenu={submenu} class="export-cell"><span>Export formats</span></ContextMenuSubmenuTrigger>
        </div>
      ),
    }]);
    trigger().click();
    await nextFrame();
    expect(onRow).not.toHaveBeenCalled();
    expect(flyouts()).toHaveLength(1);
  });

  it('a removed trigger cannot close a live sibling flyout', async () => {
    const builtin: ContextMenuEntry = { submenu: true, label: 'Live', children: [{ label: 'Leaf', onClick: () => {} }] };
    const [items, setItems] = createSignal<ContextMenuEntry[]>([customRow(), builtin]);
    dispose = render(() => <ContextMenu x={10} y={10} items={items()} onClose={() => {}} />, document.body);
    const stale = trigger();
    setItems([builtin]);
    const live = document.querySelector<HTMLButtonElement>('.cujuju-context-menu-item-has-submenu')!;
    live.click();
    await nextFrame();
    expect(flyouts()).toHaveLength(1);
    stale.click();
    await nextFrame();
    expect(flyouts()).toHaveLength(1);
  });

  it('does not reach a native click listener on the enclosing row', async () => {
    const onRow = vi.fn();
    renderMenu([{
      custom: () => (
        <div ref={(el) => el.addEventListener('click', onRow)}>
          <ContextMenuSubmenuTrigger submenu={submenu} class="export-cell"><span>Export formats</span></ContextMenuSubmenuTrigger>
        </div>
      ),
    }]);
    trigger().click();
    await nextFrame();
    expect(onRow).not.toHaveBeenCalled();
    expect(flyouts()).toHaveLength(1);
  });

  it('focuses the flyout on Enter activation and dismisses the whole menu on Escape', async () => {
    const onClose = vi.fn();
    renderMenu([customRow()], undefined, onClose);
    trigger().focus();
    trigger().click(); // jsdom does not synthesize the detail=0 click from Enter.
    await nextFrame();
    const leaf = flyouts()[0]!.querySelector('button')!;
    expect(document.activeElement).toBe(leaf);
    leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(leaf);
  });

  it('runs a keepOpen leaf action without clicking the enclosing custom row', async () => {
    const onRowClick = vi.fn();
    const onLeafClick = vi.fn();
    const onClose = vi.fn();
    const entry = { ...submenu, children: [{ label: 'CSV', onClick: onLeafClick, keepOpen: true }] };
    renderMenu([{
      custom: () => (
        <div onClick={onRowClick}>
          <ContextMenuSubmenuTrigger submenu={entry}>Export formats</ContextMenuSubmenuTrigger>
        </div>
      ),
    }], undefined, onClose);
    hover(rootMenu().querySelector('button')!);
    await nextFrame();
    valueAt(flyouts(), 0).querySelector('button')!.click();

    expect(onLeafClick).toHaveBeenCalledOnce();
    expect(onRowClick).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(flyouts()).toHaveLength(1);
  });

  it('documents that the custom trigger ignores submenu label and icon', () => {
    const doc = /\/\*\*([^*]*)\*\/\s*submenu: ContextMenuSubmenu/.exec(submenuItemSource)?.[1];
    expect(doc).toContain('label and icon are not rendered or searched');
  });

  it('shares the active submenu with built-in rows in both directions', async () => {
    renderMenu([customRow(), {
      submenu: true, label: 'Built-in', children: [{ label: 'Built-in leaf', onClick: () => {} }],
    }]);
    hover(wrappers()[0]!);
    await nextFrame();
    expect(flyouts().map((el) => el.textContent)).toEqual(['Built-in leaf']);
    hover(trigger());
    await nextFrame();
    expect(flyouts().map((el) => el.textContent)).toEqual(['CSV']);
    hover(wrappers()[0]!);
    await nextFrame();
    expect(flyouts().map((el) => el.textContent)).toEqual(['Built-in leaf']);
  });

  it('works in a nested custom row and focuses its searchable flyout', async () => {
    const onClose = vi.fn();
    renderMenu([{
      submenu: true, label: 'Outer', children: [customRow(false, { ...submenu, scrollable: true })],
    }], 'solid', onClose);
    hover(wrappers()[0]!);
    await nextFrame();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await nextFrame();
    expect(flyouts()).toHaveLength(2);
    const search = flyouts()[1]!.querySelector('input')!;
    expect(document.activeElement).toBe(search);
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('does not open a disabled trigger', async () => {
    renderMenu([customRow(true)]);
    expect(trigger().disabled).toBe(true);
    hover(trigger());
    trigger().click();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await nextFrame();
    expect(flyouts()).toHaveLength(0);
  });

  it('throws outside a custom entry', () => {
    expect(() => render(
      () => <ContextMenuSubmenuTrigger submenu={submenu}>Export</ContextMenuSubmenuTrigger>,
      document.body,
    )).toThrow('ContextMenuSubmenuTrigger must be rendered inside a custom entry of a ContextMenu.');
  });
});
